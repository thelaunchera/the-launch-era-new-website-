import {preparePrivateGame,rewardIds} from "./private-game-client.mjs";

const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const progressKeys=["ppStickerQuestProgressV1","ppStickerQuestProgressV2"];
const languageKey="ppGameLanguage";
const keysFor=slug=>slug==="game-sticker-quest"?[...progressKeys,languageKey]:[languageKey];
const safeJSON=value=>JSON.stringify(value).replace(/</g,"\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
export function readPurchaseFragment(hash,historyState,slug){
 const params=new URLSearchParams(hash.slice(1));
 if(hash){
  if(params.has("ticket"))return {mode:"legacy"};
  if(!params.has("purchase"))return {mode:"legacy"};
  const token=params.get("purchase");
  return [...params].length===1&&tokenPattern.test(token||"")?{mode:"private",token}:{mode:"invalid"};
 }
 const saved=historyState?.ppGamePurchase;
 return saved?.slug===slug&&tokenPattern.test(saved.token||"")?{mode:"private",token:saved.token}:{mode:"legacy"};
}
export function validGameStorage(slug,key,value){
 if(!keysFor(slug).includes(key)||typeof value!=="string"||value.length>8192)return false;
 if(key===languageKey)return value==="en"||value==="es";
 try{
  const d=JSON.parse(value);
  if(!d||!Number.isInteger(d.position)||d.position<0||d.position>12)return false;
  if(![d.stars,d.tokens].every(x=>x===undefined||(typeof x==="number"&&Number.isFinite(x)&&x>=0)))return false;
  if(d.stickerBook!==undefined&&(!Array.isArray(d.stickerBook)||d.stickerBook.length>12||d.stickerBook.some(x=>!rewardIds.includes(x))))return false;
  return Object.keys(d).every(k=>["position","stars","tokens","stickerBook"].includes(k));
 }catch{return false;}
}
export function readGameStorage(slug,storage){
 const out={};
 for(const k of keysFor(slug)){try{const v=storage.getItem(k);if(validGameStorage(slug,k,v))out[k]=v;}catch{}}
 return out;
}
export function bridgeGameDocument(html,slug,initial){
 const allowed=keysFor(slug);
 // Opaque origin iframe cannot access first-party storage. Only the exact existing
 // game keys are copied into its isolated memory; no order/session state is shared.
 const safe={};
 for(const k of allowed)if(validGameStorage(slug,k,initial[k]))safe[k]=initial[k];
 const storageScript='<script>(function(){const allowed=new Set('+safeJSON(allowed)+'),data=Object.assign(Object.create(null),'+safeJSON(safe)+');const notify=(key,value)=>{if(allowed.has(key))parent.postMessage({type:"pp-private-game-storage",key,value},"*")};Object.defineProperty(window,"PP_GAME_STORAGE",{value:Object.freeze({getItem(key){key=String(key);return Object.hasOwn(data,key)?data[key]:null},setItem(key,value){key=String(key);value=String(value);data[key]=value;notify(key,value)},removeItem(key){key=String(key);delete data[key];notify(key,null)}})});})();</script>';
 if(!/<head\b[^>]*>/i.test(html))throw Error("Private game unavailable");
 return html.replace(/\bwindow\.localStorage\b|\blocalStorage\b/g,"window.PP_GAME_STORAGE").replace(/<head\b[^>]*>/i,m=>m+storageScript);
}
export function handleGameMessage(event,frame,slug,storage,onLibrary){
 if(event.source!==frame.contentWindow||event.origin!=="null")return false;
 const data=event.data;
 if(!data||typeof data!=="object")return false;
 if(data.type==="pp-private-game-library"&&slug==="game-sticker-quest"&&Object.keys(data).length===1){onLibrary();return true;}
 if(data.type!=="pp-private-game-storage"||!keysFor(slug).includes(data.key)||Object.keys(data).length!==3)return false;
 if(data.value!==null&&!validGameStorage(slug,data.key,data.value))return false;
 try{if(data.value===null)storage.removeItem(data.key);else storage.setItem(data.key,data.value);}catch{}
 return true;
}
export async function mountPrivateGame({slug,token,frame,state,prepare=preparePrivateGame}){
 if(!tokenPattern.test(token))throw Error("Private game unavailable");
 let finished=false,timeout;
 const fail=()=>{if(finished)return;finished=true;frame.hidden=true;state.hidden=false;state.textContent="We could not open this private game. Return to your purchase library and try again.";};
 timeout=setTimeout(fail,60000);
 try{
  const result=await prepare(slug,token);
  if(finished)return;
  if(result?.slug!==slug||typeof result.html!=="string"||result.html.includes(token))throw Error("Private game unavailable");
  let storage;try{storage=window.localStorage;}catch{storage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};}
  const html=bridgeGameDocument(result.html,slug,readGameStorage(slug,storage));
  frame.setAttribute("sandbox","allow-scripts allow-downloads");
  frame.setAttribute("referrerpolicy","no-referrer");
  const onMessage=event=>handleGameMessage(event,frame,slug,storage,()=>{const u=new URL("/pop-and-peel/download/","https://thelaunchera.com");u.hash=token;window.location.assign(u.href);});
  window.addEventListener("message",onMessage);
  window.addEventListener("pagehide",()=>window.removeEventListener("message",onMessage),{once:true});
  frame.addEventListener("load",()=>{if(finished)return;finished=true;clearTimeout(timeout);state.hidden=true;frame.hidden=false;window.dispatchEvent(new Event("pp-game-opened"));},{once:true});
  frame.srcdoc=html;
 }catch{clearTimeout(timeout);fail();}
}
