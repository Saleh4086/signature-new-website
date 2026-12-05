import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const file="../public/assets/js/idx-wrapper.eastbay20261106b.js";
const source=readFileSync(new URL(file,import.meta.url),"utf8");
test("the hosted and canonical map wrapper versions match",()=>{
  assert.equal(source,readFileSync(new URL("../public/assets/js/idx-wrapper.js",import.meta.url),"utf8"));
});
const contextual={URL,URLSearchParams,location:{href:"https://blackstonesignatureproperty.idxbroker.com/idx/map/mapsearch"}};
const extract=source.slice(source.indexOf(" function addressFromUrl("),source.indexOf(" function listingFrom(props)"));
const pin=vm.runInNewContext(extract+"\n({addressLines,directionsFor})",contextual);
const publicHome={address:"2890 Concord Blvd",cityName:"Concord",stateAbrv:"CA",zipcode:"94519",displayAddress:"y"};
test("a public map pin opens the precise address in Google Maps",()=>{
  const url=new URL(pin.directionsFor(publicHome,pin.addressLines(publicHome),""));
  assert.equal(url.origin,"https://www.google.com");
  assert.equal(url.searchParams.get("destination"),"2890 Concord Blvd, Concord, CA 94519");
  assert.equal(url.searchParams.get("travelmode"),"driving");
  assert.equal(url.searchParams.get("origin"),null);
});
test("a withheld or unconfirmed street never becomes a destination",()=>{
  const slug="/idx/details/listing/d071/123/2890-Concord-Blvd-Concord-CA-94519";
  for(const flag of ["n","N","no",false,0,"withheld"]){
    const row={...publicHome,displayAddress:flag};
    assert.equal(pin.directionsFor(row,pin.addressLines(row),slug),"");
  }
  assert.equal(pin.directionsFor({},["Concord, CA 94519"],slug),"");
  assert.equal(pin.directionsFor({},["2900 Concord Blvd"],slug),"");
  assert.match(pin.directionsFor({},["2890 Concord Blvd"],slug),/destination=2890\+Concord\+Blvd/);
});
