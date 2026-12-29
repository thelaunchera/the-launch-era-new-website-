import {paidExtras} from "./paid-extras.ts";
import {paidArtwork} from "./paid-artwork.ts";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const ENV=(n:string)=>Deno.env.get(n)||"";
const origin="https://thelaunchera.com";
const project=ENV("SUPABASE_URL");
const key=ENV("SUPABASE_SERVICE_ROLE_KEY");
const enc=new TextEncoder();
const headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"};
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization","Cache-Control":"no-store","Referrer-Policy":"no-referrer"};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const cleanText=(value:unknown,max=160):string|null=>{if(typeof value!=="string")return null;const cleaned=value.replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,max);return cleaned||null};
const stickerQuestRewardIds=["creator-blue-pencil-girl","creator-camera-girl","creator-coffee-on-the-go","creator-laptop-girl","creator-hello-creative-girl","creator-pink-goal","creator-lavender-idea","creator-podcast-microphone","creator-cream-bunny","creator-creative-wolf","creator-lavender-kitten","creator-playful-puppy"];
const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,"0")).join("");
const sha=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const hkey=async(secret:string)=>{const material=secret||ENV("SUPABASE_SERVICE_ROLE_KEY");if(!material)throw Error("Commerce signing secret is not configured");return crypto.subtle.importKey("raw",enc.encode(material),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])};
async function accessSecret(){const env=ENV("POP_PEEL_ACCESS_SECRET");if(env.length>=32)return env;const rows=await api("pop_peel_access_config?id=eq.true&select=access_secret&limit=1");const secret=String(rows?.[0]?.access_secret||"");if(secret.length<64)throw Error("Private game access signing is not configured");return secret;}
async function tokenFor(id:string){const b=await crypto.subtle.sign("HMAC",await hkey(await accessSecret()),enc.encode("pop-peel-v1:"+id));return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function api(path:string,method="GET",data?:unknown,prefer="return=representation"){const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...headers,"Prefer":prefer},body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok)throw Error("Database request failed: "+r.status);return r.status===204?null:await r.json()}
const rpc=(name:string,data:unknown)=>api("rpc/"+name,"POST",data);

