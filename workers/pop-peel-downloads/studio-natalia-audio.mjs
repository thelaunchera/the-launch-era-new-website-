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
