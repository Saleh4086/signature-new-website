import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
const js=read('assets/js/live.js'), guards=js.slice(js.indexOf('  const mdy='),js.indexOf('  const sdate='));
const {mdy,okDate}=vm.runInNewContext(guards+'\n({mdy,okDate})',{DAY:864e5,parse:d=>Date.parse(d)});
test('fresh dates pass, old, invalid or future observations do not',()=>{
 const now=Date.UTC(2026,11,5,9);
 assert.equal(okDate(mdy('12/4/26'),now),true);
 assert.equal(okDate(mdy('2026-12-04'),now),true);
 for(const raw of ['10/26/26','12/6/26','11/31/26','NOT LIVE','12/40/26',undefined])assert.equal(okDate(mdy(raw),now),false);
});
test('homepage and rates page have no hardcoded percentage in the ticker',()=>{
 for(const p of ['index.html','rates.html']){
  const row=read(p).split('\n').find(l=>l.includes('aria-label="Mortgage rate ticker"'));
  assert.ok(row.includes('Rates, sources &amp; history'));
  assert.doesNotMatch(row,/\d+\.\d+%|Live rates/);
 }
});
