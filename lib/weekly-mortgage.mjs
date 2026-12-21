const SOURCE_URL = 'https://www.freddiemac.com/pmms/docs/PMMS_history.csv';
const FRED_URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=MORTGAGE30US,MORTGAGE15US';
const MAX_CSV_BYTES = 262144;
const MAX_AGE_MS = 10 * 864e5;
const MAX_HISTORY_MS = 400 * 864e5;
// These catalogs use scalar fields; strip optional CSV quotes, including on headers.
const fields = row => row.split(',').map(s => s.trim().replace(/^"([^"\r\n]*)"$/, '$1'));
const num = s => /^(?:[1-9]\d?)(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
function surveyDate(s) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (!match) return null;
  const iso = match[3] + '-' + match[1].padStart(2,'0') + '-' + match[2].padStart(2,'0');
  const stamp = Date.parse(iso + 'T00:00:00Z');
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10) === iso ? {iso, stamp} : null;
}
export function parseWeeklySurvey(csv, now = Date.now(), includeHistory = false) {
  if (typeof csv !== 'string' || csv.length > MAX_CSV_BYTES) return null;
  const [head,...rows] = csv.trim().replace(/^\uFEFF/,'').split(/\r?\n/);
  const cols = fields(head.toLowerCase());
  const isFred = cols.includes('observation_date');
  const [d,i,j] = (isFred?['observation_date','mortgage30us','mortgage15us']:['date','pmms30','pmms15']).map(k=>cols.indexOf(k));
  if (Math.min(d,i,j) < 0 || new Set([d,i,j]).size !== 3) return null;
  const today = Math.floor(now/864e5) * 864e5;
  let latest = null;
  const history = new Map();
  for (const row of rows) {
    const cells = fields(row);
    const fd = isFred && /^(\d{4})-(\d{2})-(\d{2})$/.exec(cells[d]);
    const date = isFred ? (fd?surveyDate(fd[2]+'/'+fd[3]+'/'+fd[1]):null) : surveyDate(cells[d]);
    const rate30 = num(cells[i]), rate15 = num(cells[j]);
    if (!date || date.stamp > today || today-date.stamp > (includeHistory ? MAX_HISTORY_MS : MAX_AGE_MS) ||
        ![rate30,rate15].every(n=>n>=1&&n<=20)) continue;
    if (includeHistory) history.set(date.iso, [date.iso, rate30, rate15]);
    if (today-date.stamp <= MAX_AGE_MS && (!latest || date.iso > latest.date)) {
      latest = {date:date.iso,rate30,rate15};
    }
  }
  if (latest && includeHistory) {
    latest.history = [...history.values()].sort((a,b)=>a[0].localeCompare(b[0]));
  }
  return latest;
}
export async function loadWeeklySurvey(fetcher = fetch, now = Date.now(), includeHistory = false) {
  const check = async (url) => {
    try {
      const r = await fetcher(url, {
        headers:{Accept:'text/csv'},
        redirect:'error', signal:AbortSignal.timeout(3400),
        cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':3600,'400-599':0}}
      });
      if (!r.ok || Number(r.headers.get('content-length')) > MAX_CSV_BYTES) return null;
      return parseWeeklySurvey(await r.text(), now, includeHistory);
    } catch (_) { return null; }
  };
  // Both catalogs publish the same Freddie Mac survey. An independent
  // distributor keeps the estimator available if either upstream is down.
  const [primary, backup] = await Promise.all([check(SOURCE_URL),check(FRED_URL)]);
  if (primary && (!backup || primary.date >= backup.date)) return primary;
  return backup;
}
