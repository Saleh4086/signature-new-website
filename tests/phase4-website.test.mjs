// Phase 4 website unit tests — mocked Supabase/Gemini/Aurum, no network, no sends.
import assert from "node:assert";
import worker from "../worker.js";

let calls, aurumCalls, supabaseHandler, aurumHandler;
const LEAD_ID = "11111111-2222-4333-8444-555555555555";
const OWNER = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

function reset() {
  calls = []; aurumCalls = [];
  aurumHandler = async () => new Response(JSON.stringify({ ok: true, reply: "Aurum reply" }), { status: 200, headers: { "content-type": "application/json" } });
  supabaseHandler = (url, init) => {
    if (url.endsWith("/rest/v1/leads")) return jsonRes([{ id: LEAD_ID }], 201);
    if (url.includes("/rest/v1/crm_contacts?") && init.method === "GET") return jsonRes([]);
    if (url.endsWith("/rest/v1/crm_contacts")) return jsonRes([{ id: "contact-1", marketing_opt_out: false }], 201);
    if (url.includes("/rest/v1/crm_drip_queue?")) return jsonRes([]);
    if (url.endsWith("/rest/v1/crm_drip_queue")) return jsonRes([{ id: "queue-1" }], 201);
    return jsonRes({ message: "unexpected " + url }, 500);
  };
}
function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  calls.push({ url: u, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
  if (u.includes("supabase.co")) return supabaseHandler(u, init);
  if (u.includes("generativelanguage.googleapis.com")) return jsonRes({ output_text: "Gemini reply" });
  if (u.includes("mortgagenewsdaily") || u.includes("freddiemac") || u.includes("stlouisfed") || u.includes("r.jina.ai")) return new Response("nope", { status: 503 });
  return new Response("unexpected fetch " + u, { status: 500 });
};

function env(extra = {}) {
  const kv = new Map();
  return {
    GEMINI_API_KEY: "test-gemini", SUPABASE_SERVICE_ROLE_KEY: "test-service",
    CRM_OWNER_USER_ID: OWNER, AURUM_WEBSITE_LEAD_TOKEN: "x".repeat(40),
    AURUM_WEBSITE_LEAD_ENABLED: "true", WEBSITE_CHAT_PROVIDER: "aurum",
    ADMIN_HUB_PASSWORD: "pw",
    AURUM: { fetch: async (url, init) => { aurumCalls.push({ url: String(url), body: JSON.parse(init.body), auth: init.headers.authorization }); return aurumHandler(url, init); } },
    ASSETS: { fetch: async () => new Response("asset", { status: 200 }) },
    LISTINGS: { get: async (k) => kv.get(k) || null, put: async (k, v) => kv.set(k, v), _kv: kv },
    ...extra
  };
}
const ORIGIN = "https://blackstonesignatureproperty.com";
function post(path, body, e) {
  return worker.fetch(new Request(ORIGIN + path, {
    method: "POST", headers: { "content-type": "application/json", Origin: ORIGIN },
    body: JSON.stringify(body)
  }), e);
}
let passed = 0;
async function test(name, fn) { reset(); await fn(); passed++; console.log("ok -", name); }

await test("health flags", async () => {
  const r = await worker.fetch(new Request(ORIGIN + "/api/health"), env());
  const d = await r.json();
  assert.equal(d.phase4, true); assert.equal(d.aurumLeadEnabled, true); assert.equal(d.chatProvider, "aurum");
});

await test("chat shortcut first, no Aurum call", async () => {
  const r = await post("/api/chat", { message: "2+2" }, env());
  assert.match((await r.json()).reply, /4/); assert.equal(aurumCalls.length, 0);
});

await test("chat via Aurum binding with bearer", async () => {
  const r = await post("/api/chat", { message: "Tell me about Brentwood", history: [{ role: "user", text: "hi" }] }, env());
  const d = await r.json();
  assert.equal(d.reply, "Aurum reply"); assert.equal(d.provider, "aurum");
  assert.equal(aurumCalls[0].url, "https://aurumphase2test.gharibyar61.workers.dev/api/public/chat");
  assert.match(aurumCalls[0].auth, /^Bearer /);
});

await test("chat Aurum 404 falls back to Gemini", async () => {
  aurumHandler = async () => new Response("not found", { status: 404 });
  const r = await post("/api/chat", { message: "Tell me about Brentwood" }, env());
  assert.equal((await r.json()).reply, "Gemini reply");
});

await test("chat provider gemini skips Aurum", async () => {
  const r = await post("/api/chat", { message: "Tell me about Brentwood" }, env({ WEBSITE_CHAT_PROVIDER: "gemini" }));
  assert.equal((await r.json()).reply, "Gemini reply"); assert.equal(aurumCalls.length, 0);
});

const leadBody = (extra = {}) => ({
  name: "Test Person", email: "test@example.com", phone: "9255550100",
  lead_type: "buyer", page: "/contact.html", source: "Website - Contact",
  consent_to_contact: true, fields: { message: "hello" }, ...extra
});

await test("lead consent: contact + Pending Approval drip + Aurum shared ID", async () => {
  const r = await post("/api/leads", leadBody(), env());
  const d = await r.json();
  assert.equal(r.status, 200); assert.equal(d.lead_id, LEAD_ID);
  assert.equal(d.crm_fold_in.ok, true); assert.equal(d.crm_fold_in.contact_created, true);
  assert.equal(d.crm_fold_in.drip.status, "Pending Approval");
  const queue = calls.find((c) => c.url.endsWith("/crm_drip_queue") && c.method === "POST");
  assert.equal(queue.body.status, "Pending Approval");
  assert.equal(queue.body.template_key, "lead-followup-pending");
  assert.ok(Date.parse(queue.body.scheduled_for) > Date.now());
  assert.match(queue.body.body, new RegExp("Reference: " + LEAD_ID));
  assert.ok(!calls.some((c) => c.body?.status === "Scheduled"), "never Scheduled");
  const contact = calls.find((c) => c.url.endsWith("/crm_contacts") && c.method === "POST");
  assert.equal(contact.body.contact_type, "Lead"); assert.equal(contact.body.user_id, OWNER);
  assert.match(contact.body.notes, new RegExp("phase4:lead:" + LEAD_ID));
  assert.equal(d.aurum_copy.ok, true); assert.equal(d.aurum_copy.submission_id, LEAD_ID);
  assert.equal(aurumCalls[0].body.submissionId, LEAD_ID);
  assert.equal(aurumCalls[0].body.consent_to_contact, true);
});

await test("lead no consent: contact only, no drip", async () => {
  const r = await post("/api/leads", leadBody({ consent_to_contact: false }), env());
  const d = await r.json();
  assert.equal(d.crm_fold_in.drip.skipped, "no_explicit_consent");
  assert.ok(!calls.some((c) => c.url.includes("crm_drip_queue")));
});

await test("chatbot hardcoded consent forced false, no drip", async () => {
  const r = await post("/api/leads", leadBody({ source: "chatbot", consent_to_contact: true }), env());
  const d = await r.json();
  const lead = calls.find((c) => c.url.endsWith("/leads"));
  assert.equal(lead.body.consent_to_contact, false);
  assert.equal(d.crm_fold_in.drip.skipped, "no_explicit_consent");
  assert.equal(aurumCalls[0].body.consent_to_contact, false);
});

await test("chatbot explicit consent allows drip", async () => {
  const r = await post("/api/leads", leadBody({ source: "chatbot", consent_to_contact: true, consent_explicit: true }), env());
  assert.equal((await r.json()).crm_fold_in.drip.status, "Pending Approval");
});

await test("existing opt-out contact: dedupe, no drip, type preserved", async () => {
  supabaseHandler = (url, init) => {
    if (url.endsWith("/rest/v1/leads")) return jsonRes([{ id: LEAD_ID }], 201);
    if (url.includes("/crm_contacts?") && init.method === "GET")
      return jsonRes([{ id: "c9", email: "test@example.com", phone: null, notes: "old", marketing_opt_out: true, contact_type: "Tenant" }]);
    if (url.includes("/crm_contacts?") && init.method === "PATCH") return jsonRes([{ id: "c9" }]);
    return jsonRes({ message: "unexpected" }, 500);
  };
  const r = await post("/api/leads", leadBody(), env());
  const d = await r.json();
  assert.equal(d.crm_fold_in.contact_id, "c9"); assert.equal(d.crm_fold_in.drip.skipped, "marketing_opt_out");
  const patch = calls.find((c) => c.method === "PATCH");
  assert.ok(!("contact_type" in patch.body), "Tenant type not downgraded");
  assert.match(patch.body.notes, /phase4:lead:/);
});

await test("drip idempotent by shared ID reference", async () => {
  supabaseHandler = (url, init) => {
    if (url.endsWith("/rest/v1/leads")) return jsonRes([{ id: LEAD_ID }], 201);
    if (url.includes("/crm_contacts?") && init.method === "GET") return jsonRes([]);
    if (url.endsWith("/crm_contacts")) return jsonRes([{ id: "contact-1", marketing_opt_out: false }], 201);
    if (url.includes("/crm_drip_queue?")) return jsonRes([{ id: "queue-old", status: "Pending Approval", body: "x\nReference: " + LEAD_ID }]);
    return jsonRes({ message: "unexpected queue insert" }, 500);
  };
  const d = await (await post("/api/leads", leadBody(), env())).json();
  assert.equal(d.crm_fold_in.drip.duplicate, true); assert.equal(d.crm_fold_in.drip.id, "queue-old");
});

await test("CRM grant failure surfaces, lead still succeeds", async () => {
  supabaseHandler = (url, init) => {
    if (url.endsWith("/rest/v1/leads")) return jsonRes([{ id: LEAD_ID }], 201);
    if (url.includes("/crm_contacts?") && init.method === "GET") return jsonRes([]);
    if (url.endsWith("/crm_contacts")) return jsonRes({ message: "permission denied for table crm_contacts" }, 403);
    return jsonRes({}, 500);
  };
  const r = await post("/api/leads", leadBody(), env());
  const d = await r.json();
  assert.equal(r.status, 200); assert.equal(d.ok, true);
  assert.equal(d.crm_fold_in.ok, false); assert.equal(d.crm_fold_in.stage, "contact_create");
  assert.equal(d.crm_fold_in.status, 403); assert.match(d.crm_fold_in.error, /permission denied/);
});

await test("Aurum flag off: copy skipped, lead ok", async () => {
  const d = await (await post("/api/leads", leadBody(), env({ AURUM_WEBSITE_LEAD_ENABLED: "false" }))).json();
  assert.equal(d.aurum_copy.skipped, "flag_off"); assert.equal(aurumCalls.length, 0);
});

await test("listings: source/osId kept, OS entry preserved on manager PUT, OS update accepted", async () => {
  const e = env();
  const auth = "Basic " + btoa("blackstone:pw");
  const put = (listings, base) => worker.fetch(new Request(ORIGIN + "/api/listings", {
    method: "PUT", headers: { "content-type": "application/json", Origin: ORIGIN, Authorization: auth },
    body: JSON.stringify({ listings, base })
  }), e);
  // OS feed creates OS listing + manual listing
  let r = await put([
    { id: "os1", status: "for-sale", address: "1 OS Way", price: "$1", source: "os", osId: "rec-123" },
    { id: "m1", status: "sold", address: "2 Manual St", price: "$2" }
  ], null);
  let d = await r.json(); assert.equal(r.status, 200, JSON.stringify(d));
  assert.equal(d.listings[0].source, "os"); assert.equal(d.listings[0].osId, "rec-123");
  // Manager PUT with only manual (OS absent) -> OS preserved
  r = await put([{ id: "m1", status: "sold", address: "2 Manual St", price: "$3" }], d.updated);
  d = await r.json(); assert.equal(d.listings.length, 2);
  assert.equal(d.listings.find((l) => l.osId === "rec-123").price, "$1");
  // Manager PUT including stripped OS entry with edited price -> stored OS wins
  r = await put([
    { id: "os1", status: "for-sale", address: "1 OS Way", price: "$999" },
    { id: "m1", status: "sold", address: "2 Manual St", price: "$3" }
  ], d.updated);
  d = await r.json(); assert.equal(d.listings.find((l) => l.osId === "rec-123").price, "$1");
  // OS feed update with source=os -> accepted
  r = await put([
    { id: "os1", status: "pending", address: "1 OS Way", price: "$5", source: "os", osId: "rec-123" },
    { id: "m1", status: "sold", address: "2 Manual St", price: "$3" }
  ], d.updated);
  d = await r.json();
  const os = d.listings.find((l) => l.osId === "rec-123");
  assert.equal(os.price, "$5"); assert.equal(os.status, "pending");
});

console.log(`\nALL ${passed} TESTS PASS`);
