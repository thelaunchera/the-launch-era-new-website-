import {freezeCardDecorations} from "./private-card-decor-snapshot.mjs";
import {mediaData} from "./private-card-personalization.mjs";
import {cleanPeel,peelNeedsSheet} from "./private-card-peel.mjs";
// Existing card draft quota and immutable media ledger; no public R2 URLs.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const origin="https://thelaunchera.com";
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
const num=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
function media(value,kind){
 if(value===undefined||value===null||value==="")return null;
 if(typeof value!=="string")throw Error("invalid_media");
 const re=kind==="photo"?/^data:(image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/:/^data:(audio\/(?:mp4|webm|mpeg|ogg|wav|x-wav|x-m4a))(?:;codecs=[a-zA-Z0-9._-]+)?;base64,([A-Za-z0-9+/]+={0,2})$/;
 const m=re.exec(value),max=kind==="photo"?360000:2097152;
 if(!m||m[2].length>Math.ceil(max/3)*4)throw Error("invalid_media");
 const b=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0)),tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n)),mime=m[1]==="audio/x-wav"?"audio/wav":m[1]==="audio/x-m4a"?"audio/mp4":m[1];
 if(b.length<(kind==="photo"?128:16)||b.length>max)throw Error("invalid_media");
 const valid=mime==="image/jpeg"?b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217:mime==="audio/mp4"?tag(4,4)==="ftyp":mime==="audio/webm"?b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163:mime==="audio/ogg"?tag(0,4)==="OggS":mime==="audio/wav"?tag(0,4)==="RIFF"&&tag(8,4)==="WAVE":tag(0,3)==="ID3"||(b[0]===255&&(b[1]&224)===224);
 if(!valid)throw Error("invalid_media");
 return {bytes:b,mime};
}
const allowed=(v,values)=>typeof v==="string"&&values.includes(v);
const color=v=>typeof v==="string"&&/^#[a-f0-9]{6}$/i.test(v);
function settings(v){
 if(!obj(v)||Object.keys(v).some(k=>!["frontOnly","frontText","coverRef","atelierDesign","font","color","audioKind","reveal","curtain","intro","back","stickers","peel"].includes(k)))throw Error("invalid_settings");
 const s=structuredClone(v);
 if(s.peel!==undefined){
  // A peel card carries only its own state plus one private picture sheet and one audio file.
  if(Object.keys(s).some(k=>!["peel","back","audioKind"].includes(k))||(s.back!==undefined&&(!obj(s.back)||Object.keys(s.back).some(k=>k!=="photo"))))throw Error("invalid_settings");
  s.peel=cleanPeel(s.peel);
  if(peelNeedsSheet(s.peel)!==!!s.back?.photo)throw Error("invalid_settings");
 }
 if(s.coverRef!==undefined&&!UUID.test(s.coverRef))throw Error("invalid_settings");
 if(s.frontOnly!==undefined&&typeof s.frontOnly!=="boolean")throw Error("invalid_settings");
 if(s.frontText!==undefined){const f=s.frontText;if(!obj(f)||Object.keys(f).some(k=>!["text","x","y","size","width","font","color","align","bold","italic"].includes(k))||typeof f.text!=="string"||f.text.length>240||["bold","italic"].some(k=>f[k]!==undefined&&typeof f[k]!=="boolean")||(f.font!==undefined&&!allowed(f.font,["Georgia","Arial","Times New Roman","Palatino","cursive"]))||(f.color!==undefined&&!color(f.color))||(f.align!==undefined&&!allowed(f.align,["left","center","right"]))||[["x",6,94],["y",6,94],["size",2.5,11],["width",20,88]].some(([k,a,b])=>f[k]!==undefined&&!num(f[k],a,b)))throw Error("invalid_settings");}
 if(s.intro!==undefined&&(typeof s.intro!=="string"||s.intro.length>120))throw Error("invalid_settings");
 if(s.atelierDesign!==undefined&&(typeof s.atelierDesign!=="string"||s.atelierDesign.length>80||(s.atelierDesign&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.atelierDesign))))throw Error("invalid_settings");
 if(s.font!==undefined&&(typeof s.font!=="string"||s.font.length>80||!/^[-a-zA-Z0-9 ,'"]*$/.test(s.font)))throw Error("invalid_settings");
 if(s.color!==undefined&&s.color!==""&&!color(s.color))throw Error("invalid_settings");
 for(const [k,values] of [["audioKind",["voice","music"]],["reveal",["velvet","petal","golden","gift"]],["curtain",["rose","burgundy","ivory","blue","emerald","gold","lavender"]]])if(s[k]!==undefined&&!allowed(s[k],values))throw Error("invalid_settings");
 let photo=null;
 if(s.back!==undefined){const b=s.back;if(!obj(b)||Object.keys(b).some(k=>!["paper","paperZoom","paperX","paperY","shape","fill","photo","frame","placement","zoom","fit","panX","panY"].includes(k)))throw Error("invalid_settings");photo=media(b.photo,"photo");delete b.photo;if(b.paper!==undefined&&(typeof b.paper!=="string"||b.paper.length>80||!/^[-a-z0-9]*$/.test(b.paper)))throw Error("invalid_settings");if(b.fill!==undefined&&!color(b.fill))throw Error("invalid_settings");for(const [k,values] of [["shape",["none","rectangle","rounded","oval","ticket","heart"]],["frame",["rounded","circle","polaroid"]],["placement",["top","bottom"]],["fit",["contain","cover"]]])if(b[k]!==undefined&&!allowed(b[k],values))throw Error("invalid_settings");if([["paperZoom",1,3],["paperX",0,100],["paperY",0,100],["zoom",1,2.5],["panX",0,100],["panY",0,100]].some(([k,a,z])=>b[k]!==undefined&&!num(b[k],a,z)))throw Error("invalid_settings");}
 if(s.stickers!==undefined){if(!Array.isArray(s.stickers)||s.stickers.length>2||s.stickers.some(x=>!obj(x)||typeof x.id!=="string"||!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(x.id)||![["x",0,100],["y",0,100],["size",8,60],["rotation",-180,180]].every(([k,a,b])=>num(x[k],a,b)))||new Set(s.stickers.map(x=>x.id)).size!==s.stickers.length)throw Error("invalid_settings");s.stickers=s.stickers.map(({id,x,y,size,rotation})=>({id,x,y,size,rotation}));}
 if(new TextEncoder().encode(JSON.stringify(s)).length>3500)throw Error("invalid_settings");
 return {settings:s,photo};
}
async function store(bucket,ref,kind,m){
 if(!m)return null;
 const key="card-delivery/"+kind+"/"+ref,sha=await hash(m.bytes);
 await bucket.put(key,m.bytes,{onlyIf:{etagDoesNotMatch:"*"},sha256:sha,httpMetadata:{contentType:m.mime}});
 const head=await bucket.head(key);
 if(!head?.etag||head.size!==m.bytes.length||head.httpMetadata?.contentType!==m.mime)throw Error("storage_conflict");
 const read=await bucket.get(key,{onlyIf:{etagMatches:head.etag}});
 if(!read?.body||read.etag!==head.etag||read.size!==m.bytes.length||read.httpMetadata?.contentType!==m.mime){await read?.body?.cancel();throw Error("storage_conflict");}
 if(await hash(await read.arrayBuffer())!==sha)throw Error("storage_conflict");
 return sha;
}
async function boundedJson(req){
 const max=3400000,declared=req.headers.get("Content-Length");if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max))throw Error("too_large");
 if(!req.body)throw Error("invalid_body");const r=req.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let size=0,text="";
 try{while(true){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>max){await r.cancel();throw Error("too_large");}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}finally{r.releaseLock();}
}
export async function stageCardPersonalization(req,env,query){
 const response=(data,status)=>Response.json(data,{status,headers:{"Access-Control-Allow-Origin":origin,"Vary":"Origin","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
 if(req.method!=="POST"||req.headers.get("Origin")!==origin||new URL(req.url).search||!/^application\/json(?:\s*;|$)/i.test(req.headers.get("Content-Type")||""))return response({error:"invalid_request"},400);
 if(env.PP_NEON_TARGET!=="production"||env.PP_CARD_STAGE_ENABLED!=="true"||!env.ASSETS)return response({error:"unavailable"},503);
 let data,s,photo,audio,cover;
 try{
  data=await boundedJson(req);
  if(obj(data)&&data.action==="load"){
   if(typeof data.card_key!=="string"||!UUID.test(data.card_key)||typeof data.ref!=="string"||!UUID.test(data.ref)||typeof data.coverOnly!=="boolean"||Object.keys(data).some(k=>!["action","card_key","ref","coverOnly","delivery"].includes(k)))return response({error:"invalid_request"},422);
   try{
    const r=await query("select public.pp_card_draft_manifest($1::uuid,$2::uuid,$3::boolean) as manifest",[data.card_key,data.ref,data.coverOnly]);
    if(r.rows?.length!==1)return response({error:"private_storage_unavailable"},503);
    const raw=r.rows[0].manifest,m=typeof raw==="string"?JSON.parse(raw):raw;
    if(m?.route==="legacy")return response({error:"legacy_required"},404);
    if(m?.route!=="worker"||!obj(m.settings)||!obj(m.media))return response({error:"not_found"},404);
    const coverData=await mediaData(env.ASSETS,m.media.cover,"cover");
    if(data.coverOnly)return coverData?response({coverData},200):response({error:"not_found"},404);
    const photo=await mediaData(env.ASSETS,m.media.photo,"photo"),audioData=await mediaData(env.ASSETS,m.media.audio,"audio");
    const clean=structuredClone(m.settings);if(clean.back||photo)clean.back={...(clean.back||{}),photo};
    return response({settings:clean,coverData,audioData},200);
   }catch{return response({error:"private_storage_unavailable"},503);}
  }
  if(!obj(data)||data.action!=="stage"||typeof data.card_key!=="string"||!UUID.test(data.card_key)||Object.keys(data).some(k=>!["action","card_key","settings","audioData","coverData","delivery"].includes(k)))throw Error("invalid_body");
  cover=data.coverData!==undefined;
  if(cover){if(data.settings!==undefined||data.audioData!==undefined)throw Error("invalid_body");photo=media(data.coverData,"photo");if(!photo)throw Error("invalid_media");s={};audio=null;}
  else{const parsed=settings(data.settings);s=parsed.settings;photo=parsed.photo;audio=media(data.audioData,"audio");if(s.frontOnly&&(photo||audio||s.stickers?.length))throw Error("invalid_settings");}
 }catch(e){return response({error:e?.message==="too_large"?"too_large":"invalid_request"},e?.message==="too_large"?413:422);}
 try{
  // No data writes until the entire payload has been validated.
  if(s.stickers?.length){const check=await query("select public.pp_card_stage_decor_allowed($1::jsonb) as allowed",[JSON.stringify(s.stickers.map(x=>x.id))]);if(check.rows?.length!==1||check.rows[0].allowed!==true)return response({error:"invalid_decorations"},422);}
  const r=await query("select public.pp_stage_card_personalization($1::uuid,$2::jsonb,$3::text,$4::integer,$5::text,$6::integer,$7::boolean) as ref",[data.card_key,JSON.stringify(s),audio?.mime??null,audio?.bytes.length??0,photo?.mime??null,photo?.bytes.length??0,cover]);
  const ref=r.rows?.[0]?.ref;if(r.rows?.length!==1||typeof ref!=="string"||!UUID.test(ref))throw Error("reservation_failed");
  await freezeCardDecorations(env.ASSETS,query,data.card_key,ref,s.stickers);
  const photoSha=await store(env.ASSETS,ref,"photo",photo),audioSha=await store(env.ASSETS,ref,"audio",audio);
  const done=await query("select public.pp_finalize_card_personalization($1::uuid,$2::uuid,$3::text,$4::text) as ready",[data.card_key,ref,audioSha,photoSha]);
  if(done.rows?.length!==1||done.rows[0].ready!==true)throw Error("finalization_failed");
  return response({ref,...(cover?{coverData:data.coverData}:s.frontText?{frontText:s.frontText}:{})},200);
 }catch{return response({error:"private_storage_unavailable"},503);}
}
