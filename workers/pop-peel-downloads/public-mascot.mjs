import {createPopPeelNeonQuery} from "./neon.mjs";
const id="20261128-creator-coffee-and-work-girl";
const key="previews/planner-mascot-v2/640/"+id+".png";
const max=4*1024*1024;
export async function handlePublicMascot(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(!url.pathname.startsWith("/public/mascot/"))return null;
 const headers={"Cache-Control":"no-store","Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, HEAD, OPTIONS","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; sandbox","Referrer-Policy":"no-referrer"};
 const fail=(error,status)=>Response.json({error},{status,headers});
 if(url.pathname!=="/public/mascot/"+id||url.search)return fail("not_found",404);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(!["GET","HEAD"].includes(request.method))return fail("method_not_allowed",405);
 if(env.PP_NEON_TARGET!=="production"||env.PP_PUBLIC_CATALOG_ENABLED!=="true"||!env.ASSETS)return fail("preview_unavailable",503);
 try{
  const r=await queryFactory(env)("select public.pp_public_preview_source($1::text) as data",[id]);
  const raw=r.rows?.[0]?.data,source=typeof raw==="string"?JSON.parse(raw):raw;
  if(source?.public_id!==id)return fail("not_found",404);
  // Only the previously generated, purpose-specific preview. Never read originals or generate on anonymous requests.
  const obj=await env.ASSETS.get(key);
  if(!obj)return fail("preview_not_ready",503);
  if(!Number.isSafeInteger(obj.size)||obj.size<45||obj.size>max||obj.httpMetadata?.contentType!=="image/png"){await obj.body?.cancel();return fail("preview_not_ready",503);}
  const bytes=new Uint8Array(await obj.arrayBuffer());
  if(bytes.length!==obj.size||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return fail("preview_not_ready",503);
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(d.getUint32(8)!==13||d.getUint32(12)!==0x49484452||d.getUint32(16)!==640||d.getUint32(20)!==640||bytes[24]!==8||bytes[25]!==6||d.getUint32(bytes.length-8)!==0x49454e44)return fail("preview_not_ready",503);
  return new Response(request.method==="HEAD"?null:bytes,{headers:{...headers,"Content-Type":"image/png","Content-Length":String(bytes.length),"X-Asset-Source":"R2-mascot-preview-cache"}});
 }catch{return fail("preview_unavailable",503);}
}
