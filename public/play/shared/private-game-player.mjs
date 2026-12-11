import {premiumGameExperience} from "./premium-game-experience.mjs";
const worker="https://downloads.thelaunchera.com/commerce/game-asset";
const site="https://thelaunchera.com";
const gameBases=Object.freeze({
 "game-missing-christmas-star":site+"/games/missing-christmas-star/",
 "game-great-christmas-game":site+"/games/navidad/",
 "game-wedding-guest-quest":site+"/pop-and-peel/"
});
const sceneNames=Object.freeze(["cookie-kitchen.webp","cover.webp","mailroom.webp","star-door.webp","toy-bench.webp","winter-sky.webp"]);
const opts={cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"};
function base64(bytes){
 let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);
}
function boardCover(html){
 const images=[...html.matchAll(/data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)/gi)].sort((a,b)=>b[2].length-a[2].length);
 if(images.length)return "data:image/"+images[0][1].toLowerCase()+";base64,"+images[0][2];
 const svg=[...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map(x=>x[0]).sort((a,b)=>b.length-a.length)[0];
 if(svg?.length>1500)return "data:image/svg+xml;base64,"+base64(new TextEncoder().encode(svg));
 throw Error("Original board cover unavailable");
}
async function requestAsset(slug,file,token,fetcher,signal){
 const url=new URL(worker);url.searchParams.set("slug",slug);url.searchParams.set("file",file);
 const res=await fetcher(url.href,{...opts,method:"GET",headers:{Authorization:"Bearer "+token},signal});
 if(!res.ok)throw Error("Game unavailable");
 return res;
}
// This module is not activated by the old player pages. No token is embedded
// in the prepared document, URL, or image sources. All private reads happen
// in the parent page; no browser fallback after authorization failure.
export async function preparePrivateGame(slug,token,fetcher=fetch,signal){
 if(!Object.hasOwn(gameBases,slug)||typeof token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error("Invalid private game request");
 const res=await requestAsset(slug,"index.html",token,fetcher,signal);
 if(!/^application\/json\b/i.test(res.headers.get("Content-Type")||""))throw Error("Invalid game response");
 const payload=await res.json();
 if(payload?.slug!==slug||typeof payload.html!=="string"||payload.html.length>20971520||!/^\s*(?:<!doctype\s+html\b|<html\b)/i.test(payload.html)||!/<\/html\s*>\s*$/i.test(payload.html))throw Error("Invalid private game");
 let html=payload.html;
 if(!/<head\b[^>]*>/i.test(html)||!/<\/head\s*>/i.test(html)||!/<\/body\s*>/i.test(html))throw Error("Incomplete game document");
 if(/<base\b/i.test(html))throw Error("Unexpected game base");
 const scenes={};
 if(slug==="game-missing-christmas-star"){
  for(const name of sceneNames){
   const image=await requestAsset(slug,name,token,fetcher,signal);
   if(image.headers.get("Content-Type")!=="image/webp")throw Error("Invalid scene");
   const b=new Uint8Array(await image.arrayBuffer());
   if(b.length<12||b.length>20971520||String.fromCharCode(...b.subarray(0,4))!=="RIFF"||String.fromCharCode(...b.subarray(8,12))!=="WEBP")throw Error("Invalid scene bytes");
   scenes[name]="data:image/webp;base64,"+base64(b)+(name==="cover.webp"?"#cover.webp":"");
  }
  html=html.replace(/(?:https:\/\/thelaunchera\.com\/games\/missing-christmas-star\/)?assets\/([a-z-]+\.webp)/g,(all,name)=>{if(!Object.hasOwn(scenes,name))throw Error("Unknown scene");return scenes[name]});
  if(/(?:assets\/|game-file\?ticket=)[a-z-]+\.webp/i.test(html))throw Error("Unresolved scene");
 }
 const csp="default-src 'self' data: blob: https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self' https:; object-src 'none'; base-uri https:; form-action 'self' https:";
 html=html.replace(/<head\b[^>]*>/i,m=>m+'<base href="'+gameBases[slug]+'"><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
 if(slug!=="game-wedding-guest-quest"){
  const cover=slug==="game-great-christmas-game"?boardCover(payload.html):scenes["cover.webp"];
  html=html.replace(/<\/head\s*>/i,m=>premiumGameExperience(slug,scenes,cover)+m);
 }
 if(!html.includes("game-feedback.js"))html=html.replace(/<\/body\s*>/i,m=>'<script defer src="'+site+'/pop-and-peel/assets/game-feedback.js?v=20261201-2"></script>'+m);
 if(html.includes(token))throw Error("Purchase token must not be embedded");
 return {slug,html};
}
