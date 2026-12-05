import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../public/assets/js/own-listings.js',import.meta.url),'utf8');
const featuredListings=vm.runInNewContext(js.slice(js.indexOf('  const ORDER='),js.indexOf('  function card('))+'\nfeaturedListings');
const listings=[{id:1000,status:'sold',own:true},{id:1,status:'rental',own:true},{id:2,status:'pending',own:true},{id:3,status:'for-sale',own:true},{id:4,status:'for-sale',own:false},{id:5,status:'unknown',own:true}];
test('featured homes only include the business’s available own listings',()=>assert.deepEqual(Array.from(featuredListings(listings,'available'),l=>l.id),[1,3]));
test('rental page still shows rentals only and closed inventory yields no cards',()=>{
 assert.deepEqual(Array.from(featuredListings(listings,'rental'),l=>l.id),[1]);
 assert.equal(featuredListings([listings[0],listings[2]],'available').length,0);
});
