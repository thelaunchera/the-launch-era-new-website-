import {generatedHeroes} from "./email-visual-generated.mjs";
import {createPopPeelNeonQuery} from "./neon.mjs";
import {authenticatedAdmin} from "./studio-neon-admin-auth.mjs";
import {defaultLogo,defaultGiftHero} from "./email-visual-defaults.mjs";
import {PNG} from "pngjs";

const root="https://downloads.thelaunchera.com";
const storefront="https://thelaunchera.com/pop-and-peel/";
const hash=/^[a-f0-9]{64}$/;
const roles=new Set(["logo","hero"]);
export const emailTemplateIds=Object.freeze([
 ...["purchase","card-gift","mini-planner","business-surprise","followup-day1","followup-day3","followup-day7","fitness-freebie","inquiry","order-access","sticker-drop"].flatMap(k=>["en","es"].map(l=>k+"-"+l)),
 ...["notion","canva"].flatMap(k=>["en","es"].map(l=>"creative-"+k+"-"+l)),
 "creative-90s",
 ...["subscriber","buyer","creative"].flatMap(k=>[0,1,3,6,10].flatMap(d=>["en","es"].map(l=>k+"-day"+d+"-"+l))),
 ...[14,18,23,30].flatMap(d=>["en","es"].map(l=>"promo-day"+d+"-"+l))
]);
const ids=new Set(emailTemplateIds);
const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const keyFor=d=>"email-visuals/"+d+".png";
const bytes=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
const asObject=v=>typeof v==="string"?JSON.parse(v):v||{};
const row=(r,k)=>r.rows?.[0]?.[k];
export const emailVisualUrl=(template,role,version="v1")=>root+"/email-visuals/"+template+"/"+role+"?v="+encodeURIComponent(version);
export async function emailVisuals(query,template){
 if(!ids.has(template))throw Error("Email template unavailable");
 let cfg={};try{cfg=asObject(row(await query("select public.pp_email_visuals_get($1::text) as data",[template]),"data"))}catch{}
 return Object.fromEntries([...roles].map(role=>[role,hash.test(cfg[role]||"")?root+"/email-visuals/file/"+cfg[role]+".png":emailVisualUrl(template,role,"20261212")]));
}
const coverDefaults={
 "creative-canva-en":"assets/pp-creative-freebie-canva-en.jpg","creative-canva-es":"assets/pp-creative-freebie-canva-es.jpg",
 "creative-notion-en":"assets/pp-creative-freebie-notion-en.jpg","creative-notion-es":"assets/pp-creative-freebie-notion-es.jpg","creative-90s":"assets/pp-freebie-90s-cartoon-stickers.png",
 "mini-planner-en":"planners/engine/cover-previews/01-blush-lavender.webp","mini-planner-es":"planners/engine/cover-previews/01-blush-lavender.webp"
};
async function publicDefault(template,role,http,source){
 if(role==="logo")return {body:bytes(defaultLogo),type:"image/png"};
 const heroKey=template.startsWith("card-gift-")?"card-gift":template.startsWith("mini-planner-")?"mini-planner":Object.hasOwn(coverDefaults,template)?template:"general";
 // Only an explicitly configured legacy public marketing R2 photo overrides the
 // packaged product default. No network fetch is required for normal product images.
 const legacyArt=typeof source==="string"&&/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(source);
 if(legacyArt){
  try{const res=await http(source,{redirect:"error",signal:AbortSignal.timeout(4000)});const type=res.headers.get("Content-Type")?.split(";")[0];if(res.ok&&["image/png","image/jpeg","image/webp"].includes(type)){const body=await res.arrayBuffer();if(body.byteLength>0&&body.byteLength<=3*1024*1024)return {body,type}}}catch{}
 }
 if(typeof generatedHeroes[heroKey]==="string")return {body:bytes(generatedHeroes[heroKey]),type:"image/jpeg"};
 // The approved envelope is a last-resort fallback for an unbuilt preview, not the default for all live products.
 return {body:bytes(defaultGiftHero),type:"image/webp"};
}
function imageResponse(request,body,type,immutable=false){
 return new Response(request.method==="HEAD"?null:body,{status:200,headers:{"Content-Type":type,"Cache-Control":immutable?"public, max-age=31536000, immutable":"public, max-age=60, must-revalidate","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"cross-origin"}});
}
async function imageObject(bucket,d){
 if(!hash.test(d||""))return null;
 const obj=await bucket.get(keyFor(d));if(!obj||obj.httpMetadata?.contentType!=="image/png"||obj.customMetadata?.sha256!==d)return null;
 return obj;
}
async function bounded(request,max){
 const size=Number(request.headers.get("Content-Length")||0);if(size>max)throw Error("too_large");
 const reader=request.body?.getReader();if(!reader)throw Error("missing_body");let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error("too_large")}chunks.push(value)}}finally{reader.releaseLock()}
 const out=new Uint8Array(n);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length}return out;
}
function validatePng(data){
 if(data.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>data[i]===v))return false;
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),w=view.getUint32(16),h=view.getUint32(20);
 if(!w||!h||w>1200||h>1200||w*h>1440000)return false;
 try{const decoded=PNG.sync.read(Buffer.from(data),{checkCRC:true});return decoded.width===w&&decoded.height===h}catch{return false}
}
// Immutable email-only image upload. Does not change a template or send mail.
async function storeEmailArt(request,bucket){
 if(request.headers.get("Content-Type")!=="image/png")throw Error("invalid_image");
 const data=await bounded(request,6*1024*1024);if(!validatePng(data))throw Error("invalid_image");
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
 const exists=await bucket.head(keyFor(digest));
 if(!exists)await bucket.put(keyFor(digest),data,{httpMetadata:{contentType:"image/png"},customMetadata:{sha256:digest}});
 const check=await bucket.head(keyFor(digest));
 if(check?.size!==data.length||check?.httpMetadata?.contentType!=="image/png"||check?.customMetadata?.sha256!==digest)throw Error("asset_verification");
 return digest;
}
export const canonicalEmailArt=u=>typeof u==="string"&&/^https:\/\/downloads\.thelaunchera\.com\/email-visuals\/file\/[a-f0-9]{64}\.png$/.test(u);
export async function verifyCanonicalEmailArt(url,bucket){
 if(!canonicalEmailArt(url)||!bucket)return false;
 try{
  const digest=url.slice(-68,-4),key=keyFor(digest),head=await bucket.head(key);
  if(!head||head.httpMetadata?.contentType!=="image/png"||head.customMetadata?.sha256!==digest||!Number.isSafeInteger(head.size)||head.size<33||head.size>6*1024*1024)return false;
  const file=await bucket.get(key,{range:{offset:0,length:8},onlyIf:{etagMatches:head.etag}});
  if(!file?.body)return false;
  const bytes=new Uint8Array(await file.arrayBuffer());return bytes.length===8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 }catch{return false}
}
export async function handleEmailVisuals(request,env,{authorize=authenticatedAdmin,queryFactory=createPopPeelNeonQuery,http=(url,options)=>globalThis.fetch(url,options)}={}){
 const u=new URL(request.url),parts=u.pathname.split("/");
 if(parts[1]!=="email-visuals")return null;
 const origin=request.headers.get("Origin"),headers={"Cache-Control":"no-store","Vary":"Origin","X-Content-Type-Options":"nosniff"};
 if(origins.has(origin))Object.assign(headers,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"});
 const reply=(data,status=200)=>Response.json(data,{status,headers});
 if(env.PP_NEON_TARGET!=="production"||!env.ASSETS)return reply({error:"unavailable"},503);
 try{
  if(parts[2]==="file"&&parts.length===4&&/^[a-f0-9]{64}\.png$/.test(parts[3])&&["GET","HEAD"].includes(request.method)){
   const obj=await imageObject(env.ASSETS,parts[3].slice(0,-4));return obj?imageResponse(request,obj.body,"image/png",true):reply({error:"not_found"},404);
  }
  if(parts[2]!=="admin"&&parts.length===4&&ids.has(parts[2])&&roles.has(parts[3])&&["GET","HEAD"].includes(request.method)){
   let d;try{const q=queryFactory(env);d=asObject(row(await q("select public.pp_email_visuals_get($1::text) as data",[parts[2]]),"data"))[parts[3]]}catch{}
   const obj=await imageObject(env.ASSETS,d).catch(()=>null);if(obj)return imageResponse(request,obj.body,"image/png");
   const def=await publicDefault(parts[2],parts[3],http,u.searchParams.get("source"));return imageResponse(request,def.body,def.type);
  }
  if(parts[2]!=="admin"||!origins.has(origin))return reply({error:"not_found"},404);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(!await authorize(request,undefined,env,queryFactory))return reply({error:"forbidden"},403);
  if(parts.length===4&&parts[3]==="upload"&&request.method==="POST"){
   if(u.search)return reply({error:"invalid_request"},400);
   try{const d=await storeEmailArt(request,env.ASSETS);return reply({ok:true,r2_verified:true,image_url:root+"/email-visuals/file/"+d+".png"})}
   catch(e){return reply({error:e?.message==="too_large"?"too_large":e?.message==="invalid_image"?"invalid_image":"unavailable"},e?.message==="too_large"?413:e?.message==="invalid_image"?400:503)}
  }
  const q=queryFactory(env);
  if(parts.length===3&&request.method==="GET"){
   const all=asObject(row(await q("select public.pp_email_visuals_list() as data"),"data"));
   const items=emailTemplateIds.map(id=>{
    const cfg=asObject(all[id]);
    return {id,...Object.fromEntries([...roles].map(role=>[role,hash.test(cfg[role]||"")?root+"/email-visuals/file/"+cfg[role]+".png":emailVisualUrl(id,role,"20261212")]))};
   });return reply({items});
  }
  if(parts.length===5&&["purchase-en","purchase-es"].includes(parts[3])&&parts[4]==="preview"&&request.method==="POST"){
   const recipient=env.PP_MARKETING_PREVIEW_EMAIL;
   if(typeof recipient!=="string"||recipient.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||!/^re_/.test(env.RESEND_API_KEY||"")){console.error(JSON.stringify({component:"pp-purchase-preview",stage:"configuration"}));return reply({error:"preview_unavailable"},503);}
   // No caller-supplied recipient, order ID, purchase, or delivery credential.
   const raw=await request.text();if(raw.length>200)return reply({error:"invalid_request"},400);
   let data;try{data=JSON.parse(raw)}catch{return reply({error:"invalid_request"},400)}
   if(!data||Object.keys(data).length!==1||typeof data.request_id!=="string"||!/^[0-9a-f-]{36}$/.test(data.request_id))return reply({error:"invalid_request"},400);
   const es=parts[3]==="purchase-es",art=await emailVisuals(q,parts[3]);
   const subject=es?"[PRUEBA] ¡Gracias por tu compra! | Pop & Peel Studio":"[TEST] Thank you for your purchase! | Pop & Peel Studio";
   const title=es?"¡Compra confirmada!":"Purchase confirmed!";
   const copy=es?"Tus productos digitales ya están disponibles.":"Your digital products are ready to access.";
   const notice=es?"Vista previa de imágenes. No es una compra real ni contiene enlaces privados.":"Image preview only. This is not a real purchase and contains no private links.";
   const html='<html lang="'+(es?"es":"en")+'"><body style="margin:0;padding:24px;background:#FAF8F3;font-family:Arial;color:#30272e"><div style="max-width:520px;margin:auto;background:#fff;border-radius:22px;padding:24px">'+logoMarkup(art.logo)+'<h1 style="color:#743b58">'+title+'</h1>'+heroMarkup(art.hero)+'<p>'+copy+'</p><p style="font-size:12px;color:#666">'+notice+'</p></div></body></html>';
   let res,receipt;const controller=typeof AbortSignal.timeout==="function"?null:new AbortController(),timer=controller?setTimeout(()=>controller.abort(),15000):null;
   try{
    res=await http("https://api.resend.com/emails",{method:"POST",redirect:"manual",signal:controller?controller.signal:AbortSignal.timeout(15000),headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pp-purchase-visual-preview/"+parts[3]+"/"+data.request_id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[recipient],reply_to:"hello@thelaunchera.com",subject,html,text:title+"\n\n"+copy+"\n\n"+notice})});
    receipt=await res.json().catch(()=>null);
   }catch(e){console.error(JSON.stringify({component:"pp-purchase-preview",stage:"transport",kind:["TypeError","AbortError","TimeoutError","NetworkError"].includes(e?.name)?e.name:"OtherError"}));return reply({error:"preview_transport"},503)}
   finally{if(timer!==null)clearTimeout(timer)}
   if(!res.ok||typeof receipt?.id!=="string"||!/^[A-Za-z0-9_-]{8,128}$/.test(receipt.id)){console.error(JSON.stringify({component:"pp-purchase-preview",stage:"provider",status:res.status}));return reply({error:"preview_unconfirmed"},503)}
   return reply({ok:true});
  }
  if(parts.length!==5||!ids.has(parts[3])||!roles.has(parts[4])||request.method!=="POST")return reply({error:"invalid_request"},400);
  const template=parts[3],role=parts[4];let d=null;
  if(u.searchParams.get("reset")!=="1"){
   if(request.headers.get("Content-Type")!=="image/png")return reply({error:"invalid_image"},400);
   const data=await bounded(request,6*1024*1024);if(!validatePng(data))return reply({error:"invalid_image"},400);
   d=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
   const exists=await env.ASSETS.head(keyFor(d));
   if(!exists)await env.ASSETS.put(keyFor(d),data,{httpMetadata:{contentType:"image/png"},customMetadata:{sha256:d}});
   const check=await env.ASSETS.head(keyFor(d));if(check?.size!==data.length||check?.httpMetadata?.contentType!=="image/png"||check?.customMetadata?.sha256!==d)throw Error("asset_verification");
  }
  const cfg=asObject(row(await q("select public.pp_email_visuals_set($1::text,$2::text,$3::text) as data",[template,role,d]),"data"));
  if(cfg[role]!==d)throw Error("save_verification");
  return reply({ok:true,url:d?root+"/email-visuals/file/"+d+".png":emailVisualUrl(template,role,"20261212")});
 }catch{return reply({error:"unavailable"},503)}
}
export const logoMarkup=url=>'<img src="'+url+'" width="150" alt="Pop &amp; Peel Studio" style="display:block;width:150px;max-width:100%;height:auto;margin:0 auto;border:0">';
export const heroMarkup=url=>'<img src="'+url+'" width="480" alt="" style="display:block;width:100%;max-width:480px;height:auto;margin:18px auto;border:0;border-radius:14px">';
export async function applyPurchaseVisuals(html,locale,query){
 const art=await emailVisuals(query,"purchase-"+(locale==="es"?"es":"en"));
 // Existing product thumbnails and bonus covers stay intact.
 const hasProductPhoto=/<img\b[^>]+alt="Purchased design"/i.test(html);
 let next=html.replace(/<img\b[^>]+(?:checkout-logo(?:-email)?\.png|EBC0DB93-10EE-4BC1-AC38-A0C151BAFA64\.png|\/assets\/logo\.svg)[^>]*>/i,logoMarkup(art.logo));
 if(next===html)next=next.replace(/<body\b[^>]*>/i,m=>m+logoMarkup(art.logo));
 if(hasProductPhoto){const cfg=asObject(row(await query("select public.pp_email_visuals_get($1::text) as data",["purchase-"+(locale==="es"?"es":"en")]).catch(()=>({rows:[]})),"data"));if(hash.test(cfg.hero||""))next=next.replace(/<img\b[^>]+alt="Purchased design"[^>]*>/i,heroMarkup(art.hero))}
 else next=next.replace(/<\/h1>/i,"</h1>"+heroMarkup(art.hero));
 return next;
}