const b64url=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const decodeB64url=(value:string)=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
const encodePath=(value:string)=>value.split("/").map(encodeURIComponent).join("/");
function r2Client(){
  const accessKeyId=ENV("R2_ACCESS_KEY_ID").trim().replace(/^["']|["']$/g,"");
  const secretAccessKey=ENV("R2_SECRET_ACCESS_KEY").trim().replace(/^["']|["']$/g,"");
  let raw=ENV("R2_ENDPOINT").trim().replace(/^["']|["']$/g,"");
  if(!accessKeyId||!secretAccessKey||!raw)throw Error("R2 is not configured");
  if(/^[a-f0-9]{32}$/i.test(raw))raw="https://"+raw+".r2.cloudflarestorage.com";
  else if(!raw.startsWith("https://"))raw="https://"+raw;
  const parsed=new URL(raw);
  const host=parsed.hostname;
  if(parsed.protocol!=="https:"||!host.endsWith(".r2.cloudflarestorage.com")||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(host)||parsed.port||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=="/")throw Error("R2 endpoint invalid");
  return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:1}),base:parsed.origin+"/pop-peel-assets"};
}
async function r2Object(key:string){
  if((!key.startsWith("originals/")&&!key.startsWith("planner-delivery/v1/")&&!key.startsWith("planner-delivery/v2/")&&!key.startsWith("planner-delivery/wedding-party-planner/v1/")&&!key.startsWith("games/"))||key.includes("..")||key.includes("\\\\"))throw Error("Invalid R2 object key");
  const {aws,base}=r2Client();
  return aws.fetch(base+"/"+encodePath(key),{signal:AbortSignal.timeout(30000)});
}
async function verifiedR2Object(bucket:string,key:string){
  const rows=await api("pop_peel_r2_objects?bucket_id=eq."+param(bucket)+"&status=eq.verified&r2_key=eq."+param(key)+"&select=r2_key,source_bytes,mime_type");
  const row=rows?.find((x:any)=>x.r2_key===key);
  if(!row)throw Error("Migrated asset is not verified in R2");
  return row;
}
async function issueR2Download(req:Request,bucket:string,key:string,filename:string){
  const exp=Math.floor(Date.now()/1000)+180;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-commerce-download",bucket,key,filename,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(await accessSecret()),enc.encode(payload))));
  const url=new URL(project+"/functions/v1/pop-peel-commerce/");url.searchParams.set("download",payload+"."+signature);
  return url.toString();
}
async function serveR2Download(req:Request){
  const token=new URL(req.url).searchParams.get("download")||"";
  const [payload,signature,...extra]=token.split(".");
  if(!payload||!signature||extra.length||payload.length>1800||signature.length>100)return response({error:"Invalid download"},403);
  let data:any;
  try{
    const valid=await crypto.subtle.verify("HMAC",await hkey(await accessSecret()),decodeB64url(signature),enc.encode(payload));
    if(!valid)return response({error:"Invalid download"},403);
    data=JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
  }catch{return response({error:"Invalid download"},403);}
  const now=Math.floor(Date.now()/1000);
  if(data?.aud!=="pop-peel-commerce-download"||(data.bucket!=="pop-peel-originals"&&data.bucket!=="pop-peel-planner-delivery")||typeof data.key!=="string"||typeof data.filename!=="string"||!/^[A-Za-z0-9_.-]{1,180}$/.test(data.filename)||!Number.isInteger(data.exp)||data.exp<now||data.exp>now+240)return response({error:"Download expired"},403);
  const expectedPrefix=data.bucket==="pop-peel-originals"?"originals/":"planner-delivery/";
  if(!data.key.startsWith(expectedPrefix))return response({error:"Invalid download"},403);
  await verifiedR2Object(data.bucket,data.key);
  const {aws,base}=r2Client();
  const target=new URL(base+"/"+encodePath(data.key));
  target.searchParams.set("X-Amz-Expires",String(Math.max(1,Math.min(180,data.exp-now))));
  target.searchParams.set("response-content-disposition","attachment; filename=\""+data.filename+"\"");
  const signed=await aws.sign(new Request(target.toString(),{method:"GET"}),{aws:{signQuery:true}});
  return new Response(null,{status:302,headers:{...cors,Location:signed.url,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
}

async function issueGameTicket(req:Request,orderId:string,gameSlug:string){
  const exp=Math.floor(Date.now()/1000)+3600;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-private-game",order_id:orderId,slug:gameSlug,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(await accessSecret()),enc.encode(payload))));
  return payload+"."+signature;
}
async function issuePrivateLibraryToken(orderId:string){
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-private-library",order_id:orderId})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(await accessSecret()),enc.encode(payload))));
  return payload+"."+signature;
}
async function resolvePrivateLibraryOrder(token:string){
  if(tokenPattern.test(token)){
    const rows=await api("shop_checkout_attempts?access_token_hash=eq."+await sha(token)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id");
    return rows?.[0]?.order_id||null;
  }
  const [payload,signature,...extra]=token.split(".");
  if(!payload||!signature||extra.length||payload.length>1200||signature.length>100)return null;
  try{
    const valid=await crypto.subtle.verify("HMAC",await hkey(await accessSecret()),decodeB64url(signature),enc.encode(payload));
    if(!valid)return null;
    const data=JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
    if(data?.aud!=="pop-peel-private-library"||!uuid.test(data.order_id||""))return null;
    const [paid,access]=await Promise.all([
      api("orders?id=eq."+param(data.order_id)+"&status=in.(paid,fulfilled)&select=id"),
      api("shop_checkout_attempts?order_id=eq."+param(data.order_id)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id")
    ]);
    return paid?.some((row:any)=>row.id===data.order_id)&&access?.length?data.order_id:null;
  }catch{return null;}
}
async function issueAdminGamePreview(userId:string,gameSlug:string){
  const exp=Math.floor(Date.now()/1000)+1800;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-admin-game-preview",user_id:userId,slug:gameSlug,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(await accessSecret()),enc.encode(payload))));
  return payload+"."+signature;
}
async function verifyGameTicket(ticket:string){
  const [payload,signature,...extra]=ticket.split(".");
  if(!payload||!signature||extra.length||payload.length>1200||signature.length>100)throw Error("invalid_game_ticket");
  const valid=await crypto.subtle.verify("HMAC",await hkey(await accessSecret()),decodeB64url(signature),enc.encode(payload));
  if(!valid)throw Error("invalid_game_ticket");
  const data=JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
  const now=Math.floor(Date.now()/1000);
  if(!["pop-peel-private-game","pop-peel-admin-game-preview"].includes(data?.aud)||!["game-missing-christmas-star","game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"].includes(data.slug)||!Number.isInteger(data.exp)||data.exp<now||data.exp>now+3700)throw Error("expired_game_ticket");
  if(data.aud==="pop-peel-admin-game-preview"){
    if(!uuid.test(data.user_id||"")||data.order_id!==undefined)throw Error("invalid_admin_preview");
    const admins=await api("studio_admins?user_id=eq."+param(data.user_id)+"&select=user_id");
    if(!admins?.some((x:any)=>x.user_id===data.user_id))throw Error("admin_preview_denied");
    return data;
  }
  if(!uuid.test(data.order_id||""))throw Error("invalid_game_ticket");
  const [paid,access,owned]=await Promise.all([
    api("orders?id=eq."+param(data.order_id)+"&status=in.(paid,fulfilled)&select=id"),
    api("shop_checkout_attempts?order_id=eq."+param(data.order_id)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id"),
    api("shop_order_games?order_id=eq."+param(data.order_id)+"&game_slug=eq."+param(data.slug)+"&select=game_slug")
  ]);
  if(!paid?.length||!access?.length||!owned?.length)throw Error("game_access_denied");
  return data;
}

async function serveGameCover(req:Request){
  const slugValue=new URL(req.url).searchParams.get("slug")||"";
  if(slugValue==="game-sticker-quest"){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#f9dce8"/><stop offset=".52" stop-color="#fffaf5"/><stop offset="1" stop-color="#d9edf1"/></linearGradient><radialGradient id="glow"><stop stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="750" fill="url(#bg)"/><circle cx="600" cy="330" r="350" fill="url(#glow)"/><g font-family="Georgia,serif" text-anchor="middle" fill="#29232a"><text x="600" y="190" font-size="30" letter-spacing="10">POP &amp; PEEL STUDIO</text><text x="600" y="330" font-size="100" font-style="italic">The Sticker</text><text x="600" y="435" font-size="120" font-style="italic" fill="#c95c8b">Quest</text><text x="600" y="505" font-size="24" letter-spacing="6">ROLL · SOLVE · COLLECT</text></g><g font-size="90" text-anchor="middle"><text x="200" y="620">🎀</text><text x="430" y="660">⭐</text><text x="760" y="640">💗</text><text x="1010" y="620">🌼</text></g></svg>';
    return new Response(svg,{status:200,headers:{...cors,"Content-Type":"image/svg+xml; charset=utf-8","Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff"}});
  }
  if(slugValue==="game-wedding-guest-quest"){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#f7e7df"/><stop offset=".55" stop-color="#f8f4ec"/><stop offset="1" stop-color="#dfe8dc"/></linearGradient><radialGradient id="glow"><stop stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="750" fill="url(#bg)"/><circle cx="600" cy="310" r="330" fill="url(#glow)"/><path d="M0 620 Q300 540 600 630 T1200 610 V750 H0Z" fill="#e6d9c9"/><g fill="none" stroke="#b68d75" stroke-width="3" opacity=".7"><path d="M105 120 Q250 10 390 130 T670 125 T1030 120"/><path d="M120 145 Q260 40 400 155 T680 150 T1045 145"/></g><g font-family="Georgia,serif" text-anchor="middle" fill="#40352f"><text x="600" y="245" font-size="35" letter-spacing="11">POP &amp; PEEL STUDIO</text><text x="600" y="355" font-size="92" font-style="italic">The Wedding</text><text x="600" y="450" font-size="112" font-style="italic" fill="#a56f68">Guest Quest</text><text x="600" y="520" font-size="25" letter-spacing="6">A LITTLE CELEBRATION OF LOVE</text></g><g font-size="95" text-anchor="middle"><text x="260" y="650">💐</text><text x="600" y="660">💍</text><text x="940" y="650">🥂</text></g></svg>';
    return new Response(svg,{status:200,headers:{...cors,"Content-Type":"image/svg+xml; charset=utf-8","Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff"}});
  }
  if(slugValue==="game-missing-christmas-star"){
    const key="games/missing-christmas-star/assets/cover.webp";
    const inventory=await verifiedR2Object("pop-peel-games",key),asset=await r2Object(key);
    if(!asset.ok){await asset.body?.cancel();return response({error:"Game cover unavailable"},503);}
    return new Response(asset.body,{status:200,headers:{...cors,"Content-Type":"image/webp","Content-Length":String(inventory.source_bytes),"Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff"}});
  }
  if(slugValue!=="game-great-christmas-game")return response({error:"Game cover unavailable"},404);
  const key="games/navidad/index.html";
  await verifiedR2Object("pop-peel-games",key);
  const asset=await r2Object(key);if(!asset.ok){await asset.body?.cancel();return response({error:"Game cover unavailable"},503);}
  const html=await asset.text();
  const embedded=[...html.matchAll(/data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)/gi)].sort((a,b)=>b[2].length-a[2].length);
  if(embedded.length){
    const match=embedded[0],mime="image/"+match[1].toLowerCase(),bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));
    return new Response(bytes,{status:200,headers:{...cors,"Content-Type":mime,"Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff"}});
  }
  const svgs=[...html.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)].map(x=>x[0]).sort((a,b)=>b.length-a.length);
  if(svgs[0]&&svgs[0].length>1500)return new Response(svgs[0],{status:200,headers:{...cors,"Content-Type":"image/svg+xml; charset=utf-8","Cache-Control":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff"}});
  return response({error:"Original game artwork is not embedded as a standalone cover"},503);
}

function premiumGameExperience(gameSlug:string,ticket:string){
  const isBoard=gameSlug==="game-great-christmas-game";
  return `<style id="pp-premium-game-experience">
:root{color-scheme:light;--pp-ink:#20252b;--pp-shadow:0 24px 70px rgba(31,42,52,.10)}
*{box-sizing:border-box}
html,body{min-height:100%;background:radial-gradient(ellipse at 12% 0%,#fff 0%,transparent 42%),linear-gradient(145deg,#f7f5f0,#edf0ed)!important;color:var(--pp-ink)!important;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Segoe UI",sans-serif!important}
body{padding:clamp(12px,2.5vw,32px)!important;-webkit-font-smoothing:antialiased}
[hidden]{display:none!important}
#app{width:min(100%,1120px);min-height:calc(100dvh - 24px);margin:0 auto;padding:clamp(18px,3.8vw,42px);border:1px solid rgba(255,255,255,.8);border-radius:clamp(22px,3vw,34px);background:rgba(255,254,250,.92);box-shadow:var(--pp-shadow);overflow:hidden}
#app h1,#app h2,#app h3,#setupOverlay h1,#setupOverlay h2{letter-spacing:-.045em;line-height:1.04;color:#20252b}
#app p,#setupOverlay p{line-height:1.65;color:#687078}
#app button,#setupOverlay button,button{min-height:44px;border:1px solid rgba(32,37,43,.12)!important;border-radius:999px!important;padding:11px 19px!important;background:#fff!important;color:#20252b!important;font:650 14px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;box-shadow:0 4px 12px rgba(30,40,48,.06)!important;transition:transform .2s ease,box-shadow .2s ease,background .2s ease!important;touch-action:manipulation}
#app button:hover,#setupOverlay button:hover,button:hover{transform:translateY(-2px);box-shadow:0 9px 22px rgba(30,40,48,.11)!important}
#app button:active,#setupOverlay button:active,button:active{transform:scale(.975)}
#app button:focus-visible,#setupOverlay button:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #a7c8bd!important;outline-offset:3px}
#app input,#setupOverlay input{min-height:46px;border:1px solid #dce1dd!important;border-radius:14px!important;background:#fff!important;padding:11px 14px!important;font:500 16px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important}
#setupOverlay,#eventOverlay,#winOverlay{backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
#setupOverlay{background:rgba(26,37,39,.42)!important}
#setupOverlay>div,#eventOverlay>div,#winOverlay>div{border:1px solid rgba(255,255,255,.82)!important;border-radius:28px!important;box-shadow:0 28px 90px rgba(18,30,34,.24)!important}
#rollBtn,.primary,#startBtn{background:#202b2b!important;color:#fff!important;border-color:#202b2b!important}
#app .player-list .player{border:1px solid rgba(32,37,43,.10);border-radius:16px;padding:10px 13px;background:#fff}
#app .token{filter:drop-shadow(0 3px 4px rgba(0,0,0,.18));transition:transform .28s cubic-bezier(.2,.8,.2,1)}
#app .board,#app .game-board,#app #board,#app .board-wrap{border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(31,42,52,.10)}
#app .game-language button,#setupOverlay .game-language button{min-width:42px;padding-inline:13px!important}
img[src*="cover.webp"]{display:block;width:100%;max-height:min(43vh,390px);object-fit:cover;object-position:center;border-radius:24px;box-shadow:0 18px 42px rgba(31,42,52,.14);margin:0 auto 22px}
.pp-game-cover-hero{width:100%;margin:0 auto 22px;overflow:hidden;border-radius:24px;background:#173b39;box-shadow:0 18px 42px rgba(31,42,52,.14);aspect-ratio:16/8;max-height:300px}
.pp-game-cover-hero img{display:block;width:100%;height:100%;object-fit:cover}
@media(max-width:640px){body{padding:8px!important}#app{min-height:calc(100dvh - 16px);padding:16px;border-radius:22px}img[src*="cover.webp"]{max-height:34vh;border-radius:18px}.pp-game-cover-hero{aspect-ratio:4/3;border-radius:18px;max-height:240px}#setupOverlay>div,#eventOverlay>div,#winOverlay>div{width:min(94vw,560px)!important;max-height:90dvh;overflow:auto;border-radius:22px!important}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
/* Accessibility contrast pass: make every instructional/control label readable on light surfaces */
#app{color:#20252b!important}
#app h1,#app h2,#app h3,#app h4,#setupOverlay h1,#setupOverlay h2,#setupOverlay h3,#eventOverlay h1,#eventOverlay h2,#winOverlay h1,#winOverlay h2{color:#20252b!important;text-shadow:none!important}
#app p,#app label,#app small,#app li,#app legend,#app .muted,#app .hint,#app .help-text,#app .description,#app .subtitle,#app .instructions,#app .status,#setupOverlay p,#setupOverlay label,#setupOverlay small,#setupOverlay li,#eventOverlay p,#eventOverlay label,#eventOverlay small,#winOverlay p,#winOverlay label,#winOverlay small{color:#454d55!important;opacity:1!important;text-shadow:none!important}
#app button:not(.primary):not(#rollBtn):not(#startBtn),#setupOverlay button:not(.primary):not(#rollBtn):not(#startBtn),#eventOverlay button:not(.primary),#winOverlay button:not(.primary){color:#20252b!important;background:#fff!important;border-color:#aeb8b3!important}
#app button.primary,#app #rollBtn,#app #startBtn,#setupOverlay button.primary,#setupOverlay #rollBtn,#setupOverlay #startBtn,#eventOverlay button.primary,#winOverlay button.primary{color:#fff!important;background:#202b2b!important;border-color:#202b2b!important}
#app input,#setupOverlay input,#app select,#setupOverlay select,#app textarea,#setupOverlay textarea{color:#20252b!important;background:#fff!important;border-color:#9daaa4!important}
#app input::placeholder,#setupOverlay input::placeholder,#app textarea::placeholder,#setupOverlay textarea::placeholder{color:#66716d!important;opacity:1!important}
#app :focus-visible,#setupOverlay :focus-visible,#eventOverlay :focus-visible,#winOverlay :focus-visible{outline:3px solid #245f50!important;outline-offset:3px}
.pp-game-start-guide{margin:14px auto!important;padding:16px 18px!important;border:1px solid #cbd8d0!important;border-radius:18px!important;background:#f1f6f1!important;color:#263a32!important;max-width:760px!important}
.pp-game-start-guide strong{display:block;color:#203c32!important;font-size:17px!important;font-weight:800!important;margin-bottom:5px!important}
.pp-game-start-guide p{color:#3d4b44!important;font-size:15px!important;line-height:1.65!important;margin:0!important}
.pp-game-language{border-color:#b9c6bf!important;background:#fff!important}
.pp-game-language button{color:#26352f!important;border:1px solid #a9b8af!important;background:#fff!important}
.pp-game-language button[aria-pressed=true]{color:#fff!important;background:#24483d!important;border-color:#24483d!important}
.pp-game-scene-gallery figcaption{color:#263b33!important;background:#fff!important;font-weight:750!important}
#setupOverlay>div,#eventOverlay>div,#winOverlay>div{background:#fffdf8!important;color:#26302c!important}
#setupOverlay>div :is(p,label,small,li),#eventOverlay>div :is(p,label,small,li),#winOverlay>div :is(p,label,small,li){color:#46514b!important;opacity:1!important}
html[lang='en'] [lang='es'],html[lang='en'] [data-lang='es'],html[lang='en'] .lang-es,html[lang='es'] [lang='en'],html[lang='es'] [data-lang='en'],html[lang='es'] .lang-en{display:none!important}</style>
<script id="pp-premium-game-interactions">
(function(){
  document.documentElement.classList.add("pp-premium-game");
  var isBoard=${isBoard};
  var gameTicket=${JSON.stringify(ticket)};
  function enhance(){
    var setup=document.querySelector("#setupOverlay");
    if(setup&&!setup.querySelector(".pp-game-language")){
      var language=document.createElement("div");language.className="pp-game-language";language.setAttribute("role","group");language.setAttribute("aria-label","Choose your language");
      ["en","es"].forEach(function(code){var b=document.createElement("button");b.type="button";b.textContent=code==="en"?"English":"Español";b.setAttribute("aria-pressed",String((document.documentElement.lang||"en").startsWith(code)));b.addEventListener("click",function(){
        language.querySelectorAll("button").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});document.documentElement.lang=code;try{localStorage.setItem("ppGameLanguage",code)}catch{};document.querySelectorAll("[data-en][data-es]").forEach(function(n){if(n.children.length===0)n.textContent=n.getAttribute("data-"+code)||n.textContent});document.querySelectorAll("[lang=en],[lang=es],[data-lang=en],[data-lang=es],.lang-en,.lang-es").forEach(function(n){var tag=(n.getAttribute("lang")||n.getAttribute("data-lang")||(n.classList.contains("lang-es")?"es":n.classList.contains("lang-en")?"en":"")).toLowerCase();if(tag==="en"||tag==="es")n.hidden=tag!==code});
        var candidates=Array.from(document.querySelectorAll(".game-language button,[data-lang],button[lang],button[aria-label]")).filter(function(x){return !x.closest(".pp-game-language")});
        var target=candidates.find(function(x){var s=((x.textContent||"")+" "+(x.getAttribute("data-lang")||"")+" "+(x.getAttribute("lang")||"")+" "+(x.getAttribute("aria-label")||"")).toLowerCase();return code==="en"?/english|\\ben\\b/.test(s):/español|espanol|spanish|\\bes\\b/.test(s)});if(target)target.click();
        ["setLanguage","changeLanguage","setLang","changeLang","switchLanguage"].forEach(function(name){try{if(typeof window[name]==="function")window[name](code)}catch{}});window.dispatchEvent(new CustomEvent("pp-game-language-change",{detail:{language:code}}));
      });language.appendChild(b)});(setup.firstElementChild||setup).insertBefore(language,(setup.firstElementChild||setup).firstChild);
    }
    if(setup&&!setup.querySelector(".pp-game-start-guide")){var guide=document.createElement("section");guide.className="pp-game-start-guide";guide.innerHTML=isBoard?'<strong>Before you play</strong><p>Add your players, choose your settings, roll the dice and take turns following the Christmas prompts.</p>':'<strong>Your Christmas mission</strong><p>Explore each illustrated room, inspect the clues, solve the four puzzles and use what you discover to unlock the final star.</p>';var hero=setup.querySelector(".pp-game-cover-hero");if(hero)hero.after(guide);else (setup.firstElementChild||setup).appendChild(guide)}
    if(setup&&!isBoard&&!setup.querySelector(".pp-game-scene-gallery")){
      var gallery=document.createElement("div");gallery.className="pp-game-scene-gallery";gallery.setAttribute("aria-label","Christmas story scenes");
      [["cookie-kitchen.webp","Cookie kitchen"],["mailroom.webp","North Pole mailroom"],["star-door.webp","The star door"],["toy-bench.webp","Toy workshop"],["winter-sky.webp","Winter sky"]].forEach(function(scene){var figure=document.createElement("figure"),img=document.createElement("img"),caption=document.createElement("figcaption");img.loading="lazy";img.alt=scene[1];img.src="https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-file?ticket="+encodeURIComponent(gameTicket)+"&file="+encodeURIComponent(scene[0]);caption.textContent=scene[1];figure.append(img,caption);gallery.appendChild(figure)});
      var guide=setup.querySelector(".pp-game-start-guide");if(guide)guide.after(gallery);else (setup.firstElementChild||setup).appendChild(gallery);
    }
    var setup=document.querySelector("#setupOverlay");
    if(setup&&!setup.querySelector(".pp-game-cover-hero")){
      var hero=document.createElement("div");hero.className="pp-game-cover-hero";hero.innerHTML='<img src="https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug='+(isBoard?"game-great-christmas-game":"game-missing-christmas-star")+'" alt="Original game cover">';(setup.firstElementChild||setup).insertBefore(hero,(setup.firstElementChild||setup).firstChild);
    }
    document.querySelectorAll("#app button,#setupOverlay button,#eventOverlay button,#winOverlay button").forEach(function(button){
      if(button.dataset.ppEnhanced)return;button.dataset.ppEnhanced="1";
      button.addEventListener("click",function(){if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;if(navigator.vibrate)navigator.vibrate(7);});
    });
  }
  enhance();
  if(window.MutationObserver){var observer=new MutationObserver(enhance);observer.observe(document.documentElement,{childList:true,subtree:true});}
})();
</script>`;
}
const stickerQuestHtml="<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#fffaf5\">\n<meta name=\"description\" content=\"Roll, solve tiny sticker puzzles, collect keepsakes and explore The Sticker Quest from Pop & Peel Studio.\">\n<meta property=\"og:title\" content=\"The Sticker Quest · Pop & Peel Studio\">\n<meta property=\"og:description\" content=\"A playful sticker board adventure. Roll the dice, solve little puzzles and collect your sticker book.\">\n<title>The Sticker Quest · Pop & Peel Studio</title>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>\n<link href=\"https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap\" rel=\"stylesheet\">\n<style>\n:root{--paper:#fffaf5;--ink:#242124;--muted:#81777a;--line:#eee3dc;--pink:#f7c8dc;--rose:#e66e9d;--yellow:#f6d76d;--blue:#cde4ed;--lilac:#dcd1ef;--green:#b9d9c2;--shadow:0 18px 48px #4d344012;font-family:\"DM Sans\",system-ui,sans-serif;color:var(--ink);background:var(--paper)}\n*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 12% 0,#f8d9e7aa,transparent 32%),radial-gradient(ellipse at 90% 25%,#dcecf388,transparent 29%),var(--paper)}button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid #b84479;outline-offset:3px}.top{height:62px;padding:0 clamp(16px,4vw,48px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #eee5df;background:#fffaf5e8;backdrop-filter:blur(14px);position:sticky;top:0;z-index:5}.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-size:17px;font-weight:800;letter-spacing:-.05em}.brand-mark{width:31px;height:31px;border-radius:10px;background:var(--rose);display:grid;place-items:center;color:white;font-size:12px;font-weight:800}.brand small{display:block;font-size:8px;letter-spacing:.17em;text-transform:uppercase;color:var(--muted);margin-top:1px}.top-links{display:flex;gap:18px}.top-links a{font-size:11px;color:#72666d;text-decoration:none;font-weight:700}.wrap{max-width:1190px;margin:auto;padding:26px clamp(12px,3.2vw,38px) 48px}.intro{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:20px}.eyebrow{font-size:9px;letter-spacing:.2em;text-transform:uppercase;font-weight:800;color:#b64c7a}.intro h1{font:600 clamp(36px,5vw,58px)/.98 \"Playfair Display\",Georgia,serif;letter-spacing:-.045em;margin:8px 0}.intro h1 em{color:#c95c8b}.intro p{font-size:13px;line-height:1.65;color:#746970;max-width:520px;margin:0}.edition{background:white;border:1px solid var(--line);border-radius:99px;padding:9px 13px;font-size:9px;font-weight:800;white-space:nowrap;color:#76666e}.layout{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(310px,.78fr);gap:17px;align-items:start}.board-card,.quest-card{background:#fff;border:1px solid var(--line);border-radius:23px;box-shadow:var(--shadow);overflow:hidden}.board-head{padding:17px 20px 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}.board-head small{font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:800}.board-head h2{font:600 23px \"Playfair Display\",Georgia,serif;margin:4px 0 0}.world-pill{background:#fdf0f5;border-radius:99px;padding:8px 11px;font-size:9px;font-weight:800;color:#a84470}.board{position:relative;margin:0 13px 14px;min-height:500px;aspect-ratio:1.12/1;border-radius:19px;overflow:hidden;background:linear-gradient(145deg,#fff0f5,#f9e9e3 45%,#e9f1f3);border:1px solid #f0e3e3;isolation:isolate}.board:before{content:\"\";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 52%,#ffffffc9 0 17%,transparent 18%),radial-gradient(#fff 1.3px,transparent 1.6px);background-size:auto,20px 20px;opacity:.65;z-index:-1}.world-art{position:absolute;inset:0;pointer-events:none}.world-art:before,.world-art:after{content:\"\";position:absolute;border-radius:50%;filter:blur(1px);opacity:.65}.world-art:before{width:170px;height:130px;background:#f6cfdf;left:-40px;top:34px}.world-art:after{width:190px;height:150px;background:#d5e9ed;right:-55px;bottom:20px}.board-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:39%;text-align:center;pointer-events:none}.center-art{width:76px;height:76px;margin:0 auto 8px;border-radius:25px;background:#fff;display:grid;place-items:center;box-shadow:0 9px 22px #72515d18;border:1px solid #f2e7e5}.center-art svg{width:52px;height:52px}.board-center strong{display:block;font:600 19px \"Playfair Display\",Georgia,serif}.board-center span{font-size:9px;color:#8a7c82;letter-spacing:.07em}.path{position:absolute;inset:7% 8%;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(4,1fr);gap:7px}.tile{position:relative;display:grid;place-items:center;border:1px solid #fff;background:#ffffffc9;border-radius:16px;box-shadow:0 4px 10px #62434d0b;min-width:0;min-height:0}.tile:nth-child(1){grid-column:1;grid-row:4}.tile:nth-child(2){grid-column:2;grid-row:4}.tile:nth-child(3){grid-column:3;grid-row:4}.tile:nth-child(4){grid-column:4;grid-row:4}.tile:nth-child(5){grid-column:4;grid-row:3}.tile:nth-child(6){grid-column:4;grid-row:2}.tile:nth-child(7){grid-column:4;grid-row:1}.tile:nth-child(8){grid-column:3;grid-row:1}.tile:nth-child(9){grid-column:2;grid-row:1}.tile:nth-child(10){grid-column:1;grid-row:1}.tile:nth-child(11){grid-column:1;grid-row:2}.tile:nth-child(12){grid-column:1;grid-row:3}.tile-num{font-size:8px;color:#a3969a;font-weight:800;position:absolute;top:5px;left:7px}.tile-icon{font-size:23px;line-height:1}.tile.done{background:#f1f8f2;border-color:#cfe4d2}.tile.done .tile-icon{filter:saturate(.85)}.tile.current{border:2px solid var(--rose);box-shadow:0 0 0 4px #f7c8dc66,0 6px 16px #6c40521a}.pawn{position:absolute;right:-5px;bottom:-7px;width:25px;height:25px;border-radius:50%;background:#242124;color:white;border:2px solid white;display:grid;place-items:center;font-size:11px;z-index:2;box-shadow:0 3px 8px #0003}.tile.done .pawn{background:#4e8b68}.board-footer{position:absolute;left:15px;right:15px;bottom:12px;display:flex;justify-content:space-between;align-items:center;font-size:9px;color:#8b7c82;font-weight:700}.board-footer span{background:#ffffffc9;border:1px solid #fff;border-radius:99px;padding:6px 9px}.quest-card{padding:18px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:17px}.stat{border:1px solid var(--line);border-radius:13px;padding:9px 6px;text-align:center;background:#fffdfb}.stat strong{display:block;font-size:18px;line-height:1.2}.stat small{font-size:8px;color:var(--muted);font-weight:800;letter-spacing:.1em;text-transform:uppercase}.quest-kicker{font-size:9px;letter-spacing:.18em;text-transform:uppercase;color:#b64c7a;font-weight:800}.quest-card h3{font:600 24px \"Playfair Display\",Georgia,serif;margin:5px 0 7px}.quest-copy{font-size:12px;line-height:1.65;color:#756970;margin:0 0 14px}.quest-action{border:0;background:#242124;color:white;border-radius:13px;padding:13px 15px;width:100%;font-size:12px;font-weight:800;min-height:46px}.quest-action:disabled{opacity:.45;cursor:not-allowed}.secondary-action{border:1px solid var(--line);background:white;color:#655960;border-radius:12px;padding:10px 12px;font-size:10px;font-weight:800;min-height:42px}.quest-buttons{display:flex;gap:8px;margin-top:8px}.quest-buttons>*{flex:1}.progress-row{display:flex;justify-content:space-between;margin:14px 0 7px;font-size:9px;color:#897b81;font-weight:700}.progress{height:6px;border-radius:99px;background:#f0e9e6;overflow:hidden}.progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#e66e9d,#f2c36d);transition:width .3s}.mini-panel{margin-top:16px;background:#fcf7f4;border:1px solid #f0e7e2;border-radius:16px;padding:13px}.mini-panel h4{font-size:11px;margin:0 0 5px}.mini-panel p{font-size:10px;line-height:1.5;color:#86787e;margin:0}.challenge{margin-top:14px;border:1px solid #f0dfe6;border-radius:17px;padding:14px;background:#fff8fb;display:none}.challenge.show{display:block}.challenge .tag{font-size:8px;letter-spacing:.16em;text-transform:uppercase;color:#b64c7a;font-weight:800}.challenge h4{font:600 19px \"Playfair Display\",Georgia,serif;margin:5px 0}.challenge p{font-size:11px;line-height:1.55;color:#746970;margin:0 0 12px}.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.choice{min-height:54px;border:1px solid #eee0e5;border-radius:12px;background:white;padding:8px;font-size:11px;font-weight:800;color:#51474c;display:grid;place-items:center;text-align:center}.choice:active{transform:scale(.98)}.choice svg{width:36px;height:36px}.choice.correct{border-color:#84b893;background:#f0f8f1}.choice.wrong{border-color:#e7a0ad;background:#fff1f2}.match-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.match-card{aspect-ratio:1;border:1px solid #eee0e5;border-radius:11px;background:white;display:grid;place-items:center;font-size:23px}.match-card.revealed{background:#fff0f5;border-color:#e8a8c1}.match-card.matched{background:#f0f8f1;border-color:#a7cdb0}.collection{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}.collect-chip{width:37px;height:37px;border-radius:12px;background:#fff;border:1px solid var(--line);display:grid;place-items:center}.collect-chip svg{width:27px;height:27px}.collect-chip.empty{background:#f8f3f0;color:#c7b9b8;font-size:15px}.modal{position:fixed;inset:0;background:#241b2090;backdrop-filter:blur(5px);display:none;place-items:center;padding:18px;z-index:10}.modal.show{display:grid}.modal-box{width:min(440px,100%);background:var(--paper);border-radius:23px;padding:25px;box-shadow:0 25px 80px #0003}.modal-box h2{font:600 31px \"Playfair Display\",Georgia,serif;margin:5px 0 9px}.modal-box p{font-size:12px;line-height:1.7;color:#746970}.modal-actions{display:flex;gap:8px}.modal-actions button{flex:1}.toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#242124;color:white;border-radius:99px;padding:10px 15px;font-size:10px;font-weight:800;z-index:20;opacity:0;pointer-events:none;transition:opacity .2s}.toast.show{opacity:1}.confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}\n\n/* Pop & Peel visual refresh: collectible die-cut sticker trail */\n.board{background:radial-gradient(ellipse at 18% 18%,#fff7df 0 12%,transparent 13%),radial-gradient(ellipse at 83% 76%,#e6f4e8 0 17%,transparent 18%),linear-gradient(145deg,#fff0f6 0%,#fff8ed 48%,#edf5fa 100%);border:1px solid #f1dce5;box-shadow:inset 0 0 0 7px #ffffff75,inset 0 0 45px #d9b5c633}\n.board:before{background:radial-gradient(#e9b7cb 1.5px,transparent 1.8px);background-size:24px 24px;opacity:.32}\n.world-art:before{width:210px;height:170px;background:#f9d3e1;left:-55px;top:26px;opacity:.55}.world-art:after{width:230px;height:180px;background:#d9ebd8;right:-75px;bottom:18px;opacity:.58}\n.tile{background:#fffdf9;border:1px solid #fff;box-shadow:0 7px 16px #7c52601b,0 1px 3px #7c526010;transition:transform .18s,box-shadow .18s}.tile:nth-child(3n){background:#fff9ed}.tile:nth-child(3n+1){background:#fff4f8}.tile-icon{width:clamp(25px,4vw,42px);height:clamp(25px,4vw,42px);display:grid;place-items:center;filter:drop-shadow(0 3px 2px #73536320)}.tile-icon svg{width:100%;height:100%;overflow:visible}.tile.done{background:#f5fbf3;border-color:#cce4ce}.tile.current{background:#fff;border:2px solid #df719b;box-shadow:0 0 0 5px #f7c8dc77,0 9px 20px #8d49621c;transform:translateY(-2px)}\n.center-art{background:linear-gradient(145deg,#fff,#fff7e5);border:1px solid #fff;box-shadow:0 10px 25px #73515d20, inset 0 0 0 4px #fff9}.center-art svg{filter:drop-shadow(0 4px 2px #b68c4930)}\n.collect-chip{width:43px;height:43px;border-radius:14px;background:linear-gradient(145deg,#fff,#fff7fb);box-shadow:0 4px 10px #76535c10}.collect-chip svg{width:34px;height:34px;filter:drop-shadow(0 2px 1px #72515d22)}\n.choice{background:linear-gradient(145deg,#fff,#fff9fb);border-color:#f0dce5;box-shadow:0 3px 8px #7953630a;transition:transform .16s,border-color .16s,box-shadow .16s}.choice svg{width:43px;height:43px;filter:drop-shadow(0 3px 2px #7353631c)}.choice:hover{transform:translateY(-2px);border-color:#e7a5bf;box-shadow:0 7px 14px #79536312}\n.match-card{background:linear-gradient(145deg,#fff,#fff2f7);box-shadow:0 3px 8px #7953630a}.match-card svg{width:38px;height:38px;filter:drop-shadow(0 3px 2px #73536320)}\n.quest-action{background:linear-gradient(110deg,#29232a,#51414d);box-shadow:0 5px 14px #30222d25}.quest-action:not(:disabled):active{transform:translateY(1px)}\n@media(max-width:520px){.tile-icon{width:27px;height:27px}.collect-chip{width:39px;height:39px}.collect-chip svg{width:31px;height:31px}.choice svg{width:39px;height:39px}}\n@media(max-width:860px){.layout{grid-template-columns:1fr}.quest-card{order:2}.board{min-height:460px;max-height:620px}.intro{align-items:flex-start;flex-direction:column}.edition{align-self:flex-start}}\n@media(max-width:520px){.top{height:56px;padding:0 13px}.brand{font-size:15px}.top-links{gap:12px}.top-links a{font-size:10px}.wrap{padding:18px 10px 35px}.intro h1{font-size:42px}.intro p{font-size:12px}.board-card,.quest-card{border-radius:18px}.board-head{padding:14px 14px 10px}.board-head h2{font-size:20px}.board{margin:0 8px 9px;min-height:355px;aspect-ratio:.98/1}.path{inset:6% 6%;gap:5px}.tile{border-radius:12px}.tile-icon{font-size:19px}.tile-num{font-size:7px;top:4px;left:5px}.pawn{width:22px;height:22px;font-size:10px}.board-center{width:43%}.center-art{width:60px;height:60px;border-radius:20px}.center-art svg{width:42px;height:42px}.board-center strong{font-size:16px}.board-center span{font-size:8px}.quest-card{padding:14px}.quest-card h3{font-size:22px}.challenge{padding:12px}.choice{min-height:50px;font-size:10px}.modal-box{padding:20px}.stats{gap:5px}.stat{padding:8px 4px}}\n@media(prefers-reduced-motion:reduce){*,*:before,*:after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}\n\n/* Sticker Quest interface polish — editorial, tactile and collectible */\n.top{height:68px;border-bottom:1px solid #f0e1e7;background:#fffaf5ed;box-shadow:0 5px 20px #67435308}\n.brand-mark{width:36px;height:36px;border-radius:13px;background:linear-gradient(145deg,#e889ad,#c85c8b);box-shadow:0 5px 12px #c45d8a35;transform:rotate(-5deg)}\n.brand{font-size:18px}.brand small{letter-spacing:.2em}\n.wrap{padding-top:30px}\n.intro{position:relative;isolation:isolate;overflow:hidden;padding:clamp(22px,3.5vw,36px);border:1px solid #f0dbe4;border-radius:27px;background:radial-gradient(circle at 91% 18%,#fff 0 7%,transparent 7.5%),radial-gradient(circle at 95% 86%,#f7d9e5 0 13%,transparent 13.5%),linear-gradient(120deg,#fff0f6 0%,#fff9ed 57%,#eef6f4 100%);box-shadow:0 15px 38px #6543530d;margin-bottom:22px}\n.intro:after{content:\"✦   ✿   ♡\";position:absolute;z-index:-1;right:5%;bottom:12%;font-size:clamp(25px,4vw,42px);letter-spacing:10px;color:#d77da0;opacity:.56;transform:rotate(-10deg)}\n.intro h1{font-size:clamp(39px,5vw,62px);margin-top:10px}.intro p{font-size:14px;max-width:560px;color:#685c63}\n.eyebrow{color:#a64d75}\n.edition{background:#fff;border-color:#f0dce4;color:#87536b;box-shadow:0 4px 12px #8b53610c;padding:10px 14px}\n.layout{gap:20px}\n.board-card,.quest-card{border-radius:26px;border-color:#ecdee2;box-shadow:0 16px 42px #523b460f}\n.board-head{padding:20px 22px 14px}.board-head h2{font-size:26px}\n.world-pill{background:#fceaf1;color:#9d456e;border:1px solid #f4d8e4}\n.board{min-height:540px;margin:0 15px 15px;border-radius:22px}\n.quest-card{padding:21px;background:linear-gradient(160deg,#fff 0%,#fffaf9 100%)}\n.stat{background:linear-gradient(145deg,#fff,#fff8fb);border-color:#f0e1e6;border-radius:15px;padding:12px 7px;box-shadow:0 4px 12px #76515d08}\n.stat strong{font-size:21px;color:#4b3743}.stat small{color:#8b6478}\n.quest-kicker,.challenge .tag{color:#ad4e79}\n.quest-card h3{font-size:27px;line-height:1.1}\n.quest-copy{font-size:13px;line-height:1.7;color:#685e64}\n.quest-action{min-height:52px;border-radius:15px;background:linear-gradient(105deg,#332632,#594254);box-shadow:0 8px 18px #3d2a3b24;font-size:13px;letter-spacing:.01em}\n.secondary-action{border-color:#eadde2;background:#fff;color:#67525d;border-radius:13px;min-height:44px}\n.progress{height:8px;background:#f3e9ed}.progress i{background:linear-gradient(90deg,#dc78a1,#f1c66b,#a7cbb0)}\n.mini-panel{background:linear-gradient(145deg,#fff7fa,#fffaf0);border-color:#f0e1e5;border-radius:18px;padding:15px}\n.mini-panel h4{font:600 17px \"Playfair Display\",Georgia,serif;margin-bottom:6px}\n.mini-panel p{font-size:11px;color:#75666e}\n.collection{gap:9px;margin-top:12px}\n.collect-chip{width:45px;height:45px;border-radius:15px;border-color:#f0dce5;background:linear-gradient(145deg,#fff,#fff5f9);box-shadow:0 5px 12px #76515d10}\n.collect-chip.empty{background:#f7f1ef;color:#b7a5ac;border-style:dashed}\n.challenge{border-radius:19px;background:linear-gradient(145deg,#fff7fb,#fffdf7);border-color:#efd5e1;padding:16px}\n.challenge h4{font-size:21px}.challenge p{font-size:12px;color:#685c63}\n.choice{border-radius:14px;min-height:62px;font-size:12px}\n.match-card{border-radius:14px}\n.modal-box{border:1px solid #f1dce5;box-shadow:0 25px 90px #25182040}\n.modal-box h2{font-size:34px}\n.toast{padding:12px 18px;font-size:11px;box-shadow:0 8px 24px #0003}\n@media(max-width:860px){.intro{padding:24px 20px}.layout{gap:14px}.board{min-height:490px}.quest-card{padding:17px}}\n@media(max-width:520px){.top{height:58px}.brand{font-size:16px}.wrap{padding-top:18px}.intro{border-radius:21px;padding:21px 17px;margin-bottom:15px}.intro h1{font-size:43px}.intro p{font-size:12px;max-width:95%}.intro:after{right:0;bottom:5%;font-size:24px;letter-spacing:5px}.edition{font-size:8px}.board-card,.quest-card{border-radius:20px}.board-head{padding:15px 14px 11px}.board-head h2{font-size:22px}.board{min-height:375px;border-radius:17px}.quest-card{padding:15px}.quest-card h3{font-size:24px}.stats{gap:7px}.stat{padding:10px 4px}.stat strong{font-size:19px}.mini-panel{padding:13px}.collect-chip{width:41px;height:41px}}\n\n\n/* Owner-requested finish: tactile controls, transparent sticker artwork */\nbutton{touch-action:manipulation}\n.quest-action{\n  min-height:54px;\n  border:1px solid #2b2029;\n  border-radius:16px;\n  background:linear-gradient(180deg,#5b4558 0%,#302431 100%);\n  color:#fff;\n  box-shadow:0 5px 0 #211923,0 9px 18px #39263a25,inset 0 1px 0 #ffffff35;\n  transition:transform .16s ease,box-shadow .16s ease,filter .16s ease;\n}\n.quest-action:not(:disabled):hover{filter:brightness(1.08);transform:translateY(-1px);box-shadow:0 6px 0 #211923,0 12px 20px #39263a2c,inset 0 1px 0 #ffffff40}\n.quest-action:not(:disabled):active{transform:translateY(3px);box-shadow:0 2px 0 #211923,0 4px 9px #39263a20}\n.quest-action:disabled{border-color:#b8aeb5;background:#d8cfd5;color:#756b73;box-shadow:none;opacity:1}\n.secondary-action{\n  min-height:48px;\n  border:1px solid #dfb9ca;\n  border-radius:14px;\n  color:#69445a;\n  background:linear-gradient(180deg,#fffafd 0%,#f8e7ef 100%);\n  box-shadow:0 3px 0 #e7c8d6,0 6px 12px #78506412,inset 0 1px 0 #fff;\n  font-size:11px;\n  font-weight:800;\n  transition:transform .15s ease,box-shadow .15s ease,background .15s ease;\n}\n.secondary-action:hover{background:linear-gradient(180deg,#fff 0%,#f4dce8 100%);transform:translateY(-1px);box-shadow:0 4px 0 #e7c8d6,0 8px 14px #78506418}\n.secondary-action:active{transform:translateY(2px);box-shadow:0 1px 0 #e7c8d6,0 2px 5px #78506412}\n.quest-buttons{gap:9px}\n.quest-buttons .secondary-action{flex:1 1 0;padding:10px 8px}\n.choice{\n  min-height:66px;\n  border:1.5px solid #dfb6c9;\n  border-radius:15px;\n  background:linear-gradient(145deg,#fbeaf1 0%,#f2edf9 100%);\n  color:#59434f;\n  box-shadow:0 4px 0 #e4c9d7,0 7px 13px #79536512,inset 0 1px 0 #fff9;\n  display:flex;\n  flex-direction:column;\n  align-items:center;\n  justify-content:center;\n  gap:4px;\n  padding:7px;\n  transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease;\n}\n.choice svg{background:transparent;display:block;flex:none}\n.choice span{font-size:10px;line-height:1.2}\n.choice:hover{transform:translateY(-2px);border-color:#cf85a5;box-shadow:0 6px 0 #e4c9d7,0 10px 16px #79536518}\n.choice:active{transform:translateY(2px);box-shadow:0 1px 0 #e4c9d7,0 3px 6px #79536510}\n.choice.correct{background:linear-gradient(145deg,#e8f5e9,#f4f8ed);border-color:#86b895;box-shadow:0 3px 0 #c6dfcb}\n.choice.wrong{background:linear-gradient(145deg,#fff0f1,#fae6eb);border-color:#db9baa}\n.match-card{\n  border:1.5px solid #e2bfd0;\n  border-radius:14px;\n  background:linear-gradient(145deg,#f7dce8,#f1e8f7);\n  color:#8b5670;\n  box-shadow:0 4px 0 #e5cbd8,0 7px 12px #79536510;\n  font-weight:800;\n  transition:transform .15s ease,background .15s ease,box-shadow .15s ease;\n}\n.match-card:active{transform:translateY(2px);box-shadow:0 1px 0 #e5cbd8}\n.match-card.revealed,.match-card.matched{\n  background:transparent;\n  border-color:transparent;\n  box-shadow:none;\n}\n.match-card.matched{outline:1px dashed #a9cdb0;outline-offset:-3px}\n.tile{background:transparent;border:1px dashed #e8cbd8;box-shadow:none}\n.tile:nth-child(3n),.tile:nth-child(3n+1){background:transparent}\n.tile.current{background:#fce8f1a8;border:2px solid #df719b;box-shadow:0 0 0 4px #f7c8dc55}\n.tile.done{background:#eaf5e9a8;border:1px solid #cce4ce}\n.collect-chip{\n  background:transparent;\n  border:1px dashed #e5cbd7;\n  box-shadow:none;\n}\n.collect-chip.empty{background:transparent;border-style:dashed}\n.collect-chip svg{display:block;background:transparent}\n.modal-actions .secondary-action{flex:1}\n@media(max-width:520px){\n  .quest-buttons{gap:7px}\n  .quest-buttons .secondary-action{font-size:10px;min-height:48px;padding:9px 5px}\n  .choice{min-height:64px}\n}\n@media(prefers-reduced-motion:reduce){\n  .quest-action,.secondary-action,.choice,.match-card{transition:none}\n}\n\n\n/* Art direction 02 — let the collectible illustrations lead */\n:root{--paper:#f7f4ef;--ink:#302a2d;--line:#e8dfd8;--shadow:0 12px 34px #45313a0d}\nbody{background:#f7f4ef}\n.intro{background:#fff;border:1px solid #ece5df;box-shadow:none}\n.intro:after{content:none}\n.board-card,.quest-card{box-shadow:0 10px 30px #4c3a3a0b;border-color:#e9e1dc}\n.board{background:#f4eee6;border:1px solid #e8ddd3;box-shadow:inset 0 0 0 1px #fff9}\n.board:before{content:none}\n.world-art{display:none}\n.path{inset:6% 7%;gap:5px}\n.tile,.tile:nth-child(3n),.tile:nth-child(3n+1){background:transparent;border:0;box-shadow:none}\n.tile-icon{width:clamp(38px,5.6vw,62px);height:clamp(38px,5.6vw,62px);filter:drop-shadow(0 5px 3px #5a3c4320);transition:transform .18s ease}\n.tile.done .tile-icon{filter:drop-shadow(0 4px 3px #5a3c4318)}\n.tile.current{background:transparent;border:0;box-shadow:none;transform:none}\n.tile.current .tile-icon{transform:translateY(-4px) rotate(-5deg) scale(1.12);filter:drop-shadow(0 7px 4px #b45c7d35)}\n.tile.done .tile-icon{transform:scale(.96)}\n.tile-num{top:3px;left:50%;transform:translateX(-50%);font-size:8px;color:#9b8d83}\n.pawn{right:0;bottom:0}\n.center-art{background:transparent;border:0;box-shadow:none}\n.center-art svg{width:78px;height:78px;filter:drop-shadow(0 7px 4px #7a5a3420)}\n.collect-chip{background:transparent;border:0;box-shadow:none;width:49px;height:49px}\n.collect-chip svg{width:46px;height:46px;filter:drop-shadow(0 4px 3px #59404720)}\n.collect-chip.empty{background:transparent;border:1px dashed #d9c9bf;border-radius:50%;width:40px;height:40px}\n.choice{background:#fff;border:1px solid #e9dfe0;box-shadow:0 3px 0 #e6dadd,0 6px 12px #6b4d5610}\n.choice svg{width:58px;height:58px;filter:drop-shadow(0 4px 3px #5b3e4620)}\n.match-card{background:#f8edf1;border:1px solid #e8d8df;box-shadow:0 4px 0 #e6d8de}\n.match-card.revealed,.match-card.matched{background:transparent;border-color:transparent;box-shadow:none}\n.match-card svg{width:58px;height:58px;filter:drop-shadow(0 4px 3px #5b3e4620)}\n.quest-action{background:#302832;box-shadow:0 4px 0 #1e1820,0 8px 16px #30283220}\n.secondary-action{background:#fff;box-shadow:0 3px 0 #e8dfe2}\n.mini-panel{background:#fbf8f4;border-color:#eee5de}\n@media(max-width:520px){\n .board{background:#f4eee6}\n .tile-icon{width:35px;height:35px}\n .collect-chip{width:43px;height:43px}\n .collect-chip svg{width:41px;height:41px}\n .choice svg,.match-card svg{width:51px;height:51px}\n}\n\n\n/* Final typography and layout refinement — clear, warm, mobile-first */\n:root{\n --type-display:\"Playfair Display\",Georgia,serif;\n --type-body:\"DM Sans\",system-ui,sans-serif;\n}\nbody{font-family:var(--type-body);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}\n.top{min-height:68px}\n.brand{font-size:17px;letter-spacing:-.035em;line-height:1.05}\n.brand small{font-size:9px;letter-spacing:.16em;line-height:1.4}\n.top-links a{font-size:12px;font-weight:700;letter-spacing:.01em}\n.wrap{padding-bottom:56px}\n.intro{gap:24px;align-items:center}\n.eyebrow{font-size:10px;line-height:1.5;letter-spacing:.16em}\n.intro h1{font-family:var(--type-display);font-weight:600;line-height:1.04;letter-spacing:-.04em;margin:9px 0 12px}\n.intro h1 em{font-style:italic;white-space:normal}\n.intro p{font-size:14px;line-height:1.75;letter-spacing:.002em}\n.edition{font-size:10px;letter-spacing:.055em;line-height:1.45}\n.board-head small{font-size:10px;letter-spacing:.13em;line-height:1.5}\n.board-head h2{font-family:var(--type-display);font-size:clamp(22px,2.2vw,27px);line-height:1.12;letter-spacing:-.025em}\n.world-pill{font-size:10px;letter-spacing:.045em;line-height:1.35}\n.board-center strong{font-family:var(--type-display);font-size:clamp(18px,2vw,22px);line-height:1.15;letter-spacing:-.025em}\n.board-center span{font-size:10px;line-height:1.4;letter-spacing:.045em}\n.board-footer{font-size:10px;line-height:1.3}\n.stat strong{font-size:22px;font-weight:700;letter-spacing:-.035em;font-variant-numeric:tabular-nums}\n.stat small{font-size:9px;letter-spacing:.11em;line-height:1.4}\n.quest-kicker,.challenge .tag{font-size:10px;letter-spacing:.15em;line-height:1.5}\n.quest-card h3{font-family:var(--type-display);font-size:clamp(24px,2.4vw,29px);line-height:1.13;letter-spacing:-.03em}\n.quest-copy{font-size:13px;line-height:1.75;letter-spacing:0}\n.quest-action{font-size:13px;font-weight:800;letter-spacing:.005em;line-height:1.3}\n.secondary-action{font-size:11px;letter-spacing:.01em;line-height:1.35}\n.progress-row{font-size:10px;letter-spacing:.045em;line-height:1.4}\n.mini-panel h4{font-family:var(--type-display);font-size:18px;line-height:1.2;letter-spacing:-.015em}\n.mini-panel p{font-size:11px;line-height:1.65}\n.challenge .tag{display:inline-block}\n.challenge h4{font-family:var(--type-display);font-size:22px;line-height:1.16;letter-spacing:-.02em}\n.challenge p{font-size:12px;line-height:1.7}\n.choice{font-size:12px;line-height:1.35;letter-spacing:0}\n.choice span{font-size:11px;line-height:1.3}\n.modal-box h2{font-family:var(--type-display);font-size:clamp(30px,5vw,36px);line-height:1.12;letter-spacing:-.03em}\n.modal-box p{font-size:13px;line-height:1.75}\n.toast{font-size:11px;letter-spacing:.01em;line-height:1.4}\n@media(max-width:860px){\n .intro{align-items:flex-start}\n .intro h1{font-size:clamp(40px,7vw,56px)}\n}\n@media(max-width:520px){\n .top{min-height:58px}\n .brand{font-size:16px}\n .brand small{font-size:8px}\n .top-links a{font-size:11px}\n .wrap{padding-bottom:38px}\n .intro{gap:13px}\n .eyebrow{font-size:9px;letter-spacing:.14em}\n .intro h1{font-size:clamp(37px,10vw,45px);line-height:1.06;margin:8px 0 10px}\n .intro p{font-size:12.5px;line-height:1.7}\n .edition{font-size:9px;white-space:normal}\n .board-head small{font-size:9px}\n .board-head h2{font-size:21px}\n .world-pill{font-size:9px;padding:7px 9px}\n .board-center strong{font-size:17px}\n .board-center span{font-size:9px}\n .quest-card h3{font-size:24px}\n .quest-copy{font-size:12.5px}\n .stat strong{font-size:20px}\n .stat small{font-size:8px}\n .mini-panel h4{font-size:17px}\n .challenge h4{font-size:20px}\n .modal-box h2{font-size:30px}\n .modal-box p{font-size:12px}\n}\n\n\n.quest-board-sticker{display:block;width:clamp(30px,4vw,46px);height:clamp(30px,4vw,46px);object-fit:contain;filter:drop-shadow(0 3px 3px #4d344022)}.tile-icon{display:grid;place-items:center;width:54px;height:54px}.choice{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:106px;padding:9px 6px}.choice-sticker{display:block;width:min(100%,68px);height:68px;object-fit:contain}.match-card img{display:block;width:86%;height:86%;object-fit:contain}.pattern-sticker{display:block;width:100%;height:100%;object-fit:contain}.collection{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.collect-chip{width:auto;height:auto;min-width:0;min-height:140px;padding:8px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:5px;border:1px solid #eee3dc;border-radius:14px;background:#fffdfb}.collection-sticker{display:block;width:100%;height:78px;object-fit:contain}.collection-name{font-size:10px;font-weight:800;line-height:1.2;text-align:center;min-height:24px}.collect-chip a{display:block;width:100%;padding:8px 5px;border-radius:9px;background:#fbe8f0;color:#8d355d;text-align:center;text-decoration:none;font-size:9px;font-weight:900}.collect-chip.empty{display:grid;place-items:center;min-height:140px;color:#b4a5ab;font-size:10px}@media(max-width:380px){.collect-chip{min-height:128px}.collection-sticker{height:68px}}\n</style>\n</head>\n<body>\n<header class=\"top\"><a class=\"brand\" href=\"/pop-and-peel/\" aria-label=\"Pop and Peel home\"><span class=\"brand-mark\">P&amp;P</span><span>pop &amp; peel<small>creative play studio</small></span></a><nav class=\"top-links\"><a href=\"/pop-peel-studio/\">Studio</a><a href=\"/pop-and-peel/\">Shop</a></nav></header>\n<main class=\"wrap\">\n<section class=\"intro\"><div><div class=\"eyebrow\">A playful board adventure · Pop &amp; Peel</div><h1>Welcome to <em>The Sticker Quest.</em></h1><p>Roll to unlock each stop across three little worlds. Solve playful sticker puzzles, collect keepsakes and fill your sticker book as you go.</p></div><div class=\"edition\">12 STOPS · 4 PUZZLE TYPES · 1 STICKER BOOK</div></section>\n<section class=\"layout\" aria-label=\"The Sticker Quest game\">\n<div class=\"board-card\"><div class=\"board-head\"><div><small id=\"world-label\">WORLD 01 · STICKER GARDEN</small><h2 id=\"board-title\">The little adventure trail</h2></div><span class=\"world-pill\" id=\"board-status\">READY TO ROLL</span></div>\n<div class=\"board\" id=\"board\"><div class=\"world-art\"></div><div class=\"path\" id=\"path\"></div><div class=\"board-center\"><div class=\"center-art\"><svg viewBox=\"0 0 100 100\" aria-hidden=\"true\"><path d=\"M50 12 61 38 89 40 68 59 74 87 50 72 26 87 32 59 11 40 39 38Z\" fill=\"#f5d56b\" stroke=\"#fff\" stroke-width=\"6\" stroke-linejoin=\"round\"/><circle cx=\"43\" cy=\"45\" r=\"3\" fill=\"#8c6c49\"/><circle cx=\"58\" cy=\"45\" r=\"3\" fill=\"#8c6c49\"/><path d=\"M42 55q8 9 16 0\" fill=\"none\" stroke=\"#8c6c49\" stroke-width=\"3\" stroke-linecap=\"round\"/></svg></div><strong id=\"center-title\">Sticker Garden</strong><span id=\"center-subtitle\">little things grow here</span></div><div class=\"board-footer\"><span id=\"board-hint\">Roll to unlock stop one</span><span id=\"tile-count\">0 / 12 stops</span></div></div></div>\n<aside class=\"quest-card\">\n<div class=\"stats\"><div class=\"stat\"><strong id=\"stat-stars\">0</strong><small>Stars</small></div><div class=\"stat\"><strong id=\"stat-coins\">0</strong><small>Tokens</small></div><div class=\"stat\"><strong id=\"stat-stickers\">0</strong><small>Stickers</small></div></div>\n<div class=\"quest-kicker\" id=\"quest-kicker\">YOUR NEXT MOVE</div><h3 id=\"quest-title\">Ready, little explorer?</h3><p class=\"quest-copy\" id=\"quest-copy\">Tap roll to unlock the next stop. Every stop has a different mini-puzzle. Complete it to earn a sticker for your collection.</p>\n<button class=\"quest-action\" id=\"roll-btn\">Roll to unlock next stop</button>\n<div class=\"quest-buttons\"><button class=\"secondary-action\" id=\"sound-btn\" aria-pressed=\"false\">Sound: off</button><button class=\"secondary-action\" id=\"rules-btn\">How to play</button><button class=\"secondary-action\" id=\"reset-btn\">Reset game</button></div>\n<div class=\"progress-row\"><span>ADVENTURE PROGRESS</span><span id=\"progress-label\">0%</span></div><div class=\"progress\"><i id=\"progress-fill\"></i></div>\n<section class=\"challenge\" id=\"challenge\" aria-live=\"polite\"><span class=\"tag\" id=\"challenge-tag\">MINI PUZZLE</span><h4 id=\"challenge-title\">Find the bow</h4><p id=\"challenge-copy\">Choose the sticker that matches the clue.</p><div id=\"challenge-body\"></div></section>\n<div class=\"mini-panel\" id=\"sticker-book-panel\"><h4>Your sticker book</h4><p>Every sticker is an original PNG from our Pop &amp; Peel catalog. Download it as soon as you earn it.</p><div class=\"collection\" id=\"collection\"></div></div>\n</aside></section>\n<p class=\"sr-only\" id=\"live-status\" aria-live=\"polite\"></p>\n</main>\n<div class=\"modal\" id=\"modal\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"modal-title\"><div class=\"modal-box\"><div class=\"quest-kicker\" id=\"modal-kicker\">THE STICKER QUEST</div><h2 id=\"modal-title\">A little adventure awaits.</h2><p id=\"modal-copy\">Roll the dice to unlock a stop, then solve its puzzle. Find, match, spot the pattern or choose the right sticker. Collect all twelve keepsakes to finish your quest.</p><div class=\"modal-actions\"><button class=\"quest-action\" id=\"modal-primary\">Let's play</button><button class=\"secondary-action\" id=\"modal-secondary\">Not now</button></div></div></div>\n<div class=\"toast\" id=\"toast\" role=\"status\" aria-live=\"polite\"></div>\n<script src=\"/pop-and-peel/analytics.js?v=20261201-sticker-quest1\"></script>\n<script>\n(async()=>{\n'use strict';\nconst $=id=>document.getElementById(id);\nconst gameTicket=String(window.PP_STICKER_QUEST_TICKET||'');\nconst gameStickerApi='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-stickers';\nconst stickerIds=[\"creator-blue-pencil-girl\",\"creator-camera-girl\",\"creator-coffee-on-the-go\",\"creator-laptop-girl\",\"creator-hello-creative-girl\",\"creator-pink-goal\",\"creator-lavender-idea\",\"creator-podcast-microphone\",\"creator-cream-bunny\",\"creator-creative-wolf\",\"creator-lavender-kitten\",\"creator-playful-puppy\"];\nconst stickerNames=Object.create(null);\nconst stickerAssets=new Map();\nconst levels=[\n{type:'find',world:0,title:'Find the Blue Pencil Girl',copy:'A creative friend is hiding in the sticker tray. Find the Blue Pencil Girl to earn your first original sticker.',target:'creator-blue-pencil-girl',reward:'creator-blue-pencil-girl',options:['creator-camera-girl','creator-blue-pencil-girl','creator-cream-bunny','creator-podcast-microphone']},\n{type:'match',world:0,title:'Match the creative pair',copy:'Turn over the cards and find both matching pairs. Your collection will gain the Camera Girl.',reward:'creator-camera-girl',cards:['creator-camera-girl','creator-laptop-girl','creator-camera-girl','creator-laptop-girl']},\n{type:'pattern',world:0,title:'Complete the coffee pattern',copy:'Coffee, camera, coffee, camera… Which sticker comes next?',sequence:['creator-coffee-on-the-go','creator-camera-girl','creator-coffee-on-the-go','creator-camera-girl'],answer:'creator-coffee-on-the-go',reward:'creator-coffee-on-the-go',options:['creator-coffee-on-the-go','creator-laptop-girl','creator-cream-bunny']},\n{type:'place',world:0,title:'Choose your work buddy',copy:'A creative desk needs one more companion. Pick the Laptop Girl.',target:'creator-laptop-girl',reward:'creator-laptop-girl',options:['creator-laptop-girl','creator-cream-bunny','creator-playful-puppy']},\n{type:'find',world:1,title:'Find the creative hello',copy:'A cheerful hello is tucked among the stickers. Find Hello, Creative Girl.',target:'creator-hello-creative-girl',reward:'creator-hello-creative-girl',options:['creator-creative-wolf','creator-hello-creative-girl','creator-pink-goal','creator-cream-bunny']},\n{type:'match',world:1,title:'Pair the pink keepsakes',copy:'Find both matching pairs. The Pink Goal sticker is waiting in your book.',reward:'creator-pink-goal',cards:['creator-pink-goal','creator-podcast-microphone','creator-pink-goal','creator-podcast-microphone']},\n{type:'pattern',world:1,title:'Finish the idea trail',copy:'Lavender idea, microphone, lavender idea, microphone… What comes next?',sequence:['creator-lavender-idea','creator-podcast-microphone','creator-lavender-idea','creator-podcast-microphone'],answer:'creator-lavender-idea',reward:'creator-lavender-idea',options:['creator-cream-bunny','creator-lavender-idea','creator-creative-wolf']},\n{type:'place',world:1,title:'Set up the podcast corner',copy:'Choose the sticker that belongs in a little recording studio.',target:'creator-podcast-microphone',reward:'creator-podcast-microphone',options:['creator-coffee-on-the-go','creator-podcast-microphone','creator-laptop-girl']},\n{type:'find',world:2,title:'Find the Cream Bunny',copy:'A soft little friend is hiding in Dreamland. Find the Cream Bunny.',target:'creator-cream-bunny',reward:'creator-cream-bunny',options:['creator-cream-bunny','creator-playful-puppy','creator-creative-wolf','creator-camera-girl']},\n{type:'match',world:2,title:'Match the cozy friends',copy:'Find both pairs of animal friends. Two pairs complete this stop.',reward:'creator-creative-wolf',cards:['creator-creative-wolf','creator-lavender-kitten','creator-creative-wolf','creator-lavender-kitten']},\n{type:'pattern',world:2,title:'Follow the little paw trail',copy:'Kitten, puppy, kitten, puppy… Which cozy friend comes next?',sequence:['creator-lavender-kitten','creator-playful-puppy','creator-lavender-kitten','creator-playful-puppy'],answer:'creator-lavender-kitten',reward:'creator-lavender-kitten',options:['creator-lavender-kitten','creator-coffee-on-the-go','creator-pink-goal']},\n{type:'place',world:2,title:'Welcome the Playful Puppy',copy:'One last friend is waiting to join your sticker book. Choose the Playful Puppy.',target:'creator-playful-puppy',reward:'creator-playful-puppy',options:['creator-cream-bunny','creator-playful-puppy','creator-creative-wolf']}\n];\nconst path=$('path'),challenge=$('challenge'),body=$('challenge-body');\nlet position=0,stars=0,tokens=0,stickerBook=[],selected=[],matched=[],rollBusy=false,complete=false,sound=false,audio=null,moveTimer=null,pendingTokens=5;\nconst storeKey='ppStickerQuestProgressV2';\nfunction stickerUrl(id,download=false){const url=new URL(gameStickerApi);url.searchParams.set('ticket',gameTicket);url.searchParams.set('sticker',id);if(download)url.searchParams.set('download','1');return url.toString()}\nfunction stickerImage(id,className){const img=document.createElement('img');img.className=className||'quest-sticker-image';img.src=stickerUrl(id);img.alt=stickerNames[id]||'Pop & Peel sticker';img.loading='lazy';img.decoding='async';img.draggable=false;return img}\nasync function loadStickerCatalog(){if(!gameTicket)throw Error('Missing private game ticket');const url=new URL(gameStickerApi);url.searchParams.set('ticket',gameTicket);url.searchParams.set('list','1');const res=await fetch(url.toString(),{cache:'no-store',credentials:'omit'});const data=await res.json().catch(()=>null);if(!res.ok||!Array.isArray(data?.stickers))throw Error('Sticker catalog unavailable');const byId=new Map(data.stickers.map(x=>[x.id,x]));if(stickerIds.some(id=>!byId.has(id)))throw Error('One or more original stickers are unavailable');for(const id of stickerIds){const item=byId.get(id);stickerNames[id]=item.title;stickerAssets.set(id,item)}}\nfunction save(){try{localStorage.setItem(storeKey,JSON.stringify({position,stars,tokens,stickerBook}))}catch{}}\nfunction load(){try{const saved=localStorage.getItem(storeKey),legacy=!saved?localStorage.getItem('ppStickerQuestProgressV1'):null,x=JSON.parse(saved||legacy||'null');if(x&&Number.isInteger(x.position)&&x.position>=0&&x.position<=12){position=x.position;stars=Number(x.stars)||0;tokens=Number(x.tokens)||0;const valid=Array.isArray(x.stickerBook)?x.stickerBook.filter(k=>stickerIds.includes(k)).slice(0,12):[];stickerBook=valid.length?valid:(legacy?stickerIds.slice(0,position):[]);if(legacy){save();localStorage.removeItem('ppStickerQuestProgressV1')}}}catch{}}\nfunction beep(freq=520,duration=.07){if(!sound)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;o.type='sine';g.gain.setValueAtTime(.045,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch{}}\nfunction toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('show'),1900)}\nfunction worldName(n){return ['Sticker Garden','Confetti Town','Dreamland'][n]}\nfunction renderBoard(){\npath.replaceChildren();\nconst tileIcons=levels.map(level=>level.reward);\nfor(let i=0;i<12;i++){const t=document.createElement('div');t.className='tile'+(i<position?' done':'')+(i===position?' current':'');t.setAttribute('aria-label','Stop '+(i+1)+(i<position?', completed':i===position?', current':''));\nconst num=document.createElement('span');num.className='tile-num';num.textContent=String(i+1).padStart(2,'0');const ic=document.createElement('span');ic.className='tile-icon';ic.append(stickerImage(tileIcons[i],'quest-board-sticker'));t.append(num,ic);\nif(i===position){const pawn=document.createElement('span');pawn.className='pawn';pawn.textContent='P';t.append(pawn)}else if(i<position){const pawn=document.createElement('span');pawn.className='pawn';pawn.textContent='✓';t.append(pawn)}\npath.append(t)}\nconst world=Math.min(2,Math.floor(position/4));$('world-label').textContent='WORLD 0'+(world+1)+' · '+worldName(world).toUpperCase();$('center-title').textContent=worldName(world);$('center-subtitle').textContent=['little things grow here','a sprinkle of celebration','slow down and dream'][world];$('board-status').textContent=complete?'QUEST COMPLETE':position===0?'READY TO ROLL':'STOP '+(position+1)+' OF 12';$('tile-count').textContent=position+' / 12 stops';$('board-hint').textContent=complete?'You made it through all three worlds':'Roll the dice to move along the trail';\n$('stat-stars').textContent=stars;$('stat-coins').textContent=tokens;$('stat-stickers').textContent=stickerBook.length;$('progress-label').textContent=Math.round(position/12*100)+'%';$('progress-fill').style.width=(position/12*100)+'%';renderCollection();\n}\nfunction renderCollection(){const c=$('collection');c.replaceChildren();for(let i=0;i<12;i++){const id=stickerBook[i],s=document.createElement('div');s.className='collect-chip'+(id?'':' empty');if(id){const img=stickerImage(id,'collection-sticker'),name=document.createElement('span'),link=document.createElement('a');name.className='collection-name';name.textContent=stickerNames[id];link.href=stickerUrl(id,true);link.download=id+'.png';link.textContent='Download PNG';link.setAttribute('aria-label','Download '+stickerNames[id]+' original PNG');s.append(img,name,link)}else{s.textContent='Locked'}c.append(s)}}\nfunction setQuest(k,t,c){$('quest-kicker').textContent=k;$('quest-title').textContent=t;$('quest-copy').textContent=c}\nfunction modal(show,title,copy,primary='Continue',secondary='Not now',onPrimary=()=>{}){$('modal-title').textContent=title;$('modal-copy').textContent=copy;$('modal-primary').textContent=primary;$('modal-secondary').textContent=secondary;$('modal').classList.toggle('show',show);$('modal-primary').onclick=()=>{if(!show)return;$('modal').classList.remove('show');onPrimary()};$('modal-secondary').onclick=()=>{if(show)$('modal').classList.remove('show')}}\nfunction roll(){\nif(rollBusy||complete||challenge.classList.contains('show'))return;rollBusy=true;$('roll-btn').disabled=true;$('roll-btn').textContent='Rolling…';beep(390,.1);\nconst die=1+Math.floor(Math.random()*6);pendingTokens=2+die;toast('You rolled '+die+' — solve the puzzle for '+pendingTokens+' bonus tokens.');\nconst reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;const finishRoll=()=>{rollBusy=false;$('roll-btn').disabled=false;$('roll-btn').textContent='Solve this stop';beep(680,.1);openChallenge()};moveTimer=setTimeout(finishRoll,reduced?1:420);\n}\nfunction makeChoice(label,key,onClick){const b=document.createElement('button');b.className='choice';b.type='button';b.setAttribute('aria-label',label);const name=document.createElement('span');name.textContent=label;b.append(stickerImage(key,'choice-sticker'),name);b.addEventListener('click',onClick);return b}\nfunction openChallenge(){\nconst level=levels[position];if(!level){finishGame();return}\nchallenge.classList.add('show');$('challenge-tag').textContent='STOP '+(position+1)+' · '+['FIND','MATCH','PATTERN','PLACE'][['find','match','pattern','place'].indexOf(level.type)];$('challenge-title').textContent=level.title;$('challenge-copy').textContent=level.copy;body.replaceChildren();selected=[];matched=[];\n$('roll-btn').disabled=true;$('roll-btn').textContent='Solve this puzzle';\nif(level.type==='find'||level.type==='place'){const choices=document.createElement('div');choices.className='choices';level.options.forEach(k=>choices.append(makeChoice(stickerNames[k],k,()=>{const ok=k===level.target;if(ok){beep(760);completeStop(k)}else{beep(190);toast('Not quite — try another sticker.')}})));body.append(choices)}\nif(level.type==='pattern'){const seq=document.createElement('div');seq.className='choices';seq.style.gridTemplateColumns='repeat(5,1fr)';level.sequence.forEach(k=>{const s=document.createElement('span');s.className='collect-chip';s.style.width='100%';s.style.height='48px';s.append(stickerImage(k,'pattern-sticker'));seq.append(s)});const blank=document.createElement('span');blank.className='collect-chip empty';blank.style.width='100%';blank.style.height='48px';blank.textContent='?';seq.append(blank);body.append(seq);const choices=document.createElement('div');choices.className='choices';choices.style.marginTop='10px';level.options.forEach(k=>choices.append(makeChoice(stickerNames[k],k,()=>{if(k===level.answer){beep(760);completeStop(k)}else{beep(190);toast('Look at the order one more time.')}})));body.append(choices)}\nif(level.type==='match'){const grid=document.createElement('div');grid.className='match-grid';level.cards.forEach((k,i)=>{const b=document.createElement('button');b.type='button';b.className='match-card';b.textContent='?';b.setAttribute('aria-label','Hidden card '+(i+1));b.addEventListener('click',()=>flipCard(b,k,i,level.reward));grid.append(b)});body.append(grid)}\n}\nfunction flipCard(button,key,index,reward){if(button.classList.contains('matched')||button.classList.contains('revealed')||selected.length===2)return;button.classList.add('revealed');button.replaceChildren(stickerImage(key,'match-sticker'));selected.push({button,key,index});beep(470);if(selected.length===2){if(selected[0].key===selected[1].key){selected.forEach(x=>{x.button.classList.add('matched');x.button.classList.remove('revealed')});matched.push(selected[0].key);selected=[];if(matched.length===2){beep(820);completeStop(reward)}}else{const pair=[...selected];setTimeout(()=>pair.forEach(x=>{x.button.classList.remove('revealed');x.button.textContent='?'}),650);selected=[];toast('Those two are different. Try again.')}}}\nfunction completeStop(reward){\nchallenge.classList.remove('show');body.replaceChildren();stars+=1;tokens+=pendingTokens;stickerBook.push(reward);position=Math.min(12,position+1);save();renderBoard();beep(880,.13);setQuest('KEEPSAKE FOUND',stickerNames[reward]+' added to your book.','Your original PNG is ready to download in your sticker book. Roll again when you are ready.');\nif(position>=12){finishGame();return}\n$('roll-btn').disabled=false;$('roll-btn').textContent='Roll the dice';$('live-status').textContent='Puzzle solved. '+stickerNames[reward]+' added to your sticker book. Download link available.';toast('Sticker collected: '+stickerNames[reward]);\n}\nfunction finishGame(){complete=true;challenge.classList.remove('show');$('roll-btn').disabled=true;$('roll-btn').textContent='Quest complete';$('board-status').textContent='QUEST COMPLETE';setQuest('YOU DID IT','The Sticker Quest is complete.','You explored all three worlds, solved twelve little puzzles and collected a full sticker book. Your progress is saved on this device.');renderBoard();save();document.dispatchEvent(new CustomEvent('pp-game-completed'));const libraryUrl=String(window.PP_STICKER_QUEST_LIBRARY_URL||'');modal(true,'You completed The Sticker Quest.','Your 12 original Pop & Peel stickers are ready! Open your private purchase library to download every sticker alongside the products you bought. You earned '+stars+' stars and '+tokens+' tokens.','Open My Sticker Library','Close',()=>{if(libraryUrl){window.top.location.href=libraryUrl;return}document.getElementById('sticker-book-panel').scrollIntoView({behavior:'smooth',block:'center'})});}\nfunction reset(silent=false){clearTimeout(moveTimer);position=0;stars=0;tokens=0;stickerBook=[];selected=[];matched=[];complete=false;rollBusy=false;challenge.classList.remove('show');body.replaceChildren();save();renderBoard();setQuest('YOUR NEXT MOVE','Ready, little explorer?','Tap roll to move your pawn along the trail. Every stop has a different mini-puzzle. Complete it to earn a sticker for your collection.');$('roll-btn').disabled=false;$('roll-btn').textContent='Roll the dice';if(!silent)toast('Your adventure has a fresh start.')}\n$('roll-btn').addEventListener('click',roll);\n$('rules-btn').addEventListener('click',()=>modal(true,'How to play','Roll the dice to unlock the next stop. Each stop brings a different mini-puzzle: find a sticker, match two pairs, finish a pattern or choose the right piece. Solve it to collect a keepsake, one star and bonus tokens based on your roll. Your progress is saved on this device.','Got it','Close',()=>{}));\n$('reset-btn').addEventListener('click',()=>modal(true,'Start a fresh adventure?','This clears your current board progress and sticker book on this device. This cannot be undone.','Reset game','Keep playing',()=>reset()));\n$('sound-btn').addEventListener('click',()=>{sound=!sound;$('sound-btn').textContent='Sound: '+(sound?'on':'off');$('sound-btn').setAttribute('aria-pressed',String(sound));if(sound)beep(650)});\nasync function init(){try{await loadStickerCatalog();load();complete=position>=12;renderBoard();if(complete){$('roll-btn').disabled=true;$('roll-btn').textContent='Quest complete';setQuest('QUEST COMPLETE','Welcome back, quest keeper.','Your twelve original stickers are still in your book. Download each PNG whenever you like.')}else{setQuest(position?'ADVENTURE RESUMED':'YOUR NEXT MOVE',position?'Welcome back, explorer.':'Ready, little explorer?',position?'Your saved sticker book is waiting. Download any sticker you have already earned. Roll to unlock the next stop.':'Tap roll to unlock a stop. Solve the puzzle, earn an original Pop & Peel sticker and download it from your sticker book.')}document.dispatchEvent(new CustomEvent('pp-game-opened'));if(position===0)modal(true,'A little adventure awaits.','Roll the dice to unlock a stop, then solve its puzzle. Find, match, spot the pattern or choose the right sticker. Collect all twelve original Pop & Peel stickers and download them from your book.','Let’s play','Not now',()=>{});}catch(error){$('roll-btn').disabled=true;$('board-status').textContent='STICKERS UNAVAILABLE';$('board-hint').textContent='Refresh to try again';setQuest('STICKER COLLECTION UNAVAILABLE','We could not load the original sticker files.','Please refresh the game to reconnect to the Pop & Peel catalog. Your saved progress will remain on this device.');$('live-status').textContent='The original sticker catalog could not be loaded.';console.error('Sticker Quest catalog failed',error)}}\ninit();\n})();\n</script>\n<script defer src=\"https://thelaunchera.com/pop-and-peel/assets/game-feedback.js?v=20261201-2\"></script>\n</body>\n</html>";

async function serveGameLaunch(req:Request){
  const url=new URL(req.url);
  let ticket=url.searchParams.get("ticket")||"";
  if(req.method==="POST"){
    if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
    const body=await req.json().catch(()=>null);
    if(typeof body?.ticket==="string")ticket=body.ticket;
  }
  let data:any;
  try{data=await verifyGameTicket(ticket)}catch{return response({error:"Game access unavailable"},404);}
  if(req.method==="GET"){
    const routeSlug=data.slug==="game-missing-christmas-star"?"missing-christmas-star":data.slug==="game-wedding-guest-quest"?"wedding-guest-quest":data.slug==="game-sticker-quest"?"sticker-studio-challenge":"great-christmas-game";
    const destination=new URL("/play/"+routeSlug+"/",origin);
    destination.hash=new URLSearchParams({ticket}).toString();
    return new Response(null,{status:302,headers:{...cors,"Location":destination.toString(),"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  }
  let html:string;
  if(data.slug==="game-sticker-quest"){
    html=stickerQuestHtml;
  }else{
    const path=data.slug==="game-missing-christmas-star"?"missing-christmas-star/index.html":data.slug==="game-wedding-guest-quest"?"wedding-guest-quest/index.html":"navidad/index.html";
    const key="games/"+path,inventory=await verifiedR2Object("pop-peel-games",key),asset=await r2Object(key);
    if(!asset.ok){await asset.body?.cancel();return response({error:"Game unavailable"},503);}
    html=await asset.text();
  }
  if(data.slug==="game-missing-christmas-star"){
    const assetBase=origin+"/functions/v1/pop-peel-commerce/game-file?ticket="+encodeURIComponent(ticket)+"&file=";
    html=html.replaceAll("https://thelaunchera.com/games/missing-christmas-star/assets/",assetBase).replaceAll("assets/",assetBase);
  }
  const baseHref=data.slug==="game-missing-christmas-star"?origin+"/games/missing-christmas-star/":data.slug==="game-wedding-guest-quest"?origin+"/pop-and-peel/":data.slug==="game-sticker-quest"?origin+"/":origin+"/games/navidad/";
  const csp="default-src 'self' data: blob: https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self' https:; object-src 'none'; base-uri https:; form-action 'self' https:";
  const headStart=html.toLowerCase().indexOf("<head");
  const headEnd=headStart>=0?html.indexOf(">",headStart):-1;
  if(headEnd>=0){
    const security='<base href="'+baseHref+'"><meta http-equiv="Content-Security-Policy" content="'+csp+'">';
    html=html.slice(0,headEnd+1)+security+html.slice(headEnd+1);
  }
  if(data.slug==="game-sticker-quest"){
    const libraryToken=data.aud==="pop-peel-private-game"&&uuid.test(data.order_id||"")?await issuePrivateLibraryToken(data.order_id):"";const libraryUrl=libraryToken?(()=>{const u=new URL("/pop-and-peel/download/",origin);u.hash=libraryToken;return u.toString()})():"";const bootstrap='<script>window.PP_STICKER_QUEST_TICKET='+JSON.stringify(ticket)+';window.PP_STICKER_QUEST_LIBRARY_URL='+JSON.stringify(libraryUrl)+'</script>';
    html=html.replace("</head>",bootstrap+"</head>");
  }
  if(data.slug!=="game-wedding-guest-quest"&&data.slug!=="game-sticker-quest")html=html.replace("</head>",premiumGameExperience(data.slug,ticket)+"</head>");
  const feedbackScript='<script defer src="'+origin+'/pop-and-peel/assets/game-feedback.js?v=20261201-2"></script>';
  if(!html.includes('game-feedback.js'))html=html.replace(/<\/body\s*>/i,feedbackScript+'</body>');
  return response({html,slug:data.slug,expires_at:data.exp});
}
async function loadStickerQuestCatalog(){
  const ids=stickerQuestRewardIds;
  const rows=await api("shop_catalog?public_id=in.("+ids.join(",")+")&original_verified=eq.true&published=eq.true&review_state=eq.qualified&select=public_id,title,category,storage_path,sticker_id");
  if(!Array.isArray(rows)||rows.length!==ids.length)throw Error("Sticker Quest catalog is incomplete");
  const stickerIds=rows.map((row:any)=>row.sticker_id).filter((id:any)=>typeof id==="string");
  if(stickerIds.length!==ids.length)throw Error("Sticker Quest catalog relation is incomplete");
  const ready=await api("stickers?id=in.("+stickerIds.join(",")+")&status=eq.ready&select=id");
  if(!Array.isArray(ready)||ready.length!==ids.length)throw Error("Sticker Quest catalog contains unready artwork");
  const byId=new Map(rows.map((row:any)=>[row.public_id,row]));
  return await Promise.all(ids.map(async(id)=>{
    const row=byId.get(id) as any;
    if(!row||typeof row.storage_path!=="string"||!row.storage_path.startsWith("catalog/")||!row.storage_path.endsWith(".png"))throw Error("Sticker Quest original path is invalid");
    const inventory=await verifiedR2Object("pop-peel-originals","originals/"+row.storage_path);
    if(inventory.mime_type!=="image/png"||!Number.isSafeInteger(inventory.source_bytes)||inventory.source_bytes<=0)throw Error("Sticker Quest original PNG is not verified");
    return {row,inventory};
  }));
}
async function serveGameStickers(req:Request){
  const url=new URL(req.url),ticket=url.searchParams.get("ticket")||"",id=url.searchParams.get("sticker")||"",list=url.searchParams.get("list")==="1",download=url.searchParams.get("download")==="1";
  let data:any;try{data=await verifyGameTicket(ticket)}catch{return response({error:"Sticker access unavailable"},404);}
  if(data.slug!=="game-sticker-quest")return response({error:"Sticker access unavailable"},404);
  try{
    if(list){
      const items=await loadStickerQuestCatalog();
      return response({stickers:items.map(({row,inventory}:any)=>({id:row.public_id,title:row.title,category:row.category,source_bytes:inventory.source_bytes}))});
    }
    if(!stickerQuestRewardIds.includes(id))return response({error:"Sticker unavailable"},404);
    const rows=await api("shop_catalog?public_id=eq."+param(id)+"&original_verified=eq.true&published=eq.true&review_state=eq.qualified&select=public_id,title,category,storage_path,sticker_id");
    const row=rows?.[0];
    if(!row||typeof row.storage_path!=="string"||!row.storage_path.startsWith("catalog/")||!row.storage_path.endsWith(".png"))return response({error:"Sticker unavailable"},404);
    const ready=await api("stickers?id=eq."+param(row.sticker_id)+"&status=eq.ready&select=id");
    if(!ready?.length)return response({error:"Sticker unavailable"},404);
    const key="originals/"+row.storage_path,inventory=await verifiedR2Object("pop-peel-originals",key);
    if(inventory.mime_type!=="image/png"||!Number.isSafeInteger(inventory.source_bytes)||inventory.source_bytes<=0)return response({error:"Sticker unavailable"},503);
    const asset=await r2Object(key);
    if(!asset.ok){await asset.body?.cancel();return response({error:"Sticker unavailable"},503);}
    const filename=id+".png";
    return new Response(asset.body,{status:200,headers:{...cors,"Content-Type":"image/png","Content-Length":String(inventory.source_bytes),"Content-Disposition":(download?"attachment":"inline")+"; filename*=UTF-8''"+encodeURIComponent(filename),"Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff","X-Asset-Source":"R2","Referrer-Policy":"no-referrer"}});
  }catch(e){console.error("Sticker Quest asset request failed",e instanceof Error?e.message:"unknown");return response({error:"Sticker unavailable"},503);}
}
async function serveGameFile(req:Request){
  const url=new URL(req.url),ticket=url.searchParams.get("ticket")||"",file=url.searchParams.get("file")||"";
  if(!["cookie-kitchen.webp","cover.webp","mailroom.webp","star-door.webp","toy-bench.webp","winter-sky.webp"].includes(file))return response({error:"Game asset unavailable"},404);
  let data:any;try{data=await verifyGameTicket(ticket)}catch{return response({error:"Game asset unavailable"},404);}
  if(data.slug!=="game-missing-christmas-star")return response({error:"Game asset unavailable"},404);
  const key="games/missing-christmas-star/assets/"+file,inventory=await verifiedR2Object("pop-peel-games",key),asset=await r2Object(key);
  if(!asset.ok){await asset.body?.cancel();return response({error:"Game asset unavailable"},503);}
  return new Response(asset.body,{status:200,headers:{...cors,"Content-Type":"image/webp","Content-Length":String(inventory.source_bytes),"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
}
async function notifyAdmin(eventKey:string,eventType:"purchase"|"freebie",email:string|null,detail:string,amountCents:number|null=null,currency="USD",metadata:Record<string,unknown>={}) {
  try {
    const inserted=await fetch(project+"/rest/v1/studio_notifications?on_conflict=event_key",{method:"POST",headers:{...headers,"Prefer":"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({event_key:eventKey,event_type:eventType,title:eventType==="purchase"?"New purchase · Pop & Peel Studio":"New freebie request · Pop & Peel Studio",message:detail,customer_email:email,amount_cents:amountCents,currency:String(currency||"USD").toUpperCase(),metadata})});
    if(!inserted.ok)throw Error("Notification insert failed");
    const rows=await inserted.json();if(!Array.isArray(rows)||!rows[0])return;
    const id=rows[0].id;
    const settings=await api("studio_settings?key=eq.admin_notification_email&select=value");
    const to=typeof settings?.[0]?.value==="string"?settings[0].value:"";
    const mailKey=ENV("RESEND_API_KEY");
    if(!to||!mailKey){await api("studio_notifications?id=eq."+param(id),"PATCH",{email_status:"not_configured"});return;}
    const amount=Number.isSafeInteger(amountCents)&&amountCents!==null?new Intl.NumberFormat("en-US",{style:"currency",currency:String(currency||"USD").toUpperCase()}).format(amountCents/100):"—";
    const textBody=[detail,"Buyer: "+(email||"Not provided"),"Amount: "+amount,"Reference: "+String(metadata.order_id||metadata.request_id||id)].join("\n");
    const safe=(v:string)=>v.replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]||ch));
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+mailKey,"Content-Type":"application/json","Idempotency-Key":"pp-admin-notice-"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],subject:eventType==="purchase"?"New purchase at Pop & Peel Studio":"New freebie request at Pop & Peel Studio",text:textBody,html:"<div style=\"font-family:Arial,sans-serif;color:#242124;line-height:1.6\"><img src=\"https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png\" width=\"170\" height=\"57\" alt=\"Pop &amp; Peel Studio\" style=\"display:block;width:170px;max-width:100%;height:auto;margin:0 auto 18px;border:0\"><h2>"+(eventType==="purchase"?"New purchase":"New freebie request")+"</h2><p>"+safe(detail)+"</p><p><b>Buyer:</b> "+safe(email||"Not provided")+"<br><b>Amount:</b> "+safe(amount)+"<br><b>Reference:</b> "+safe(String(metadata.order_id||metadata.request_id||id))+"</p><p>Pop &amp; Peel Studio</p></div>",reply_to:"hello@thelaunchera.com"}),signal:AbortSignal.timeout(12000)});
    const payload=await sent.json().catch(()=>({}));
    if(!sent.ok||typeof payload.id!=="string")throw Error("Resend notification failed");
    await api("studio_notifications?id=eq."+param(id),"PATCH",{email_status:"sent",email_provider_id:payload.id,email_sent_at:new Date().toISOString()});
  } catch(e) { console.error("Studio admin notification failed",e instanceof Error?e.message:"unknown"); }
}
const param=(s:string)=>encodeURIComponent(s);
function checkoutAnalytics(value:any){
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const v=value;
  const ref=cleanText(v.referrer_host,160);
  return {
    analytics_visitor_id:uuid.test(v.visitor_id||"")?v.visitor_id:null,
    analytics_session_id:uuid.test(v.session_id||"")?v.session_id:null,
    analytics_traffic_class:["visitor","internal","test","bot"].includes(v.traffic_class)?v.traffic_class:"unclassified",
    analytics_utm_source:cleanText(v.utm_source),
    analytics_utm_medium:cleanText(v.utm_medium),
    analytics_utm_campaign:cleanText(v.utm_campaign),
    analytics_referrer_host:ref&&/^[a-z0-9.-]+$/i.test(ref)?ref.toLowerCase():null,
    analytics_device_category:["mobile","tablet","desktop"].includes(v.device_category)?v.device_category:"unknown",
    analytics_language:["en","es"].includes(v.language)?v.language:null
  };
}
async function stripe(path:string,method="GET",data?:URLSearchParams,idempotency?:string){const r=await fetch("https://api.stripe.com/v1/"+path,{method,headers:{"Authorization":"Bearer "+ENV("STRIPE_SECRET_KEY"),...(data?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idempotency?{"Idempotency-Key":idempotency}:{})},body:data});if(!r.ok)throw Error("Stripe request failed: "+r.status);return await r.json()}
function secretsReady(){return !!(key&&project&&ENV("STRIPE_SECRET_KEY")&&ENV("STRIPE_WEBHOOK_SECRET")&&ENV("RESEND_API_KEY")&&ENV("POP_PEEL_ACCESS_SECRET").length>=32&&ENV("POP_PEEL_RETRY_SECRET").length>=32)}
function paymentMode(){const k=ENV("STRIPE_SECRET_KEY");return /^[sr]k_live_/.test(k)?"live":/^[sr]k_test_/.test(k)?"test":"unconfigured"}
async function bridgeConfig(){const c=await rpc("shop_checkout_bridge_config",{});return c?.ready===true&&typeof c.endpoint==="string"&&/^https:\/\/hook\.us2\.make\.com\/[a-zA-Z0-9_-]+$/.test(c.endpoint)?c:null}
async function enabled(){const config=await bridgeConfig();if(config){const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}if(!secretsReady()||paymentMode()==="unconfigured")return false;const live=paymentMode()==="live";if(live&&(ENV("POP_PEEL_LIVE_APPROVED")!=="true"||ENV("POP_PEEL_CHECKOUT_ENABLED")!=="true"))return false;const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}
async function validStripeSignature(raw:string,signature:string){const parts=signature.split(",").map(x=>x.trim().split("="));const t=parts.find(x=>x[0]==="t")?.[1];if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return false;const k=await hkey(ENV("STRIPE_WEBHOOK_SECRET"));for(const a of parts.filter(x=>x[0]==="v1")){if(!/^[a-f0-9]{64}$/i.test(a[1]||""))continue;const bytes=new Uint8Array(a[1].match(/../g)!.map(s=>parseInt(s,16)));if(await crypto.subtle.verify("HMAC",k,bytes,enc.encode(t+"."+raw)))return true}return false}
// Preserve the two-language private delivery email formerly served by Make.
function escapeDeliveryHtml(s:string){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;","\"":"&quot;","'":"&#39;"}[c]||c))}
function privateDeliveryPayload(id:string,email:string,token:string,locale:string,gameSlug:string,bonus:any){
  return {from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[email],subject:((locale==="es") ? "¡Gracias por tu compra! | Pop & Peel Studio" : "Thank you for your purchase! | Pop & Peel Studio"),text:(((locale==="es") ? "¡Gracias por tu compra!" : "Thank you for your purchase!") + "\n\n" + ((locale==="es") ? "Tu pedido está confirmado. Gracias por elegir Pop & Peel Studio." : "Your order is confirmed. Thank you for choosing Pop & Peel Studio.") + "\n\n" + ((locale==="es") ? "Abrir mi pedido" : "Open my order") + ": https://thelaunchera.com/pop-and-peel/download/?lang=" + ((locale==="es") ? "es" : "en") + "#" + token + "\n\n" + (((gameSlug ? 1 : 0)>0) ? ((locale==="es") ? "Jugar mi juego: " : "Play your game: ") : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "https://thelaunchera.com/play/sticker-studio-challenge/#token=" : "https://thelaunchera.com/pop-and-peel/play/?lang=") : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "" : ((locale==="es") ? "es#" : "en#")) : "") + (((gameSlug ? 1 : 0)>0) ? token : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "&slug=game-sticker-quest" : ".") : "") + (((gameSlug ? 1 : 0)>0) ? gameSlug : "") + "\n\n" + ((locale==="es") ? "Dale tu propio estilo." : "Make something that feels like you.") + "\n" + ((locale==="es") ? "Abre tu pedido privado para descargar tus stickers, acceder a tus planners, personalizar y compartir tus tarjetas o jugar los juegos que compraste." : "Open your private order to download your stickers, access your planners, personalize and share your cards, or play your purchased games.") + "\n\n" + ((locale==="es") ? "Con cariño," : "With love,") + "\nPop & Peel Studio\n\n" + ((locale==="es") ? "Referencia" : "Reference") + ": " + id + "\n" + ((locale==="es") ? "¿Necesitas ayuda?" : "Need a hand?") + " hello@thelaunchera.com").replace("&slug=game-sticker-questgame-sticker-quest","&slug=game-sticker-quest"),html:("<!doctype html><html lang=\"" + ((locale==="es") ? "es" : "en") + "\"><body style=\"margin:0;padding:0;background:#FEF9F5;color:#242021;font-family:Arial,Helvetica,sans-serif\"><div style=\"display:none;max-height:0;overflow:hidden;opacity:0\">" + ((locale==="es") ? "Un toque de creatividad para tu día." : "A little creativity, ready to go.") + "</div><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" bgcolor=\"#FEF9F5\"><tr><td align=\"center\" style=\"padding:28px 12px\"><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"max-width:600px\"><tr><td align=\"center\" style=\"padding:6px 0 24px\"><img src=\"https://thelaunchera.com/pop-and-peel/assets/EBC0DB93-10EE-4BC1-AC38-A0C151BAFA64.png\" alt=\"Pop &amp; Peel Studio\" width=\"150\" style=\"display:block;width:150px;height:auto;margin:auto\"></td></tr><tr><td align=\"center\" bgcolor=\"#FAE5EE\" style=\"border-radius:24px 24px 0 0;padding:23px 20px 24px\"><div style=\"font-size:11px;font-weight:bold;letter-spacing:2px;color:#65374b\">" + ((locale==="es") ? "PEQUEÑOS DETALLES. MUCHA PERSONALIDAD." : "LITTLE THINGS. BIG PERSONALITY.") + "</div><img src=\"https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-email-art/mix.jpg\" width=\"360\" alt=\"Pop &amp; Peel Studio\" style=\"display:block;width:100%;max-width:360px;height:auto;margin:16px auto 4px;border:0;border-radius:12px;\"><h1 style=\"font-size:38px;line-height:1.2;letter-spacing:-0.5px;margin:16px 0 0;color:#242021\">" + ((locale==="es") ? "¡Gracias por tu compra!" : "Thank you for your purchase!") + "</h1></td></tr><tr><td bgcolor=\"#ffffff\" style=\"padding:36px 34px;border:1px solid #FAE5EE;border-top:0;border-radius:0 0 24px 24px\"><p style=\"font-size:17px;line-height:1.8;margin:0 0 28px\">" + ((locale==="es") ? "Tu pedido está confirmado. Gracias por elegir Pop & Peel Studio." : "Your order is confirmed. Thank you for choosing Pop & Peel Studio.") + "</p><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\"><tr><td align=\"center\" bgcolor=\"#EF8CB3\" style=\"border:2px solid #242021;border-radius:30px\"><a href=\"https://thelaunchera.com/pop-and-peel/download/?lang=" + ((locale==="es") ? "es" : "en") + "#" + token + "\" style=\"display:block;padding:16px 12px;font-size:16px;font-weight:bold;color:#242021;text-decoration:none\">" + ((locale==="es") ? "Abrir mi pedido" : "Open my order") + "</a></td></tr></table>" + (((gameSlug ? 1 : 0)>0) ? "<table role='presentation' width='100%' cellspacing='0' cellpadding='0' style='margin-top:14px'><tr><td align='center' bgcolor='#EF8CB3' style='border:2px solid #242021;border-radius:30px'><a href='" : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "https://thelaunchera.com/play/sticker-studio-challenge/#token=" : "https://thelaunchera.com/pop-and-peel/play/?lang=") : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "" : ((locale==="es") ? "es#" : "en#")) : "") + (((gameSlug ? 1 : 0)>0) ? token : "") + (((gameSlug ? 1 : 0)>0) ? ((gameSlug==="game-sticker-quest") ? "&amp;slug=game-sticker-quest" : ".") : "") + (((gameSlug ? 1 : 0)>0) ? gameSlug : "") + (((gameSlug ? 1 : 0)>0) ? "' style='display:block;padding:16px 12px;font-size:16px;font-weight:bold;color:#242021;text-decoration:none'>" : "") + (((gameSlug ? 1 : 0)>0) ? ((locale==="es") ? "Jugar mi juego" : "Play your game") : "") + (((gameSlug ? 1 : 0)>0) ? "</a></td></tr></table>" : "") + (Boolean(bonus?.delivery_url) ? ("<table role='presentation' width='100%' cellspacing='0' cellpadding='0' bgcolor='#fff4e5' style='margin-top:18px;border-radius:16px;overflow:hidden'><tr><td align='center' style='padding:18px'><div style='font-size:11px;font-weight:bold;letter-spacing:2px;color:#65374b'>"+((locale==="es") ? "TU REGALO BONUS VAULT" : "YOUR BONUS VAULT GIFT")+"</div><img src='"+((bonus?.resource_key==="carousel-sticker-bundle") ? "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-carousel-sticker-bundle.png" : ((bonus?.resource_key==="editorial-carousel-covers") ? "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-editorial-carousel-covers.png" : "https://thelaunchera.com/pop-and-peel/assets/pp-bonus-matcha-carousels.png"))+"' width='320' alt='"+escapeDeliveryHtml(String(bonus?.title ?? ''))+"' style='display:block;width:100%;max-width:320px;height:auto;margin:12px auto;border-radius:12px'><h2 style='font-size:21px;line-height:1.25;margin:8px 0;color:#242021'>"+escapeDeliveryHtml(String(bonus?.title ?? ''))+"</h2><p style='font-size:13px;line-height:1.6;margin:0 0 16px'>"+((locale==="es") ? "Un regalo digital incluido con tu compra." : "A little digital extra, included with your purchase.")+"</p><a href='https://thelaunchera.com/pop-and-peel/download/?bonus=1&amp;lang="+((locale==="es") ? "es" : "en")+"#"+token+"' style='display:inline-block;padding:14px 22px;background:#79425C;color:#fff;text-decoration:none;border-radius:28px;font-weight:bold'>"+((locale==="es") ? "Acceder a mi regalo" : "Access your bonus")+"</a></td></tr></table>") : "") + "<p style=\"text-align:center;font-size:12px;color:#765969;margin:12px 0 25px\">" + ((locale==="es") ? "Tu colección privada" : "Your private collection") + "</p><table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" bgcolor=\"#fff4e5\" style=\"border-radius:14px\"><tr><td style=\"padding:18px;font-size:15px;line-height:1.75\"><strong>" + ((locale==="es") ? "Dale tu propio estilo." : "Make something that feels like you.") + "</strong><br>" + ((locale==="es") ? "Abre tu pedido privado para descargar tus stickers, acceder a tus planners, personalizar y compartir tus tarjetas o jugar los juegos que compraste." : "Open your private order to download your stickers, access your planners, personalize and share your cards, or play your purchased games.") + "</td></tr></table><p style=\"font-size:15px;line-height:1.6;margin:24px 0 0\">" + ((locale==="es") ? "Con cariño," : "With love,") + "<br><strong>Pop &amp; Peel Studio</strong></p><p style=\"font-size:12px;color:#765969;line-height:1.6;margin:24px 0 0;overflow-wrap:anywhere\">" + ((locale==="es") ? "Referencia" : "Reference") + ": " + id + "<br>" + ((locale==="es") ? "¿Necesitas ayuda?" : "Need a hand?") + " <a href=\"mailto:hello@thelaunchera.com\" style=\"color:#65374b\">hello@thelaunchera.com</a></p></td></tr><tr><td align=\"center\" style=\"padding:24px 12px;font-size:12px;line-height:1.7;color:#765969\">Pop &amp; Peel Studio · Powered by The Launch Era<br><a href=\"https://thelaunchera.com/pop-and-peel/\" style=\"color:#65374b\">" + ((locale==="es") ? "Explora la tienda" : "Explore the shop") + "</a></td></tr></table></td></tr></table></body></html>").replace("&amp;slug=game-sticker-questgame-sticker-quest","&amp;slug=game-sticker-quest")};
}
async function dispatch(id:string){
  const job=await rpc("shop_claim_delivery",{p_order:id});
  if(!job)return;
  try{
    const mailKey=ENV("RESEND_API_KEY");
    if(!mailKey)throw Error("Delivery provider not configured");
    const token=await tokenFor(id),hash=await sha(token);
    if(hash!==job.token_hash||!/^[A-Za-z0-9_-]{43}$/.test(token)||!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(job.email))throw Error("Private delivery not verified");
    const attempts=await api("shop_checkout_attempts?select=order_id,checkout_email,delivery_locale&order_id=eq."+param(id)+"&access_token_hash=eq."+param(hash)+"&payment_confirmed_at=not.is.null&access_revoked_at=is.null&limit=1");
    const attempt=attempts?.[0];
    if(attempt?.order_id!==id||attempt.checkout_email!==job.email)throw Error("Private delivery not verified");
    const bonus=await rpc("pp_assign_purchase_bonus",{p_order:id});
    const games=await api("shop_order_games?select=game_slug,game_title&order_id=eq."+param(id));
    const gameSlug=typeof games?.[0]?.game_slug==="string"&&/^game-[a-z0-9][a-z0-9_-]{0,100}$/.test(games[0].game_slug)?games[0].game_slug:"";
    const payload=privateDeliveryPayload(id,job.email,token,attempt.delivery_locale==="es"?"es":"en",gameSlug,bonus);
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+mailKey,"Content-Type":"application/json","Idempotency-Key":"pop-peel-delivery-"+id},body:JSON.stringify(payload),signal:AbortSignal.timeout(25000)});
    const result=await sent.json().catch(()=>({}));
    if(!sent.ok||typeof result?.id!=="string"||!result.id)throw Error("Delivery not confirmed");
    await rpc("shop_finish_delivery",{p_order:id,p_message:result.id});
  }catch(e){await api("shop_delivery_jobs?order_id=eq."+param(id)+"&status=eq.processing","PATCH",{status:"failed"});throw e}
}

