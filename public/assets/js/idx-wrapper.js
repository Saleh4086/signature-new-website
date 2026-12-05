/* IDX ticker: use dated national indices from Blackstone's public site, never sample rates. */
(()=>{'use strict';
 const endpoint='https://blackstonesignatureproperty.com/api/rates';
 const ratePage='https://blackstonesignatureproperty.com/rates.html';
 const source='Mortgage News Daily Rate Index';
 function datedRate(date,value,now=Date.now()){
  if(typeof value!=='number'||!Number.isFinite(value)||value<1||value>20)return null;
  const match=String(date||'').match(/^(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4}))$/);
  if(!match)return null;
  const y=match[1]?+match[1]:(match[6].length===2?2000:0)+ +match[6];
  const m=+(match[2]||match[4]), d=+(match[3]||match[5]);
  const stamp=new Date(Date.UTC(y,m-1,d)), iso=stamp.toISOString().slice(0,10);
  if(stamp.getUTCMonth()!==m-1||stamp.getUTCDate()!==d||stamp.getUTCFullYear()!==y||
     iso>new Date(now).toISOString().slice(0,10)||now-stamp.getTime()>5*864e5)return null;
  return {value,iso,label:stamp.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})};
 }
 function idxRates(feed,now){
  if(!feed||feed.fallback||feed.source!==source)return [];
  return [
   {title:'30-yr fixed',id:'MND30',rate:datedRate(feed.updated,feed.rate30,now)},
   {title:'30-yr FHA',id:'MNDFHA30',rate:datedRate(feed.fhaUpdated,feed.fha30,now)}
  ].filter(row=>row.rate);
 }
 const ticker=document.querySelector('.bsp-chrome .tick[aria-label="Mortgage rate ticker"]')||document.querySelector('.tick[aria-label="Mortgage rate ticker"]');
 if(!ticker)return;
 const label=ticker.querySelector('.tick-lbl span'), track=ticker.querySelector('.tick-track');
 if(!label||!track)return;
 // Replace embedded October snapshots immediately; no unverified rate remains onscreen.
 label.textContent='Mortgage rates';
 const message=document.createElement('a');
 message.className='ti';message.href=ratePage;message.textContent='Checking the latest published rates…';
 const initial=document.createElement('div');initial.className='tick-set';initial.append(message);track.replaceChildren(initial);
 let content='Current rates unavailable · Sources & history';
 if(typeof fetch!=='function'){message.textContent=content;return;}
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6500);
 fetch(endpoint,{credentials:'omit',signal:abort.signal}).then(response=>{
  if(!response.ok)throw Error('rate source unavailable');
  return response.json();
 }).then(feed=>{
  const items=idxRates(feed);
  if(!items.length){message.textContent=content;return;}
  label.textContent='Daily rates';
  const rates=items.map(({title,id,rate})=>{
   const link=document.createElement('a');link.className='ti';link.href=ratePage+'#r-'+id;
   const name=document.createElement('span');name.className='tn';name.textContent=title;
   const value=document.createElement('b');value.textContent=rate.value.toFixed(2)+'%';
   const asof=document.createElement('time');asof.className='ts';asof.dateTime=rate.iso;asof.textContent=rate.label;
   asof.style.display='inline';
   link.setAttribute('aria-label',title+' '+value.textContent+' as of '+rate.iso+' · '+source+' · national index, not a loan quote');
   link.append(name,value,asof);return link;
  });
  const makeSet=copy=>{
   const div=document.createElement('div');div.className='tick-set';
   if(copy)div.setAttribute('aria-hidden','true');
   for(const rate of rates){const a=copy?rate.cloneNode(true):rate;if(copy)a.tabIndex=-1;div.append(a);}
   return div;
  };
  track.replaceChildren(makeSet(false),makeSet(true));
 }).catch(()=>{message.textContent=content;}).finally(()=>clearTimeout(timer));
})();

/* Header interactions only; leave IDX search and forms under IDX control. */
(()=>{'use strict';
 document.body.classList.toggle('bsp-native-map',location.pathname.includes('/idx/map/'));
 const menu=document.querySelector('.bsp-chrome .menu-btn');
 if(menu)menu.addEventListener('click',()=>{const on=document.body.classList.toggle('nav-open');menu.setAttribute('aria-expanded',String(on));});
 document.querySelectorAll('.bsp-chrome .nav a').forEach(link=>link.addEventListener('click',()=>{document.body.classList.remove('nav-open');if(menu)menu.setAttribute('aria-expanded','false');}));
 const fa=document.querySelector('.bsp-chrome .fa-btn');
 if(fa)fa.addEventListener('click',()=>{window.location.href='https://blackstonesignatureproperty.com/?lang=fa';});
})();

/* Embedded mode is activated only inside a frame on the main website. */
(()=>{'use strict';
 const parentOrigin='https://blackstonesignatureproperty.com';
 if(window.parent===window)return;
 let host;
 try{host=new URL(document.referrer).origin;}catch{return;}
 if(host!==parentOrigin)return;
 document.body.classList.add('bsp-idx-embedded');
 const notify=()=>window.parent.postMessage({type:'bsp-idx-ready',view:location.pathname.includes('/map/')?'map':'list'},parentOrigin);
 document.addEventListener('click',event=>{
   const link=event.target.closest&&event.target.closest('a[href]');if(!link)return;
   let url;try{url=new URL(link.href,location.href);}catch{return;}
   if(url.origin===location.origin)link.target='_self';
 },true);
 document.addEventListener('submit',event=>{if(event.target.tagName==='FORM')event.target.target='_self';},true);
 window.addEventListener('message',event=>{
   if(event.origin!==parentOrigin||event.source!==window.parent||!event.data)return;
   if(event.data.type==='bsp-idx-handshake'){notify();return;}
   if(event.data.type==='bsp-idx-view'&&['map','list'].includes(event.data.view)){
     const route=event.data.view==='map'?'/idx/map/mapsearch':'/idx/results/listings';
     location.assign(route+location.search);
   }
 });
 notify();
})();

/* Add presentation classes to native search actions; preserve provider links and events. */
(()=>{'use strict';
 const root=document.getElementById('blackstone-idx-content');if(!root)return;
 function styleActions(){
  root.querySelectorAll('h1,h2,h3,h4,h5,h6,div,span').forEach(element=>{
   if(element.children.length===0&&/^similar listings$/i.test(element.textContent.trim()))element.classList.add('bsp-similar-listings-heading');
  });
  root.querySelectorAll('a,button').forEach(element=>{
   const label=element.textContent.replace(/\s+/g,' ').trim().toLowerCase();
   const cleanLabel=label.replace(/[♥♡❤💙\uFE0F]/gu,'').trim();
   const wording={'add to favorites':'Save property','remove from favorites':'Remove from saved','print flyer':'Print brochure','send message':'Send inquiry','my account':'My account'};
   if(wording[cleanLabel]){
    const next=wording[cleanLabel];
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
    let text;while((text=walker.nextNode())){if(text.nodeValue.replace(/[♥♡❤💙\uFE0F]/gu,'').trim()){text.nodeValue=next+' ';break;}}
    element.setAttribute('aria-label',next);
    element.classList.add(cleanLabel==='send message'?'bsp-detail-submit':'bsp-detail-action');
   }

   if(/^(advanced search|listing id|address|map search)$/.test(label)){
    element.classList.add('bsp-search-tab');
    let active=false;
    try{active=new URL(element.href,location.href).pathname.replace(/\/$/,'').toLowerCase()===location.pathname.replace(/\/$/,'').toLowerCase();}catch{}
    element.classList.toggle('bsp-search-tab--active',active);
    if(active)element.setAttribute('aria-current','page');
   }
   if(/^(modify search|new search)$/.test(label))element.classList.add('bsp-primary-search-action');
   else if(/^(previous listing|next listing)$/.test(label))element.classList.add('bsp-secondary-search-action');
  });


  // Identify the native tab row by its four known actions, not provider class names.
  const tabs=Array.from(root.querySelectorAll('.bsp-search-tab'));
  if(tabs.length===4){
   let row=tabs[0].parentElement;
   while(row&&row!==root&&!tabs.every(tab=>row.contains(tab)))row=row.parentElement;
   if(row&&row!==root){
    row.classList.add('bsp-search-tabs');
    tabs.forEach(tab=>{let item=tab.parentElement;while(item&&item!==row){item.classList.add('bsp-search-tab-shell');['background','background-image','border','box-shadow'].forEach(property=>item.style.setProperty(property,property==='background'?'transparent':'none','important'));item=item.parentElement;}});
   }
  }

  root.querySelectorAll('label').forEach(label=>{
   let group=label.parentElement;
   if(group&&group!==root&&group.querySelectorAll('label').length===1&&group.querySelector('input,select,textarea'))group.classList.add('bsp-search-field-group');
  });
  root.querySelectorAll('input[type="submit"]').forEach(input=>{
   if(input.value&&input.value.trim().toLowerCase()==='send message'){input.value='Send inquiry';input.classList.add('bsp-detail-submit');}
  });
  root.querySelectorAll('form[id*="contact" i],form[id*="moreinfo" i]').forEach(form=>form.classList.add('bsp-details-inquiry'));
  root.querySelectorAll('a[href^="mailto:"]').forEach(link=>{
   if(!/gharibyar61@gmail\.com/i.test(link.getAttribute('href')||''))return;
   let block=link.parentElement;
   while(block&&block!==root){
    if(/917[- .]?5595|722[- .]?5144/.test(block.textContent)){block.classList.add('bsp-agent-contact');break;}
    block=block.parentElement;
   }
  });
 }
 styleActions();
 if(typeof MutationObserver==='function')new MutationObserver(styleActions).observe(root,{childList:true,subtree:true});
})();

