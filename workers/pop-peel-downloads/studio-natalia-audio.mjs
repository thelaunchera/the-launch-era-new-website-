import {createPopPeelNeonQuery} from "./neon.mjs";
// Read-only inventory of the four previously transferred private Natalia planner MP3s.
// A measured digest is not proof of identity with the original ElevenLabs export.
export const NATALIA_TRACKS=Object.freeze(["softer-day-es.mp3","softer-day-en.mp3","close-day-es.mp3","close-day-en.mp3"]);
function mp3Header(bytes){
 let i=0;
 if(bytes.length>=10&&bytes[0]===73&&bytes[1]===68&&bytes[2]===51){
  if(bytes.slice(6,10).some(x=>x&128))return false;
  i=10+bytes[6]*2097152+bytes[7]*16384+bytes[8]*128+bytes[9]+((bytes[3]===4&&bytes[5]&16)?10:0);
 }
 return i+4<=bytes.length&&bytes[i]===255&&(bytes[i+1]&224)===224&&(bytes[i+1]&24)!==8&&(bytes[i+1]&6)===2&&(bytes[i+2]&240)!==0&&(bytes[i+2]&240)!==240&&(bytes[i+2]&12)!==12;
}
export async function readNataliaAudioInventory(env){
 if(!env.ASSETS)throw Error("storage_unavailable");
 const rows=[];
 for(const name of NATALIA_TRACKS){
  let status="read_error",size=null,sha256=null;
  try{
   const key="planner-audio/natalia/"+name,head=await env.ASSETS.head(key);
   if(!head)status="missing_object";
   else if(typeof head.etag!=="string"||!head.etag||!Number.isSafeInteger(head.size)||head.size<4||head.size>8*1024*1024||!["audio/mpeg","audio/mp3"].includes(head.httpMetadata?.contentType))status="invalid_metadata";
   else{
    const obj=await env.ASSETS.get(key,{onlyIf:{etagMatches:head.etag}});
    if(!obj?.body||obj.etag!==head.etag||obj.size!==head.size||obj.httpMetadata?.contentType!==head.httpMetadata.contentType){await obj?.body?.cancel();status="changed_during_read";}
    else{
     const b=await obj.arrayBuffer();
     if(b.byteLength!==head.size||!mp3Header(new Uint8Array(b)))status="invalid_mp3";
     else{size=b.byteLength;sha256=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");status="readback_confirmed";}
    }
   }
  }catch{}
  rows.push({name,status,bytes:size,sha256});
 }
 return {rows,confirmed:rows.filter(x=>x.status==="readback_confirmed").length,source_comparison:"not_performed"};
}

// Buyer-only playback. Return small verified MP3 bytes directly; never issue a
// signed URL or expose the R2 key, purchase token or hash in the response.
const playbackOrigins=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
async function smallJson(request){
 const reader=request.body?.getReader();if(!reader)throw Error("missing_body");
 const decoder=new TextDecoder("utf-8",{fatal:true});let length=0,text="";
 try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>2048){await reader.cancel();throw Error("body_too_large");}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}
 finally{reader.releaseLock();}
}
export async function handlePrivateNataliaPlayback(request,env,{queryFactory=createPopPeelNeonQuery}={}){
 const url=new URL(request.url);
 if(url.pathname!=="/planner-audio")return null;
 const origin=request.headers.get("Origin"),headers=new Headers({"Cache-Control":"private, no-store","Vary":"Origin","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"});
 const json=(error,status)=>Response.json({error},{status,headers});
 if(!playbackOrigins.has(origin))return json("not_found",404);
 headers.set("Access-Control-Allow-Origin",origin);
 headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
 headers.set("Access-Control-Allow-Headers","Content-Type");
 if(url.search)return json("not_found",404);
 if(request.method==="OPTIONS"){
  if(request.headers.get("Access-Control-Request-Method")!=="POST"||!(request.headers.get("Access-Control-Request-Headers")||"").split(",").every(x=>!x.trim()||x.trim().toLowerCase()==="content-type"))return json("not_found",404);
  return new Response(null,{status:204,headers});
 }
 if(request.method!=="POST")return json("method_not_allowed",405);
 if(env.PP_NEON_TARGET!=="production"||!env.ASSETS)return json("unavailable",503);
 if(!/^application\/json(?:\s*;.*)?$/i.test(request.headers.get("Content-Type")||""))return json("not_found",404);
 let body;try{body=await smallJson(request);}catch{return json("not_found",404);}
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==4||
 !["purchase_token","edition","lang","track"].every(k=>Object.hasOwn(body,k)&&typeof body[k]==="string")||
 !/^[A-Za-z0-9_-]{43}$/.test(body.purchase_token)||!["everyday","wellness","creative","money"].includes(body.edition)||
 !["en","es"].includes(body.lang)||!["soft","close"].includes(body.track))return json("not_found",404);
 try{
  const q=queryFactory(env),r=await q("select public.pp_private_planner_natalia_audio($1::text,$2::text,$3::text,$4::text) as data",[body.purchase_token,body.edition,body.lang,body.track]);
  if(r.rows?.length!==1)return json("unavailable",503);
  const raw=r.rows[0].data,source=typeof raw==="string"?JSON.parse(raw):raw;
  if(source===null)return json("not_found",404);
  const name=(body.track==="soft"?"softer-day-":"close-day-")+body.lang+".mp3",key="planner-audio/natalia/"+name;
  if(!source||source.key!==key||source.mime!=="audio/mpeg"||!Number.isSafeInteger(source.bytes)||source.bytes<4||source.bytes>8*1024*1024||!/^[a-f0-9]{64}$/.test(source.sha256||""))return json("unavailable",503);
  const head=await env.ASSETS.head(key);
  if(!head||typeof head.etag!=="string"||!head.etag||head.size!==source.bytes||!["audio/mpeg","audio/mp3"].includes(head.httpMetadata?.contentType))return json("unavailable",503);
  const obj=await env.ASSETS.get(key,{onlyIf:{etagMatches:head.etag}});
  if(!obj?.body||obj.etag!==head.etag||obj.size!==source.bytes||obj.httpMetadata?.contentType!==head.httpMetadata.contentType){await obj?.body?.cancel();return json("unavailable",503);}
  const bytes=await obj.arrayBuffer();
  if(bytes.byteLength!==source.bytes||!mp3Header(new Uint8Array(bytes)))return json("unavailable",503);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(digest!==source.sha256)return json("unavailable",503);
  headers.set("Content-Type","audio/mpeg");headers.set("Content-Length",String(bytes.byteLength));headers.set("Content-Disposition","inline");
  return new Response(bytes,{status:200,headers});
 }catch{return json("unavailable",503);}
}
