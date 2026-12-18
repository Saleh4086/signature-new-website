import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../worker.js",import.meta.url),"utf8");
const part=source.slice(source.indexOf("function phase4SharedLeadId"),source.indexOf("async function handleLeadCapture"));
test("the exact rental campaign label reaches AURUM and similar untagged labels do not",async()=>{
 const requests=[];
 const fn=vm.runInNewContext(part+"\ncopyWebsiteLeadToAurum",{URL,AbortController,AbortSignal,setTimeout,clearTimeout,crypto,console,fetch:async(url,o)=>{requests.push(JSON.parse(o.body));return{ok:true};}});
 const env={AURUM_WEBSITE_LEAD_ENABLED:"true",AURUM_WEBSITE_LEAD_TOKEN:"local-only",AURUM_WEBSITE_LEAD_URL:"https://aurumphase2test.gharibyar61.workers.dev/api/website-leads/intake"};
 const rental={lead_type:"property_management",page:"/property-management.html",source:"Website - Facebook (Blackstone Property Management)"};
 await fn(rental,{id:"fixture-1234"},env,"/property-management.html");
 await fn(rental,{id:"fixture-5678"},env,"/contact.html");
 assert.equal(requests[0].utmCampaign,"blackstone_property_management");
 assert.equal(requests[0].leadType,"property-management");
 assert.equal(requests[1].utmCampaign,undefined);
});