/* Normalize ALL visible IDX phones 925-917-5595 → (925) 722-5144 (CRM number). */
(()=>{'use strict';
 const GOOD_DISPLAY='(925) 722-5144';
 const GOOD_TEL='+19257225144';
 const GOOD_DIGITS='9257225144';
 const BAD_DIGITS='9259175595';
 /* Match every common formatting of the bad number */
 const BAD_RE=/\(?\s*9\s*2\s*5\s*\)?\s*[-./\s]*\s*9\s*1\s*7\s*[-./\s]*\s*5\s*5\s*9\s*5/gi;
 const WELCOME_RE=/TEST\s*ONLY|Not you\?|Welcome,\s*.{0,100}Saved Search/i;
 let scheduled=false;

 function digits(s){return String(s||'').replace(/\D/g,'');}
 function isBadPhone(s){
  const d=digits(s);
  return d===BAD_DIGITS || d.endsWith(BAD_DIGITS) || d.includes(BAD_DIGITS);
 }
 function fixHref(el){
  const href=el.getAttribute('href')||'';
  if(!/^tel:/i.test(href)) return;
  if(isBadPhone(href)){
   el.setAttribute('href','tel:'+GOOD_TEL);
   const t=(el.textContent||'').trim();
   if(!t || isBadPhone(t) || /917/.test(t)) el.textContent=GOOD_DISPLAY;
  }
 }
 function fixTextNode(node){
  const v=node.nodeValue||'';
  if(!v || !/9\s*1\s*7|917/.test(v)) return;
  if(BAD_RE.test(v)){
   BAD_RE.lastIndex=0;
   node.nodeValue=v.replace(BAD_RE,GOOD_DISPLAY);
  }else{
   BAD_RE.lastIndex=0;
  }
 }
 function fixAttrs(el){
  for(const attr of ['title','aria-label','data-phone','data-agent-phone','value','placeholder','content']){
   if(!el.hasAttribute?.(attr)) continue;
   const v=el.getAttribute(attr);
   if(v && isBadPhone(v)){
    el.setAttribute(attr, attr.startsWith('data') || attr==='value' ? GOOD_TEL : GOOD_DISPLAY);
   }else if(v && BAD_RE.test(v)){
    BAD_RE.lastIndex=0;
    el.setAttribute(attr, v.replace(BAD_RE, GOOD_DISPLAY));
   }else{
    BAD_RE.lastIndex=0;
   }
 }
 }
 function scrubWelcome(el){
  if(el.nodeType!==1) return;
  if(el.classList?.contains('bsp-hide-lead-welcome')) return;
  const t=(el.textContent||'').replace(/\s+/g,' ').trim();
  if(!t || t.length>200) return;
  if(WELCOME_RE.test(t) || (/Welcome,/i.test(t) && /Not you/i.test(t))){
   el.classList.add('bsp-hide-lead-welcome');
   el.setAttribute('hidden','');
   el.style.setProperty('display','none','important');
  }
 }
 function walk(node){
  if(!node) return;
  if(node.nodeType===Node.TEXT_NODE){ fixTextNode(node); return; }
  if(node.nodeType!==Node.ELEMENT_NODE) return;
  const tag=(node.tagName||'').toLowerCase();
  if(tag==='script'||tag==='style'||tag==='noscript') return;
  if(node.matches?.('a[href^="tel:"],a[href^="TEL:"]')) fixHref(node);
  fixAttrs(node);
  scrubWelcome(node);
  const kids=node.childNodes;
  for(let i=0;i<kids.length;i++) walk(kids[i]);
 }
 function run(){
  walk(document.body||document.documentElement);
  /* Also force agent phone anchors IDX uses */
  document.querySelectorAll('a.IDX-contact__agentPhone, a[href*="917"], [class*="agentPhone" i], #IDX-contactPhone2').forEach(el=>{
   if(el.matches?.('a[href^="tel:"]')) fixHref(el);
   if(isBadPhone(el.textContent||'')) el.textContent=GOOD_DISPLAY;
   walk(el);
  });
 }
 function schedule(){
  if(scheduled) return;
  scheduled=true;
  requestAnimationFrame(()=>{ scheduled=false; try{run();}catch(e){} });
 }
 run();
 document.addEventListener('DOMContentLoaded', schedule);
 window.addEventListener('load', schedule);
 if(typeof MutationObserver==='function'){
  new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['href','title','aria-label','value']});
 }
 /* Late IDX ajax / map popups */
 setInterval(schedule, 1500);
})();

