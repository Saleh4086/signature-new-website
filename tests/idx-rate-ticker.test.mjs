import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const s=readFileSync(new URL('../public/assets/js/idx-wrapper.js',import.meta.url),'utf8');
const start=s.indexOf(' const source=\'Mortgage News Daily Rate Index\'');
const end=s.indexOf(' const ticker=document.querySelector',start);
const {idxRates}=vm.runInNewContext(s.slice(start,end)+';({idxRates})');
const now=Date.UTC(2026,11,5,9);
const feed={source:'Mortgage News Daily Rate Index',updated:'12/4/26',rate30:7.37,fhaUpdated:'12/4/26',fha30:6.97};
test('weekday series load with separate verified dates',()=>{const rows=idxRates(feed,now);assert.equal(rows.length,2);assert.equal(rows[0].rate.iso,'2026-12-04');assert.equal(rows[1].rate.value,6.97);});
test('unverified fallback, old, future and invalid data never becomes a current rate',()=>{
 for(const date of ['10/26/26','12/6/26','11/31/26','NOT LIVE',''])assert.equal(idxRates({...feed,updated:date,fhaUpdated:date},now).length,0);
 assert.equal(idxRates({...feed,fallback:true},now).length,0);
 assert.equal(idxRates({...feed,fhaUpdated:undefined},now).length,1);
});
