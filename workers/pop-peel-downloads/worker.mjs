import { neonReadiness, logNeonConnectivity } from './neon.mjs';
const enc = new TextEncoder();
const allowedOrigins = new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
function responseHeaders(request){
 const h=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Origin"});
 const origin=request.headers.get("Origin");
 if(allowedOrigins.has(origin)){h.set("Access-Control-Allow-Origin",origin);h.set("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");h.set("Access-Control-Expose-Headers","Content-Disposition, Content-Length, Content-Type");}
 return h;
}
const decode=s=>{const b=s.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(b.padEnd(Math.ceil(b.length/4)*4,"=")),c=>c.charCodeAt(0));};

const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
async function verifyImport(request,env,json){
 const token=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
 if(!env.DOWNLOAD_SIGNING_SECRET||env.DOWNLOAD_SIGNING_SECRET.length<32)return json({error:"unavailable"},503);
 let claims;
 try{
  if(token.length>4096||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))throw Error();
  const [payload,sig]=token.split(".");
  const key=await crypto.subtle.importKey("raw",enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,decode(sig),enc.encode("pp-import-v1:"+payload)))throw Error();
  claims=JSON.parse(new TextDecoder().decode(decode(payload)));
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!=="pp-import-v1"||!Number.isSafeInteger(claims.exp)||claims.exp<=now||claims.exp>now+300||! /^[0-9a-f-]{36}$/.test(claims.uid)||! /^[a-z0-9][a-z0-9_-]{0,139}$/.test(claims.slug)||! /^[0-9a-f]{64}$/.test(claims.sha256)||!Number.isSafeInteger(claims.size)||claims.size<33||claims.size>40*1024*1024)throw Error();
  if(claims.draft_sha256!==undefined&&(!/^[0-9a-f]{64}$/.test(claims.draft_sha256)||!Number.isSafeInteger(claims.draft_size)||claims.draft_size<4||claims.draft_size>1048576))throw Error();
 }catch{return json({error:"invalid_import_authorization"},403);}
 const staging="_incoming/"+claims.uid+"/"+claims.sha256+".png";
 const destination="originals/catalog/"+claims.slug+".png";
 try{
  const retry=claims.retry===true;
  const obj=await env.ASSETS.get(retry?destination:staging);
  if(!obj)return json({error:"upload_not_found"},404);
  if(obj.size!==claims.size){await obj.body?.cancel();return json({error:"size_mismatch"},422);}
  const bytes=await obj.arrayBuffer();
  if(bytes.byteLength!==claims.size||hex(await crypto.subtle.digest("SHA-256",bytes))!==claims.sha256)return json({error:"checksum_mismatch"},422);
  const v=new DataView(bytes);
  if(v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(8)!==13||v.getUint32(12)!==0x49484452)return json({error:"invalid_png"},422);
  const width=v.getUint32(16),height=v.getUint32(20);
  if(!width||!height)return json({error:"invalid_dimensions"},422);
  const saved=retry?true:await env.ASSETS.put(destination,bytes,{onlyIf:{etagDoesNotMatch:"*"},sha256:claims.sha256,httpMetadata:{contentType:"image/png"}});
  if(!saved){
   const existing=await env.ASSETS.get(destination);
   if(!existing||existing.size!==claims.size){await existing?.body?.cancel();return json({error:"destination_conflict"},409);}
   if(hex(await crypto.subtle.digest("SHA-256",await existing.arrayBuffer()))!==claims.sha256)return json({error:"destination_conflict"},409);
  }
  // Free Workers must not decode/resize/encode full-resolution PNGs.
  // A browser-produced image is not independent proof of transparency or watermark.
  let draftVerified=false;
  if(claims.draft_sha256){
   const draftKey="drafts/catalog/"+claims.slug+"/"+claims.sha256+"/"+claims.draft_sha256+".jpg";
   const draft=await env.ASSETS.get(draftKey);
   if(draft&&draft.size===claims.draft_size&&draft.httpMetadata?.contentType==="image/jpeg"){
    const data=new Uint8Array(await draft.arrayBuffer());
    draftVerified=data.length===claims.draft_size&&data[0]===255&&data[1]===216&&data[data.length-2]===255&&data[data.length-1]===217&&hex(await crypto.subtle.digest("SHA-256",data))===claims.draft_sha256;
   }else await draft?.body?.cancel();
  }
  return json({ok:true,r2_key:destination,sha256:claims.sha256,size:claims.size,width,height,preview_qa:"pending",preview_key:null,draft_verified:draftVerified});
 }catch{return json({error:"import_storage_unavailable"},503);}
}


