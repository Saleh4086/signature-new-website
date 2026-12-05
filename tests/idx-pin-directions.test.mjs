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
const pin=vm.runInNewContext(extract+"\n({addressLines,directionsFor,detailVisitAddress})",contextual);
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

const visitsSource=source.slice(source.indexOf(" const TOUR_LIMIT="),source.indexOf(" let visits=[];"));
const tour=vm.runInNewContext(visitsSource+"\n({addVisit,restoreVisits,tourGoogle})",{URL,URLSearchParams});
const fixture=i=>({url:"https://blackstonesignatureproperty.idxbroker.com/idx/details/listing/d071/"+i+"/house",address:i+" Fixture Ave, Concord, CA 94520"});
test("pin saves and tour stops deduplicate and preserve the added order",()=>{
  const first=fixture(100),second=fixture(200);
  let list=tour.addVisit([],second,false).list;
  list=tour.addVisit(list,first,true).list;
  list=tour.addVisit(list,second,true).list;
  assert.equal(list.length,2);
  assert.equal(tour.addVisit(list,second,true).list,undefined);
  const link=new URL(tour.tourGoogle(list.map(x=>x.address)));
  assert.equal(link.searchParams.get("origin"),first.address);
  assert.equal(link.searchParams.get("destination"),second.address);
});
test("five tour stops maximum and three Google waypoints",()=>{
  let list=[];
  for(let i=100;i<105;i++)list=tour.addVisit(list,fixture(i),true).list;
  assert.equal(tour.addVisit(list,fixture(105),true).ok,undefined);
  assert.equal(new URL(tour.tourGoogle(list.map(x=>x.address))).searchParams.get("waypoints").split("|").length,3);
});
test("session storage ignores invalid listings and duplicates",()=>{
  const f=fixture(100);
  const stored=tour.restoreVisits(JSON.stringify([{...f,stop:true},f,{url:"https://example.com",address:f.address},{...fixture(200),address:"Withheld"}]));
  assert.equal(stored.length,1);
  assert.equal(stored[0].url,f.url);
  assert.equal(stored[0].stop,true);
});

test("public IDX detail header supplies Directions even without an address slug",()=>{
  const visible=["Discovery Bay","CA","94505","3 BD, 2 BTH","$899,000"];
  const url=new URL(pin.detailVisitAddress("1814 Dune Point Way",visible));
  assert.equal(url.searchParams.get("destination"),"1814 Dune Point Way, Discovery Bay, CA 94505");
  assert.equal(pin.detailVisitAddress("Address withheld",visible),"");
  assert.equal(pin.detailVisitAddress("1814 Dune Point Way",["Discovery Bay","CA"]),"");
  assert.equal(pin.detailVisitAddress("1814 Dune Point Way",["Discovery Bay","NV","94505"]),"");
});

test("the short Dune Point listing mounts all four navigation controls",()=>{
  const listing="https://blackstonesignatureproperty.idxbroker.com/idx/details/listing/d071/41152107";
  const header={children:[],querySelector:()=>null,append(...nodes){this.children.push(...nodes);}};
  const elements={
    "IDX-detailsHeaderActions":header,
    "IDX-detailsAddressStreet":{textContent:"1814 Dune Point Way"},
    "IDX-detailsAddressRegion":{children:["Discovery Bay","CA","94505","3 BD, 2 BTH"].map(textContent=>({textContent}))}
  };
  const el=()=>({children:[],append(...nodes){this.children.push(...nodes);},setAttribute(){}});
  const fixture={URL,URLSearchParams,location:{href:listing},visits:[],el,document:{getElementById:id=>elements[id],querySelector:()=>({href:listing+"/1814-Dune-Point-Way-Discovery-Bay-CA-94505"})},
    textNode:el,tourAnchor:(textContent,href)=>({textContent,href}),tourButton:textContent=>({textContent})};
  const mount=source.slice(source.indexOf(" function mountDetailVisits()"),source.indexOf(" function visitPinActions("));
  vm.runInNewContext(extract+visitsSource+mount+"\nmountDetailVisits()",fixture);
  assert.deepEqual(header.children[0].children.slice(0,4).map(x=>x.textContent),["Directions","Map this home","Add to tour","Saved Homes / Tour"]);
  assert.equal(new URL(header.children[0].children[0].href).searchParams.get("destination"),"1814 Dune Point Way, Discovery Bay, CA 94505");
});
