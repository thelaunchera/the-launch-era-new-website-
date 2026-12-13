import {createPopPeelNeonQuery} from "./neon.mjs";

const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const enc=new TextEncoder();
const value=x=>{if(typeof x!=="string")return x;try{return JSON.parse(x)}catch{return x}};
const first=(r,k)=>value(r?.rows?.[0]?.[k]);
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
const safe=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const coverOk=v=>typeof v==="string"&&(
 /^https:\/\/(?:www\.)?thelaunchera\.com\/pop-and-peel\/assets\/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.(?:png|jpe?g|webp)$/.test(v)||
 /^https:\/\/raw\.githubusercontent\.com\/thelaunchera\/the-launch-era-new-website-\/[0-9a-f]{40}\/public\/pop-and-peel\/assets\/[a-z0-9-]+\.png$/.test(v)||
 /^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(v));
const resourceOk=v=>{try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password&&["www.canva.com","canva.com","canva.link","www.notion.so","notion.so","app.notion.com","thelaunchera.notion.site","thelaunchera.com","www.thelaunchera.com"].includes(u.hostname)&&!/[\s"'<>]/.test(v)}catch{return false}};
async function fingerprint(request,secret){
 if(typeof secret!=="string"||secret.length<32)throw Error("configuration");
 const ip=(request.headers.get("CF-Connecting-IP")||request.headers.get("X-Forwarded-For")?.split(",")[0]||"unknown").trim().slice(0,128);
 const key=await crypto.subtle.importKey("raw",enc.encode("pp-creative-starter-v1:"+secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return hex(await crypto.subtle.sign("HMAC",key,enc.encode("request:"+ip)));
}
// Keep the Worker fetch receiver bound and use a portable timeout for Workers.
const workerFetch=(url,options)=>globalThis.fetch(url,options);
const transportKind=error=>["AbortError","TimeoutError","TypeError","NetworkError"].includes(error?.name)?error.name:"OtherError";
function privateDiagnostic(stage,fields={}){
 console.error(JSON.stringify({component:"pp-creative-freebie",stage,...fields}));
}
async function sendBounded(send,url,options,ms){
 // Prefer the native deadline used by Mini Planner, with a portable fallback.
 const controller=typeof AbortSignal.timeout==="function"?null:new AbortController();
 const timer=controller?setTimeout(()=>controller.abort(),ms):null;
 try{
  const response=await send(url,{...options,signal:controller?controller.signal:AbortSignal.timeout(ms)});
  const data=await response.json().catch(()=>null);
  return {ok:response.ok,status:response.status,data};
 }finally{if(timer!==null)clearTimeout(timer)}
}
async function adminNotice(env,claim,email,language,send){
 const to=env.PP_MARKETING_PREVIEW_EMAIL;
 if(typeof to!=="string"||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to))return;
 const detail="A visitor requested "+claim.title+" ("+language.toUpperCase()+").";
 try{const response=await sendBounded(send,"https://api.resend.com/emails",{method:"POST",redirect:"manual",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pp-admin-freebie-"+claim.id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],reply_to:"hello@thelaunchera.com",subject:"New freebie request at Pop & Peel Studio",text:detail+"\nRequested by: "+email+"\nLanguage: "+language,html:'<div style="font-family:Arial,sans-serif;color:#242124;line-height:1.6"><img src="https://thelaunchera.com/pop-and-peel/assets/EBC0DB93-10EE-4BC1-AC38-A0C151BAFA64.png" width="170" alt="Pop &amp; Peel Studio" style="display:block;width:170px;max-width:100%;height:auto;margin:0 auto 18px;border:0"><h2>New freebie request</h2><p>'+safe(detail)+'</p><p><b>Email:</b> '+safe(email)+'<br><b>Language:</b> '+safe(language)+'</p></div>'})},12000);if(!response.ok)privateDiagnostic("admin_http",{status:response.status})}catch(error){privateDiagnostic("admin_transport",{kind:transportKind(error)})}
}
export async function handleCreativeStarterKit(request,env,{queryFactory=createPopPeelNeonQuery,send=workerFetch}={}){
 const path=new URL(request.url).pathname;
 if(!["/freebies/creative-starter-kit","/freebies/creative-starter-kit/status"].includes(path))return null;
 const origin=request.headers.get("Origin")||"",headers={"Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
 if(origins.has(origin))headers["Access-Control-Allow-Origin"]=origin;
 const reply=(body,status=200)=>Response.json(body,{status,headers});
 if(request.method==="OPTIONS")return origins.has(origin)?new Response(null,{status:204,headers}):reply({status:"forbidden"},403);
 if(origin&&!origins.has(origin))return reply({status:"forbidden"},403);
 if(env.PP_NEON_TARGET!=="production"||!env.PP_NEON_DATABASE_URL)return reply({status:"unavailable"},503);
 try{
  const q=queryFactory(env);
  if(path.endsWith("/status")){
   if(request.method!=="GET")return reply({status:"invalid"},405);
   const rows=first(await q("select public.pp_creative_starter_catalog() as data"),"data");
   return reply({ready:Array.isArray(rows)&&rows.length===5,count:Array.isArray(rows)?rows.length:0},Array.isArray(rows)&&rows.length===5?200:503);
  }
  if(request.method==="GET"){
   const rows=first(await q("select public.pp_creative_starter_catalog() as data"),"data");
   if(!Array.isArray(rows)||rows.length>50||rows.some(r=>typeof r?.product!=="string"||!["en","es"].includes(r.language)||typeof r.title!=="string"||!coverOk(r.cover_url)))return reply({status:"unavailable"},503);
   return reply({resources:rows});
  }
  if(request.method!=="POST")return reply({status:"invalid"},405);
  if(!origins.has(origin))return reply({status:"forbidden"},403);
  if(request.headers.get("Content-Type")?.split(";")[0]!=="application/json"||!/^re_/.test(env.RESEND_API_KEY||""))return reply({status:"unavailable"},503);
  const raw=await request.text();if(raw.length>3000)return reply({status:"invalid"},413);
  let b;try{b=JSON.parse(raw)}catch{return reply({status:"invalid"},400)}
  if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).some(k=>!["product","language","email","marketing_consent","website"].includes(k))||b.website)return reply({status:"invalid"},400);
  const email=typeof b.email==="string"?b.email.trim().toLowerCase():"";
  if(typeof b.product!=="string"||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(b.product)||!["en","es"].includes(b.language)||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof b.marketing_consent!=="boolean")return reply({status:"invalid"},400);
  const claim=first(await q("select public.pp_creative_starter_claim($1::text,$2::text,$3::text,$4::boolean,$5::text) as data",[b.product,b.language,email,b.marketing_consent,await fingerprint(request,env.DOWNLOAD_SIGNING_SECRET)]),"data");
  if(["cooldown","limited"].includes(claim?.status))return reply({status:claim.status,retry_after:claim.retry_after||600},429);
  if(claim?.status==="received")return reply({status:"received"});
  if(claim?.status!=="claimed"||typeof claim.id!=="string"||!resourceOk(claim.source_url)||!coverOk(claim.cover_url)||typeof claim.email_template_id!=="string"||claim.email_template_id.length>200)return reply({status:"unavailable"},409);
  let receipt=null,state="unknown";
  // Retry one ambiguous transport/provider 5xx response with the exact same payload
  // and Resend idempotency key. Never retry a definitive 4xx rejection or create
  // a second claim: a delayed first response must not deliver a second email.
  const payload=JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[email],reply_to:"hello@thelaunchera.com",template:{id:claim.email_template_id,variables:{RESOURCE_URL:claim.source_url,COVER_URL:claim.cover_url}},tags:[{name:"source",value:"pp-creative-freebie"}]});
  const idempotencyKey="pp-creative-freebie-"+claim.id;
  for(let attempt=0;attempt<2;attempt++){
   let response;
   try{response=await sendBounded(send,"https://api.resend.com/emails",{method:"POST",redirect:"manual",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":idempotencyKey},body:payload},15000)}
   catch(error){privateDiagnostic("delivery_transport",{attempt:attempt+1,kind:transportKind(error)});continue}
   const data=response.data;
   if(response.ok&&typeof data?.id==="string"&&/^[A-Za-z0-9_-]{8,128}$/.test(data.id)){receipt=data.id;state="accepted";break}
   privateDiagnostic("delivery_http",{attempt:attempt+1,status:response.status,validReceipt:false});
   if(response.status>=300&&response.status<400){break}
   if(response.status>=400&&response.status<500&&response.status!==409&&response.status!==429){state="failed";break}
  }
  const marked=first(await q("select public.pp_creative_starter_mark($1::uuid,$2::text,$3::text) as ok",[claim.id,state,receipt]),"ok");
  if(marked!==true||!receipt){privateDiagnostic("delivery_mark",{marked:marked===true,state});return reply({status:marked===true?state:"unavailable"},503)}
  await adminNotice(env,claim,email,b.language,send);
  return reply({status:"accepted"});
 }catch(error){privateDiagnostic("handler",{kind:transportKind(error)});return reply({status:"unavailable"},503)}
}
