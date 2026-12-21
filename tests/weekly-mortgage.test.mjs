import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseWeeklySurvey,loadWeeklySurvey} from '../lib/weekly-mortgage.mjs';

const now=Date.parse('2026-12-21T20:00:00Z');
const source=[
  '\uFEFF"date","pmms30","pmms30p","pmms15"',
  '"12/17/2026","7.15","","6.55"',
  '12/03/2026,7.21,,6.5',
  '"12/10/2026","7.23","","6.51"',
  '"12/30/2026","8.01","","7.01"',
  '12/20/2026,7.14,,',
  '2/30/2026,7.25,,6.55',
  '12/19/2026,0.9,,6.55'
].join('\r\n');
const current={date:'2026-12-17',rate30:7.15,rate15:6.55};

test('quoted Freddie Mac rows, unquoted rows and BOM',()=>{
  assert.deepEqual(parseWeeklySurvey(source,now),current);
});
test('recent history is ordered and excludes future/invalid pairs',()=>{
  assert.deepEqual(parseWeeklySurvey(source,now,true),{...current,history:[
    ['2026-12-03',7.21,6.5],['2026-12-10',7.23,6.51],['2026-12-17',7.15,6.55]
  ]});
});
test('stale-only, missing headers, and malformed or oversized responses fail closed',()=>{
  assert.equal(parseWeeklySurvey('date,pmms30,pmms15\n12/03/2026,7.21,6.5',now,true),null);
  assert.equal(parseWeeklySurvey('date,pmms30\n12/17/2026,7.15',now),null);
  assert.equal(parseWeeklySurvey('x'.repeat(262145),now),null);
});
test('unavailable primary uses the FRED fallback',async()=>{
  const fred='observation_date,MORTGAGE30US,MORTGAGE15US\n2026-12-17,7.15,6.55';
  const fake=async url=>url.includes('stlouisfed')?new Response(fred):new Response('',{status:503});
  assert.deepEqual(await loadWeeklySurvey(fake,now),current);
});
test('both upstreams unavailable yields no current rates',async()=>{
  assert.equal(await loadWeeklySurvey(async()=>{throw Error('unavailable')},now),null);
});