// Retain staging for retries; only the exact import namespace is eligible.
// Signed upload URLs expire in five minutes, well before this retention window.
export async function cleanupIncoming(bucket, now=Date.now()){
 const cutoff=now-48*60*60*1000;
 const pattern=/^_incoming\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{64}\.png$/;
 let cursor,deleted=0;
 // Bound each invocation; later daily runs continue draining the prefix.
 for(let page=0;page<20;page++){
  const result=await bucket.list({prefix:"_incoming/",limit:500,...(cursor?{cursor}:{})});
  const expired=result.objects.filter(o=>pattern.test(o.key)&&Number.isFinite(new Date(o.uploaded).getTime())&&new Date(o.uploaded).getTime()<cutoff).map(o=>o.key);
  if(expired.length){await bucket.delete(expired);deleted+=expired.length;}
  if(!result.truncated||!result.cursor)break;
  cursor=result.cursor;
 }
 return deleted;
}

export default {async scheduled(_event,env,ctx){if(env.PP_NEON_TARGET!=="preproduction")ctx.waitUntil(cleanupIncoming(env.ASSETS));ctx.waitUntil(logNeonConnectivity(env));},async fetch(request,env){
 const url=new URL(request.url);
 const headers=responseHeaders(request);
 const json=(data,status=200)=>Response.json(data,{status,headers});
 if(request.method==="OPTIONS"){
  if(!allowedOrigins.has(request.headers.get("Origin"))||!["GET","HEAD"].includes(request.headers.get("Access-Control-Request-Method"))||request.headers.get("Access-Control-Request-Headers"))return json({error:"cors_not_allowed"},403);
  headers.set("Access-Control-Max-Age","600");
  return new Response(null,{status:204,headers});
 }
 if(env.PP_NEON_TARGET==="preproduction" && url.pathname!=="/internal/neon-readiness")return json({error:"preview_storage_disabled"},503);
 if(url.pathname==="/internal/verify-import"&&request.method==="POST")return verifyImport(request,env,json);
 if(url.pathname==="/internal/neon-readiness"&&request.method==="GET")return neonReadiness(request,env,json);
 if(!["GET","HEAD"].includes(request.method)) return json({error:"method_not_allowed"},405);
 if(url.pathname==="/health"){
  try{await env.ASSETS.list({limit:1});return json({service:"Pop & Peel Studio",status:"online",storage:"connected"});}
  catch{return json({status:"storage_unavailable"},503);}
 }
 if(url.pathname!=="/download") return json({error:"authorization_required"},403);
 if(!env.DOWNLOAD_SIGNING_SECRET || env.DOWNLOAD_SIGNING_SECRET.length<32) return json({error:"unavailable"},503);
 const token=url.searchParams.get("token")||"";
 if(token.length>8192 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return json({error:"authorization_required"},403);
 let claims;
 try{
  const [payload,sig]=token.split(".");
  const key=await crypto.subtle.importKey("raw",enc.encode(env.DOWNLOAD_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  if(!await crypto.subtle.verify("HMAC",key,decode(sig),enc.encode(payload))) throw Error();
  claims=JSON.parse(new TextDecoder().decode(decode(payload)));
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!=="pop-peel-downloads" || !Number.isSafeInteger(claims.exp) || claims.exp<=now || claims.exp>now+3600 || typeof claims.key!=="string" || claims.key.length>1024 || !claims.key || /[\x00-\x1f\x7f]/.test(claims.key)) throw Error();
 }catch{return json({error:"invalid_or_expired_authorization"},403);}
 try{
  const object=request.method==="HEAD"?await env.ASSETS.head(claims.key):await env.ASSETS.get(claims.key);
  if(!object) return json({error:"not_found"},404);
  const name=(claims.key.split("/").pop()||"download").replace(/[^a-zA-Z0-9._-]/g,"_");
  headers.set("Content-Type","application/octet-stream");
  headers.set("Content-Disposition",'attachment; filename="'+name+'"');
  headers.set("Content-Length",String(object.size));
  return new Response(request.method==="HEAD"?null:object.body,{status:200,headers});
 }catch{return json({error:"storage_unavailable"},503);}
}};
