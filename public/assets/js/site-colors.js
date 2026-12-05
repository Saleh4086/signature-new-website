(()=>{'use strict';
 const key='blackstone-site-color';
 const labels={navy:'Original Navy',teal:'Deep Teal',orchid:'Black Orchid'};
 const valid=value=>Object.hasOwn(labels,value)?value:'navy';
 let active='navy', picker=null;
 const apply=(value,persist=false)=>{
  active=valid(value);
  if(active==='navy')document.documentElement.removeAttribute('data-bsp-theme');
  else document.documentElement.setAttribute('data-bsp-theme',active);
  if(persist)try{localStorage.setItem(key,active)}catch{}
  if(!picker)return;
  picker.querySelector('summary').setAttribute('aria-label','Site colors: '+labels[active]);
  picker.querySelectorAll('[data-site-color]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.siteColor===active)));
 };
 try{apply(localStorage.getItem(key))}catch{apply('navy')}
 const mount=()=>{
  picker=document.querySelector('.bsp-color-picker');
  if(!picker)return;
  const trigger=picker.querySelector('summary');
  picker.querySelectorAll('[data-site-color]').forEach(button=>button.addEventListener('click',()=>{
   apply(button.dataset.siteColor,true);picker.open=false;trigger.focus();
  }));
  picker.addEventListener('keydown',e=>{if(e.key==='Escape'&&picker.open){e.preventDefault();picker.open=false;trigger.focus();}});
  document.addEventListener('click',event=>{if(picker.open&&!picker.contains(event.target))picker.open=false;});
  apply(active);picker.hidden=false;
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)apply(event.newValue);});
})();
