import {createPopPeelNeonQuery} from "./neon.mjs";

const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
export const questRewardIds=Object.freeze(["creator-blue-pencil-girl","creator-camera-girl","creator-coffee-on-the-go","creator-laptop-girl","creator-hello-creative-girl","creator-pink-goal","creator-lavender-idea","creator-podcast-microphone","creator-cream-bunny","creator-creative-wolf","creator-lavender-kitten","creator-playful-puppy"]);
const allowed=new Set(questRewardIds);
const validSize=n=>Number.isSafeInteger(n)&&n>=8&&n<=20971520;
export async function handlePrivateQuestRewards(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/commerce/game-rewards")return null;
 const headers=new Headers({"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; sandbox; frame-ancestors 'none'"});
 const fail=(error,status)=>Response.json({error},{status,headers});
 const origin=request.headers.get("Origin");
 if(!origins.has(origin))return fail("not_found",404);
 headers.set("Access-Control-Allow-Origin",origin);
 headers.set("Access-Control-Allow-Methods","GET, OPTIONS");
 headers.set("Access-Control-Allow-Headers","Authorization");
 headers.set("Access-Control-Expose-Headers","Content-Type, Content-Length, Content-Disposition");
 if(request.method==="OPTIONS"){
  if(request.headers.get("Access-Control-Request-Method")!=="GET"||!(request.headers.get("Access-Control-Request-Headers")||"").split(",").every(x=>!x.trim()||x.trim().toLowerCase()==="authorization"))return fail("not_found",404);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=="GET")return fail("method_not_allowed",405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_GAME_ASSET_DELIVERY_ENABLED!=="true"||!env.ASSETS)return fail("unavailable",503);
 const token=request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!token)return fail("authorization_required",401);
 const list=url.searchParams.get("list")==="1",id=url.searchParams.get("sticker");
 if([...url.searchParams].length!==1||(!list&&!allowed.has(id)))return fail("not_found",404);
 try{
  const result=await queryFactory(env)("select public.pp_private_quest_rewards($1::text,$2::text) as dispatch",[token,list?null:id]);
  if(result.rows?.length!==1)return fail("unavailable",503);
  const raw=result.rows[0].dispatch,d=typeof raw==="string"?JSON.parse(raw):raw;
  if(d?.route==="legacy"&&Object.keys(d).length===1)return fail("legacy_required",404);
  if(d?.route==="denied")return fail("not_found",404);
  if(d?.route!=="worker")return fail("unavailable",503);
  if(list){
   if(!Array.isArray(d.stickers)||d.stickers.length!==12||!questRewardIds.every((id,i)=>d.stickers[i]?.id===id))return fail("unavailable",503);
   const stickers=d.stickers.map(s=>({id:s.id,title:s.title,category:s.category,source_bytes:Number(s.source_bytes)}));
   if(stickers.some(s=>typeof s.title!=="string"||typeof s.category!=="string"||!validSize(s.source_bytes)))return fail("unavailable",503);
   return Response.json({stickers},{headers});
  }
  const a=d.asset,size=Number(a?.bytes);
  if(!a||typeof a.key!=="string"||!/^originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}\.png$/.test(a.key)||a.key.includes("..")||a.mime!=="image/png"||!validSize(size)||!/^[a-f0-9]{64}$/.test(a.sha256||""))return fail("unavailable",503);
  const head=await env.ASSETS.head(a.key);
  if(!head?.etag||head.size!==size||head.httpMetadata?.contentType!=="image/png")return fail("unavailable",503);
  const obj=await env.ASSETS.get(a.key,{onlyIf:{etagMatches:head.etag}});
  if(!obj?.body||obj.etag!==head.etag||obj.size!==size||obj.httpMetadata?.contentType!=="image/png"){
   await obj?.body?.cancel();return fail("unavailable",503);
  }
  const bytes=await obj.arrayBuffer(),b=new Uint8Array(bytes);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(bytes.byteLength!==size||digest!==a.sha256||![137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return fail("unavailable",503);
  headers.set("Content-Type","image/png");headers.set("Content-Length",String(size));
  headers.set("Content-Disposition",'inline; filename="'+id+'.png"');
  return new Response(bytes,{status:200,headers});
 }catch{return fail("unavailable",503);}
}
