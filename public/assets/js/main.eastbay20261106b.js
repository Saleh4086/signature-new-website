/* Blackstone Signature v2 — site interactions (no dependencies) */
(function(){
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
  const money=(n,d=0)=>(n<0?'-':'')+'$'+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
  const num=el=>parseFloat(String(el.value).replace(/[^0-9.\-]/g,''))||0;

  // header + menu
  const hdr=$('.hdr'), mbar=$('.mbar');
  const onScroll=()=>{const y=scrollY; hdr&&hdr.classList.toggle('solid',y>30); mbar&&mbar.classList.toggle('show',y>380)};
  addEventListener('scroll',onScroll,{passive:true}); onScroll();
  const mb=$('.menu-btn'); mb&&mb.addEventListener('click',()=>{const o=document.body.classList.toggle('nav-open');mb.setAttribute('aria-expanded',o)});
  $$('.nav a').forEach(a=>a.addEventListener('click',()=>document.body.classList.remove('nav-open')));

  // reveal on scroll
  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    $$('.rv').forEach(el=>io.observe(el));
  } else $$('.rv').forEach(el=>el.classList.add('in'));

  // count-up numbers
  $$('[data-count]').forEach(el=>{const end=+el.dataset.count, suf=el.dataset.suffix||''; let t0;
    const io=new IntersectionObserver(([e])=>{if(!e.isIntersecting)return; io.disconnect();
      const step=ts=>{t0=t0||ts; const p=Math.min(1,(ts-t0)/1400); el.textContent=Math.round(end*(1-Math.pow(1-p,3)))+suf; if(p<1)requestAnimationFrame(step)}; requestAnimationFrame(step)});
    io.observe(el)});

  // journey tabs (Buy → Invest → Improve → Manage → Sell)
  const jt=$$('.j-tab');
  if(jt.length){const panels=$$('.j-panel'), bar=$('.j-progress i');
    const show=i=>{jt.forEach((t,k)=>{t.setAttribute('aria-selected',k===i);t.tabIndex=k===i?0:-1});panels.forEach((p,k)=>p.hidden=k!==i);bar&&(bar.style.width=((i+1)/jt.length*100)+'%')};
    jt.forEach((t,i)=>{t.addEventListener('click',()=>show(i));t.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowRight'){e.preventDefault();jt[(i+1)%jt.length].focus();show((i+1)%jt.length)}if(e.key==='ArrowUp'||e.key==='ArrowLeft'){e.preventDefault();const k=(i-1+jt.length)%jt.length;jt[k].focus();show(k)}})});
    show(0)}

  // segmented controls
  $$('.seg').forEach(seg=>{const bs=$$('button',seg);bs.forEach(b=>b.addEventListener('click',()=>{bs.forEach(x=>x.setAttribute('aria-selected',x===b));$$(b.dataset.group).forEach(p=>p.hidden=p.id!==b.dataset.show)}))});

  // range <-> number mirrors
  $$('[data-mirror]').forEach(r=>{const t=$(r.dataset.mirror);r.addEventListener('input',()=>{t.value=r.value;t.dispatchEvent(new Event('input',{bubbles:true}))});t.addEventListener('input',()=>{r.value=num(t)})});

  // mortgage calculator
  const mc=$('#mortgage');
  if(mc){const f=n=>$('[name='+n+']',mc);
    const calc=()=>{const price=num(f('price')),dp=num(f('down'))/100,rate=num(f('rate'))/100/12,n=num(f('term'))*12;
      const loan=price*(1-dp); const pi=rate?loan*rate/(1-Math.pow(1+rate,-n)):loan/n;
      const tax=price*num(f('tax'))/100/12, ins=num(f('ins'))/12, hoa=num(f('hoa')); const pmi=dp<.2?loan*num(f('pmi'))/100/12:0;
      const tot=pi+tax+ins+hoa+pmi; const parts=[pi,tax,ins+pmi,hoa]; let acc=0;
      const cols=['var(--gold)','var(--aqua)','#7f8bff','#f08a6c'];
      $('.donut',mc).style.background='conic-gradient('+parts.map((p,i)=>{const a=acc;acc+=p/tot*100;return cols[i]+' '+a+'% '+acc+'%'}).join(',')+')';
      $('#m-total').textContent=money(tot); $('#m-pi').textContent=money(pi); $('#m-tax').textContent=money(tax); $('#m-ins').textContent=money(ins+pmi); $('#m-hoa').textContent=money(hoa);
      $('#m-loan').textContent=money(loan); $('#m-cash').textContent=money(price*dp); $('#m-int').textContent=money(pi*n-loan);
    };
    mc.addEventListener('input',calc); calc();}

  // affordability
  const af=$('#afford');
  if(af){const f=n=>$('[name='+n+']',af);
    const calc=()=>{const inc=num(f('income'))/12,debt=num(f('debts')),dti=num(f('dti'))/100,down=num(f('cash')),r=num(f('rate'))/100/12,n=360,taxr=num(f('tax'))/100/12;
      const maxHousing=Math.max(0,inc*dti-debt);
      // solve price P: P_I(P-down) + P*taxr + ins(=P*0.0035/12) = maxHousing
      const k=r?r/(1-Math.pow(1+r,-n)):1/n; const ins=0.0035/12;
      const P=Math.max(0,(maxHousing+down*k)/(k+taxr+ins));
      $('#a-price').textContent=money(Math.round(P/1000)*1000); $('#a-pay').textContent=money(maxHousing); $('#a-loan').textContent=money(Math.max(0,P-down));
    }; af.addEventListener('input',calc); calc();}

  // rental cash-flow / ROI
  const ro=$('#roi');
  if(ro){const f=n=>$('[name='+n+']',ro);
    const calc=()=>{const price=num(f('price')),dp=num(f('down'))/100,rate=num(f('rate'))/100/12,n=360,rent=num(f('rent')),vac=num(f('vacancy'))/100,mg=num(f('mgmt'))/100,mt=num(f('maint'))/100,taxr=num(f('tax'))/100,ins=num(f('ins')),hoa=num(f('hoa')),close=num(f('closing'))/100,rehab=num(f('rehab'));
      const loan=price*(1-dp); const pi=dp>=1?0:(rate?loan*rate/(1-Math.pow(1+rate,-n)):loan/n);
      const egi=rent*(1-vac); const opex=egi*mg+rent*mt+price*taxr/12+ins/12+hoa; const noi=egi-opex; const cf=noi-pi;
      const cash=price*dp+price*close+rehab; const cap=price?noi*12/price*100:0; const coc=cash?cf*12/cash*100:0; const dscr=pi?noi/pi:0; const grm=rent?price/(rent*12):0;
      const set=(id,v,cls)=>{const el=$(id);el.querySelector('b').textContent=v; if(cls!==undefined){el.classList.toggle('pos',cls>0);el.classList.toggle('neg',cls<0)}};
      $('#r-cf').textContent=money(cf); $('#r-cf').style.color=cf>=0?'var(--aqua-2)':'#ff9c86';
      set('#r-noi',money(noi)); set('#r-cap',cap.toFixed(2)+'%',cap); set('#r-coc',coc.toFixed(2)+'%',coc); set('#r-dscr',dscr?dscr.toFixed(2)+'×':'—',dscr?dscr-1.2:0); set('#r-cash',money(cash)); set('#r-grm',grm.toFixed(1));
      $('#r-pi').textContent=money(pi); $('#r-opex').textContent=money(opex); $('#r-egi').textContent=money(egi); $('#r-mg').textContent=money(egi*mg);
    }; ro.addEventListener('input',calc); calc();}

  // seller prep checklist (saved in this browser only)
  const cl=$('#prep');
  if(cl){const key='bsp-prep-v1', boxes=$$('input[type=checkbox]',cl); let saved={}; try{saved=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
    const upd=()=>{const d=boxes.filter(b=>b.checked).length; $('#prep-meter').style.width=(d/boxes.length*100)+'%'; $('#prep-count').textContent=d+' of '+boxes.length+' done'; const s={}; boxes.forEach(b=>s[b.id]=b.checked); try{localStorage.setItem(key,JSON.stringify(s))}catch(e){}};
    boxes.forEach(b=>{b.checked=!!saved[b.id];b.addEventListener('change',upd)}); upd();
    const rs=$('#prep-reset'); rs&&rs.addEventListener('click',()=>{boxes.forEach(b=>b.checked=false);upd()});}

  // Lead forms → Sal's existing CRM endpoints (same payload format as his current site):
  // POST /api/leads (Supabase CRM + Brokerage OS mirror) or /api/master-repair (repair intake),
  // then the same FormSubmit e-mail copy his site already sends. On the preview the Worker answers
  // "preview mode" and nothing is forwarded or e-mailed.
  const FORMSUBMIT='https://formsubmit.co/gharibyar61@gmail.com';
  function emailCopy(fm,fields){
    let fr=document.getElementById('blackstone-email-frame');
    if(!fr){fr=document.createElement('iframe');fr.id=fr.name='blackstone-email-frame';fr.hidden=true;fr.setAttribute('aria-hidden','true');document.body.appendChild(fr);}
    const f=document.createElement('form');f.method='POST';f.action=FORMSUBMIT;f.target='blackstone-email-frame';f.hidden=true;
    const add=(k,v)=>{const i=document.createElement('input');i.type='hidden';i.name=k;i.value=v;f.appendChild(i)};
    add('_subject','Blackstone Signature Properties & Investments Website - '+(fm.dataset.subject||'Website Lead'));add('_template','table');add('_captcha','false');
    Object.entries(fields).forEach(([k,v])=>{if(k!=='website_url')add(k,Array.isArray(v)?v.join(', '):v)});
    document.body.appendChild(f);HTMLFormElement.prototype.submit.call(f);setTimeout(()=>f.remove(),4000);
  }
  // Preserve the exact Facebook campaign label. For direct, same-origin guide referrals,
  // save only an allowlisted display label, never the referrer URL or its query.
  // Keep the existing tel: link and number; count the tap, not a completed call.
  function guideMetricsOptOut(){return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';}
  const GUIDE_CONTACT_SOURCES=new Map([
    ['/guide-first-time-home-buyer-guide-california.html','California First-Time Home Buyer'],
    ['/guide-buying-selling-concord-ca.html','Concord Guide']
  ]);
  if(GUIDE_CONTACT_SOURCES.has(location.pathname)){
    let lastGuideTap=-Infinity;
    document.addEventListener('click',event=>{
      const a=event.target?.closest?.('a[href]');
      const href=a?.getAttribute('href')||'';
      if(!/^tel:/i.test(href)||guideMetricsOptOut())return;
      if(!/^(?:1)?9257225144$/.test(href.slice(4).replace(/\D/g,'')))return;
      const now=Date.now();
      if(now-lastGuideTap<1800)return;
      lastGuideTap=now;
      try{fetch('/api/guide-call-tap',{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'same-origin'}).catch(()=>{});}catch(_){}
    },{passive:true});
  }

  function websiteLeadSource(fm, requestLocation, pageTitle, referrer){
    if(fm.dataset.lead==='property_management' && requestLocation.pathname==='/property-management.html'){
      const query=new URLSearchParams(requestLocation.search);
      const matching=(key, value)=>query.getAll(key).length===1&&query.get(key)===value;
      if(matching('utm_source','facebook')&&matching('utm_medium','social')&&matching('utm_campaign','blackstone_property_management')){
        return 'Website - Facebook (Blackstone Property Management)';
      }
    }
    const formKind=fm.dataset.lead;
    const target=requestLocation.pathname;
    // Attribute this guide's contact submissions using the existing CRM source field.
    // Same-origin only, no query/referrer contents copied into the CRM.
    if(formKind==='contact' && target==='/contact.html' && referrer){
      try{
        const from=new URL(referrer);
        const guide=GUIDE_CONTACT_SOURCES.get(from.pathname);
        if(guide && from.origin===requestLocation.origin){
          return 'Website - Guide: '+guide;
        }
      }catch(_) { /* Keep the existing source if the referrer is missing or invalid. */ }
    }
    const eligible=(formKind==='seller'&&target==='/sell.html')||
      (formKind==='property_management'&&target==='/property-management.html');
    if(eligible && referrer){
      try {
        const from=new URL(referrer);
        if(from.origin===requestLocation.origin){
          const labels=formKind==='seller'?{
            '/guide-choose-east-bay-real-estate-agent.html':'East Bay Agent Guide',
            '/guide-buying-selling-concord-ca.html':'Concord Guide',
            '/selling-a-brentwood-home-vs-new-construction.html':'Brentwood Seller Guide',
            '/farsi-speaking-real-estate-broker-east-bay.html':'Bilingual East Bay Guide',
            '/what-to-fix-before-selling-east-bay-home.html':'Seller Prep Guide',
            '/rent-out-or-sell-east-bay-home.html':'Rent or Sell Guide'
          }:{
            '/rent-out-or-sell-east-bay-home.html':'Rent or Sell Guide',
            '/east-bay-property-management-rental-turnover.html':'Rental Turnover Guide',
            '/guide-california-landlord-property-management-guide.html':'California Landlord Guide',
            '/guide-rental-property-investment-analysis.html':'Rental Investment Guide'
          };
          if(Object.prototype.hasOwnProperty.call(labels,from.pathname)){
            return 'Website - Guide: '+labels[from.pathname];
          }
        }
      } catch(_) { /* Missing or malformed referrer falls back to the existing label. */ }
    }
    return 'Website - '+pageTitle;
  }
  $$('form[data-lead]').forEach(fm=>{
    if(!fm.querySelector('[name="website_url"]')){const t=document.createElement('input');t.name='website_url';t.tabIndex=-1;t.autocomplete='off';t.setAttribute('aria-hidden','true');t.style.cssText='position:absolute;left:-9999px;width:1px;height:1px;opacity:0';fm.appendChild(t);}
    let busy=false;
    fm.addEventListener('submit',async e=>{e.preventDefault(); if(busy||!fm.reportValidity())return; busy=true;
      const st=$('.form-status',fm), btn=$('button[type="submit"]',fm), label=btn&&btn.innerHTML;
      if(btn){btn.disabled=true;btn.textContent='Sending…'}
      const fields={}; for(const [k,v] of new FormData(fm)){ if(v instanceof File)continue; fields[k]=k in fields?[].concat(fields[k],v):v; }
      const repair=fm.dataset.lead==='repair';
      const body=repair?{name:fields.name||'',email:fields.email||'',phone:fields.phone||'',propertyAddress:fields.property_address||'',area:fields.repair_category||'Other',
          issue:[fields.issue_description||'',fields.urgency?'Urgency: '+fields.urgency:'',fields.permission_to_enter?'Permission to enter: '+fields.permission_to_enter:''].filter(Boolean).join('\n'),priority:'Normal',...(fields.website_url?{website_url:fields.website_url}:{})}
        :{fields,name:fields.name||fields.full_name||'',email:fields.email||'',phone:fields.phone||fields.mobile||'',
          lead_type:fields.lead_type||fields.interest||fields.service||'',property_address:fields.property_address||fields.address||fields.property||'',
          city:fields.city||fields.desired_city||'',timeline:fields.timeline||fields.move_timeline||'',motivation:fields.motivation||fields.reason||'',
          message:fields.message||fields.notes||fields.property_details||fields.repair_details||'',page:location.pathname,source:websiteLeadSource(fm,location,document.title,document.referrer),
          ...(guideMetricsOptOut()?{site_metrics_opt_out:true}:{}),
          consent_to_contact:fields.consent_to_contact==='true'};
      try{
        const r=await fetch(repair?'/api/master-repair':'/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        const res=await r.json().catch(()=>({}));
        if(!r.ok||res.ok===false)throw new Error(res.error||res.message||('Request failed ('+r.status+')'));
        if(res.preview){st&&(st.textContent=res.message);}
        else{st&&(st.textContent=res.message||'Thank you. Your request was received and Sal will follow up shortly.');emailCopy(fm,fields);fm.reset();}
      }catch(err){
        st&&(st.innerHTML='');
        if(st){st.append(document.createTextNode((err&&err.message&&!/^(Failed to fetch|Load failed|NetworkError)/i.test(err.message)?err.message+' ':'We could not send your request right now. ')+'Please call or text (925) 722-5144, or '));
          const a=document.createElement('a');let mb='';for(const [k,v] of Object.entries(fields)){if(v&&!/^(website_url|consent_to_contact|lead_type)$/.test(k))mb+=k.replace(/_/g,' ')+': '+v+'\n'}
          a.href='mailto:gharibyar61@gmail.com?subject='+encodeURIComponent(fm.dataset.subject||'Website inquiry')+'&body='+encodeURIComponent(mb);a.textContent='email Sal';st.append(a,document.createTextNode('.'));}
      }finally{busy=false;if(btn){btn.disabled=false;btn.innerHTML=label}}
    });
    const guardedSubmit=fm.querySelector('button[data-lead-wait]');
    if(guardedSubmit) guardedSubmit.disabled=false;
  });

  // Approved reviews only, via the Worker proxy. The section stays hidden when there are none or the call fails.
  const reviewMount=document.querySelector('[data-client-reviews]');
  if(reviewMount){
    const reviewDate=value=>{const s=String(value||'').trim(); if(!s)return '';
      if(/^\d{4}-\d{2}-\d{2}/.test(s)){const d=new Date(s); if(!Number.isNaN(d.getTime()))return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});}
      return /^[A-Za-z0-9 ,./:-]{4,40}$/.test(s)?s:'';};
    fetch('/api/reviews',{headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():null).then(data=>{
      const list=data&&Array.isArray(data.reviews)?data.reviews:[];
      list.forEach(item=>{
        const name=String(item.name||'').trim(), text=String(item.text||'').trim(), rating=Number(item.rating);
        if(!name||!text||!Number.isInteger(rating)||rating<1||rating>5)return;
        const fig=document.createElement('figure'); fig.className='review';
        const stars=document.createElement('div'); stars.className='stars'; stars.setAttribute('aria-label',rating+' out of 5 stars');
        stars.textContent='★★★★★'.slice(0,rating)+'☆☆☆☆☆'.slice(0,5-rating);
        const quote=document.createElement('blockquote'); quote.textContent=text;
        const cap=document.createElement('figcaption'); cap.className='who';
        const who=document.createElement('b'); who.style.color='#fff'; who.textContent=name; cap.append(who);
        const when=reviewDate(item.date); if(when)cap.append(document.createTextNode(' · '+when));
        fig.append(stars,quote,cap); reviewMount.append(fig);
      });
      if(reviewMount.childElementCount){const sec=document.getElementById('client-reviews'); if(sec)sec.hidden=false;}
    }).catch(()=>{});
  }

  // home search box → map search page
  $$('.chip[data-q]').forEach(c=>c.addEventListener('click',()=>{const i=$('#hq');if(i){i.value=c.dataset.q;$$('.chip[data-q]').forEach(x=>x.classList.toggle('on',x===c))}}));
  /* Home hero: city chips + Search open Map Search on that city.
     /idx/map/mapsearch reads only centerlat, centerlong, and zoom from the URL. city[] (the IDX city id)
     is passed too; the IDX page wrapper (idx-wrapper.js) applies it to the map's own City filter. */
  const MLS_MAP='https://blackstonesignatureproperty.idxbroker.com/idx/map/mapsearch';
  const MLS_ADV='https://blackstonesignatureproperty.idxbroker.com/idx/search/advanced';
  const EAST_BAY_CITIES={
    'discovery bay':[37.9085,-121.6002,13],
    'brentwood':[37.9319,-121.6958,13],
    'oakley':[37.9974,-121.7125,13],
    'antioch':[38.0049,-121.8058,13],
    'concord':[37.978,-122.0311,13],
    'walnut creek':[37.9101,-122.0652,13],
    'danville':[37.8216,-121.9999,13],
    'pittsburg':[38.0280,-121.8847,13],
    'byron':[37.8672,-121.6380,13],
    'bay point':[38.0291,-121.9616,13],
    'oakland':[37.8044,-122.2712,12],
    'livermore':[37.6819,-121.7680,13],
    'pleasanton':[37.6624,-121.8747,13],
    'san ramon':[37.7799,-121.9780,13],
    'lafayette':[37.8858,-122.1180,13],
    'orinda':[37.8771,-122.1797,13],
    'martinez':[38.0194,-122.1341,13],
    'clayton':[37.9410,-121.9358,13],
    'alamo':[37.8502,-122.0322,13],
    'moraga':[37.8349,-122.1297,13]
  };
  const EAST_BAY_CITY_IDS={'discovery bay':12362,'brentwood':5487,'oakley':33990,'antioch':1326,'concord':9979,'walnut creek':49777,'danville':11484,'pittsburg':36829,'byron':6627,'bay point':2894,'oakland':33960,'livermore':26815,'pleasanton':37058,'san ramon':41293,'lafayette':24916,'orinda':34695,'martinez':28719,'clayton':9039,'alamo':429,'moraga':31121};
  const EAST_BAY_ALIASES={
    discovbay:'discovery bay', discobay:'discovery bay', discoverybay:'discovery bay',
    discovery:'discovery bay', dbay:'discovery bay', 'd bay':'discovery bay', discoverypay:'discovery bay', 'discovery pay':'discovery bay',
    walnutcreek:'walnut creek', wc:'walnut creek',
    baypoint:'bay point', sanramon:'san ramon'
  };
  function normCityKey(raw){
    return String(raw||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  }
  function compactKey(raw){ return normCityKey(raw).replace(/\s+/g,''); }
  function place(canon){
    const p=EAST_BAY_CITIES[canon];
    const city=canon.split(' ').map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
    return {city, lat:p[0], lng:p[1], zoom:p[2], canon};
  }
  function resolveEastBay(raw){
    let key=normCityKey(raw);
    if(!key) return null;
    key=key.replace(/\bpay\b/g,'bay').replace(/\bbea\b/g,'bay');
    if(EAST_BAY_CITIES[key]) return place(key);
    const alias=EAST_BAY_ALIASES[compactKey(key)]||EAST_BAY_ALIASES[key]||EAST_BAY_ALIASES[compactKey(raw)];
    if(alias && EAST_BAY_CITIES[alias]) return place(alias);
    const compact=compactKey(key);
    if(compact.startsWith('discov') || compact.startsWith('discover')) return place('discovery bay');
    if(compact.length>=4){
      for(const canon of Object.keys(EAST_BAY_CITIES)){
        const cc=compactKey(canon);
        if(cc.startsWith(compact) || compact.startsWith(cc)) return place(canon);
      }
      const dist=(a,b)=>{const m=a.length,n=b.length; if(Math.abs(m-n)>2)return 99; let prev=[...Array(n+1).keys()]; for(let i=1;i<=m;i++){const cur=[i]; for(let j=1;j<=n;j++){const cost=a[i-1]===b[j-1]?0:1; cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);} prev=cur;} return prev[n];};
      for(const canon of Object.keys(EAST_BAY_CITIES)){
        const cc=compactKey(canon);
        if(dist(compact,cc)<=2) return place(canon);
      }
    }
    return null;
  }
  function mlsCityUrl(hit){
    return MLS_MAP+'?centerlat='+encodeURIComponent(hit.lat)+'&centerlong='+encodeURIComponent(hit.lng)+'&zoom='+encodeURIComponent(hit.zoom)+(EAST_BAY_CITY_IDS[hit.canon]?'&city%5B%5D='+EAST_BAY_CITY_IDS[hit.canon]:'');
  }
  function goMlsCity(raw){
    const hit=resolveEastBay(raw);
    if(hit){ location.href=mlsCityUrl(hit); return; }
    const city=String(raw||'').trim();
    if(!city){ location.href=mlsCityUrl(place('discovery bay')); return; }
    location.href=MLS_ADV;
  }
  window.bspMlsGo=function(raw){
    const hit=resolveEastBay(raw);
    if(hit){ location.href=mlsCityUrl(hit); return false; }
    const city=String(raw||'').trim();
    if(!city){ location.href=mlsCityUrl(place('discovery bay')); return false; }
    location.href=MLS_ADV; return false;
  };
  $$('.chip[data-mls-city]').forEach(c=>c.addEventListener('click',e=>{
    const city=(c.dataset.mlsCity||'').trim();
    $$('.chip[data-mls-city]').forEach(x=>x.classList.toggle('on',x===c));
    const i=$('#hq'); if(i) i.value=city;
    if(c.tagName==='A' && /[?&]centerlat=/.test(c.getAttribute('href')||'')) return;
    e.preventDefault();
    goMlsCity(city);
  }));
  const heroMls=$('#hero-mls-search');
  if(heroMls){
    heroMls.addEventListener('submit',e=>{
      e.preventDefault();
      const i=heroMls.querySelector('#hq,input[name="q"],input[name="csv_city"]');
      goMlsCity(((i&&i.value)||'').trim());
    });
  }

  const y=$('#yr'); y&&(y.textContent=new Date().getFullYear());
})();
