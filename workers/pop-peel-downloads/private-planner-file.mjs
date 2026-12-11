import {createPopPeelNeonQuery} from "./neon.mjs";

const origins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
function fileSpec(name){
 if(typeof name!=="string"||name.length>80)return null;
 if(/^(wedding-party-planner-digital|wedding-party-planner-printable)\.pdf$/.test(name))
  return {key:"planner-delivery/wedding-party-planner/v1/"+name,mime:"application/pdf"};
 if(/^(everyday|wellness|creative|money)_planner_(en|es)\.pdf$/.test(name))
  return {key:"planner-delivery/v2/"+name,mime:"application/pdf"};
 if(/^(everyday|wellness|creative|money)_stickers_(en|es)\.png$/.test(name))
  return {key:"planner-delivery/v1/"+name,mime:"image/png"};
 return null;
}
export async function handlePrivatePlannerFile(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/commerce/planner-file")return null;
 const headers=new Headers({"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
 const fail=(error,status)=>Response.json({error},{status,headers});
 const origin=request.headers.get("Origin");
 if(!origins.has(origin))return fail("not_found",404);
 headers.set("Access-Control-Allow-Origin",origin);
 headers.set("Access-Control-Allow-Methods","GET, OPTIONS");
 headers.set("Access-Control-Allow-Headers","Authorization");
 headers.set("Access-Control-Expose-Headers","Content-Disposition, Content-Length, Content-Type");
 if(request.method==="OPTIONS"){
  if(request.headers.get("Access-Control-Request-Method")!=="GET"||
   !(request.headers.get("Access-Control-Request-Headers")||"").split(",").every(x=>!x.trim()||x.trim().toLowerCase()==="authorization"))return fail("not_found",404);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=="GET")return fail("method_not_allowed",405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_PLANNER_FILE_DELIVERY_ENABLED!=="true"||!env.ASSETS)return fail("unavailable",503);
 const token=request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!token)return fail("authorization_required",401);
 const name=url.searchParams.get("file"),spec=fileSpec(name);
 if(!spec||[...url.searchParams].length!==1)return fail("not_found",404);
 try{
  const result=await queryFactory(env)("select public.pp_private_planner_file_route($1::text,$2::text) as dispatch",[token,name]);
  if(result.rows?.length!==1)return fail("unavailable",503);
  const raw=result.rows[0].dispatch,dispatch=typeof raw==="string"?JSON.parse(raw):raw;
  if(dispatch?.route==="legacy"&&Object.keys(dispatch).length===1)return fail("legacy_required",404);
  if(dispatch?.route==="denied")return fail("not_found",404);
  if(dispatch?.route!=="worker"||!dispatch.asset)return fail("unavailable",503);
  const source=dispatch.asset;
  const size=Number(source?.bytes);
  if(!source||source.key!==spec.key||source.mime!==spec.mime||
     !Number.isSafeInteger(size)||size<8||size>20971520||!/^[a-f0-9]{64}$/.test(source.sha256||""))return fail("unavailable",503);
  const head=await env.ASSETS.head(spec.key);
  if(!head||!head.etag||head.size!==size||head.httpMetadata?.contentType!==spec.mime)return fail("unavailable",503);
  const object=await env.ASSETS.get(spec.key,{onlyIf:{etagMatches:head.etag}});
  if(!object?.body||object.etag!==head.etag||object.size!==size||object.httpMetadata?.contentType!==spec.mime){
   await object?.body?.cancel();return fail("unavailable",503);
  }
  const bytes=await object.arrayBuffer();
  if(bytes.byteLength!==size)return fail("unavailable",503);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(digest!==source.sha256)return fail("unavailable",503);
  const prefix=new Uint8Array(bytes);
  const magic=spec.mime==="application/pdf"?[37,80,68,70,45]:[137,80,78,71,13,10,26,10];
  if(!magic.every((v,i)=>prefix[i]===v))return fail("unavailable",503);
  headers.set("Content-Type",spec.mime);
  headers.set("Content-Length",String(size));
  headers.set("Content-Disposition",'attachment; filename="'+name+'"');
  return new Response(bytes,{status:200,headers});
 }catch{return fail("unavailable",503);}
}
