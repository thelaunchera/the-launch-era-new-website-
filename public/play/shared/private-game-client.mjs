import {premiumGameExperience} from "./private-game-premium.mjs";
const endpoint="https://downloads.thelaunchera.com/commerce/";
const base="https://thelaunchera.com";
const bases=Object.freeze({
 "game-missing-christmas-star":base+"/games/missing-christmas-star/",
 "game-great-christmas-game":base+"/games/navidad/",
 "game-wedding-guest-quest":base+"/pop-and-peel/",
 "game-sticker-quest":base+"/"
});
const sceneNames=["cookie-kitchen.webp","cover.webp","mailroom.webp","star-door.webp","toy-bench.webp","winter-sky.webp"];
export const rewardIds=Object.freeze(["creator-blue-pencil-girl","creator-camera-girl","creator-coffee-on-the-go","creator-laptop-girl","creator-hello-creative-girl","creator-pink-goal","creator-lavender-idea","creator-podcast-microphone","creator-cream-bunny","creator-creative-wolf","creator-lavender-kitten","creator-playful-puppy"]);
const fail=()=>{throw Error("Private game unavailable")};
const safeJSON=value=>JSON.stringify(value).replace(/</g,"\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
function dataUrl(bytes,mime){
 let raw="";for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return "data:"+mime+";base64,"+btoa(raw);
}
function boardCover(html){
 const images=[...html.matchAll(/data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)/gi)].sort((a,b)=>b[2].length-a[2].length);
 if(images.length)return images[0][0];
 const svgs=[...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map(x=>x[0]).sort((a,b)=>b.length-a.length);
 if(svgs[0]?.length>1500)return dataUrl(new TextEncoder().encode(svgs[0]),"image/svg+xml");
 return fail();
}
function replaceLine(html,prefix,replacement){
 const lines=html.split("\n"),indices=lines.map((s,i)=>s.startsWith(prefix)?i:-1).filter(i=>i>=0);
 if(indices.length!==1)return fail();
 lines[indices[0]]=replacement;return lines.join("\n");
}
export async function preparePrivateGame(slug,token,fetcher=fetch){
 if(!Object.hasOwn(bases,slug)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token))return fail();
 const opts={method:"GET",headers:{Authorization:"Bearer "+token},cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"};
 const request=async(route,params)=>{
  const u=new URL(endpoint+route);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  const res=await fetcher(u.href,opts);
  if(!res.ok)return fail();
  return res;
 };
 const json=async(route,params)=>{
  const res=await request(route,params);
  if(!/^application\/json(?:;|$)/i.test(res.headers.get("Content-Type")||""))return fail();
  return res.json();
 };
 const image=async(route,params,mime)=>{
  const res=await request(route,params);
  if(res.headers.get("Content-Type")!==mime)return fail();
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(bytes.length<8||bytes.length>20971520)return fail();
  if(mime==="image/png"&&![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return fail();
  if(mime==="image/webp"&&(bytes.length<12||String.fromCharCode(...bytes.slice(0,4))!=="RIFF"||String.fromCharCode(...bytes.slice(8,12))!=="WEBP"))return fail();
  return dataUrl(bytes,mime);
 };
 const result=await json("game-asset",{slug,file:"index.html"});
 if(result?.slug!==slug||typeof result.html!=="string"||!/^\s*(?:<!doctype\s+html\b|<html\b)/i.test(result.html)||!/<\/head\s*>/i.test(result.html)||!/<\/html\s*>\s*$/i.test(result.html))return fail();
 let html=result.html,addition="";
 if(slug==="game-missing-christmas-star"||slug==="game-great-christmas-game"){
  const scenes={};
  if(slug==="game-missing-christmas-star"){
   // Preload authorized scene files; never place a purchase token in the frame.
   for(const file of sceneNames){
    const src=await image("game-asset",{slug,file},"image/webp");scenes[file]=src;
    html=html.replaceAll(base+"/games/missing-christmas-star/assets/"+file,src).replaceAll("assets/"+file,src);
   }
  }else scenes["cover.webp"]=boardCover(html);
  addition+=premiumGameExperience(slug,scenes);
 }
 if(slug==="game-sticker-quest"){
  const list=await json("game-rewards",{list:"1"});
  if(!Array.isArray(list?.stickers)||list.stickers.length!==12||!rewardIds.every((id,i)=>list.stickers[i]?.id===id&&typeof list.stickers[i].title==="string"))return fail();
  const images={};
  for(const id of rewardIds)images[id]=await image("game-rewards",{sticker:id},"image/png");
  // Adapt only the known private game contract; an unexpected original fails closed.
  html=replaceLine(html,"const gameTicket=","const gameTicket='worker-authorized';");
  html=replaceLine(html,"const gameStickerApi=","const gameStickerApi='';");
  html=replaceLine(html,"function stickerUrl(","function stickerUrl(id,download=false){return window.PP_PRIVATE_REWARDS.images[id]||''}");
  html=replaceLine(html,"async function loadStickerCatalog(","async function loadStickerCatalog(){const byId=new Map(window.PP_PRIVATE_REWARDS.stickers.map(x=>[x.id,x]));if(stickerIds.some(id=>!byId.has(id)))throw Error('Sticker catalog unavailable');for(const id of stickerIds){const item=byId.get(id);stickerNames[id]=item.title;stickerAssets.set(id,item)}}");
  // The player owns the purchase credential; the frame only requests navigation.
  const completion="if(libraryUrl){window.top.location.href=libraryUrl;return}";
  if(!html.includes(completion))return fail();
  html=html.replace(completion,"window.parent.postMessage({type:'pp-private-game-library'},'*');return;");
  addition+="<script>window.PP_PRIVATE_REWARDS="+safeJSON({stickers:list.stickers.map(({id,title,category,source_bytes})=>({id,title,category,source_bytes})),images})+";</script>";
 }
 if(!/<head\b[^>]*>/i.test(html))return fail();
 const csp="default-src 'self' data: blob: https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self' https:; object-src 'none'; base-uri https:; form-action 'self' https:";
 html=html.replace(/<head\b[^>]*>/i,m=>m+'<base href="'+bases[slug]+'"><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
 html=html.replace(/<\/head\s*>/i,()=>addition+"</head>");
 if(!html.includes("game-feedback.js"))html=html.replace(/<\/body\s*>/i,'<script defer src="'+base+'/pop-and-peel/assets/game-feedback.js?v=20261201-2"></script></body>');
 if(html.includes(token)||/ulmjngflopipcradglno\.supabase\.co\/functions\/v1\/pop-peel-commerce\/(?:game-file|game-stickers|game-launch|game-cover)/i.test(html))return fail();
 return {slug,html};
}
