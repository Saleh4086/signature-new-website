const liveHosts=new Set(['blackstonesignatureproperty.com','www.blackstonesignatureproperty.com']);
const pages=new Set(['/','/index','/buy','/buyers','/sell','/sellers','/invest','/property-management','/rental-evaluation','/communities','/rates','/learn','/education','/about','/contact','/search','/properties','/mortgage-calculator','/home-value','/service-areas','/blog']);
const assets='<link rel="stylesheet" href="/assets/css/site-colors.css?v=1"><script src="/assets/js/site-colors.js?v=1"></script>';
const picker='<details class="bsp-color-picker" hidden><summary aria-label="Site colors"><span class="bsp-color-dot" aria-hidden="true"></span><span class="bsp-color-label">Colors</span></summary><div class="bsp-color-options" role="group" aria-label="Choose your site color"><button type="button" data-site-color="navy" aria-pressed="true">Original Navy</button><button type="button" data-site-color="teal" aria-pressed="false">Deep Teal</button><button type="button" data-site-color="orchid" aria-pressed="false">Black Orchid</button></div></details>';
export function isThemePage(request,response){
 const {hostname,pathname}=new URL(request.url), path=pathname.replace(/\.html$/,'').replace(/\/$/,'')||'/';
 return request.method==='GET'&&response.status===200&&liveHosts.has(hostname)&&
  /^text\/html\b/i.test(response.headers.get('Content-Type')||'')&&
  (pages.has(path)||/^\/(?:areas|articles)\/[a-z0-9-]+$/.test(path));
}
export function addSiteColors(request,response){
 if(typeof HTMLRewriter==='undefined'||!isThemePage(request,response))return response;
 return new HTMLRewriter()
  .on('head',{element:element=>element.append(assets,{html:true})})
  .on('header.hdr .fa-btn',{element:element=>element.after(picker,{html:true})})
  .transform(response);
}