Deno.serve(async(req:Request)=>{
  const route=new URL(req.url).pathname.split("/").filter(Boolean).at(-1);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  try{
    // Signed private downloads use the function root plus a signed query token.
    // Handle this before pathname routing so gateway path normalization cannot turn it into a 404.
    if(req.method==="GET"&&new URL(req.url).searchParams.has("download"))return await serveR2Download(req);
    if(req.method==="GET"&&route==="download")return await serveR2Download(req);
    if(req.method==="POST"&&route==="admin-retry-delivery"){
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const authorization=req.headers.get("authorization")||"";
      const bearer=authorization.match(/^Bearer\\s+(.+)$/i)?.[1]||"";
      const apikey=req.headers.get("apikey")||"";
      if(!bearer||bearer.length>4096||!apikey)return response({error:"Studio sign-in required"},401);
      const identity=await fetch(project+"/auth/v1/user",{headers:{apikey,Authorization:"Bearer "+bearer}});
      if(!identity.ok)return response({error:"Studio sign-in expired"},401);
      const person=await identity.json();
      if(!uuid.test(person?.id||""))return response({error:"Studio sign-in required"},401);
      const admins=await api("studio_admins?user_id=eq."+param(person.id)+"&select=user_id");
      if(!admins?.some((x:any)=>x.user_id===person.id))return response({error:"Studio admin access required"},403);
      const body=await req.json().catch(()=>null);
      const id=body?.order_id;
      if(!uuid.test(id||""))return response({error:"Invalid order"},400);
      const [orders,attempts,jobs]=await Promise.all([
        api("orders?id=eq."+param(id)+"&status=in.(paid,fulfilled)&select=id,status"),
        api("shop_checkout_attempts?order_id=eq."+param(id)+"&payment_confirmed_at=not.is.null&access_revoked_at=is.null&select=checkout_email,access_token_hash"),
        api("shop_delivery_jobs?order_id=eq."+param(id)+"&select=status,last_attempt_at,provider_message_id")
      ]);
      if(!orders?.length||!attempts?.length||!attempts[0].checkout_email||!attempts[0].access_token_hash)return response({error:"Order is not eligible for private delivery"},409);
      const existing=jobs?.[0];
      if(existing?.status==="sent")return response({error:"This order already has a confirmed email. No duplicate was sent.",already_sent:true,provider_message_id:existing.provider_message_id},409);
      if(existing?.status==="processing"&&existing.last_attempt_at&&Date.now()-Date.parse(existing.last_attempt_at)<5*60*1000)return response({error:"A delivery attempt is already running. Try again in a few minutes."},409);
      if(!existing){
        const created=await fetch(project+"/rest/v1/shop_delivery_jobs?on_conflict=order_id",{method:"POST",headers:{...headers,"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({order_id:id,status:"failed",attempts:0})});
        if(!created.ok)return response({error:"Could not prepare the delivery retry"},502);
      }else if(existing.status==="processing"){
        await api("shop_delivery_jobs?order_id=eq."+param(id),"PATCH",{status:"failed"});
      }
      await dispatch(id);
      const after=await api("shop_delivery_jobs?order_id=eq."+param(id)+"&select=status,provider_message_id,attempts,sent_at");
      const result=after?.[0];
      if(result?.status!=="sent"||!result?.provider_message_id)return response({error:"The delivery workflow did not confirm the email. The order remains available for another manual retry.",delivery_status:result?.status||"unknown",attempts:result?.attempts||0},502);
      return response({ok:true,delivery_status:"sent",provider_message_id:result.provider_message_id,attempts:result.attempts,sent_at:result.sent_at});
    }
    if(req.method==="POST"&&route==="game-preview"){
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const authorization=req.headers.get("authorization")||"";
      const bearer=authorization.match(/^Bearer\s+(.+)$/i)?.[1]||"";
      if(!bearer||bearer.length>4096)return response({error:"Studio sign-in required"},401);
      const apikey=req.headers.get("apikey")||"";
      if(!apikey)return response({error:"Studio sign-in required"},401);
      const identity=await fetch(project+"/auth/v1/user",{headers:{apikey,Authorization:"Bearer "+bearer}});
      if(!identity.ok)return response({error:"Studio sign-in expired"},401);
      const person=await identity.json();
      if(!uuid.test(person?.id||""))return response({error:"Studio sign-in required"},401);
      const admins=await api("studio_admins?user_id=eq."+param(person.id)+"&select=user_id");
      if(!admins?.some((x:any)=>x.user_id===person.id))return response({error:"Studio admin access required"},403);
      const body=await req.json().catch(()=>null);
      const gameSlug=body?.slug;
      if(!["game-missing-christmas-star","game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"].includes(gameSlug))return response({error:"Unknown game"},400);
      const path=gameSlug==="game-missing-christmas-star"?"games/missing-christmas-star/index.html":gameSlug==="game-wedding-guest-quest"?"games/wedding-guest-quest/index.html":gameSlug==="game-sticker-quest"?"games/sticker-quest/index.html":"games/navidad/index.html";
      await verifiedR2Object("pop-peel-games",path);
      const ticket=await issueAdminGamePreview(person.id,gameSlug);
      const url=new URL("/functions/v1/pop-peel-commerce/game-launch",project);url.searchParams.set("ticket",ticket);
      return response({url:url.toString(),expires_in:1800,preview:true});
    }
    if(req.method==="GET"&&route==="admin-test-delivery"){
      const testGameSlug=new URL(req.url).searchParams.get("game")||"game-great-christmas-game";
      if(!["game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"].includes(testGameSlug))return response({error:"Test game unavailable"},400);
      const rawToken=new URL(req.url).searchParams.get("key")||"";
      if(!/^[A-Za-z0-9_-]{40,60}$/.test(rawToken))return response({error:"Test link unavailable"},404);
      const tokenHash=await sha(rawToken);
      const grants=await api("pop_peel_test_invocations?token_hash=eq."+param(tokenHash)+"&used_at=is.null&expires_at=gt."+param(new Date().toISOString())+"&select=token_hash,recipient_email,order_id&limit=1");
      const grant=grants?.[0];
      if(!grant)return response({error:"Test link expired or already used"},404);
      const claimed=await api("pop_peel_test_invocations?token_hash=eq."+param(tokenHash)+"&used_at=is.null","PATCH",{used_at:new Date().toISOString()});
      if(!Array.isArray(claimed)||!claimed.length)return response({error:"Test link already used"},409);
      const email=String(grant.recipient_email||"").trim().toLowerCase();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return response({error:"Test recipient invalid"},400);
      if((await accessSecret()).length<64)return response({error:"Private game access signing is not configured"},503);
      const [customers,assets,gameRows]=await Promise.all([
        api("customers?email=eq."+param(email)+"&select=id&limit=1"),
        api("shop_catalog?public_id=eq.avatar-01-curly-coffee-woman&select=public_id,title,storage_path&limit=1"),
        api("studio_settings?key=eq.pop_peel_games_catalog&select=value&limit=1")
      ]);
      const customer=customers?.[0],asset=assets?.[0],catalog=gameRows?.[0]?.value;
      const game=catalog?.products?.find((p:any)=>p?.sku===testGameSlug&&p?.published===true&&p?.sale_enabled===true&&p?.access_mode==="protected");
      if(!customer?.id||!asset?.storage_path||!game)return response({error:"Test products are not ready"},503);
      const assetKey="originals/"+asset.storage_path;
      const testGamePath=testGameSlug==="game-wedding-guest-quest"?"games/wedding-guest-quest/index.html":testGameSlug==="game-sticker-quest"?"games/sticker-quest/index.html":"games/navidad/index.html";
      await Promise.all([verifiedR2Object("pop-peel-originals",assetKey),verifiedR2Object("pop-peel-games",testGamePath)]);
      const requestedOrderId=String(grant.order_id||"");
      const reuseOrder=uuid.test(requestedOrderId);
      const orderId=reuseOrder?requestedOrderId:crypto.randomUUID();
      try{
        if(reuseOrder){
          const [existingOrder,existingAttempt,existingGame,existingJob]=await Promise.all([
            api("orders?id=eq."+param(orderId)+"&is_test=eq.true&status=eq.fulfilled&select=id"),
            api("shop_checkout_attempts?order_id=eq."+param(orderId)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id"),
            api("shop_order_games?order_id=eq."+param(orderId)+"&game_slug=eq."+param(testGameSlug)+"&select=game_slug"),
            api("shop_delivery_jobs?order_id=eq."+param(orderId)+"&select=order_id&limit=1")
          ]);
          if(!existingOrder?.length||!existingAttempt?.length||!existingGame?.length||!existingJob?.length)throw Error("Existing private test order is not eligible for retry");
          await api("shop_delivery_jobs?order_id=eq."+param(orderId),"PATCH",{status:"pending",provider_message_id:null,sent_at:null,last_attempt_at:null,attempts:0});
        }else{
          const requestId=crypto.randomUUID();
          const accessToken=await tokenFor(orderId);
          await api("orders","POST",{id:orderId,customer_id:customer.id,status:"fulfilled",currency:"USD",total_cents:52,is_test:true});
          await api("shop_checkout_attempts","POST",{order_id:orderId,checkout_request_id:requestId,expected_total_cents:52,currency:"usd",checkout_email:email,payment_confirmed_at:new Date().toISOString(),access_token_hash:await sha(accessToken),delivery_locale:"en"});
          await api("order_items","POST",[
            {order_id:orderId,product_name:"Pop & Peel Sticker Collection — Curly Coffee Woman (TEST)",quantity:1,unit_price_cents:1},
            {order_id:orderId,product_name:"Wedding & Party Card — Digital (TEST)",quantity:1,unit_price_cents:1},
            {order_id:orderId,product_name:(game.name_en||"Wedding Guest Quest")+" (TEST)",quantity:1,unit_price_cents:50}
          ]);
          await api("shop_order_assets","POST",{order_id:orderId,public_id:asset.public_id,title:asset.title,storage_path:asset.storage_path,quantity:1});
          await api("shop_order_cards","POST",{order_id:orderId,card_key:"test-wedding-party-card",design_id:"vintage-love",format:"digital",language:"en",background_id:"original~rose~rose",recipient:"For you",sender:"Pop & Peel Studio",message:"A little something to make your day brighter.",price_cents:1});
          await api("shop_order_games","POST",{order_id:orderId,game_slug:testGameSlug,game_title:game.name_en||"Wedding Guest Quest",price_cents:50});
          await api("shop_delivery_jobs","POST",{order_id:orderId,status:"pending"});
        }
        const ticket=await issueGameTicket(req,orderId,testGameSlug);
        const launchUrl=project+"/functions/v1/pop-peel-commerce/game-launch?ticket="+encodeURIComponent(ticket);
        const launchCheck=await fetch(launchUrl,{redirect:"manual",signal:AbortSignal.timeout(15000)});
        const location=launchCheck.headers.get("Location")||"";
        const testRoute=testGameSlug==="game-wedding-guest-quest"?"wedding-guest-quest":testGameSlug==="game-sticker-quest"?"sticker-studio-challenge":"great-christmas-game";
        if(launchCheck.status!==302||!location.includes("/play/"+testRoute+"/"))throw Error("Protected game launch check failed");
        const htmlCheck=await fetch(project+"/functions/v1/pop-peel-commerce/game-launch",{method:"POST",headers:{"Origin":origin,"Content-Type":"application/json"},body:JSON.stringify({ticket}),signal:AbortSignal.timeout(20000)});
        const gamePayload=await htmlCheck.json().catch(()=>null);
        if(!htmlCheck.ok||typeof gamePayload?.html!=="string"||gamePayload.html.length<5000||!(testGameSlug==="game-wedding-guest-quest"?gamePayload.html.includes('id="welcome"'):testGameSlug==="game-sticker-quest"?gamePayload.html.includes("Sticker Quest"):gamePayload.html.includes("setupOverlay")))throw Error("Protected game content check failed");
        const workerRows=await api("shop_email_worker_config?id=eq.true&select=scheduler_token&limit=1");
        const workerToken=String(workerRows?.[0]?.scheduler_token||"");
        if(workerToken.length!==72)throw Error("Email worker authorization is unavailable");
        const sent=await fetch(project+"/functions/v1/pop-peel-email",{
          method:"POST",
          headers:{"Content-Type":"application/json","x-pop-peel-worker":workerToken},
          body:JSON.stringify({action:"scheduled_game_purchase_test",email,order_id:orderId,launch_url:launchUrl,game_title:game.name_en||"The Great Christmas Game"}),
          signal:AbortSignal.timeout(25000)
        });
        const mail=await sent.json().catch(()=>({}));
        if(!sent.ok||mail?.accepted!==true||typeof mail.id!=="string")throw Error("Test email was not accepted by the email worker");
        const messageId=mail.id;
        await api("shop_delivery_jobs?order_id=eq."+param(orderId),"PATCH",{status:"sent",provider_message_id:messageId,sent_at:new Date().toISOString(),last_attempt_at:new Date().toISOString(),attempts:1});
        return response({ok:true,test_only:true,charged:false,email,order_id:orderId,email_message_id:mail.id,game_launch_verified:true,game_content_bytes:gamePayload.html.length,game_url:launchUrl,expires_in:3600});
      }catch(e){
        try{await api("shop_delivery_jobs?order_id=eq."+param(orderId),"PATCH",{status:"failed",last_attempt_at:new Date().toISOString(),attempts:1})}catch{}
        console.error("Pop Peel private test delivery failed",e instanceof Error?e.message:"unknown");
        return response({error:"Private test delivery failed. No payment was taken.",order_id:orderId},503);
      }
    }
    if(req.method==="GET"&&route==="game-prices"){
      const cfg=(await api("studio_settings?key=eq.pop_peel_games_catalog&select=value"))?.[0]?.value;
      const safe=Array.isArray(cfg?.products)?cfg.products.filter((p:any)=>p&&p.published===true&&p.sale_enabled===true&&p.access_mode==="protected"&&Number.isSafeInteger(p.price_cents)&&p.price_cents>=50&&typeof p.sku==="string"&&/^game-[a-z0-9][a-z0-9_-]{0,100}$/.test(p.sku)).map((p:any)=>({sku:p.sku,id:p.id,name_en:p.name_en,name_es:p.name_es,description_en:p.description_en,description_es:p.description_es,price_cents:p.price_cents,cover_url:project+"/functions/v1/pop-peel-commerce/game-cover?slug="+encodeURIComponent(p.sku)+"&v=20261201-2"})):[];
      const ready=cfg?.access_ready===true&&cfg?.sales_locked===false&&cfg?.checkout_enabled===true&&safe.length>0&&await enabled();
      const bundle=cfg?.products?.find((p:any)=>p?.bundle_only===true&&p?.sku==="game-wedding-guest-quest");
      const bundlePrice=Number.isSafeInteger(bundle?.bundle_price_cents)&&bundle.bundle_price_cents>=50&&bundle.bundle_price_cents<=999999?bundle.bundle_price_cents:null;
      const weddingSwitch=(await api("studio_settings?key=eq.pop_peel_wedding_bundle_sales_enabled&select=value"))?.[0]?.value===true;
      const weddingState=(await api("studio_settings?key=eq.pop_peel_wedding_bundle_asset_verification&select=value"))?.[0]?.value;
      const weddingBundleAssetsVerified=weddingSwitch&&weddingState?.bundle_components_verified===true&&weddingState?.status==="verified";
      const weddingBundleEnabled=weddingBundleAssetsVerified&&await enabled();
      return response({currency:"usd",products:ready?safe:[],checkout_enabled:ready,bundle_price_cents:bundlePrice,wedding_bundle_enabled:weddingBundleEnabled,wedding_bundle_checkout_enabled:weddingBundleEnabled});
    }
    if(req.method==="GET"&&route==="planner-prices"){
      const cfg=(await api("studio_settings?key=eq.pop_peel_planner_commerce_draft&select=value"))?.[0]?.value;
      const ready=await rpc("shop_planner_delivery_ready",{});
      const prices:Record<string,number>={};const eds=["everyday","wellness","creative","money"];
      for(const ed of eds){const v=cfg?.products?.find((x:any)=>x.id===ed);for(const [fmt,field] of [["pdf","pdf_cents"],["full","full_cents"]]){const n=v?.[field];if(!Number.isSafeInteger(n)||n<50||n>999999)return response({error:"Planner prices unavailable"},503);prices[ed+"-"+fmt]=n}}
      if(!Number.isSafeInteger(cfg?.bundle_cents)||cfg.bundle_cents<50||cfg.bundle_cents>999999)return response({error:"Planner prices unavailable"},503);prices.collection=cfg.bundle_cents;
      const gameCatalog=(await api("studio_settings?key=eq.pop_peel_games_catalog&select=value"))?.[0]?.value;
      const weddingProduct=gameCatalog?.products?.find((p:any)=>p?.sku==="game-wedding-guest-quest"&&p?.bundle_only===true);
      const weddingPrice=weddingProduct?.bundle_price_cents;
      if(!Number.isSafeInteger(weddingPrice)||weddingPrice<50||weddingPrice>999999)return response({error:"Wedding bundle price unavailable"},503);
      prices["wedding-party-bundle"]=weddingPrice;
      const weddingSwitch=(await api("studio_settings?key=eq.pop_peel_wedding_bundle_sales_enabled&select=value"))?.[0]?.value===true;
      const weddingState=(await api("studio_settings?key=eq.pop_peel_wedding_bundle_asset_verification&select=value"))?.[0]?.value;
      const weddingBundleEnabled=weddingSwitch&&weddingState?.status==="verified"&&weddingState?.bundle_components_verified===true&&await enabled();
      const gifts=ready&&Array.isArray(cfg.gifts)?cfg.gifts.filter((v:any)=>slug.test(v.pack_slug||"")&&eds.includes(v.planner_id)&&["pdf","full"].includes(v.format)).map((v:any)=>({pack_slug:v.pack_slug,planner_id:v.planner_id,format:v.format})):[];return response({currency:"usd",prices,gifts,checkout_enabled:ready===true&&await enabled(),wedding_bundle_enabled:weddingBundleEnabled===true,wedding_bundle_checkout_enabled:weddingBundleEnabled===true});
    }
    if(req.method==="GET"&&route==="card-prices"){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value"),v=rows?.[0]?.value;const prices:Record<string,number>={};for(const f of ["digital","print","animated"]){const n=v?.prices?.[f];if(!Number.isSafeInteger(n)||n<1||n>1000000)return response({error:"Card prices unavailable"},503);prices[f]=n;}const vintageReady=await rpc("shop_vintage_card_assets_ready",{});let new_cards_ready=[];try{const rows=await rpc("shop_card_club_new_ready",{});if(Array.isArray(rows))new_cards_ready=rows}catch{}let catalog=[];try{const designs=await api("shop_card_design_catalog?status=eq.published&select=design_id,title_en,title_es,category,collection,bg,ink,preview_path_en,preview_path_es&order=created_at.asc");catalog=await Promise.all((designs||[]).map(async(d:any)=>{const signed=async(path:string)=>{if(!/^card-catalog\/[a-z0-9-]+\/(en|es)\.jpg$/.test(path))throw Error("Invalid card preview");const objectKey="previews/"+path;await verifiedR2Object("pop-peel-previews",objectKey);const {aws,base}=r2Client();const url=new URL(base+"/"+encodePath(objectKey));url.searchParams.set("X-Amz-Expires","3600");return (await aws.sign(url.toString(),{method:"GET",aws:{signQuery:true}})).url};return {id:d.design_id,cat:d.category,en:d.title_en,es:d.title_es,bg:d.bg,ink:d.ink,collection:d.collection,catalogPreview:true,previewUrlEn:await signed(d.preview_path_en),previewUrlEs:await signed(d.preview_path_es)}}))}catch{catalog=[]}return response({currency:"usd",prices,checkout_enabled:v.checkout_enabled===true&&await enabled(),vintage_ready:vintageReady===true,new_cards_ready,catalog});}
    if(req.method==="GET"&&route==="auto-gift-status"){try{const cfg=await api("shop_card_auto_gift_config?id=eq.true&select=enabled");return response({enabled:cfg?.[0]?.enabled===true,email:true,sms:false})}catch{return response({enabled:false,email:false,sms:false})}}
    if(req.method==="GET"&&route==="status"){const bridge=await bridgeConfig();return response({checkout_enabled:await enabled(),payment_mode:bridge?"live":paymentMode(),configuration_ready:!!bridge||secretsReady()})}
    if(req.method==="GET"&&route==="download")return await serveR2Download(req);
    if(req.method==="GET"&&route==="game-cover")return await serveGameCover(req);
    if(req.method==="POST"&&route==="game-access"){
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const body=await req.json().catch(()=>null);
      const accessToken=body?.token,gameSlug=body?.slug;
      if(typeof accessToken!=="string"||!tokenPattern.test(accessToken)||!["game-missing-christmas-star","game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"].includes(gameSlug))return response({error:"Game access unavailable"},404);
      const tokenHash=await sha(accessToken);
      const access=await api("shop_checkout_attempts?access_token_hash=eq."+param(tokenHash)+"&payment_confirmed_at=not.is.null&access_revoked_at=is.null&select=order_id");
      if(!Array.isArray(access)||access.length!==1||!uuid.test(access[0]?.order_id||""))return response({error:"Game access unavailable"},404);
      const orderId=access[0].order_id;
      const [paid,owned]=await Promise.all([
        api("orders?id=eq."+param(orderId)+"&status=in.(paid,fulfilled)&select=id"),
        api("shop_order_games?order_id=eq."+param(orderId)+"&game_slug=eq."+param(gameSlug)+"&select=game_slug")
      ]);
      if(!Array.isArray(paid)||!paid.some((row:any)=>row.id===orderId)||!Array.isArray(owned)||!owned.some((row:any)=>row.game_slug===gameSlug))return response({error:"Game access unavailable"},404);
      const gamePath=gameSlug==="game-missing-christmas-star"?"games/missing-christmas-star/index.html":gameSlug==="game-wedding-guest-quest"?"games/wedding-guest-quest/index.html":gameSlug==="game-sticker-quest"?"games/sticker-quest/index.html":"games/navidad/index.html";
      await verifiedR2Object("pop-peel-games",gamePath);
      const ticket=await issueGameTicket(req,orderId,gameSlug);
      const launch=new URL("/functions/v1/pop-peel-commerce/game-launch",project);
      launch.searchParams.set("ticket",ticket);
      return response({url:launch.toString(),expires_in:3600});
    }
    if(req.method==="GET"&&route==="game-launch")return await serveGameLaunch(req);
    if(req.method==="POST"&&route==="game-launch")return await serveGameLaunch(req);
    if(req.method==="GET"&&route==="game-file")return await serveGameFile(req);
    if(req.method==="GET"&&route==="game-stickers")return await serveGameStickers(req);
    if(req.method==="POST"&&route==="discount-quote"){
      if(req.headers.get("origin")!==origin)return response({valid:false,message:"Invalid origin"},403);
      const raw=await req.text();
      if(raw.length>200000)return response({valid:false,message:"Invalid promotion request"},400);
      const d=await Promise.resolve().then(()=>JSON.parse(raw)).catch(()=>null);
      const code=typeof d?.code==="string"?d.code.trim().toUpperCase():"";
      const singles=d?.singles,packs=d?.packs,total=d?.expected_total;
      if(!/^[A-Z0-9_-]{3,30}$/.test(code)||!Array.isArray(singles)||singles.length>1000||!singles.every((x:any)=>typeof x==="string"&&slug.test(x))||!Array.isArray(packs)||packs.length>100||!packs.every((x:any)=>typeof x==="string"&&slug.test(x))||!Number.isSafeInteger(total)||total<89||total>99999999){
        return response({valid:false,message:"Invalid promotion request"},400);
      }
      const quote=await rpc("shop_quote_promotion",{p_code:code,p_singles:singles,p_packs:packs,p_expected_total:total});
      return response(quote,200);
    }
    if(req.method!=="POST")return response({error:"Method not allowed"},405);
    if(route==="checkout"){
      if(!await enabled())return response({error:"Checkout not available yet"},503);
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const raw=await req.text();if(raw.length>1000000)return response({error:"Invalid selection"},400);
      const d=JSON.parse(raw);const analytics=checkoutAnalytics(d.analytics_context);if(d.marketing_consent!==undefined&&typeof d.marketing_consent!=="boolean")return response({error:"Invalid marketing consent"},400);const marketing={marketing_consent:d.marketing_consent===true,marketing_consent_at:d.marketing_consent===true?new Date().toISOString():null};if(d.return_key!==undefined&&!tokenPattern.test(d.return_key||""))return response({error:"Invalid return credential"},400);const returnHash=d.return_key?await sha(d.return_key):null;const bindReturn=async()=>returnHash?await rpc("pp_bind_checkout_return",{p_request:d.request_id,p_hash:returnHash})===true:false;const cards=d.cards===undefined?[]:d.cards;if(!Array.isArray(cards)||cards.length>100)return response({error:"Invalid cards"},400);if(cards.length){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value");if(rows?.[0]?.value?.checkout_enabled!==true)return response({error:"Card checkout is not available yet"},409);try{await rpc("shop_quote_cards",{p_cards:cards})}catch{return response({error:"Invalid card selection"},409);}}const singles=d.singles,packs=d.packs,checkoutLang=d.locale==="es"?"es":d.locale==="en"?"en":"auto";
      if(!uuid.test(d.request_id||"")||!Array.isArray(singles)||!Array.isArray(packs)||![...singles,...packs].every(x=>typeof x==="string"&&slug.test(x)))return response({error:"Invalid selection"},400);
      const planners=d.planners??[];if(!Array.isArray(planners)||planners.length>9||!planners.every(x=>typeof x==="string"&&/^(wedding-party-bundle|collection|(everyday|wellness|creative|money)-(pdf|full))$/.test(x)))return response({error:"Invalid planners"},400);
      const games=d.games??[];if(!Array.isArray(games)||games.length>10||!games.every(x=>typeof x==="string"&&/^game-(missing-christmas-star|great-christmas-game|wedding-guest-quest|sticker-quest)$/.test(x))||new Set(games).size!==games.length)return response({error:"Invalid games"},400);
      if((planners.length||games.length||d.expected_total!==undefined)&&(!Number.isSafeInteger(d.expected_total)||d.expected_total<50||d.expected_total>99999999))return response({error:"Invalid quote"},400);
      const promoCode=d.promo_code===undefined?"":typeof d.promo_code==="string"?d.promo_code.trim().toUpperCase():"!";
      if(d.promo_code!==undefined&&(!/^[A-Z0-9_-]{3,30}$/.test(promoCode)||d.expected_total===undefined))return response({error:"Invalid promotion code"},400);
      const selection:any={p_request:d.request_id,p_singles:singles,p_packs:packs,p_cards:cards};
      if(d.expected_total!==undefined){selection.p_planners=planners;selection.p_expected_total=d.expected_total}
      if(games.length||promoCode)selection.p_games=games;
      if(promoCode)selection.p_promo_code=promoCode
      // Optional transactional gift intent. Do not pass recipient email to Make or Stripe.
      if(d.auto_gifts!==undefined){
        if(!Array.isArray(d.auto_gifts)||d.auto_gifts.length>25)return response({error:"Invalid gift selection"},400);
        const used=new Set<string>(),keys=new Set(cards.map((c:any)=>c.key));
        const gifts=[];
        for(const g of d.auto_gifts){
          if(!g||typeof g.card_key!=="string"||!keys.has(g.card_key)||used.has(g.card_key)||typeof g.email!=="string"||g.email.length>254||g.confirm!==true||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email))return response({error:"Invalid recipient details"},400);
          used.add(g.card_key);gifts.push({card_key:g.card_key,email:g.email.trim().toLowerCase()});
        }
        if(gifts.length){try{if(await rpc("shop_stage_auto_gift",{p_request:d.request_id,p_gifts:gifts})!==true)return response({error:"Automatic gift delivery unavailable"},503)}catch{return response({error:"Automatic gift delivery unavailable"},503)}}
      }
      const bridge=await bridgeConfig();if(bridge){const r=await fetch(bridge.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:checkoutLang==="es"?"checkout_es":checkoutLang==="en"?"checkout_en":"checkout",selection_json:JSON.stringify(selection)}),signal:AbortSignal.timeout(30000)});if(!r.ok)return response({error:"Checkout unavailable"},503);const b=await r.json();if(typeof b.url!=="string"||!/^https:\/\/checkout\.stripe\.com\//.test(b.url))return response({error:"Selection or pricing not available"},409);if(analytics||d.marketing_consent!==undefined){try{await api("shop_checkout_attempts?checkout_request_id=eq."+param(d.request_id)+"&payment_confirmed_at=is.null","PATCH",{...(analytics||{}),...marketing})}catch(e){console.error("Checkout analytics attribution save failed")}}let return_ready=false;try{return_ready=await bindReturn()}catch{}return response({url:b.url,return_ready})}
      if(planners.includes("wedding-party-bundle")&&games.length)return response({error:"Please place other games in a separate order from the Wedding & Party bundle."},409);
      let order;try{order=planners.includes("wedding-party-bundle")?await rpc("shop_prepare_wedding_bundle_checkout",{...selection,p_expected_total:d.expected_total}):await rpc("shop_prepare_mixed_checkout",selection)}catch{return response({error:"Selection or pricing not available. Review your pack."},409)}
      const form=new URLSearchParams({mode:"payment",success_url:origin+"/pop-and-peel/thank-you/"+(checkoutLang==="auto"?"":"?lang="+checkoutLang),cancel_url:origin+"/#all",locale:checkoutLang==="es"?"es-419":checkoutLang,"branding_settings[display_name]":"Pop & Peel Studio","branding_settings[background_color]":"#FFF8EF","branding_settings[button_color]":"#79425C","branding_settings[border_style]":"rounded","branding_settings[logo][type]":"url","branding_settings[logo][url]":origin+"/pop-and-peel/assets/checkout-logo.png",client_reference_id:order.order_id,"metadata[store]":"pop-peel","metadata[order_id]":order.order_id,"payment_intent_data[metadata][store]":"pop-peel","payment_intent_data[metadata][order_id]":order.order_id,"adaptive_pricing[enabled]":"false"});
      order.lines.forEach((line:any,i:number)=>{const k="line_items["+i+"]";form.set(k+"[quantity]","1");form.set(k+"[price_data][currency]","usd");form.set(k+"[price_data][unit_amount]",String(line.amount));form.set(k+"[price_data][product_data][name]",line.name)});
      const session=await stripe("checkout/sessions","POST",form,"pop-peel-"+order.order_id);
      if(!session.id||!session.url||!/^https:\/\/checkout\.stripe\.com\//.test(session.url))throw Error("Invalid checkout response");
      await api("shop_checkout_attempts?order_id=eq."+param(order.order_id),"PATCH",{stripe_session_id:session.id,...(analytics||{}),...marketing});
      let return_ready=false;try{return_ready=await bindReturn()}catch{}return response({url:session.url,return_ready});
    }
    if(route==="stripe-webhook"){
      if(!ENV("STRIPE_WEBHOOK_SECRET")||!ENV("STRIPE_SECRET_KEY")||ENV("POP_PEEL_ACCESS_SECRET").length<32)return response({error:"Webhook not configured"},503);
      const raw=await req.text();if(raw.length>1000000||!await validStripeSignature(raw,req.headers.get("Stripe-Signature")||""))return response({error:"Invalid signature"},400);
      const e=JSON.parse(raw);
      if(e.type==="charge.refunded"){
        const charge=e.data?.object,pi=charge?.payment_intent;if(!charge?.refunded||typeof pi!=="string")return response({received:true});
        const rows=await api("orders?stripe_payment_intent_id=eq."+param(pi)+"&select=id");
        for(const row of rows||[]){await api("shop_checkout_attempts?order_id=eq."+param(row.id),"PATCH",{access_revoked_at:new Date().toISOString()});await api("orders?id=eq."+param(row.id),"PATCH",{status:"refunded"})}
        return response({received:true})
      }
      if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(e.type))return response({received:true});
      const snapshot=e.data?.object;if(snapshot?.metadata?.store!=="pop-peel")return response({received:true});
      if(typeof snapshot.id!=="string"||!/^cs_(test|live)_[A-Za-z0-9]+$/.test(snapshot.id))return response({error:"Invalid session"},400);
      const session=await stripe("checkout/sessions/"+param(snapshot.id));
      const id=session.metadata?.order_id;
      if(session.metadata?.store!=="pop-peel"||!uuid.test(id||"")||session.client_reference_id!==id)return response({error:"Order mismatch"},400);
      if(session.mode!=="payment"||session.status!=="complete"||session.payment_status!=="paid")return response({received:true});
      const live=/^[sr]k_live_/.test(ENV("STRIPE_SECRET_KEY"));if(session.livemode!==live||e.livemode!==live)return response({error:"Payment mode mismatch"},400);
      const token=await tokenFor(id);
      await rpc("shop_confirm_payment",{p_event:e.id,p_order:id,p_session:session.id,p_intent:session.payment_intent,p_amount:session.amount_total,p_currency:session.currency,p_email:session.customer_details?.email,p_token_hash:await sha(token)});
      try{
        const attempts=await api("shop_checkout_attempts?order_id=eq."+param(id)+"&select=analytics_visitor_id,analytics_session_id,analytics_traffic_class,analytics_utm_source,analytics_utm_medium,analytics_utm_campaign,analytics_referrer_host,analytics_device_category,analytics_language");
        const a=attempts?.[0]||{};
        const orders=await api("orders?id=eq."+param(id)+"&select=is_test");
        const testTraffic=session.livemode!==true||orders?.[0]?.is_test===true||a.analytics_traffic_class==="test";
        const purchaseEvent={
          event_id:crypto.randomUUID(),
          source_event_id:String(e.id),
          session_id:uuid.test(a.analytics_session_id||"")?a.analytics_session_id:crypto.randomUUID(),
          visitor_id:uuid.test(a.analytics_visitor_id||"")?a.analytics_visitor_id:null,
          traffic_class:testTraffic?"test":(["visitor","internal","bot"].includes(a.analytics_traffic_class)?a.analytics_traffic_class:"unclassified"),
          event_name:"purchase",
          page_path:"/pop-and-peel/thank-you/",
          referrer_host:a.analytics_referrer_host||null,
          utm_source:a.analytics_utm_source||null,
          utm_medium:a.analytics_utm_medium||null,
          utm_campaign:a.analytics_utm_campaign||null,
          device_category:a.analytics_device_category||"unknown",
          language:a.analytics_language||null,
          entity_type:"order",
          entity_id:id,
          order_id:id,
          event_value_cents:Number.isSafeInteger(session.amount_total)?session.amount_total:null
        };
        await api("pp_analytics_events?on_conflict=source_event_id","POST",purchaseEvent,"resolution=ignore-duplicates,return=minimal");
      }catch(e){console.error("Purchase analytics event could not be recorded")}
      if(session.livemode===true){try{await rpc("pp_enroll_paid_buyer_marketing",{p_order:id,p_session:session.id})}catch{console.error("Buyer marketing enrollment failed")}}
      const purchasedGames=await api("shop_order_games?order_id=eq."+param(id)+"&select=game_slug,game_title");const gameSummary=(purchasedGames||[]).map((g:any)=>g.game_title||g.game_slug).join(", ");await notifyAdmin("purchase:"+id,"purchase",session.customer_details?.email||session.customer_email||null,gameSummary?"A customer completed a paid order including: "+gameSummary+".":"A customer completed a paid order.",Number.isSafeInteger(session.amount_total)?session.amount_total:null,session.currency||"USD",{order_id:id,payment_intent:session.payment_intent||null,games:(purchasedGames||[]).map((g:any)=>g.game_slug)});
      // A failed direct delivery remains recorded and Stripe will retry this signed event.
      if(!ENV("RESEND_API_KEY"))return response({error:"Delivery not configured"},503);
      await dispatch(id);return response({received:true});
    }
    if(route==="checkout-return"){
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const raw=await req.text();if(raw.length>500)return response({error:"Invalid access"},400);
      const d=JSON.parse(raw);if(!uuid.test(d.request_id||"")||!tokenPattern.test(d.return_key||""))return response({error:"Invalid access"},404);
      const a=await rpc("pp_resolve_checkout_return",{p_request:d.request_id,p_hash:await sha(d.return_key)});
      if(!a)return response({status:"unavailable"},404);
      if(a.status==="pending")return response({status:"pending"},202);
      let token=a.bridge_token;
      if(!tokenPattern.test(token||"")||await sha(token)!==a.hash){if(ENV("POP_PEEL_ACCESS_SECRET").length<32)return response({status:"unavailable"},404);token=await tokenFor(a.order_id)}
      if(!tokenPattern.test(token)||await sha(token)!==a.hash)return response({status:"unavailable"},404);
      return response({status:"ready",token,locale:a.locale==="es"?"es":"en"});
    }
    if(route==="card-share"){
      const raw=await req.text();if(raw.length>300)return response({error:"Invalid card"},404);
      const d=JSON.parse(raw);if(typeof d.id!=="string"||!uuid.test(d.id))return response({error:"Invalid card"},404);
      const rows=await api("shop_order_cards?share_id=eq."+param(d.id)+"&format=eq.animated&select=order_id,card_key,extras_ref,design_id,format,language,background_id,recipient,sender,message&limit=1"),a=rows?.[0];if(!a)return response({error:"Card unavailable"},404);
      const [paid,access]=await Promise.all([api("orders?id=eq."+param(a.order_id)+"&status=in.(paid,fulfilled)&select=id"),api("shop_checkout_attempts?order_id=eq."+param(a.order_id)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id")]);if(!paid?.length||!access?.length)return response({error:"Card unavailable"},404);
      return response({card:{id:a.design_id,format:a.format,lang:a.language,bg:a.background_id,to:a.recipient,from:a.sender,message:a.message,...(a.design_id==="vintage-new-personal-cover"?{}:await paidArtwork(a.design_id,a.language)),...await paidExtras(a.extras_ref,a.card_key,a.design_id==="vintage-new-personal-cover")}});
    }
    if(route==="download"){
      if(!key)return response({error:"Downloads unavailable"},503);
      const raw=await req.text();if(raw.length>3000)return response({error:"Invalid access"},400);
      const d=JSON.parse(raw);if(typeof d.token!=="string"||(!tokenPattern.test(d.token)&&d.token.length>1400))return response({error:"Invalid access"},404);
      const id=await resolvePrivateLibraryOrder(d.token);if(!id)return response({error:"Invalid access"},404);
      const assets=await api("shop_order_assets?order_id=eq."+param(id)+"&select=public_id,title,storage_path&order=title.asc");
      const ent=await api("shop_order_planners?order_id=eq."+param(id)+"&select=edition,format,is_gift");
      const editions:Record<string,string>={everyday:"My Everyday Planner",wellness:"The Wellness Club",creative:"The Creative Planner",money:"Money & Goals"};
      if(d.planner_file!==undefined){
        if(typeof d.planner_file!=="string")return response({error:"Not purchased"},404);
        if(["wedding-party-planner-digital.pdf","wedding-party-planner-printable.pdf"].includes(d.planner_file)){
          if(!ent.some((x:any)=>x.edition==="wedding-party-planner"&&x.format==="pdf"))return response({error:"Not purchased"},404);
          const objectPath="wedding-party-planner/v1/"+d.planner_file;
          const inventory=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-planner-delivery&status=eq.verified&object_path=eq."+param(objectPath)+"&select=r2_key");
          const item=inventory?.find((x:any)=>typeof x.r2_key==="string"&&x.r2_key==="planner-delivery/"+objectPath);
          if(!item)return response({error:"Planner download unavailable"},503);
          return response({url:await issueR2Download(req,"pop-peel-planner-delivery",item.r2_key,d.planner_file)});
        }
        const m=d.planner_file.match(/^(everyday|wellness|creative|money)_(planner|stickers)_(en|es)\.(pdf|png)$/);
        if(!m||((m[2]==="planner")!==(m[4]==="pdf"))||!ent.some((x:any)=>x.edition===m[1]&&(m[2]==="planner"||x.format==="full")))return response({error:"Not purchased"},404);
        const objectPath=(m[2]==="planner"?"v2/":"v1/")+d.planner_file;const inventory=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-planner-delivery&status=eq.verified&object_path=eq."+param(objectPath)+"&select=r2_key");const item=inventory?.find((x:any)=>typeof x.r2_key==="string"&&x.r2_key==="planner-delivery/"+objectPath);if(!item)return response({error:"Planner download unavailable"},503);return response({url:await issueR2Download(req,"pop-peel-planner-delivery",item.r2_key,d.planner_file)});
      }
      if(d.card_key!==undefined){if(typeof d.card_key!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(d.card_key))return response({error:"Card unavailable"},404);const rows=await api("shop_order_cards?order_id=eq."+param(id)+"&card_key=eq."+param(d.card_key)+"&select=card_key,extras_ref,design_id,format,language,background_id,recipient,sender,message,share_id"),a=rows?.[0];if(!a)return response({error:"Card not purchased"},404);return response({card:{key:a.card_key,id:a.design_id,format:a.format,lang:a.language,bg:a.background_id,to:a.recipient,from:a.sender,message:a.message,...(a.design_id==="vintage-new-personal-cover"?{}:await paidArtwork(a.design_id,a.language)),...await paidExtras(a.extras_ref,a.card_key,a.design_id==="vintage-new-personal-cover",d.delivery==="signed-link"),...(a.format==="animated"?{share_id:a.share_id}:{})}});}
      if(!d.sticker_id){const [cards,bonus,games]=await Promise.all([api("shop_order_cards?order_id=eq."+param(id)+"&select=card_key,design_id,format,language,recipient&order=created_at.asc"),rpc("pp_assign_purchase_bonus",{p_order:id}),api("shop_order_games?order_id=eq."+param(id)+"&select=game_slug,game_title&order=created_at.asc")]);const gameItems=(games||[]).filter((g:any)=>["game-missing-christmas-star","game-great-christmas-game","game-wedding-guest-quest","game-sticker-quest"].includes(g.game_slug)).map((g:any)=>({slug:g.game_slug,title:g.game_title,launch_url:issueGameTicket(req,id,g.game_slug).then((ticket:string)=>"https://"+new URL(req.url).host+"/functions/v1/pop-peel-commerce/game-launch?ticket="+encodeURIComponent(ticket))}));const resolvedGames=await Promise.all(gameItems.map(async(g:any)=>({...g,launch_url:await g.launch_url})));const questRewards=(games||[]).some((g:any)=>g.game_slug==="game-sticker-quest")?(await loadStickerQuestCatalog()).map(({row}:any)=>({id:row.public_id,title:row.title})):[];const stickerItems=[...assets.map((a:any)=>({id:a.public_id,title:a.title})),...questRewards.filter((a:any)=>!assets.some((p:any)=>p.public_id===a.id))];return response({stickers:stickerItems,cards:cards.map((a:any)=>({key:a.card_key,id:a.design_id,format:a.format,lang:a.language,to:a.recipient})),planners:ent.filter((v:any)=>v.edition!=="wedding-party-planner").map((v:any)=>({edition:v.edition,title:editions[v.edition],format:v.format,is_gift:v.is_gift})),wedding_bundle:ent.some((v:any)=>v.edition==="wedding-party-planner"&&v.format==="pdf"),games:resolvedGames,bonus:bonus?{resource_key:bonus.resource_key,title:bonus.title,delivery_url:bonus.delivery_url}:null});}
      const asset=assets.find((a:any)=>a.public_id===d.sticker_id);if(asset){const objectKey="originals/"+asset.storage_path;await verifiedR2Object("pop-peel-originals",objectKey);return response({url:await issueR2Download(req,"pop-peel-originals",objectKey,asset.public_id+".png")});}
      if(!stickerQuestRewardIds.includes(d.sticker_id))return response({error:"Sticker not purchased"},404);
      const questOwned=await api("shop_order_games?order_id=eq."+param(id)+"&game_slug=eq.game-sticker-quest&select=game_slug");if(!questOwned?.length)return response({error:"Sticker not unlocked"},404);
      const catalog=await loadStickerQuestCatalog(),reward=catalog.find(({row}:any)=>row.public_id===d.sticker_id);if(!reward)return response({error:"Sticker unavailable"},404);
      const objectKey="originals/"+reward.row.storage_path;return response({url:await issueR2Download(req,"pop-peel-originals",objectKey,d.sticker_id+".png")});
    }
    if(route==="retry-delivery"){
      const secret=ENV("POP_PEEL_RETRY_SECRET");if(secret.length<32||req.headers.get("Authorization")!=="Bearer "+secret)return response({error:"Unauthorized"},401);
      const d=await req.json();if(!uuid.test(d.order_id||""))return response({error:"Invalid order"},400);await dispatch(d.order_id);return response({ok:true});
    }
    return response({error:"Not found"},404);
  }catch(e){console.error("Pop Peel commerce request failed",route,e instanceof Error?e.message:"unknown");return response({error:"Unable to complete request"},500)}
});