/* IDX signup → Brokerage OS via /api/leads (IDX vault still saves first). */
(()=>{'use strict';
 const LEAD_API='https://blackstonesignatureproperty.com/api/leads';
 const sent=new Set();
 let lastFields=null;

 function readSignupFields(form){
  if(!form) return null;
  const get=name=>{
   const el=form.querySelector('[name="'+name+'"]');
   return el ? String(el.value||'').trim() : '';
  };
  const first=get('firstName'), last=get('lastName');
  const name=[first,last].filter(Boolean).join(' ').trim();
  const email=get('email');
  const phone=get('phone');
  if(!email && !phone) return null;
  return {
   name: name || 'IDX Registrant',
   email,
   phone,
   firstName:first,
   lastName:last,
   listingID:get('listingID'),
   idxID:get('idxID'),
   leadCapturedPage:get('leadCapturedPage') || location.href
  };
 }

 function fingerprint(f){
  return [String(f.email||'').toLowerCase(), String(f.phone||'').replace(/\D/g,''), String(f.name||'').toLowerCase()].join('|');
 }

 function forwardToCrm(fields, meta){
  if(!fields) return;
  const fp=fingerprint(fields);
  if(!fp || fp==='||') return;
  try{
   const key='bsp-idx-lead:'+fp;
   if(sessionStorage.getItem(key)==='1') return;
   if(sent.has(fp)) return;
   sent.add(fp);
   sessionStorage.setItem(key,'1');
  }catch(_){ if(sent.has(fp)) return; sent.add(fp); }

  const listingBit=fields.listingID ? (' Listing '+fields.listingID) : '';
  const body={
   name: fields.name,
   email: fields.email || '',
   phone: fields.phone || '',
   lead_type: 'buyer',
   message: 'IDX Broker registration / sign-up.'+listingBit,
   page: location.pathname + location.search,
   source: 'idx-signup',
   consent_to_contact: true,
   city: '',
   property_address: '',
   motivation: meta || 'IDX sign-up popup'
  };
  // Fire-and-forget: never block or undo IDX's own usersignup.php success.
  fetch(LEAD_API,{
   method:'POST',
   mode:'cors',
   credentials:'omit',
   headers:{'Content-Type':'application/json','Accept':'application/json'},
   body:JSON.stringify(body)
  }).catch(()=>{});
 }

 function looksSuccessful(xhr, settings){
  const url=String((settings&&settings.url)||'');
  if(!/usersignup\.php/i.test(url)) return false;
  if(xhr && xhr.status && xhr.status>=400) return false;
  const raw=xhr && (xhr.responseText||xhr.response||'');
  if(!raw) return true; // treat 2xx empty as ok; IDX usually returns JSON
  try{
   const data=typeof raw==='string' ? JSON.parse(raw) : raw;
   if(data && typeof data==='object'){
    const st=String(data.status||data.result||data.message||'').toLowerCase();
    if(st.includes('fail')||st.includes('error')||data.success===false||data.ok===false) return false;
    if(data.status==='success'||data.success===true||data.ok===true||st.includes('success')||st.includes('thank')) return true;
    // Unknown JSON shape with 2xx — still forward (IDX already accepted the lead).
    return !data.error;
   }
  }catch(_){
   const t=String(raw).toLowerCase();
   if(/error|fail|invalid|already/.test(t) && !/success|thank|welcome/.test(t)) return false;
   if(/success|thank|welcome|registered|logged/.test(t)) return true;
  }
  return xhr && xhr.status>=200 && xhr.status<300;
 }

 function hookJquery(){
  const $=window.idx || window.jQuery || window.$;
  if(!$ || !$.fn) return false;
  $(document).on('submit','#IDX-signupForm',function(){
   lastFields=readSignupFields(this);
  });
  $(document).ajaxComplete(function(_ev, xhr, settings){
   if(!looksSuccessful(xhr, settings)) return;
   const form=document.getElementById('IDX-signupForm');
   const fields=readSignupFields(form) || lastFields;
   forwardToCrm(fields, 'idx ajaxComplete usersignup');
  });
  return true;
 }

 function hookFetch(){
  if(typeof window.fetch!=='function' || window.fetch.__bspIdxLead) return;
  const orig=window.fetch.bind(window);
  function wrapped(input, init){
   const url=typeof input==='string' ? input : (input && input.url) || '';
   const isSignup=/usersignup\.php/i.test(url);
   if(isSignup){
    const form=document.getElementById('IDX-signupForm');
    lastFields=readSignupFields(form) || lastFields;
   }
   return orig(input, init).then(res=>{
    if(isSignup && res && res.ok){
     try{
      const clone=res.clone();
      clone.text().then(text=>{
       const fake={status:res.status, responseText:text};
       if(looksSuccessful(fake,{url})) forwardToCrm(lastFields || readSignupFields(document.getElementById('IDX-signupForm')), 'idx fetch usersignup');
      }).catch(()=>{});
     }catch(_){}
    }
    return res;
   });
  }
  wrapped.__bspIdxLead=true;
  window.fetch=wrapped;
 }

 function hookXHR(){
  if(XMLHttpRequest.prototype.__bspIdxLead) return;
  const open=XMLHttpRequest.prototype.open;
  const send=XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open=function(method,url){
   this.__bspUrl=url;
   return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send=function(body){
   if(/usersignup\.php/i.test(String(this.__bspUrl||''))){
    lastFields=readSignupFields(document.getElementById('IDX-signupForm')) || lastFields;
    this.addEventListener('load',()=>{
     if(looksSuccessful(this,{url:this.__bspUrl})) forwardToCrm(lastFields, 'idx xhr usersignup');
    });
   }
   return send.apply(this, arguments);
  };
  XMLHttpRequest.prototype.__bspIdxLead=true;
 }

 function boot(){
  hookXHR();
  hookFetch();
  if(!hookJquery()){
   let n=0;
   const t=setInterval(()=>{ if(hookJquery()||++n>40) clearInterval(t); }, 250);
  }
 }
 boot();
 document.addEventListener('DOMContentLoaded', boot);
})();

/* Slim Blackstone mark + clickable phone beside the listing photo (detail and photo gallery). */
(()=>{'use strict';
 const HOME='https://blackstonesignatureproperty.com/';
 const LOGO='https://blackstonesignatureproperty.com/assets/logo-mark.png';
 const TEL='tel:+19257225144';
 const PHONE='(925) 722-5144';
 let scheduled=false;

 function brandBar(){
  const el=document.createElement('div');
  el.className='bsp-photo-brand';
  el.setAttribute('role','group');
  el.setAttribute('aria-label','Blackstone Signature Properties');
  el.innerHTML=
   '<a class="bsp-photo-brand__home" href="'+HOME+'">'+
    '<img src="'+LOGO+'" alt="" width="32" height="36">'+
    '<span><b>BLACKSTONE</b><small>Signature Properties</small></span>'+
   '</a>'+
   '<a class="bsp-photo-brand__phone" href="'+TEL+'">'+
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.6 3.8c.4-.4 1-.5 1.5-.3l2.2.9c.5.2.9.7.9 1.3l-.2 2.4c0 .5-.3 1-.8 1.2l-1.3.6a12.6 12.6 0 0 0 5.8 5.8l.6-1.3c.2-.5.7-.8 1.2-.8l2.4-.2c.6 0 1.1.4 1.3.9l.9 2.2c.2.5.1 1.1-.3 1.5l-1.5 1.5c-.4.4-1 .6-1.6.5C10.4 19.2 4.8 13.6 4.1 6.9c-.1-.6.1-1.2.5-1.6l2-1.5z"/></svg>'+
    '<span>'+PHONE+'</span>'+
   '</a>';
  return el;
 }

 function slot(){
  if(/\/idx\/details\//.test(location.pathname)){
   const photo=document.getElementById('IDX-primaryPhoto');
   if(photo) return {node:photo, position:'afterend'};
  }
  if(/\/idx\/photogallery\//.test(location.pathname)){
   const header=document.getElementById('IDX-photoGalleryHeader');
   if(header) return {node:header, position:'afterend'};
   const gallery=document.getElementById('IDX-photoGallery');
   if(gallery) return {node:gallery, position:'afterbegin'};
  }
  return null;
 }

 function place(){
  const target=slot();
  const current=document.querySelector('#blackstone-idx-content .bsp-photo-brand, .bsp-photo-brand');
  if(!target){
   if(current && current.parentElement) current.remove();
   return;
  }
  const placed=target.position==='afterend'
   ? target.node.nextElementSibling===current
   : target.node.firstElementChild===current;
  if(current && placed) return;
  const el=current||brandBar();
  target.node.insertAdjacentElement(target.position, el);
 }

 function schedule(){
  if(scheduled) return;
  scheduled=true;
  requestAnimationFrame(()=>{scheduled=false; try{place();}catch(e){}});
 }
 schedule();
 document.addEventListener('DOMContentLoaded', schedule);
 window.addEventListener('load', schedule);
 const root=document.getElementById('blackstone-idx-content')||document.body;
 if(root && typeof MutationObserver==='function'){
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
 }
})();

/* Map search: photo card on a single pin, phone map fitted under our header.
   Clusters stay on IDX (zoom, and spiderfy at max zoom). If listing data or Leaflet
   is missing, the original pin click is left alone. */
(()=>{'use strict';
 if(window.__bspMapPins) return;
 window.__bspMapPins=true;
 const PHONE='(max-width:820px)';
 const LISTING_KEYS=['CurrentListings','ActiveListings','FeaturedListings','SupplementalListings','SoldPendingListings','FeaturedSoldPendingListings','InitialListings'];
 let leafletMap=null;
 let probing=false;
 let queued=false;
 let opening=false;

 function isMapPage(){return /\/idx\/map\//.test(location.pathname);}
 function phone(){
  if(window.matchMedia) return window.matchMedia(PHONE).matches;
  return window.innerWidth<=820;
 }
 function point(x,y){
  const L=window.L;
  return L&&L.point?L.point(x,y):[x,y];
 }

 function listingStore(){
  try{
   const root=document.getElementById('IDX-searchPageWrapper');
   const app=root&&root.__vue_app__;
   const pinia=app&&app.config&&app.config.globalProperties&&app.config.globalProperties.$pinia;
   return pinia&&pinia._s&&pinia._s.get&&pinia._s.get('listing');
  }catch(e){return null;}
 }
 function findInStore(idxID,listingID){
  const store=listingStore();
  if(!store) return null;
  const id=String(listingID), idx=String(idxID||'');
  for(const key of LISTING_KEYS){
   const rows=store[key];
   if(!Array.isArray(rows)) continue;
   const hit=rows.find(row=>row&&String(row.listingID)===id&&(!idx||String(row.idxID)===idx));
   if(hit) return hit;
  }
  return null;
 }
 function textOf(card,sel){
  const node=card.querySelector(sel);
  return node?node.textContent.replace(/\s+/g,' ').trim():'';
 }
 function findInDom(idxID,listingID){
  const id=String(listingID), idx=String(idxID||'');
  const links=document.querySelectorAll('a[href*="/idx/details/"]');
  for(const link of links){
   const href=link.href||'';
   let parts;
   try{parts=new URL(href,location.href).pathname.split('/').filter(Boolean);}catch{continue;}
   if(parts[0]!=='idx'||parts[1]!=='details'||parts[2]!=='listing'||parts[4]!==id) continue;
   if(idx&&parts[3]!==idx) continue;
   const card=link.closest('.listing-card__parent, .listing-card__wrap, article');
   if(!card) continue;
   const img=card.querySelector('img.listing-card__image');
   return {
    listingPrice:textOf(card,'.listing-card__listing-price')||textOf(card,'.listing-card__price'),
    address:textOf(card,'.listing-card__address'),
    bedrooms:textOf(card,'.listing-card__bedrooms'),
    totalBaths:textOf(card,'.listing-card__total-baths'),
    sqFt:textOf(card,'.listing-card__sqft'),
    acres:textOf(card,'.listing-card__acres'),
    primaryPhoto:img&&(img.currentSrc||img.src)||'',
    detailsURL:href,
    propStatus:textOf(card,'.listing-card__prop-status'),
    displayAddress:'y',
    listingID:id,
    idxID:idx
   };
  }
  return null;
 }
 function safeHttp(raw,idxOnly){
  try{
   const url=new URL(String(raw||''),location.href);
   if(url.protocol!=='https:'&&url.protocol!=='http:') return '';
   if(idxOnly){
    const host=url.hostname;
    if(host!==location.hostname&&host!=='idxbroker.com'&&!/\.idxbroker\.com$/i.test(host)) return '';
   }
   return url.href;
  }catch(e){return '';}
 }
 function photoFromImage(image){
  if(!image) return '';
  if(typeof image==='string') return safeHttp(image);
  if(typeof image!=='object') return '';
  const direct=safeHttp(image.url);
  if(direct) return direct;
  const first=image[1]||image['1'];
  const nested=first&&(first.url||(first.urls&&first.urls.hires&&first.urls.hires.url));
  return safeHttp(nested);
 }
 function photoOf(row){
  if(!row) return '';
  return safeHttp(row.primaryPhoto)||photoFromImage(row.photo)||photoFromImage(row.image);
 }
 function leadingNum(value){
  if(typeof value==='number') return Number.isFinite(value)?value:0;
  const match=String(value||'').replace(/,/g,'').match(/-?\d+(\.\d+)?/);
  return match?Number(match[0]):0;
 }
 function money(row){
  const labeled=row&&row.listingPrice!=null?String(row.listingPrice).trim():'';
  if(labeled&&/\$/.test(labeled)) return labeled;
  const amount=leadingNum(labeled||(row&&row.price));
  if(amount>0) return amount.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
  return '';
 }
 function metaLine(row){
  const parts=[];
  const beds=leadingNum(row.bedrooms!=null?row.bedrooms:row.beds);
  const baths=leadingNum(row.totalBaths!=null?row.totalBaths:row.baths);
  if(beds>0) parts.push((Number.isInteger(beds)?String(beds):String(beds))+' bd');
  if(baths>0) parts.push((Number.isInteger(baths)?String(baths):String(Math.round(baths*10)/10))+' ba');
  const sq=leadingNum(row.sqFt!=null?row.sqFt:row.sqft);
  if(sq>0) parts.push(sq.toLocaleString('en-US')+' sqft');
  if(!parts.length&&row.acres){
   const raw=String(row.acres).trim();
   if(leadingNum(raw)>0) parts.push(/acre/i.test(raw)?raw:raw+' acres');
  }
  return parts.join(' | ');
 }
 function addressFromUrl(url){
  try{
   const slug=decodeURIComponent(new URL(url,location.href).pathname.split('/').filter(Boolean).pop()||'');
   if(!/\d{5}$/.test(slug)||slug.length<8) return [];
   let text=slug.replace(/-/g,' ');
   text=text.replace(/\b([a-z])/g,ch=>ch.toUpperCase());
   text=text.replace(/\s([A-Za-z]{2})\s(\d{5})$/,(all,st,zip)=>', '+st.toUpperCase()+' '+zip);
   return [text];
  }catch(e){return [];}
 }
 function streetIsHidden(row){
  return /^(?:n|no|false|0|hidden|withheld)$/i.test(String(row.displayAddress??'').trim());
 }
 function directionsFor(row,lines,detailUrl){
  if(streetIsHidden(row)) return '';
  const street=String(lines[0]||'').replace(/\s+/g,' ').trim();
  // Offer driving directions only for a street actually displayed to the visitor.
  if(!/^\d{1,7}[A-Za-z]?\s+[A-Za-z0-9]/.test(street)||
     /\b(?:address (?:not|upon)|undisclosed|unavailable|withheld|approximate location)\b/i.test(street)) return '';
  let destination=lines.join(', ').replace(/\s+/g,' ').trim();
  if(lines.length===1&&row.cityName&&/^(?:CA|California)$/i.test(String(row.stateAbrv||row.state||'').trim())&&/^\d{5}(?:-\d{4})?$/.test(String(row.zipcode||''))&&!/\b(?:CA|California)\s+\d{5}(?:-\d{4})?$/i.test(destination)){
   destination+=[', ',row.cityName,', CA ',row.zipcode].join('');
  }
  if(!/\b(?:CA|California)\s+\d{5}(?:-\d{4})?\s*$/i.test(destination)){
   // Partial public cards can get city/ZIP from their own matching public detail slug.
   // Never use the slug to supply an undisplayed street or replace a different address.
   const slug=addressFromUrl(detailUrl)[0]||'';
   const normal=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
   if(/\bCA\s+\d{5}$/i.test(slug)&&normal(slug).startsWith(normal(street)+' '))destination=slug;
   else if(!row.cityName||!/\b(?:CA|California)(?:\s|$)/i.test(destination))return '';
  }
  if(destination.length>245)return '';
  return 'https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination,travelmode:'driving',dir_action:'navigate'});
 }
 function addressLines(row){
  const hideStreet=streetIsHidden(row);
  const region=[row.cityName,[row.stateAbrv||row.state,row.zipcode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  if(hideStreet) return region?[region]:[];
  const street=String(row.address||[row.streetNumber,row.streetName].filter(Boolean).join(' ')).trim();
  if(street&&row.cityName&&street.toLowerCase().includes(String(row.cityName).toLowerCase())) return [street];
  return [street,region].filter(Boolean);
 }
 function detailVisitAddress(street,regionParts){
  // The public detail header supplies city, state and ZIP even on short listing URLs.
  const parts=regionParts.slice(0,3).map(part=>String(part||'').replace(/\s+/g,' ').trim());
  const [city,state,zip]=parts;
  if(!city||!/^[\p{L}][\p{L}\p{M} .’'-]{0,79}$/u.test(city)||
     !/^(?:CA|California)$/i.test(state||'')||!/^\d{5}(?:-\d{4})?$/.test(zip||''))return '';
  return directionsFor({},[street,city+', CA '+zip],'');
 }
 function listingFrom(props){
  const stored=findInStore(props.idxID,props.listingID)||findInDom(props.idxID,props.listingID);
  const row=stored||{
   listingPrice:props.price,
   price:props.price,
   photo:props.photo,
   bedrooms:props.beds,
   totalBaths:props.baths,
   sqFt:props.sqft,
   detailsURL:props.detailsURL,
   propStatus:props.propertyStatus,
   displayAddress:'y',
   listingID:props.listingID,
   idxID:props.idxID
  };
  const lines=addressLines(row);
  const data={
   price:money(row),
   meta:metaLine(row),
   lines,
   photo:photoOf(row),
   url:safeHttp(row.detailsURL,true),
   status:String(row.propStatus||'').replace(/\s+/g,' ').trim().slice(0,24),
   id:String(props.listingID||'')
  };
  data.directions=directionsFor(row,lines,data.url);
  if(!data.lines.length&&data.url&&!streetIsHidden(row)) data.lines=addressFromUrl(data.url);
  if(!data.price&&!data.lines.length&&!data.photo&&!data.url) return null;
  return data;
 }

 function el(tag,className){
  const node=document.createElement(tag);
  if(className) node.className=className;
  return node;
 }
 const TOUR_LIMIT=5, SAVED_LIMIT=8;
 const TOUR_KEY='bsp-main-map-tour-v1';
 const PREVIEW_ORIGIN='https://facebook.blackstonesignatureproperties.com';
 const PREVIEW_URL=PREVIEW_ORIGIN+'/maps/blackstone-route-preview';
 function visitAddress(value){
  if(typeof value!=='string'||!/^\d{1,7}[A-Za-z]?\s+[A-Za-z0-9]/.test(value)||/[\u0000-\u001f\u007f|]/.test(value)||value.length>245)return '';
  return /\b(?:CA|California)(?:\s|$)/i.test(value)?value:'';
 }
 function visitLink(value){
  try{
   const u=new URL(value);
   return u.protocol==='https:'&&u.hostname==='blackstonesignatureproperty.idxbroker.com'&&
    /^\/idx\/details\/listing\/[\w-]+\/[\w-]+(?:\/|$)/.test(u.pathname)?u.origin+u.pathname:'';
  }catch{return '';}
 }
 function restoreVisits(raw){
  try{
   const list=JSON.parse(raw||'[]'), result=[];
   if(!Array.isArray(list))return result;
   for(const row of list.slice(0,32)){
    const url=visitLink(row?.url), address=visitAddress(row?.address);
    if(!url||!address||result.some(item=>item.url===url))continue;
    const stop=row.stop===true&&result.filter(item=>item.stop).length<TOUR_LIMIT;
    result.push({url,address,stop});
    if(result.length===SAVED_LIMIT)break;
   }
   return result;
  }catch{return [];}
 }
 function addVisit(list,home,stop){
  const url=visitLink(home.url), address=visitAddress(home.address);
  if(!url||!address)return {message:'This listing has no public driving address.'};
  const saved=list.find(item=>item.url===url);
  if(saved&&(!stop||saved.stop))return {ok:true,message:stop?'Already on your tour.':'Already in Saved Homes.'};
  if(stop&&list.filter(item=>item.stop).length>=TOUR_LIMIT)return {message:'Tour full. Remove a stop to add another.'};
  if(!saved&&list.length>=SAVED_LIMIT)return {message:'Saved Homes is full. Remove a home to add another.'};
  return {ok:true,list:[...list.filter(item=>item.url!==url),{url,address,stop}],message:stop?'Added to your tour.':'Saved. Tap Map this home for the route.'};
 }
 function tourGoogle(addresses){
  if(!addresses.length)return '';
  const params=new URLSearchParams({api:'1',destination:addresses.at(-1),travelmode:'driving',dir_action:'navigate'});
  if(addresses.length>1)params.set('origin',addresses[0]);
  if(addresses.length>2)params.set('waypoints',addresses.slice(1,-1).join('|'));
  return 'https://www.google.com/maps/dir/?'+params;
 }
 let visits=[];
 try{visits=restoreVisits(sessionStorage.getItem(TOUR_KEY));}catch{}
 let visitPanel,visitContent,visitTrigger,visitView='saved',selectedVisit='',visitReturn,visitStatus='';
 let clearPreview=()=>{};
 function persistVisits(list){
  visits=list;
  try{sessionStorage.setItem(TOUR_KEY,JSON.stringify(list));}catch{}
  if(visitTrigger)visitTrigger.textContent='Saved Homes ('+list.length+') · Tour ('+list.filter(x=>x.stop).length+')';
 }
 function tourButton(label,onClick){
  const b=el('button','bsp-visit-button');
  b.type='button';b.textContent=label;b.addEventListener('click',onClick);
  return b;
 }
 function tourAnchor(label,href){
  const a=el('a','bsp-visit-button');a.textContent=label;a.href=href;
  a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 function textNode(tag,label,cls){
  const node=el(tag,cls);node.textContent=label;return node;
 }
 function mountVisits(){
  if(visitTrigger?.isConnected||!document.querySelector('#IDX-searchPageWrapper'))return;
  const map=document.querySelector('#IDX-searchPageWrapper');
  const bar=el('div','bsp-visit-bar');
  visitTrigger=tourButton('',()=>openVisits('saved',visitTrigger));
  bar.append(visitTrigger,textNode('span','Tap a price pin to save a home or add it to a driving tour.'));
  map.before(bar);
  persistVisits(visits);
 }
 function openVisits(view,trigger,id){
  if(!visitPanel){
   visitPanel=el('dialog','bsp-visit-modal');
   visitPanel.setAttribute('aria-label','Saved homes and property tour');
   visitContent=el('div','bsp-visit-content');
   const head=el('header','bsp-visit-head');
   head.append(textNode('strong','Plan your property visits'),tourButton('Close',()=>visitPanel.close()));
   visitPanel.append(head,visitContent);document.body.append(visitPanel);
   visitPanel.addEventListener('close',()=>{
    clearPreview();visitContent.replaceChildren();
    if(visitReturn?.isConnected)visitReturn.focus({preventScroll:true});
    else visitTrigger?.focus({preventScroll:true});
   });
  }
  visitReturn=trigger;visitView=view;selectedVisit=id||'';visitStatus='';
  renderVisits();
  if(!visitPanel.open)visitPanel.showModal();
 }
 function setVisitList(list,message,focus){
  persistVisits(list);visitStatus=message;renderVisits(focus);
 }
 function renderVisits(focus){
  clearPreview();
  visitContent.replaceChildren();
  const nav=el('div','bsp-visit-actions');
  for(const [key,label] of [['saved','Saved Homes'],['tour','Tour']]){
   const btn=tourButton(label,()=>{visitView=key;visitStatus='';renderVisits(true);});
   btn.setAttribute('aria-pressed',String(visitView===key));nav.append(btn);
  }
  visitContent.append(nav);
  const title=textNode('h2',visitView==='saved'?'Saved Homes':visitView==='tour'?'Your driving tour':'Map this home');
  title.tabIndex=-1; visitContent.append(title);
  if(visitStatus){const p=textNode('p',visitStatus);p.setAttribute('role','status');visitContent.append(p);}
  const stops=visits.filter(x=>x.stop);
  if(visitView==='single'){
   const home=typeof selectedVisit==='string'?visits.find(x=>x.url===selectedVisit):selectedVisit;
   if(home){visitContent.append(textNode('p',home.address));drawRoute([home.address]);}
  }else{
   const rows=visitView==='tour'?stops:visits;
   visitContent.append(textNode('p',visitView==='saved'?'Your saved homes stay in this browser tab.':'Stops are visited in the order shown. Adding a stop does not book a showing.'));
   if(!rows.length)visitContent.append(textNode('p',visitView==='saved'?'No homes saved yet. Tap a price pin and choose Save home.':'No stops yet. Tap a price pin and choose Add to tour.'));
   else{
    const list=el(visitView==='tour'?'ol':'ul','bsp-visit-list');
    rows.forEach((row,i)=>{
     const item=el('li'), actions=el('div','bsp-visit-actions');
     item.append(textNode('strong',row.address));
     if(visitView==='saved'){
      actions.append(tourAnchor('View listing',row.url),
       tourButton('Map this home',()=>{visitView='single';selectedVisit=row.url;renderVisits(true);}),
       tourButton(row.stop?'View tour':'Add to tour',()=>{
        if(row.stop){visitView='tour';visitStatus='';renderVisits(true);return;}
        const result=addVisit(visits,row,true);
        setVisitList(result.list||visits,result.message,true);
       }),
       tourButton('Remove home',()=>setVisitList(visits.filter(x=>x.url!==row.url),'Removed home.',true)));
     }else{
      for(const [label,delta] of [['Earlier',-1],['Later',1]]){
       const btn=tourButton(label,()=>{
        const next=[...visits], a=next.indexOf(row), b=next.indexOf(stops[i+delta]);
        if(b<0)return;
        [next[a],next[b]]=[next[b],next[a]];
        setVisitList(next,'Moved '+row.address+' '+label.toLowerCase()+'.',true);
       });
       btn.disabled=!stops[i+delta];btn.setAttribute('aria-label',label+': '+row.address);actions.append(btn);
      }
      actions.append(tourButton('Remove stop',()=>setVisitList(visits.map(x=>x===row?{...x,stop:false}:x),'Removed tour stop. The home is still saved.',true)));
     }
     item.append(actions);list.append(item);
    });
    visitContent.append(list);
    if(visitView==='tour')drawRoute(stops.map(x=>x.address));
   }
  }
  if(focus)title.focus();
 }
 function drawRoute(addresses){
  const multiple=addresses.length>1;
  const box=el('section','bsp-visit-route');
  box.append(textNode('h3',multiple?'Map my tour':'Driving directions'));
  const links=el('div','bsp-visit-actions');
  links.append(tourAnchor(multiple?'Directions to first stop':'Navigate in Google Maps',tourGoogle([addresses[0]])));
  if(multiple)links.append(tourAnchor('Navigate between stops',tourGoogle(addresses)));
  box.append(links,textNode('p','For voice directions, open Google Maps and tap Start.'));
  const form=el('form','bsp-visit-form'), label=el('label'), origin=el('input');
  origin.type='text';origin.maxLength=180;origin.required=!multiple;
  origin.placeholder=multiple?'Leave blank to start at stop 1':'For example: Walnut Creek BART';
  label.append(document.createTextNode('Starting address or landmark'+(multiple?' (optional)':'')),origin);
  const submit=el('button','bsp-visit-button');submit.type='submit';submit.textContent='Preview driving route on this site';
  const output=el('div','bsp-visit-output');
  form.append(label,textNode('p',multiple?'Leave blank for a home-to-home route. The route preview shares entered addresses with Google.':'The route preview shares entered addresses with Google. The site does not use your device location.'),submit,output);
  form.addEventListener('submit',event=>{
   event.preventDefault();clearPreview();output.replaceChildren();
   const start=origin.value.trim();
   if(!start&&!multiple)return;
   if(/[\u0000-\u001f\u007f|]/.test(start)){output.append(textNode('p','Enter a starting address without special separators.'));return;}
   const frame=el('iframe','bsp-visit-preview');
   frame.title='Driving route preview on Blackstone';
   frame.referrerPolicy='strict-origin-when-cross-origin';
   const status=textNode('p','Loading route preview…');
   status.setAttribute('role','status');
   const ready=event=>{
    if(event.source!==frame.contentWindow||event.origin!==PREVIEW_ORIGIN||event.data?.type!=='bsp-route-ready')return;
    clearTimeout(timeout);window.removeEventListener('message',ready);status.remove();
    frame.contentWindow.postMessage({type:'bsp-route-preview',origin:start||addresses[0],stops:start?addresses:addresses.slice(1)},PREVIEW_ORIGIN);
   };
   window.addEventListener('message',ready);
   const timeout=setTimeout(()=>{
    window.removeEventListener('message',ready);frame.remove();
    status.textContent='Route preview unavailable. Use the Google Maps directions above.';
   },11000);
   clearPreview=()=>{clearTimeout(timeout);window.removeEventListener('message',ready);output.replaceChildren();clearPreview=()=>{};};
   frame.src=PREVIEW_URL;output.append(status,frame);
  });
  origin.addEventListener('input',()=>clearPreview());
  box.append(form);visitContent.append(box);
 }
 function mountDetailVisits(){
  const head=document.getElementById('IDX-detailsHeaderActions');
  const street=document.getElementById('IDX-detailsAddressStreet')?.textContent?.replace(/\s+/g,' ').trim();
  const region=document.getElementById('IDX-detailsAddressRegion');
  if(!head||!street||!region||head.querySelector('.bsp-visit-detail'))return;
  const current=visitLink(location.href);
  if(!current)return;
  const listingPath=new URL(current).pathname.split('/').slice(0,6).join('/');
  const canonical=visitLink(document.querySelector('link[rel="canonical"]')?.href);
  const url=canonical&&new URL(canonical).pathname.startsWith(listingPath+'/')?canonical:current;
  const regionParts=Array.from(region.children).slice(0,3).map(part=>part.textContent);
  let directions=detailVisitAddress(street,regionParts);
  if(!directions&&regionParts.length<3){
   // Preserve the legacy template path only when its public region confirms the ZIP.
   const fallback=directionsFor({},[street],url);
   const zip=fallback&&new URL(fallback).searchParams.get('destination')?.match(/\b(\d{5})(?:-\d{4})?$/)?.[1];
   if(zip&&new RegExp('\\b'+zip+'\\b').test(region.textContent||''))directions=fallback;
  }
  if(!directions)return;
  const address=visitAddress(new URL(directions).searchParams.get('destination'));
  if(!address)return;
  const home={url,address}, actions=el('div','bsp-visit-actions bsp-visit-detail');
  const status=textNode('p','','bsp-visit-detail-status');status.setAttribute('role','status');
  const map=tourButton('Map this home',()=>openVisits('single',map,home));
  const tour=tourButton('',()=>{
   const result=addVisit(visits,home,true);
   if(result.list)persistVisits(result.list);
   if(result.ok){tour.textContent='View tour';openVisits('tour',tour);}
   else status.textContent=result.message;
  });
  tour.textContent=visits.some(item=>item.url===url&&item.stop)?'View tour':'Add to tour';
  const saved=tourButton('Saved Homes / Tour',()=>openVisits('saved',saved));
  actions.append(tourAnchor('Directions',directions),map,tour,saved,status);
  head.append(actions);
 }
 function visitPinActions(data,body){
  if(!data.directions)return;
  let address='';
  try{address=new URL(data.directions).searchParams.get('destination');}catch{}
  const home={url:visitLink(data.url),address:visitAddress(address)};
  if(!home.url||!home.address)return;
  const row=el('div','bsp-visit-pin-actions'), status=textNode('span','','bsp-visit-pin-status');
  status.setAttribute('role','status');
  for(const stop of [false,true]){
   const isAdded=()=>visits.some(x=>x.url===home.url&&(!stop||x.stop));
   const label=()=>isAdded()?(stop?'View tour':'Map this home'):(stop?'Add to tour':'Save home');
   const b=tourButton(label(),()=>{
    if(isAdded()){openVisits(stop?'tour':'single',b,home.url);return;}
    const result=addVisit(visits,home,stop);
    if(result.list)persistVisits(result.list);
    status.textContent=result.message;
    row.querySelectorAll('button').forEach(button=>button.__bspUpdate());
   });
   b.__bspUpdate=()=>{b.textContent=label();};
   row.append(b);
  }
  row.append(status);body.append(row);
 }

 function cardElement(data){
  const card=el('article','bsp-pin-card');
  card.dataset.listingId=data.id;
  const media=el('div','bsp-pin-card__media');
  const photo=el('a','bsp-pin-card__photo');
  if(data.url) photo.href=data.url;
  else photo.removeAttribute('href');
  if(data.photo){
   const img=document.createElement('img');
   img.alt=data.lines[0]?data.lines[0]+' photo':'Listing photo';
   img.draggable=false;
   img.src=data.photo;
   img.addEventListener('error',()=>{
    img.remove();
    photo.classList.add('is-empty');
    photo.appendChild(document.createTextNode('No photo'));
   });
   photo.appendChild(img);
  }else{
   photo.classList.add('is-empty');
   photo.appendChild(document.createTextNode('No photo'));
  }
  media.appendChild(photo);
  if(data.status){
   const status=el('span','bsp-pin-card__status');
   status.textContent=data.status;
   media.appendChild(status);
  }
  card.appendChild(media);
  const body=el('div','bsp-pin-card__body');
  if(data.price){
   const price=el('p','bsp-pin-card__price');
   price.textContent=data.price;
   body.appendChild(price);
  }
  if(data.meta){
   const meta=el('p','bsp-pin-card__meta');
   meta.textContent=data.meta;
   body.appendChild(meta);
  }
  if(data.lines.length){
   const address=el(data.url?'a':'p','bsp-pin-card__address');
   if(data.url) address.href=data.url;
   data.lines.forEach((line,index)=>{
    if(index) address.appendChild(document.createElement('br'));
    address.appendChild(document.createTextNode(line));
   });
   body.appendChild(address);
  }
  if(data.url||data.directions){
   const actions=el('div','bsp-pin-card__actions');
   if(data.url){
    const cta=el('a','bsp-pin-card__cta');
    cta.href=data.url;
    cta.textContent='View listing';
    actions.appendChild(cta);
   }
   if(data.directions){
    const directions=el('a','bsp-pin-card__cta bsp-pin-card__directions');
    directions.href=data.directions;
    directions.target='_blank';
    directions.rel='noopener noreferrer';
    directions.textContent='Directions';
    directions.setAttribute('aria-label','Get driving directions in Google Maps');
    actions.appendChild(directions);
   }
   body.appendChild(actions);
  }
  visitPinActions(data,body);
  card.appendChild(body);
  return card;
 }

 function controlPads(map){
  const mapEl=map.getContainer&&map.getContainer();
  const box=mapEl&&mapEl.getBoundingClientRect();
  let left=12, right=12;
  if(!box) return {left,right};
  mapEl.querySelectorAll('.leaflet-control').forEach(el=>{
   if(el.classList.contains('leaflet-control-attribution')) return;
   const b=el.getBoundingClientRect();
   if(b.width<8||b.height<8) return;
   if((b.left+b.right)/2<box.left+box.width/2) left=Math.max(left,Math.ceil(b.right-box.left+12));
   else right=Math.max(right,Math.ceil(box.right-b.left+12));
  });
  return {left,right};
 }
 function nudge(map,popup){
  const mapEl=map.getContainer&&map.getContainer();
  const popEl=popup.getElement&&popup.getElement();
  if(!mapEl||!popEl||!map.panBy) return;
  const mapBox=mapEl.getBoundingClientRect();
  if(popEl.getBoundingClientRect().height>mapBox.height-12) popEl.classList.add('bsp-pin-popup--compact');
  const box=popEl.getBoundingClientRect();
  const pad=8;
  let dx=0, dy=0;
  if(box.left<mapBox.left+pad) dx=box.left-(mapBox.left+pad);
  else if(box.right>mapBox.right-pad) dx=box.right-(mapBox.right-pad);
  if(box.top<mapBox.top+pad) dy=box.top-(mapBox.top+pad);
  else if(box.bottom>mapBox.bottom-pad) dy=box.bottom-(mapBox.bottom-pad);
  mapEl.querySelectorAll('.leaflet-control').forEach(el=>{
   if(el.classList.contains('leaflet-control-attribution')) return;
   const c=el.getBoundingClientRect();
   if(c.width<8||c.height<8) return;
   const hits=!(box.right<c.left||box.left>c.right||box.bottom<c.top||box.top>c.bottom);
   if(!hits) return;
   if((c.left+c.right)/2<mapBox.left+mapBox.width/2) dx=Math.min(dx, box.left-(c.right+10));
   else dx=Math.max(dx, box.right-(c.left-10));
  });
  if(dx||dy) map.panBy([dx,dy],{animate:false});
  const shown=popEl.getBoundingClientRect();
  let sy=0;
  if(shown.top<pad) sy=shown.top-pad;
  else if(shown.bottom>window.innerHeight-pad) sy=shown.bottom-(window.innerHeight-pad);
  if(Math.abs(sy)>2) window.scrollBy(0,sy);
 }
 function openCard(marker){
  if(opening) return false;
  const L=window.L;
  const props=marker.feature&&marker.feature.properties;
  if(!L||!L.popup||!props||!props.listingID) return false;
  if(typeof marker.getChildCount==='function') return false;
  if(marker._icon&&marker._icon.classList&&marker._icon.classList.contains('marker-cluster')) return false;
  const map=marker._map||leafletMap;
  if(!map||typeof marker.getLatLng!=='function') return false;
  const data=listingFrom(props);
  if(!data) return false;
  opening=true;
  const size=map.getSize?map.getSize():{x:360,y:400};
  const pads=controlPads(map);
  const maxWidth=Math.max(188,Math.min(248,size.x-pads.left-pads.right-8));
  const popup=L.popup({
   className:'bsp-pin-popup',
   autoPan:true,
   keepInView:false,
   autoPanPaddingTopLeft:point(pads.left,12),
   autoPanPaddingBottomRight:point(pads.right,12),
   maxWidth,
   minWidth:maxWidth,
   closeButton:true,
   autoClose:true,
   closeOnEscapeKey:true,
   closeOnClick:true,
   offset:point(0,-30)
  });
  const node=cardElement(data);
  node.style.width=Math.round(maxWidth)+'px';
  popup.setLatLng(marker.getLatLng()).setContent(node);
  try{
   popup.openOn(map);
  }finally{
   opening=false;
  }
  requestAnimationFrame(()=>nudge(map,popup));
  setTimeout(()=>nudge(map,popup),350);
  return true;
 }

 function hookLeaflet(){
  const L=window.L;
  if(!L||!L.Evented||!L.Map||!L.Evented.prototype||!L.Map.prototype) return false;
  if(!L.Evented.prototype.fire.__bsp){
   const origFire=L.Evented.prototype.fire;
   function fire(type){
    try{
     if(type==='click'&&this&&this.feature&&this.feature.properties&&this.feature.properties.listingID){
      if(openCard(this)) return this;
     }
    }catch(e){}
    return origFire.apply(this,arguments);
   }
   fire.__bsp=true;
   L.Evented.prototype.fire=fire;
  }
  if(!L.Map.prototype.invalidateSize.__bsp){
   const origSize=L.Map.prototype.invalidateSize;
   function invalidateSize(){
    leafletMap=this;
    return origSize.apply(this,arguments);
   }
   invalidateSize.__bsp=true;
   L.Map.prototype.invalidateSize=invalidateSize;
  }
  return true;
 }
 function invalidateMap(){
  if(leafletMap&&typeof leafletMap.invalidateSize==='function'){
   try{leafletMap.invalidateSize({animate:false,pan:false});}catch(e){}
   return;
  }
  if(probing) return;
  probing=true;
  try{window.dispatchEvent(new Event('resize'));}catch(e){}
  probing=false;
 }
 function navCovered(){
  const root=document.getElementById('blackstone-idx-content')||document;
  const labels=new Set();
  root.querySelectorAll('a,button').forEach(node=>{
   const label=(node.textContent||'').replace(/\s+/g,' ').trim().toLowerCase();
   if(/^(advanced search|listing id|address|map search)$/.test(label)) labels.add(label);
  });
  return labels.size>=4;
 }
 function hideNav(){
  const hide=isMapPage()&&phone()&&navCovered();
  document.querySelectorAll('.idx-nav-button-container-mobile').forEach(node=>{
   node.classList.toggle('bsp-hide-map-nav-select',hide);
  });
 }
 function fitMap(){
  if(!isMapPage()) return;
  const root=document.documentElement;
  const mapEl=document.getElementById('prime-map-search--map');
  const filter=document.getElementById('prime-map-search--filter-bar');
  if(!phone()||!mapEl||!filter){
   document.body.classList.remove('bsp-map-fit');
   root.style.removeProperty('--bsp-map-h');
   if(mapEl) invalidateMap();
   return;
  }
  const scrollY=window.scrollY||document.documentElement.scrollTop||0;
  const filterBottom=filter.getBoundingClientRect().bottom+scrollY;
  const mapTop=mapEl.getBoundingClientRect().top+scrollY;
  const gap=Math.max(0,Math.min(40,mapTop-filterBottom));
  const height=Math.floor(window.innerHeight-filterBottom-gap-72);
  if(height<260){
   document.body.classList.remove('bsp-map-fit');
   root.style.removeProperty('--bsp-map-h');
   return;
  }
  root.style.setProperty('--bsp-map-h',height+'px');
  document.body.classList.add('bsp-map-fit');
  invalidateMap();
 }
 function watchNode(node){
  if(!node||node.__bspWatch||typeof MutationObserver!=='function') return;
  node.__bspWatch=true;
  new MutationObserver(queue).observe(node,{childList:true,subtree:true});
 }
 function refresh(){
  if(!isMapPage()){
   if(/\/idx\/details\/listing\//.test(location.pathname))mountDetailVisits();
   return;
  }
  document.body.classList.add('bsp-native-map');
  hookLeaflet();
  mountVisits();
  hideNav();
  watchNode(document.getElementById('navigation-container'));
  document.querySelectorAll('.idx-nav-button-container-mobile').forEach(node=>watchNode(node.parentElement));
  const filter=document.getElementById('prime-map-search--filter-bar');
  if(filter&&typeof ResizeObserver==='function'){
   if(!refresh.ro) refresh.ro=new ResizeObserver(queue);
   if(!filter.__bspFit){filter.__bspFit=true; refresh.ro.observe(filter);}
  }
  fitMap();
 }
 function queue(){
  if(queued) return;
  queued=true;
  requestAnimationFrame(()=>{queued=false; try{refresh();}catch(e){}});
 }

 queue();
 document.addEventListener('DOMContentLoaded',queue);
 window.addEventListener('load',queue);
 window.addEventListener('resize',()=>{if(!probing) queue();});
 window.addEventListener('orientationchange',queue);
 if(window.visualViewport) window.visualViewport.addEventListener('resize',queue);
 let tries=0;
 const boot=setInterval(()=>{
  tries+=1;
  queue();
  if(!isMapPage()||tries>24||(leafletMap&&(!phone()||document.body.classList.contains('bsp-map-fit')))) clearInterval(boot);
 },400);
})();


/* Advanced Search: main card plus a compact filters sheet.
   Pills write the existing IDX selects. Names, values, and the results GET stay IDX's. */
(()=>{'use strict';
 if(!/\/idx\/search\/advanced\/?$/i.test(location.pathname)) return;
 if(window.__bspAdvSearch) return;
 window.__bspAdvSearch=true;
 const FORM_ID='IDX-searchForm';
 let building=false;
 let initial=null;

 function labelOf(group){
  const lab=group.querySelector('label, legend');
  return lab?(lab.textContent||'').replace(/\s+/g,' ').trim():'';
 }
 function trigger(el){
  if(!el) return;
  try{ if(window.jQuery) window.jQuery(el).trigger('change'); }catch(e){}
  el.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function realOptions(select){
  const seen=new Set();
  const out=[];
  [...select.options].forEach(opt=>{
   const value=opt.value;
   const text=(opt.text||'').replace(/\s+/g,' ').trim();
   if(value==='' && seen.has('')) return;
   if(value==='' && !text) { seen.add(''); out.push({value:'', text:'Any'}); return; }
   if(seen.has(value)) return;
   seen.add(value);
   out.push({value, text:text||value});
  });
  return out;
 }
 function setSingle(select, value){
  if(!select) return;
  select.value=value;
  if(window.jQuery){
   try{ window.jQuery(select).val(value).trigger('change'); return; }catch(e){}
  }
  trigger(select);
 }
 function selectedMulti(select){
  return [...select.selectedOptions].map(opt=>opt.value).filter(Boolean);
 }
 function setMulti(select, values){
  const want=new Set(values);
  [...select.options].forEach(opt=>{ opt.selected=!!opt.value && want.has(opt.value); });
  if(window.jQuery){
   try{ window.jQuery(select).val([...want]).trigger('change'); return; }catch(e){}
  }
  trigger(select);
 }
 function bindForm(root){
  if(!root) return;
  root.querySelectorAll('[name]').forEach(el=>{
   if(!el.getAttribute('form')) el.setAttribute('form', FORM_ID);
  });
 }

 function seg(select, limit, mode){
  const row=document.createElement('div');
  row.className='bsp-seg'+(mode?' bsp-seg--'+mode:'');
  row.setAttribute('role','group');
  let options=realOptions(select).filter(opt=>opt.value!=='' || opt.text);
  if(limit) options=options.filter(opt=>limit.includes(opt.value));
  options.forEach(opt=>{
   const btn=document.createElement('button');
   btn.type='button';
   btn.className='bsp-seg-btn';
   btn.dataset.value=opt.value;
   btn.textContent=opt.text.replace(/^Any Number$/i,'Any');
   if(opt.value==='5' && /5\+/.test(opt.text)) btn.textContent='5+';
   btn.addEventListener('click',()=>{ setSingle(select, opt.value); paint(); });
   row.appendChild(btn);
  });
  row.paint=()=>{
   const current=select.value||'';
   row.querySelectorAll('.bsp-seg-btn').forEach(btn=>{
    btn.classList.toggle('is-on', btn.dataset.value===current);
    btn.setAttribute('aria-pressed', btn.classList.contains('is-on')?'true':'false');
   });
  };
  return row;
 }
 function tiles(select){
  const grid=document.createElement('div');
  grid.className='bsp-tiles';
  const names={
   'Single Family Residence':'House',
   'Condominium':'Condo',
   'Townhouse':'Townhouse',
   'Apartment':'Apartment',
   'Patio Home/Villa':'Villa',
   'Manufactured Home':'Manufactured',
   'Mobile Home':'Mobile',
   'Duet':'Duet',
   'Floating Homes':'Floating',
   'Detached Leased Land':'Leased land'
  };
  realOptions(select).filter(opt=>opt.value).forEach(opt=>{
   const btn=document.createElement('button');
   btn.type='button';
   btn.className='bsp-tile';
   btn.dataset.value=opt.value;
   btn.textContent=names[opt.text]||opt.text;
   btn.addEventListener('click',()=>{
    const current=new Set(selectedMulti(select));
    if(current.has(opt.value)) current.delete(opt.value); else current.add(opt.value);
    setMulti(select, [...current]);
    paint();
   });
   grid.appendChild(btn);
  });
  grid.paint=()=>{
   const current=new Set(selectedMulti(select));
   grid.querySelectorAll('.bsp-tile').forEach(btn=>{
    btn.classList.toggle('is-on', current.has(btn.dataset.value));
    btn.setAttribute('aria-pressed', btn.classList.contains('is-on')?'true':'false');
   });
  };
  return grid;
 }
 function checks(select){
  const list=document.createElement('div');
  list.className='bsp-checks';
  realOptions(select).filter(opt=>opt.value).forEach(opt=>{
   const row=document.createElement('label');
   row.className='bsp-check';
   const name=document.createElement('span');
   name.textContent=opt.text;
   const box=document.createElement('input');
   box.type='checkbox';
   box.dataset.value=opt.value;
   box.addEventListener('change',()=>{
    const current=new Set(selectedMulti(select));
    if(box.checked) current.add(opt.value); else current.delete(opt.value);
    setMulti(select, [...current]);
    paint();
   });
   row.append(name, box);
   list.appendChild(row);
  });
  list.paint=()=>{
   const current=new Set(selectedMulti(select));
   list.querySelectorAll('input').forEach(box=>{ box.checked=current.has(box.dataset.value); });
  };
  return list;
 }
 function section(title, node){
  const sec=document.createElement('section');
  sec.className='bsp-sheet-sec';
  const h=document.createElement('h3');
  h.textContent=title;
  sec.append(h, node);
  return sec;
 }
 function pair(a, b, phA, phB){
  const wrap=document.createElement('div');
  wrap.className='bsp-pair';
  [a,b].forEach((el, i)=>{
   if(!el) return;
   el.classList.add('bsp-mini');
   if(phA && i===0) el.placeholder=phA;
   if(phB && i===1) el.placeholder=phB;
   wrap.appendChild(el);
   bindForm(el);
  });
  return wrap;
 }

 const painters=[];
 function paint(){ painters.forEach(fn=>{ try{ fn(); }catch(e){} }); }

 function sheetShell(){
  const root=document.createElement('div');
  root.className='bsp-sheet';
  root.hidden=true;
  const backdrop=document.createElement('button');
  backdrop.type='button';
  backdrop.className='bsp-sheet-backdrop';
  backdrop.setAttribute('aria-label','Close filters');
  const panel=document.createElement('div');
  panel.className='bsp-sheet-panel';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-labelledby','bsp-sheet-title');
  const head=document.createElement('div');
  head.className='bsp-sheet-head';
  const h=document.createElement('h2');
  h.id='bsp-sheet-title';
  h.textContent='Filters';
  const close=document.createElement('button');
  close.type='button';
  close.className='bsp-sheet-x';
  close.textContent='Close';
  head.append(h, close);
  const body=document.createElement('div');
  body.className='bsp-sheet-body';
  const foot=document.createElement('div');
  foot.className='bsp-sheet-foot';
  const reset=document.createElement('button');
  reset.type='button';
  reset.className='bsp-sheet-reset';
  reset.textContent='Reset all';
  const go=document.createElement('button');
  go.type='submit';
  go.className='bsp-sheet-go';
  go.setAttribute('form', FORM_ID);
  go.textContent='See homes';
  foot.append(reset, go);
  panel.append(head, body, foot);
  root.append(backdrop, panel);
  function shut(){
   root.hidden=true;
   document.body.classList.remove('bsp-sheet-open');
   const more=document.querySelector('.bsp-adv-more');
   if(more) more.setAttribute('aria-expanded','false');
  }
  backdrop.addEventListener('click', shut);
  close.addEventListener('click', shut);
  document.addEventListener('keydown', event=>{
   if(event.key==='Escape' && !root.hidden) shut();
  });
  root.open=()=>{
   paint();
   root.hidden=false;
   document.body.classList.add('bsp-sheet-open');
   const more=document.querySelector('.bsp-adv-more');
   if(more) more.setAttribute('aria-expanded','true');
   body.scrollTop=0;
   close.focus();
  };
  root.body=body;
  root.reset=reset;
  root.shut=shut;
  return root;
 }

 function snapshot(form){
  const saved=[];
  form.querySelectorAll('input[name], select[name], textarea[name]').forEach(el=>{
   if(el.name==='idxID') return;
   if(el.multiple) saved.push([el, [...el.selectedOptions].map(opt=>opt.value)]);
   else saved.push([el, el.value]);
  });
  return saved;
 }
 function restore(saved){
  saved.forEach(([el, value])=>{
   if(el.multiple) setMulti(el, value.filter(Boolean));
   else setSingle(el, value);
  });
  paint();
 }

 const SALE_PT='1', LEASE_PT='3';
 let deal='sale';
 let dealLock=false;
 let saleLpHTML='', saleHpHTML='', typeMount=null;
 const RENT_TYPES=['Single Family Residence','Condominium','Townhouse','Apartment'];
 function money(n){return '$'+Number(n).toLocaleString('en-US')+(Number(n)>=10000?'+':'');}
 function fillPrice(select, values){
  select.innerHTML='<option value=""></option>'+values.map(n=>'<option value="'+n+'">'+money(n)+'</option>').join('');
  select.value='';
  trigger(select);
 }
 function applyPrices(){
  const lp=document.getElementById('IDX-lp'), hp=document.getElementById('IDX-hp');
  if(!lp||!hp) return;
  if(!saleLpHTML){ saleLpHTML=lp.innerHTML; saleHpHTML=hp.innerHTML; }
  if(deal==='rent'){ fillPrice(lp,[1000,1500,2000,2500,3000,4000,5000]); fillPrice(hp,[2000,2500,3000,4000,5000,7500,10000]); }
  else { lp.innerHTML=saleLpHTML; hp.innerHTML=saleHpHTML; trigger(lp); trigger(hp); }
  const minL=document.querySelector('label[for="IDX-lp"], #IDX-minPrice-group label');
  const maxL=document.querySelector('label[for="IDX-hp"], #IDX-maxPrice-group label');
  if(minL) minL.childNodes[0].nodeValue=deal==='rent'?'Min rent':'Min Price';
  if(maxL) maxL.childNodes[0].nodeValue=deal==='rent'?'Max rent':'Max Price';
 }
 function rebuildTypes(){
  const select=document.getElementById('IDX-propSubType');
  if(!typeMount||!select) return;
  typeMount.replaceChildren();
  let options=realOptions(select).filter(opt=>opt.value);
  if(deal==='rent'){
   options=options.filter(opt=>!/leased land/i.test(opt.text));
   const picked=RENT_TYPES.map(name=>options.find(opt=>opt.text===name)).filter(Boolean);
   if(picked.length) options=picked;
  }
  const grid=document.createElement('div');
  grid.className='bsp-tiles';
  const names={'Single Family Residence':'House','Condominium':'Condo','Townhouse':'Townhouse','Apartment':'Apartment'};
  options.forEach(opt=>{
   const btn=document.createElement('button');
   btn.type='button';
   btn.className='bsp-tile';
   btn.dataset.value=opt.value;
   btn.textContent=names[opt.text]||opt.text;
   btn.addEventListener('click',()=>{
    const current=new Set(selectedMulti(select));
    if(current.has(opt.value)) current.delete(opt.value); else current.add(opt.value);
    setMulti(select, [...current]);
    paint();
   });
   grid.appendChild(btn);
  });
  typeMount.appendChild(grid);
  typeMount.paint=()=>{
   const current=new Set(selectedMulti(select));
   grid.querySelectorAll('.bsp-tile').forEach(btn=>{
    btn.classList.toggle('is-on', current.has(btn.dataset.value));
    btn.setAttribute('aria-pressed', btn.classList.contains('is-on')?'true':'false');
   });
  };
 }
 function adoptDeal(next, refresh){
  const changed=refresh || deal!==next;
  deal=next;
  document.querySelectorAll('.bsp-mode-btn').forEach(btn=>btn.classList.toggle('is-on', btn.dataset.deal===deal));
  if(changed){
   applyPrices();
   const sub=document.getElementById('IDX-propSubType');
   if(sub) setMulti(sub, []);
   rebuildTypes();
   setTimeout(rebuildTypes, 800);
   setTimeout(rebuildTypes, 1700);
  }
  paint();
 }
 function setDeal(next){
  if(dealLock) return;
  const pt=document.getElementById('IDX-pt');
  const want=next==='rent'?LEASE_PT:SALE_PT;
  const ptChanged=!!(pt && pt.value!==want);
  dealLock=true;
  try{
   if(ptChanged) setSingle(pt, want);
   adoptDeal(next, deal!==next || ptChanged);
  }finally{ dealLock=false; }
 }
 function watchPt(pt){
  const onPt=()=>{
   if(dealLock) return;
   dealLock=true;
   try{ adoptDeal(pt.value===LEASE_PT?'rent':'sale', true); }
   finally{ dealLock=false; }
  };
  if(window.jQuery){ try{ window.jQuery(pt).on('change', onPt); return; }catch(e){} }
  pt.addEventListener('change', onPt);
 }
 function modeBar(){
  const bar=document.createElement('div');
  bar.className='bsp-mode';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Listing type');
  [['sale','For Sale'],['rent','For Rent']].forEach(([id,label])=>{
   const btn=document.createElement('button');
   btn.type='button';
   btn.className='bsp-mode-btn'+(id===deal?' is-on':'');
   btn.dataset.deal=id;
   btn.textContent=label;
   btn.addEventListener('click',()=>setDeal(id));
   bar.appendChild(btn);
  });
  return bar;
 }
 function build(){
  const form=document.getElementById(FORM_ID);
  if(!form || form.dataset.bspAdv==='1') return false;
  const groups=[...form.querySelectorAll('.IDX-control-group')].filter(g=>!g.parentElement||!g.parentElement.closest('.IDX-control-group'));
  const byLabel=label=>groups.find(g=>label.test(labelOf(g)));
  const where=byLabel(/city,\s*county,\s*postal/i);
  const minPrice=byLabel(/^min(?:imum)?\s+price$/i);
  const maxPrice=byLabel(/^max(?:imum)?\s+price$/i);
  const beds=byLabel(/^bedrooms?$/i);
  const baths=byLabel(/^bathrooms?$/i);
  if(!where || !beds) return false;

  const shell=document.createElement('div');
  shell.className='bsp-adv';
  const intro=document.createElement('div');
  intro.className='bsp-adv-intro';
  const title=document.createElement('h2');
  title.className='bsp-adv-title';
  title.textContent='Search MLS Homes';
  const sub=document.createElement('p');
  sub.className='bsp-adv-sub';
  sub.textContent='East Bay listings, by city, price, beds, and baths.';
  intro.append(title, sub);
  const card=document.createElement('div');
  card.className='bsp-adv-card';
  const main=document.createElement('div');
  main.className='bsp-adv-main';
  const whereSlot=document.createElement('div'); whereSlot.className='bsp-adv-where';
  const priceSlot=document.createElement('div'); priceSlot.className='bsp-adv-price';
  const bedsSlot=document.createElement('div'); bedsSlot.className='bsp-adv-beds';
  const bathsSlot=document.createElement('div'); bathsSlot.className='bsp-adv-baths';
  const goSlot=document.createElement('div'); goSlot.className='bsp-adv-go';
  whereSlot.appendChild(where);
  if(minPrice) priceSlot.appendChild(minPrice);
  if(maxPrice) priceSlot.appendChild(maxPrice);
  bedsSlot.appendChild(beds);
  if(baths) bathsSlot.appendChild(baths);
  main.append(whereSlot, priceSlot, bedsSlot, bathsSlot, goSlot);
  card.appendChild(modeBar());
  const more=document.createElement('button');
  more.type='button';
  more.className='bsp-adv-more';
  more.setAttribute('aria-expanded','false');
  more.setAttribute('aria-controls','bsp-sheet-title');
  more.textContent='More filters';
  card.append(main, more);
  const alt=document.createElement('p');
  alt.className='bsp-adv-alt';
  alt.append(document.createTextNode('Prefer the map? '));
  const mapLink=document.createElement('a');
  mapLink.href='https://blackstonesignatureproperty.idxbroker.com/idx/map/mapsearch';
  mapLink.addEventListener('click',()=>{
   /* Carry the chosen city, type, price, beds and baths into Map Search (it applies them on load). */
   const MAP='https://blackstonesignatureproperty.idxbroker.com/idx/map/mapsearch';
   const val=id=>{const el=document.getElementById(id);return el&&el.value?String(el.value).replace(/[^\d]/g,''):'';};
   const parts=[];
   const ccz=document.getElementById('IDX-ccz-select');
   const picked=ccz?[...ccz.options].filter(o=>o.selected&&o.value):[];
   if(picked.length===1&&picked[0].dataset.type==='city')parts.push('city%5B%5D='+encodeURIComponent(picked[0].value));
   [['pt','IDX-pt'],['bd','IDX-bd'],['tb','IDX-tb'],['lp','IDX-lp'],['hp','IDX-hp']].forEach(([k,id])=>{const v=val(id);if(v)parts.push(k+'='+v);});
   mapLink.href=MAP+(parts.length?'?'+parts.join('&'):'');
  });
  mapLink.textContent='Open Map Search';
  alt.append(mapLink);
  shell.append(intro, card, alt);
  form.insertBefore(shell, form.firstChild);

  const bin=document.createElement('div');
  bin.className='bsp-adv-sources';
  form.appendChild(bin);

  const sheet=sheetShell();
  const body=sheet.body;
  const bd=document.getElementById('IDX-bd');
  const tb=document.getElementById('IDX-tb');
  const pt=document.getElementById('IDX-pt');
  const subType=document.getElementById('IDX-propSubType');
  const reduced=document.getElementById('IDX-reduced');
  const days=document.getElementById('IDX-add');
  const status=document.getElementById('IDX-propStatus');
  const per=document.getElementById('IDX-per');
  const srt=document.getElementById('IDX-srt');
  const sqMin=document.getElementById('IDX-a_sqFt_min');
  const sqMax=document.getElementById('IDX-a_sqFt_max');
  const acreFields=[...form.querySelectorAll('input, select')].filter(el=>/acre/i.test((el.name||'')+(el.id||'')) && el.id!=='IDX-acres');
  const acreMin=acreFields.find(el=>/min/i.test((el.name||'')+(el.id||'')))||null;
  const acreMax=acreFields.find(el=>/max/i.test((el.name||'')+(el.id||'')))||null;
  const yearMin=document.getElementById('IDX-a_yearBuilt_min');
  const yearMax=document.getElementById('IDX-a_yearBuilt_max');
  const exterior=document.getElementById('IDX-a_exteriorFeatures');
  const interior=document.getElementById('IDX-a_interiorFeatures');

  if(bd){
   const control=seg(bd, ['', '0', '1', '2', '3', '4', '5'], 'row');
   painters.push(control.paint);
   body.appendChild(section('Beds', control));
  }
  if(tb){
   const control=seg(tb, ['', '1', '2', '3', '4'], 'row');
   painters.push(control.paint);
   body.appendChild(section('Baths', control));
  }
  if(pt){
   const control=seg(pt, null, 'grid');
   painters.push(control.paint);
   watchPt(pt);
   body.appendChild(section('Property class', control));
   bin.appendChild(pt.closest('.IDX-control-group')||pt);
  }
  if(subType){
   typeMount=document.createElement('div');
   painters.push(()=>{ if(typeMount.paint) typeMount.paint(); });
   body.appendChild(section('Home type', typeMount));
   rebuildTypes();
   const group=subType.closest('.IDX-control-group');
   if(group) bin.appendChild(group);
  }
  if(sqMin || sqMax){
   body.appendChild(section('Square feet', pair(sqMin, sqMax, 'Min', 'Max')));
  }
  if(acreMin || acreMax){
   body.appendChild(section('Acres', pair(acreMin, acreMax, 'Min', 'Max')));
  }else{
   const acres=document.getElementById('IDX-acres');
   const group=acres && acres.closest('.IDX-control-group');
   if(group && realOptions(acres).length>1){
    group.classList.add('bsp-sheet-select');
    body.appendChild(section('Acres', group));
    bindForm(group);
   }else if(group) bin.appendChild(group);
  }
  if(reduced && realOptions(reduced).length>1){
   const control=seg(reduced);
   painters.push(control.paint);
   body.appendChild(section('Price reduction', control));
   const group=reduced.closest('.IDX-control-group');
   if(group) bin.appendChild(group);
  }
  if(days){
   const group=days.closest('.IDX-control-group');
   if(realOptions(days).length>1){
    const control=seg(days);
    painters.push(control.paint);
    body.appendChild(section('Max days listed', control));
    if(group) bin.appendChild(group);
   }else if(group){
    group.classList.add('bsp-sheet-select');
    body.appendChild(section('Max days listed', group));
    bindForm(group);
   }
  }
  if(status){
   const control=tiles(status);
   control.classList.add('bsp-tiles--status');
   painters.push(control.paint);
   body.appendChild(section('Status', control));
   const group=status.closest('.IDX-control-group');
   if(group) bin.appendChild(group);
  }
  if(exterior && realOptions(exterior).some(opt=>opt.value)){
   const control=checks(exterior);
   painters.push(control.paint);
   body.appendChild(section('Amenities', control));
   const group=exterior.closest('.IDX-control-group')||exterior.closest('.IDX-advancedPair')||exterior.parentElement;
   if(group && group!==form) bin.appendChild(group);
  }
  if(interior && realOptions(interior).some(opt=>opt.value)){
   const control=checks(interior);
   painters.push(control.paint);
   body.appendChild(section('Interior', control));
   const group=interior.closest('.IDX-advancedPair')||interior.closest('.IDX-control-group')||interior.parentElement;
   if(group && group!==form) bin.appendChild(group);
  }
  if(yearMin || yearMax){
   body.appendChild(section('Year built', pair(yearMin, yearMax, 'Min', 'Max')));
  }
  const tools=document.createElement('div');
  tools.className='bsp-sheet-tools';
  [per, srt].forEach(select=>{
   if(!select) return;
   const group=select.closest('.IDX-control-group');
   if(group){
    group.classList.add('bsp-sheet-select');
    tools.appendChild(group);
    bindForm(group);
   }
  });
  if(tools.childElementCount) body.appendChild(tools);

  const advanced=document.getElementById('IDX-advancedSearchFields');
  if(advanced){
   const extra=document.createElement('details');
   extra.className='bsp-sheet-extra';
   const sum=document.createElement('summary');
   sum.textContent='More property details';
   extra.append(sum, advanced);
   bindForm(advanced);
   body.appendChild(extra);
  }
  const header=document.querySelector('.IDX-advanced-fields__header');
  if(header) bin.appendChild(header);

  groups.forEach(group=>{
   if(!group.isConnected || group.closest('.bsp-adv, .bsp-sheet, .bsp-adv-sources')) return;
   if(labelOf(group)) bin.appendChild(group);
  });

  document.body.appendChild(sheet);
  sheet.body.insertBefore(modeBar(), sheet.body.firstChild);
  more.addEventListener('click',()=>sheet.open());
  form.addEventListener('submit',()=>{
   const sel=document.getElementById('IDX-ccz-select');
   const ccz=document.getElementById('IDX-ccz');
   if(!sel||!ccz) return;
   const picked=[...sel.selectedOptions].filter(opt=>opt.value);
   const brentwood=picked.find(opt=>/brentwood/i.test(opt.textContent||''));
   if(brentwood){
    ccz.value='';
    [['csv_city','Brentwood'],['csv_zipcode','94513']].forEach(([name,value])=>{
     let el=form.querySelector('input[data-bsp-loc="'+name+'"]');
     if(!el){ el=document.createElement('input'); el.type='hidden'; el.name=name; el.dataset.bspLoc=name; form.appendChild(el); }
     el.value=value;
    });
    return;
   }
   if(picked.length && (!ccz.value || /^(city|county|zipcode)$/i.test(ccz.value))){
    ccz.value=picked.map(opt=>(opt.getAttribute('data-type')||'city')+'-'+opt.value).join(',');
   }
  });
  sheet.reset.addEventListener('click',()=>{ if(initial) restore(initial); });

  const submits=[...form.querySelectorAll('button, input[type="submit"]')].filter(el=>{
   const type=(el.getAttribute('type')||(el.tagName==='BUTTON'?'submit':'')).toLowerCase();
   return type==='submit';
  });
  const primary=submits.find(el=>!el.classList.contains('IDX-hidden-desktop'))||submits[0];
  if(primary){
   submits.forEach(el=>{ if(el!==primary) el.classList.add('bsp-adv-spare-submit'); });
   primary.classList.remove('IDX-hidden-mobile','IDX-hidden-desktop');
   goSlot.appendChild(primary);
  }

  form.classList.add('bsp-adv-on');
  form.dataset.bspAdv='1';
  initial=snapshot(form);
  paint();
  return true;
 }

 function kick(){
  if(building) return;
  building=true;
  try{ build(); }catch(e){}
  building=false;
 }
 kick();
 document.addEventListener('DOMContentLoaded', kick);
 window.addEventListener('load', kick);
 let tries=0;
 const timer=setInterval(()=>{
  tries+=1;
  kick();
  if(document.getElementById(FORM_ID)?.dataset.bspAdv==='1' || tries>24) clearInterval(timer);
 }, 300);
})();

/* Map Search city and filter sync.
   IDX Prime Map Search reads only centerlat, centerlong and zoom from the URL, so a city picked on
   the main site was lost and the map listed every nearby city. The map's own city, price, beds,
   baths and type filters are in its page state. When the link carries city[] (an IDX city id) or
   pt, bd, tb, lp, hp, this sets those filters through the map's own controls so the pins, list
   and Filter panel all show the chosen search. It touches only filter state. */
(()=>{'use strict';
 if(!location.pathname.includes('/idx/map/'))return;
 const q=new URLSearchParams(location.search);
 const cityId=(q.getAll('city[]')[0]||q.get('city')||'').replace(/\D/g,'');
 const num=k=>{const v=(q.get(k)||'').replace(/[^\d]/g,'');return v?Number(v):0;};
 const want={pt:num('pt'),bd:num('bd'),tb:num('tb'),lp:num('lp'),hp:num('hp')};
 if(!cityId&&!want.pt&&!want.bd&&!want.tb&&!want.lp&&!want.hp)return;
 const store=()=>{
  try{
   const app=document.querySelector('[data-v-app]');
   const pinia=app&&app.__vue_app__.config.globalProperties.$pinia;
   return pinia&&pinia._s.get('filter');
  }catch(e){return null;}
 };
 const wait=(test,ms,every)=>new Promise(resolve=>{
  const end=Date.now()+ms;
  (function tick(){let v;try{v=test();}catch(e){v=null;}
   if(v)return resolve(v);
   if(Date.now()>end)return resolve(null);
   setTimeout(tick,every||150);})();
 });
 async function run(){
  const f=await wait(()=>{const s=store();return s&&s.CityOptions&&s.CityOptions.length&&s.PropertyTypeOptions&&s.PropertyTypeOptions.length&&s;},20000);
  if(!f)return;
  if(want.pt){const o=f.PropertyTypeOptions.find(x=>Number(x.id)===want.pt);if(o)f.updateSelectedPropertyType(o);}
  if(want.bd)f.updateSelectedBeds(want.bd);
  if(want.tb)f.updatedSelectedBaths(want.tb);
  if(want.lp)f.updateSelectedMinPrice(want.lp);
  if(want.hp)f.updateSelectedMaxPrice(want.hp);
  if(!cityId)return;
  const city=f.CityOptions.find(x=>String(x.id)===cityId);
  if(!city)return;
  const box=await wait(()=>document.querySelector('#prime-map-search--filter-bar__flyto input'),10000);
  if(!box)return;
  const label=city.text||city.name+' (city)';
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  box.focus();
  setter.call(box,city.name);
  box.dispatchEvent(new Event('input',{bubbles:true}));
  const opt=await wait(()=>{
   const list=document.getElementById('fly-to-options-containers');if(!list)return null;
   const items=[...list.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()===label);
   return items[0]||null;
  },6000,100);
  if(opt){opt.click();box.blur();}
 }
 run().catch(()=>{});
})();

/* Advanced Search: preset Min/Max price lists (typing a custom amount still works) 2026-11-19 */
(function(){
  if(!/\/idx\/search\/advanced\/?$/i.test(location.pathname)) return;
  var P=[100000,200000,300000,400000,500000,600000,700000,800000,900000,1000000,1250000,1500000,1750000,2000000,2500000,3000000,4000000,5000000,7500000,10000000];
  function fmt(v){return '$'+v.toLocaleString('en-US');}
  function fill(id){
    var s=document.getElementById(id); if(!s||s.getAttribute('data-bsp-prices')) return !!s;
    var have={}; for(var i=0;i<s.options.length;i++) have[s.options[i].value]=1;
    P.forEach(function(v){ if(!have[v]){ var o=document.createElement('option'); o.value=String(v); o.textContent=fmt(v); s.appendChild(o);} });
    var opts=[].slice.call(s.options).filter(function(o){return o.value;}).sort(function(a,b){return (+a.value)-(+b.value);});
    opts.forEach(function(o){s.appendChild(o);});
    s.setAttribute('data-bsp-prices','1'); return true;
  }
  var n=0,t=setInterval(function(){ var a=fill('IDX-lp'),b=fill('IDX-hp'); if((a&&b)||++n>40) clearInterval(t); },250);
})();
