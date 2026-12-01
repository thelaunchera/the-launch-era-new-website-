(()=>{"use strict";
const endpoint="https://atrkarecooxkzmpkxrdu.supabase.co/rest/v1/slg_usage_events";
const key="sb_publishable_1gFrwfVfMlw1JkA1DRGb6g_eSLokc7H";
const host=location.hostname.toLowerCase();
if(!["thelaunchera.com","www.thelaunchera.com","app.thelaunchera.com"].includes(host))return;
const path=location.pathname;
if(path.startsWith("/self-love-gym/studio/"))return;
const bot=/bot|crawler|spider|headless|lighthouse|pagespeed|playwright|puppeteer|selenium|webdriver|monitor|uptime|facebookexternalhit|whatsapp|slackbot|discordbot|twitterbot/i;
if(navigator.webdriver||bot.test(navigator.userAgent||"")||navigator.doNotTrack==="1"||window.doNotTrack==="1"||navigator.globalPrivacyControl===true)return;
let visitorId,sessionId,newSession=false;
try{
 if(new URLSearchParams(location.search).get("slg_owner")==="1")localStorage.setItem("slgAnalyticsOptOut","1");
 if(new URLSearchParams(location.search).get("slg_owner")==="0")localStorage.removeItem("slgAnalyticsOptOut");
 if(localStorage.getItem("slgAnalyticsOptOut")==="1")return;
 visitorId=localStorage.getItem("slg-analytics-visitor-v2");
 if(!visitorId){visitorId=crypto.randomUUID();localStorage.setItem("slg-analytics-visitor-v2",visitorId)}
 sessionId=sessionStorage.getItem("slg-analytics-session-v2");
 if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem("slg-analytics-session-v2",sessionId);newSession=true}
}catch{return}
const params=new URLSearchParams(location.search);
const clean=(v,n=160)=>typeof v==="string"?v.trim().replace(/[\r\n\u0000-\u001f<>]/g,"").slice(0,n)||null:null;
const own=["thelaunchera.com","www.thelaunchera.com","app.thelaunchera.com"];
let referrer=null;try{const h=document.referrer?new URL(document.referrer).hostname.toLowerCase():null;if(h&&!own.includes(h))referrer=clean(h)}catch{}
const utm={source:clean(params.get("utm_source"),120),medium:clean(params.get("utm_medium"),120),campaign:clean(params.get("utm_campaign"),160)};
const source=utm.source||(referrer?(referrer.includes("google")?"google":referrer.includes("instagram")?"instagram":referrer.includes("facebook")?"facebook":referrer.includes("tiktok")?"tiktok":referrer.includes("pinterest")?"pinterest":"referral"):"direct");
const device=/ipad|tablet|playbook|silk/i.test(navigator.userAgent)?"tablet":/mobi|iphone|ipod|android/i.test(navigator.userAgent)?"mobile":"desktop";
const language=(document.documentElement.lang||navigator.language||"en").toLowerCase().startsWith("es")?"es":"en";
let surface=path.includes("free-workout")||path.includes("free-app")||host==="app.thelaunchera.com"?"free_app":path.startsWith("/apps/self-love-gym/")||path.startsWith("/self-love-gym/coach")?"coach_panel":"landing";
function track(eventType,meta={}){
 try{
  fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+key,"Prefer":"return=minimal"},keepalive:true,credentials:"omit",
   body:JSON.stringify({visitor_id:visitorId,session_id:sessionId,event_type:eventType,surface,created_at:new Date().toISOString(),page_path:path,referrer_host:referrer,traffic_source:source,traffic_medium:utm.medium,traffic_campaign:utm.campaign,device_category:device,language,event_meta:meta})
  }).catch(()=>{});
 }catch{}
}
if(newSession)track("session_start",{entry_path:path});
track("page_view",{title:clean(document.title,180)});
if(surface==="free_app"||surface==="coach_panel")track("app_open",{app:surface});
document.addEventListener("click",e=>{
 const el=e.target instanceof Element?e.target.closest("a,button,[role=button]"):null;if(!el)return;
 const label=clean(el.getAttribute("aria-label")||el.textContent||"",100);
 const href=el instanceof HTMLAnchorElement?el.href:"";
 if(el.closest("nav"))track("navigation_click",{label});
 if(href&&new URL(href,location.href).origin!==location.origin)track("external_link_click",{label,destination:new URL(href).hostname});
 if(el.matches('a[href="#free-app"],a[href*="free-workout"],[data-free-app]'))track("cta_click",{action:"free_app_access",label});
 else if(el.matches('a[href="#coach"],[data-coach-cta]'))track("coach_signup_click",{label});
 else if(el.matches('a[href="#contact"],[data-contact-cta]'))track("contact_start",{label});
 else if(el.matches('[data-demo-open],a[href*="demo=1"]'))track("demo_open",{label});
},true);
document.addEventListener("focusin",e=>{const el=e.target;if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement){if(!el.dataset.slgStarted){el.dataset.slgStarted="1";track("form_start",{form:clean(el.form?.id||el.form?.getAttribute("name")||"form",80)})}}},true);
document.addEventListener("submit",e=>{const form=e.target;if(form instanceof HTMLFormElement)track("form_submit",{form:clean(form.id||form.getAttribute("name")||"form",80)})},true);
let scrollMarked=0;addEventListener("scroll",()=>{const max=document.documentElement.scrollHeight-innerHeight;if(max<=0)return;const pct=Math.floor(scrollY/max*100);for(const level of [25,50,75,90])if(pct>=level&&scrollMarked<level){scrollMarked=level;track("scroll_depth",{percent:level})}},{passive:true});
})();