// Pop & Peel analytics funnel release: 2026-12-02
(()=>{"use strict";
const endpoint="https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-analytics";
const ownHosts=new Set(["thelaunchera.com","www.thelaunchera.com"]);
const bot=/bot|crawler|spider|headless|lighthouse|pagespeed|playwright|puppeteer|selenium|webdriver|monitor|uptime|facebookexternalhit|whatsapp|slackbot|discordbot|twitterbot/i;
const path=location.pathname;
const gameId=path==="/play/missing-christmas-star/"?"missing-christmas-star":path==="/play/great-christmas-game/"?"great-christmas-game":path==="/play/wedding-guest-quest/"?"wedding-guest-quest":path==="/play/sticker-studio-challenge/"?"sticker-studio-challenge":null;
if(!ownHosts.has(location.hostname.toLowerCase())||(!path.startsWith("/pop-and-peel/")&&!gameId)||path.startsWith("/pop-and-peel/private/"))return;
const params=new URLSearchParams(location.search);
let trafficClass="visitor";
try{
 const ownerMode=params.get("pp_owner");
 if(ownerMode==="1"){localStorage.setItem("ppAnalyticsOptOut","1");localStorage.setItem("ppAnalyticsTrafficClass","internal")}
 if(ownerMode==="0"){localStorage.removeItem("ppAnalyticsOptOut");localStorage.removeItem("ppAnalyticsTrafficClass")}
 if(localStorage.getItem("ppAnalyticsOptOut")==="1"||localStorage.getItem("ppAnalyticsTrafficClass")==="internal")trafficClass="internal";
 if(params.get("pp_test")==="1")trafficClass="test";
}catch{return}
if(navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||window.doNotTrack==="1")return;
if(navigator.webdriver||bot.test(navigator.userAgent||""))trafficClass="bot";
let visitorId,sessionId;
try{
 visitorId=localStorage.getItem("ppAnalyticsVisitorV1");
 if(!visitorId){visitorId=crypto.randomUUID();localStorage.setItem("ppAnalyticsVisitorV1",visitorId)}
 sessionId=sessionStorage.getItem("ppAnalyticsSessionV1");
 if(!sessionId){sessionId=crypto.randomUUID();sessionStorage.setItem("ppAnalyticsSessionV1",sessionId)}
}catch{return}
const clean=(v,max=120)=>typeof v==="string"?v.trim().replace(/[\r\n\u0000-\u001f<>]/g,"").slice(0,max)||null:null;
const cleanCampaign=v=>{const value=clean(v);if(!value||value.includes("@"))return null;const digits=value.replace(/\D/g,"");if(/^[+\d\s().-]+$/.test(value)&&digits.length>=10)return null;return value};
const attrKey="ppAnalyticsAttributionV1";
let attribution={};
try{attribution=JSON.parse(sessionStorage.getItem(attrKey)||"{}")}catch{}
const incoming={source:params.get("utm_source"),medium:params.get("utm_medium"),campaign:params.get("utm_campaign"),content:params.get("utm_content"),term:params.get("utm_term")};
if(Object.values(incoming).some(Boolean)){attribution=Object.fromEntries(Object.entries(incoming).map(([k,v])=>[k,cleanCampaign(v)]));try{sessionStorage.setItem(attrKey,JSON.stringify(attribution))}catch{}}
let referrerHost=null;
try{const host=document.referrer?new URL(document.referrer).hostname.toLowerCase():null;if(host&&!ownHosts.has(host))referrerHost=clean(host,160)}catch{}
const device=(()=>{const ua=navigator.userAgent||"";if(/ipad|tablet|playbook|silk/i.test(ua))return"tablet";if(/mobi|iphone|ipod|android/i.test(ua))return"mobile";return"desktop"})();
const language=(document.documentElement.lang||"").toLowerCase().startsWith("es")?"es":"en";
function track(eventName,entityType=null,entityId=null){
 // Keep checkout attribution, but skip routine owner telemetry; pp_test=1 remains diagnostic.
 if(trafficClass==="internal")return;
 try{fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",keepalive:true,body:JSON.stringify({
 event_id:crypto.randomUUID(),session_id:sessionId,visitor_id:visitorId,traffic_class:trafficClass,event_name:eventName,page_path:location.pathname,
 referrer_host:referrerHost,utm_source:attribution.source||null,utm_medium:attribution.medium||null,
 utm_campaign:attribution.campaign||null,utm_content:attribution.content||null,utm_term:attribution.term||null,
 device_category:device,language,entity_type:entityType,entity_id:clean(entityId,160)
 })}).catch(()=>{})}catch{}
}
window.__ppAnalyticsContext=()=>({visitor_id:visitorId,session_id:sessionId,traffic_class:trafficClass,utm_source:attribution.source||null,utm_medium:attribution.medium||null,utm_campaign:attribution.campaign||null,referrer_host:referrerHost,device_category:device,language});
document.addEventListener("pp-product-view",event=>{const d=event.detail||{};track("view_item",d.entity_type||"sticker",d.entity_id||null)});
document.addEventListener("pp-checkout-start",()=>track("begin_checkout"));
document.addEventListener("pp-cart-open",()=>track("view_cart"));
track("page_view",gameId?"game":null,gameId);
if(gameId){document.addEventListener("pp-game-opened",()=>track("game_opened","game",gameId),{once:true});document.addEventListener("pp-game-clue-found",()=>track("game_clue_found","game",gameId));document.addEventListener("pp-game-completed",()=>track("game_completed","game",gameId),{once:gameId!=="sticker-studio-challenge"});}
document.addEventListener("click",event=>{
 const target=event.target instanceof Element?event.target:null;if(!target)return;
 const addSticker=target.closest("[data-add-sticker]");if(addSticker){track("add_to_cart","sticker",addSticker.dataset.addSticker);return}
 const addPack=target.closest("[data-add-pack]");if(addPack){track(addPack.getAttribute("aria-pressed")==="true"?"remove_from_cart":"add_to_cart","pack",addPack.dataset.addPack);return}
 const remove=target.closest("[data-remove-sticker]");if(remove){track("remove_from_cart","sticker",remove.dataset.removeSticker);return}
 const open=target.closest("[data-open]");if(open){track("select_item","sticker",open.dataset.open);return}
 const book=target.closest("[data-book]");if(book){track("select_item","pack",book.dataset.book);return}
 const packBrowse=target.closest("[data-pack-browse]");if(packBrowse){track("select_item","pack",packBrowse.dataset.packBrowse);return}
 const filter=target.closest("[data-filter],[data-browse]");if(filter){const id=filter.dataset.filter||filter.dataset.browse;if(id&&id!=="all")track("select_category","category",id)}
},true);
const originalFetch=window.fetch.bind(window);
window.fetch=function(input,init){
 const url=typeof input==="string"?input:(input&&typeof input==="object"&&"url"in input?input.url:"");
 const method=String(init?.method||(input&&typeof input==="object"&&"method"in input?input.method:"GET")).toUpperCase();
 const checkout=method==="POST"&&url.includes("/functions/v1/pop-peel-commerce/checkout");
 const starter=method==="POST"&&url.includes("/functions/v1/pop-peel-freebie");
 const creative=method==="POST"&&url.includes("/functions/v1/pop-peel-creative-freebie");
 if(!checkout&&!starter&&!creative)return originalFetch(input,init);
 let request={};try{if(typeof init?.body==="string")request=JSON.parse(init.body)}catch{}
 return originalFetch(input,init).then(response=>{
  if(response.ok){response.clone().json().then(data=>{
   if(checkout&&typeof data.url==="string"&&data.url.startsWith("https://checkout.stripe.com/"))track("checkout_created");
   if(starter&&Array.isArray(data.stickers)&&data.stickers.length===5)track("freebie_requested","product","fitness-sticker-pack");
   if(starter&&request.product==="mini-planner"&&data.verification_pending===true)track("freebie_requested","planner","mini-planner");
   if(creative&&data.status==="accepted")track("freebie_requested","product",request.product);
  }).catch(()=>{})}
  return response;
 });
};
})();