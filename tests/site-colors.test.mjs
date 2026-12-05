import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {isThemePage} from '../lib/site-colors.mjs';
const url='https://blackstonesignatureproperty.com';
const html=new Response('',{headers:{'Content-Type':'text/html; charset=UTF-8'}});
test('selectively enables colors only for listed public pages',()=>{
 for(const path of ['/','/buy.html','/property-management.html','/areas/byron.html'])assert.equal(isThemePage(new Request(url+path),html),true);
 for(const path of ['/admin-hub.html','/listing-manager.html','/api/listings','/idx-wrapper.html','/preview.html'])assert.equal(isThemePage(new Request(url+path),html),false);
 assert.equal(isThemePage(new Request('https://blackstone-preview.example/'),html),false);
 assert.equal(isThemePage(new Request(url+'/'),new Response('{}',{headers:{'Content-Type':'application/json'}})),false);
});
const code=readFileSync(new URL('../public/assets/js/site-colors.js',import.meta.url),'utf8');
const key='blackstone-site-color';
function load(store={}){
 const root={value:undefined,setAttribute(k,v){this.value=v},removeAttribute(){this.value=undefined}};
 const summary={setAttribute(){},focus(){}},buttons=['navy','teal','orchid'].map(siteColor=>({dataset:{siteColor},setAttribute(k,v){this[k]=v},addEventListener(_,fn){this.click=fn}}));
 const picker={querySelector:()=>summary,querySelectorAll:()=>buttons,addEventListener(){},hidden:true};
 vm.runInNewContext(code,{document:{documentElement:root,readyState:'complete',querySelector:()=>picker,addEventListener(){}},window:{addEventListener(){}},localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v}});
 return {root,buttons,picker};
}
test('navy stays untouched, alternate preferences are browser-local, and reset works',()=>{
 const store={};let p=load(store);assert.equal(p.root.value,undefined);assert.equal(p.picker.hidden,false);
 for(let i of [1,2]){p.buttons[i].click();assert.equal(p.root.value,p.buttons[i].dataset.siteColor);assert.equal(load(store).root.value,p.root.value);}
 p.buttons[0].click();assert.equal(load(store).root.value,undefined);
 assert.equal(load({[key]:'unknown'}).root.value,undefined);
});
