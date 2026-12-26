import {readCardDecorations} from "./private-card-decor.mjs";
import {cleanPeel,isPeelDesign,peelNeedsSheet} from "./private-card-peel.mjs";
// Server-only reader. No signed URLs, R2 keys, draft references or raw settings reach the browser.
const uuid="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const audioTypes=new Set(["audio/mp4","audio/webm","audio/mpeg","audio/ogg","audio/wav"]);
const object=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
const pick=(v,allowed,fallback)=>allowed.includes(v)?v:fallback;
const num=(v,min,max,fallback)=>typeof v==="number"&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
const color=(v,fallback)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
const fonts=["","Georgia, serif","Arial, sans-serif","cursive","'Times New Roman', serif","Palatino, 'Palatino Linotype', serif","Baskerville, serif","Didot, serif","'Hoefler Text', Georgia, serif","'American Typewriter', Georgia, serif","'Courier New', monospace","Verdana, sans-serif","Tahoma, sans-serif","Trebuchet MS, sans-serif","'Avenir Next', Arial, sans-serif","Futura, Arial, sans-serif","'Gill Sans', Arial, sans-serif","'Snell Roundhand', cursive","'Bradley Hand', cursive","'Chalkboard SE', cursive"];
const papers=["paper-antique-parchment","paper-blush-deckled","paper-blush-floral","paper-buttercream-stripe","paper-champagne-blooms","paper-dusty-rose","paper-envelope-ivory-scene","paper-golden-ivory-curl","paper-ice-blue","paper-lavender-polka","paper-natural-linen","paper-pastel-blooms","paper-pearl-diagonal","paper-pearl-fold","paper-recycled","paper-sage-handmade","paper-sage-ribbed","paper-sky-watercolor","paper-warm-linen","paper-white-curl"];
function front(v){v=object(v);return {text:str(v.text,240),x:num(v.x,6,94,50),y:num(v.y,6,94,48),size:num(v.size,2.5,11,5),width:num(v.width,20,88,66),font:pick(v.font,["Georgia","Arial","Times New Roman","Palatino","cursive"],"Georgia"),color:color(v.color,"#703447"),align:pick(v.align,["left","center","right"],"center"),bold:v.bold===true,italic:v.italic===true}}
function back(v,photo){v=object(v);return {paper:pick(v.paper,papers,""),paperZoom:num(v.paperZoom,1,3,1),paperX:num(v.paperX,0,100,50),paperY:num(v.paperY,0,100,50),shape:pick(v.shape,["none","rectangle","rounded","oval","ticket","heart"],"none"),fill:color(v.fill,"#f4dce1"),photo,frame:pick(v.frame,["rounded","circle","polaroid"],"rounded"),placement:pick(v.placement,["top","bottom"],"top"),zoom:num(v.zoom,1,2.5,1),fit:v.fit==="cover"?"cover":"contain",panX:num(v.panX,0,100,50),panY:num(v.panY,0,100,50)}}
function signature(b,m){
 const tag=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 if(m==="image/jpeg")return b[0]===255&&b[1]===216&&b[b.length-2]===255&&b[b.length-1]===217;
 if(m==="audio/mp4")return tag(4,4)==="ftyp";
 if(m==="audio/webm")return b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163;
 if(m==="audio/ogg")return tag(0,4)==="OggS";
 if(m==="audio/wav")return tag(0,4)==="RIFF"&&tag(8,4)==="WAVE";
 if(m==="audio/mpeg")return tag(0,3)==="ID3"||(b[0]===255&&(b[1]&224)===224);
 return false;
}
export async function mediaData(bucket,a,kind){
 if(!a)return "";
 const audio=kind==="audio",prefix=audio?"audio":"photo",size=Number(a.bytes);
 if(!new RegExp("^card-delivery/"+prefix+"/"+uuid+"$").test(a.key||"")||!Number.isSafeInteger(size)||size<(audio?16:128)||size>(audio?2097152:360000)||!(audio?audioTypes.has(a.mime):a.mime==="image/jpeg")||!/^[a-f0-9]{64}$/.test(a.sha256||""))throw Error("Invalid private media manifest");
 const h=await bucket.head(a.key);
 if(!h?.etag||h.size!==size||h.httpMetadata?.contentType!==a.mime)throw Error("Private media unavailable");
 const o=await bucket.get(a.key,{onlyIf:{etagMatches:h.etag}});
 if(!o?.body||o.etag!==h.etag||o.size!==size||o.httpMetadata?.contentType!==a.mime){await o?.body?.cancel();throw Error("Private media changed")}
 const buf=await o.arrayBuffer(),b=new Uint8Array(buf);
 if(b.length!==size||!signature(b,a.mime))throw Error("Invalid media bytes");
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buf)),v=>v.toString(16).padStart(2,"0")).join("");
 if(digest!==a.sha256)throw Error("Private media verification failed");
 let raw="";for(let i=0;i<b.length;i+=8192)raw+=String.fromCharCode(...b.subarray(i,i+8192));
 return "data:"+a.mime+";base64,"+btoa(raw);
}
export async function readCardPersonalization({env,query,params,card}){
 if(env.PP_NEON_TARGET!=="production"||env.PP_CARD_PERSONALIZATION_ENABLED!=="true"||!env.ASSETS)throw Error("Personalization disabled");
 const result=await query("select public.pp_private_card_personalization_manifest($1::uuid,$2::text,$3::text) as manifest",params);
 if(result.rows?.length!==1)throw Error("Personalization unavailable");
 const raw=result.rows[0].manifest,m=typeof raw==="string"?JSON.parse(raw):raw;
 if(m?.kind!=="personalized"||!m.settings||!m.media)throw Error("Personalization unavailable");
 const s=object(m.settings),assets=object(m.media),custom=card.id==="vintage-new-personal-cover";
 if(custom!==!!assets.cover||Object.keys(assets).some(k=>!["photo","audio","cover"].includes(k)))throw Error("Invalid private cover");
 if(s.frontOnly===true&&s.stickers!==undefined&&(!Array.isArray(s.stickers)||s.stickers.length))throw Error("Invalid front-only decorations");
 if(isPeelDesign(card.id)||s.peel!==undefined){
  const peel=cleanPeel(s.peel);
  if(card.id!=="peel-"+peel.occ||assets.cover||peelNeedsSheet(peel)!==!!assets.photo)throw Error("Invalid peel card");
  const [sheet,audio]=await Promise.all([mediaData(env.ASSETS,assets.photo,"photo"),mediaData(env.ASSETS,assets.audio,"audio")]);
  return {extras:{peel,sheet,audioData:audio}};
 }
 const stickers=await readCardDecorations({env,query,params,stickers:s.stickers});
 if(s.frontOnly===true&&(assets.audio||assets.photo))throw Error("Invalid front-only personalization");
 const [cover,photo,audio]=await Promise.all([mediaData(env.ASSETS,assets.cover,"cover"),mediaData(env.ASSETS,assets.photo,"photo"),mediaData(env.ASSETS,assets.audio,"audio")]);
 const artwork=custom?{art_jpeg:cover}:{};
 const frontText=front(s.frontText);
 if(s.frontOnly===true)return {...artwork,extras:{frontText}};
 const atelierDesign=typeof s.atelierDesign==="string"&&s.atelierDesign.length<=80&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.atelierDesign)&&!["catalog","classic"].includes(s.atelierDesign)?s.atelierDesign:"";
 return {...artwork,extras:{frontText,atelierDesign,font:pick(s.font,fonts,""),color:color(s.color,""),audioKind:s.audioKind==="music"?"music":"voice",reveal:pick(s.reveal,["velvet","petal","golden","gift"],"velvet"),curtain:pick(s.curtain,["rose","burgundy","ivory","blue","emerald","gold","lavender"],"rose"),intro:str(s.intro,120),back:back(s.back,photo),stickers,audioData:audio,audioUrl:audio}};
}
