const SOURCE_URL = 'https://www.freddiemac.com/pmms/docs/PMMS_history.csv';
const MAX_CSV_BYTES = 262144;
const MAX_AGE_MS = 10 * 864e5;
const num = s => /^(?:[1-9]\d?)(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
function surveyDate(s) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!match) return null;
  const iso = match[3] + '-' + match[1].padStart(2,'0') + '-' + match[2].padStart(2,'0');
  const stamp = Date.parse(iso + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === iso ? {iso, stamp} : null;
}
export function parseWeeklySurvey(csv, now = Date.now()) {
  if (typeof csv !== 'string' || csv.length > MAX_CSV_BYTES) return null;
  const [head,...rows] = csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/);
  const cols = head.toLowerCase().split(',').map(s=>s.trim());
  const [d,i,j] = ['date','pmms30','pmms15'].map(k=>cols.indexOf(k));
  if (Math.min(d,i,j) < 0 || new Set([d,i,j]).size !== 3) return null;
  const today = Math.floor(now/864e5) * 864e5;
  let latest = null;
  for (const row of rows) {
    const cells = row.split(',').map(s=>s.trim());
    const date = surveyDate(cells[d]);
    const rate30 = num(cells[i]), rate15 = num(cells[j]);
    if (!date || date.stamp > today || today-date.stamp > MAX_AGE_MS ||
        ![rate30,rate15].every(n=>n>=1&&n<=20)) continue;
    if (!latest || date.iso > latest.date) latest = {date:date.iso,rate30,rate15};
  }
  return latest;
}
export async function loadWeeklySurvey(fetcher = fetch, now = Date.now()) {
  const r = await fetcher(SOURCE_URL, {
    redirect:'error', signal:AbortSignal.timeout(3500),
    cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':3600,'400-599':0}}
  });
  if (!r.ok || Number(r.headers.get('content-length')) > MAX_CSV_BYTES) return null;
  return parseWeeklySurvey(await r.text(), now);
}
