import {createPopPeelNeonQuery} from "./neon.mjs";

const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const paths=Object.freeze({
 "game-missing-christmas-star":"missing-christmas-star/index.html",
 "game-great-christmas-game":"navidad/index.html",
 "game-wedding-guest-quest":"wedding-guest-quest/index.html",
 "game-sticker-quest":"sticker-quest/index.html"
});
const scenes=new Set(["cookie-kitchen.webp","cover.webp","mailroom.webp","star-door.webp","toy-bench.webp","winter-sky.webp"]);
function specFor(slug,file){
 if(!Object.hasOwn(paths,slug))return null;
 if(file==="index.html")return {key:"games/"+paths[slug],mimes:["text/html","text/html; charset=utf-8"]};
 if(slug==="game-missing-christmas-star"&&scenes.has(file))return {key:"games/missing-christmas-star/assets/"+file,mimes:["image/webp"]};
 return null;
}
// Private bytes only. The future player must use an isolated iframe and migrate
// premium game enhancements/reward calls before this route is enabled.
export async function handlePrivateGameAsset(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/commerce/game-asset")return null;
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
 const slug=url.searchParams.get("slug"),file=url.searchParams.get("file"),spec=specFor(slug,file);
 if(!spec||[...url.searchParams].length!==2||url.searchParams.getAll("slug").length!==1||url.searchParams.getAll("file").length!==1)return fail("not_found",404);
 try{
  const result=await queryFactory(env)("select public.pp_private_game_asset($1::text,$2::text,$3::text) as dispatch",[token,slug,file]);
  if(result.rows?.length!==1)return fail("unavailable",503);
  const raw=result.rows[0].dispatch,d=typeof raw==="string"?JSON.parse(raw):raw;
  if(d?.route==="legacy"&&Object.keys(d).length===1)return fail("legacy_required",404);
  if(d?.route==="denied")return fail("not_found",404);
  if(d?.route!=="worker"||!d.asset)return fail("unavailable",503);
  const a=d.asset,size=Number(a.bytes);
  if(a.key!==spec.key||!spec.mimes.includes(a.mime)||!Number.isSafeInteger(size)||size<12||size>20971520||!/^[a-f0-9]{64}$/.test(a.sha256||""))return fail("unavailable",503);
  const head=await env.ASSETS.head(spec.key);
  if(!head||!head.etag||head.size!==size||!spec.mimes.includes(head.httpMetadata?.contentType))return fail("unavailable",503);
  const obj=await env.ASSETS.get(spec.key,{onlyIf:{etagMatches:head.etag}});
  if(!obj?.body||obj.etag!==head.etag||obj.size!==size||!spec.mimes.includes(obj.httpMetadata?.contentType)){
   await obj?.body?.cancel();return fail("unavailable",503);
  }
  const bytes=await obj.arrayBuffer();
  if(bytes.byteLength!==size)return fail("unavailable",503);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(digest!==a.sha256)return fail("unavailable",503);
  const prefix=new Uint8Array(bytes);
  if(file==="index.html"){
   const html=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
   if(!/^\s*(?:<!doctype\s+html\b|<html\b)/i.test(html)||!/<\/html\s*>\s*$/i.test(html))return fail("unavailable",503);
   // Never serve executable HTML directly from the download origin.
   return Response.json({slug,html},{status:200,headers});
  }
  if(prefix.length<12||String.fromCharCode(...prefix.slice(0,4))!=="RIFF"||String.fromCharCode(...prefix.slice(8,12))!=="WEBP")return fail("unavailable",503);
  headers.set("Content-Type","image/webp");headers.set("Content-Length",String(size));
  return new Response(bytes,{status:200,headers});
 }catch{return fail("unavailable",503);}
}
