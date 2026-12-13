import {createPopPeelNeonQuery} from "./neon.mjs";
const base="https://downloads.thelaunchera.com",origin="https://thelaunchera.com",enc=new TextEncoder();
const allowed=new Set(["fitness-freebie-cardio","fitness-freebie-lunge","fitness-freebie-pilates","fitness-freebie-strength","fitness-freebie-yoga"]);
const tokenPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$/;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
const value=(r,k)=>r.rows?.[0]?.[k];
const asJson=v=>typeof v==="string"?JSON.parse(v):v;
async function pack(env,q,now){
 const assets=asJson(value(await q("select public.pp_starter_assets() as assets"),"assets"));
 if(!Array.isArray(assets)||assets.length!==5||new Set(assets.map(a=>a.id)).size!==5||assets.some(a=>!allowed.has(a.id)||a.key!=="originals/catalog/"+a.id+".png"||typeof a.title!=="string"||!Number.isSafeInteger(Number(a.size))||Number(a.size)<=33))throw Error("pack unavailable");
 const headers=await Promise.all(assets.map(a=>env.ASSETS.head(a.key)));
 if(headers.some((h,i)=>!h||h.size!==Number(assets[i].size)))throw Error("pack unavailable");
 const key=await crypto.subtle.importKey("raw",enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return Promise.all(assets.map(async a=>{
  const payload=b64(enc.encode(JSON.stringify({aud:"pop-peel-downloads",key:a.key,exp:Math.floor(now/1000)+600})));
  const sig=b64(await crypto.subtle.sign("HMAC",key,enc.encode(payload)));
  return {id:a.id,title:a.title,url:base+"/download?token="+payload+"."+sig};
 }));
}
export async function handleStarterPack(request,env,{queryFactory=createPopPeelNeonQuery,now=Date.now}={}){
 const path=new URL(request.url).pathname;if(!["/freebies/starter-pack","/freebies/starter-pack/status"].includes(path))return null;
 const headers={"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Vary":"Origin","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"};
 const out=(data,status=200)=>Response.json(data,{status,headers});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(env.PP_NEON_TARGET!=="production"||!env.ASSETS||!env.DOWNLOAD_SIGNING_SECRET||env.DOWNLOAD_SIGNING_SECRET.length<32)return out({error:"unavailable"},503);
 try{
  const q=queryFactory(env);
  if(path.endsWith("/status")){
   if(request.method!=="GET")return out({error:"method"},405);
   const state=asJson(value(await q("select public.pp_marketing_ready() as state"),"state"));
   const ready=state?.enabled===true&&env.PP_MARKETING_CAMPAIGNS_ENABLED==="true";
   // A readiness check validates all five private objects without returning their keys or URLs.
   await pack(env,q,now());return out({ready,assets_ready:true,count:5});
  }
  if(request.method!=="POST")return out({error:"method"},405);
  if(request.headers.get("Origin")!==origin)return out({error:"forbidden"},403);
  const raw=await request.text();if(raw.length>2048)return out({error:"invalid"},400);let d;try{d=JSON.parse(raw)}catch{return out({error:"invalid"},400)}
  if(!d||typeof d!=="object"||Array.isArray(d))return out({error:"invalid"},400);
  if(d.action==="confirm"||d.action==="download"){
   if(!tokenPattern.test(d.token||"")||Object.keys(d).some(k=>!["action","token"].includes(k)))return out({error:"invalid"},400);
   const stickers=await pack(env,q,now());
   if(value(await q("select public.pp_starter_link($1::text,$2::boolean) as ok",[d.token,d.action==="confirm"]),"ok")!==true)return out({error:"invalid_link"},403);
   return out({stickers});
  }
  if(env.PP_MARKETING_CAMPAIGNS_ENABLED!=="true")return out({error:"unavailable"},503);
  const email=typeof d.email==="string"?d.email.trim().toLowerCase():"";
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["en","es"].includes(d.language)||typeof d.consent!=="boolean"||Object.keys(d).some(k=>!["email","language","consent"].includes(k)))return out({error:"invalid"},400);
  const stickers=await pack(env,q,now());
  const result=asJson(value(await q("select public.pp_starter_register($1::text,$2::text,$3::boolean) as data",[email,d.language,d.consent]),"data"));
  if(result?.limited===true)return out({error:"try_later"},429);
  if(result?.ready!==true)return out({error:"unavailable"},503);
  return out({stickers,subscription_recorded:result.subscription_recorded===true,verification_pending:false});
 }catch{return out({error:"unavailable"},503)}
}
