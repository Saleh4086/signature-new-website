'use strict';
const stops=[
 ['Brentwood','Start here, then see which homes you can group into one outing.'],
 ['Oakley','Compare the properties on your shortlist before adding another stop.'],
 ['Discovery Bay','Check the route and showing availability before you head out.']
];
const stopButtons=Array.from(document.querySelectorAll('button[data-stop]'));
const town=document.querySelector('#town'),tip=document.querySelector('#tip'),num=document.querySelector('#stop-number');
function selectStop(i){
 if(!stops[i]||town.textContent===stops[i][0])return;
 num.textContent=String(i+1).padStart(2,'0');
 town.textContent=stops[i][0];
 tip.textContent=stops[i][1];
 for(const b of stopButtons)b.setAttribute('aria-pressed',String(Number(b.dataset.stop)===i));
}
for(const b of stopButtons)b.addEventListener('click',()=>selectStop(Number(b.dataset.stop)));
