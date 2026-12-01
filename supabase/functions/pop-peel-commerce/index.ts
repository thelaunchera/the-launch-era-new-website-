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
const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,"0")).join("");
const sha=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const hkey=async(secret:string)=>{const material=secret||ENV("SUPABASE_SERVICE_ROLE_KEY");if(!material)throw Error("Commerce signing secret is not configured");return crypto.subtle.importKey("raw",enc.encode(material),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])};
async function tokenFor(id:string){const b=await crypto.subtle.sign("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),enc.encode("pop-peel-v1:"+id));return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function api(path:string,method="GET",data?:unknown){const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...headers,"Prefer":"return=representation"},body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok)throw Error("Database request failed: "+r.status);return r.status===204?null:await r.json()}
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
  if((!key.startsWith("originals/")&&!key.startsWith("planner-delivery/v1/")&&!key.startsWith("planner-delivery/v2/")&&!key.startsWith("games/"))||key.includes("..")||key.includes("\\\\"))throw Error("Invalid R2 object key");
  const {aws,base}=r2Client();
  return aws.fetch(base+"/"+encodePath(key),{signal:AbortSignal.timeout(30000)});
}
async function verifiedR2Object(bucket:string,key:string){
  const rows=await api("pop_peel_r2_objects?bucket_id=eq."+param(bucket)+"&status=eq.verified&r2_key=eq."+param(key)+"&select=r2_key,source_bytes");
  const row=rows?.find((x:any)=>x.r2_key===key);
  if(!row)throw Error("Migrated asset is not verified in R2");
  return row;
}
async function issueR2Download(req:Request,bucket:string,key:string,filename:string){
  const exp=Math.floor(Date.now()/1000)+180;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-commerce-download",bucket,key,filename,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),enc.encode(payload))));
  const url=new URL(req.url);url.search="";url.searchParams.set("download",payload+"."+signature);
  return url.toString();
}
async function serveR2Download(req:Request){
  const token=new URL(req.url).searchParams.get("download")||"";
  const [payload,signature,...extra]=token.split(".");
  if(!payload||!signature||extra.length||payload.length>1800||signature.length>100)return response({error:"Invalid download"},403);
  let data:any;
  try{
    const valid=await crypto.subtle.verify("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),decodeB64url(signature),enc.encode(payload));
    if(!valid)return response({error:"Invalid download"},403);
    data=JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
  }catch{return response({error:"Invalid download"},403);}
  const now=Math.floor(Date.now()/1000);
  if(data?.aud!=="pop-peel-commerce-download"||(data.bucket!=="pop-peel-originals"&&data.bucket!=="pop-peel-planner-delivery")||typeof data.key!=="string"||typeof data.filename!=="string"||!/^[A-Za-z0-9_.-]{1,180}$/.test(data.filename)||!Number.isInteger(data.exp)||data.exp<now||data.exp>now+240)return response({error:"Download expired"},403);
  const expectedPrefix=data.bucket==="pop-peel-originals"?"originals/":"planner-delivery/";
  if(!data.key.startsWith(expectedPrefix))return response({error:"Invalid download"},403);
  const inventory=await verifiedR2Object(data.bucket,data.key);
  const asset=await r2Object(data.key);
  if(!asset.ok){await asset.body?.cancel();return response({error:"Download unavailable"},503);}
  const headersOut={...cors,"Content-Type":data.filename.endsWith(".pdf")?"application/pdf":data.filename.endsWith(".png")?"image/png":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(data.filename),"X-Asset-Source":"R2","Content-Length":String(inventory.source_bytes)};
  return new Response(asset.body,{status:200,headers:headersOut});
}

async function issueGameTicket(req:Request,orderId:string,gameSlug:string){
  const exp=Math.floor(Date.now()/1000)+3600;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-private-game",order_id:orderId,slug:gameSlug,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),enc.encode(payload))));
  return payload+"."+signature;
}
async function issueAdminGamePreview(userId:string,gameSlug:string){
  const exp=Math.floor(Date.now()/1000)+1800;
  const payload=b64url(enc.encode(JSON.stringify({aud:"pop-peel-admin-game-preview",user_id:userId,slug:gameSlug,exp})));
  const signature=b64url(new Uint8Array(await crypto.subtle.sign("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),enc.encode(payload))));
  return payload+"."+signature;
}
async function verifyGameTicket(ticket:string){
  const [payload,signature,...extra]=ticket.split(".");
  if(!payload||!signature||extra.length||payload.length>1200||signature.length>100)throw Error("invalid_game_ticket");
  const valid=await crypto.subtle.verify("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),decodeB64url(signature),enc.encode(payload));
  if(!valid)throw Error("invalid_game_ticket");
  const data=JSON.parse(new TextDecoder().decode(decodeB64url(payload)));
  const now=Math.floor(Date.now()/1000);
  if(!["pop-peel-private-game","pop-peel-admin-game-preview"].includes(data?.aud)||!["game-missing-christmas-star","game-great-christmas-game"].includes(data.slug)||!Number.isInteger(data.exp)||data.exp<now||data.exp>now+3700)throw Error("expired_game_ticket");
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

function premiumGameExperience(gameSlug:string){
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
</style>
<script id="pp-premium-game-interactions">
(function(){
  document.documentElement.classList.add("pp-premium-game");
  var isBoard=${isBoard};
  function enhance(){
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
async function serveGameLaunch(req:Request){
  const ticket=new URL(req.url).searchParams.get("ticket")||"";
  let data:any;try{data=await verifyGameTicket(ticket)}catch{return response({error:"Game access unavailable"},404);}
  const path=data.slug==="game-missing-christmas-star"?"missing-christmas-star/index.html":"navidad/index.html";
  const key="games/"+path,inventory=await verifiedR2Object("pop-peel-games",key),asset=await r2Object(key);
  if(!asset.ok){await asset.body?.cancel();return response({error:"Game unavailable"},503);}
  let html=await asset.text();
  if(data.slug==="game-missing-christmas-star"){
    const base="https://"+new URL(req.url).host+"/functions/v1/pop-peel-commerce/game-file?ticket="+encodeURIComponent(ticket)+"&file=";
    html=html.replaceAll("https://thelaunchera.com/games/missing-christmas-star/assets/",base).replaceAll("assets/",base);
  }
  html=html.replace("</head>",premiumGameExperience(data.slug)+"</head>");
  return new Response(html,{status:200,headers:{...cors,"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'self' data: blob: https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' https:; connect-src 'self' https:; frame-ancestors 'self'"}});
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
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+mailKey,"Content-Type":"application/json","Idempotency-Key":"pp-admin-notice-"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],subject:eventType==="purchase"?"New purchase at Pop & Peel Studio":"New freebie request at Pop & Peel Studio",text:textBody,html:"<div style=\"font-family:Arial,sans-serif;color:#242124;line-height:1.6\"><h2>"+(eventType==="purchase"?"New purchase":"New freebie request")+"</h2><p>"+safe(detail)+"</p><p><b>Buyer:</b> "+safe(email||"Not provided")+"<br><b>Amount:</b> "+safe(amount)+"<br><b>Reference:</b> "+safe(String(metadata.order_id||metadata.request_id||id))+"</p><p>Pop &amp; Peel Studio</p></div>",reply_to:"hello@thelaunchera.com"}),signal:AbortSignal.timeout(12000)});
    const payload=await sent.json().catch(()=>({}));
    if(!sent.ok||typeof payload.id!=="string")throw Error("Resend notification failed");
    await api("studio_notifications?id=eq."+param(id),"PATCH",{email_status:"sent",email_provider_id:payload.id,email_sent_at:new Date().toISOString()});
  } catch(e) { console.error("Studio admin notification failed",e instanceof Error?e.message:"unknown"); }
}
const param=(s:string)=>encodeURIComponent(s);
async function stripe(path:string,method="GET",data?:URLSearchParams,idempotency?:string){const r=await fetch("https://api.stripe.com/v1/"+path,{method,headers:{"Authorization":"Bearer "+ENV("STRIPE_SECRET_KEY"),...(data?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idempotency?{"Idempotency-Key":idempotency}:{})},body:data});if(!r.ok)throw Error("Stripe request failed: "+r.status);return await r.json()}
function secretsReady(){return !!(key&&project&&ENV("STRIPE_SECRET_KEY")&&ENV("STRIPE_WEBHOOK_SECRET")&&ENV("MAKE_API_TOKEN")&&ENV("POP_PEEL_ACCESS_SECRET").length>=32&&ENV("POP_PEEL_RETRY_SECRET").length>=32)}
function paymentMode(){const k=ENV("STRIPE_SECRET_KEY");return /^[sr]k_live_/.test(k)?"live":/^[sr]k_test_/.test(k)?"test":"unconfigured"}
async function bridgeConfig(){const c=await rpc("shop_checkout_bridge_config",{});return c?.ready===true&&typeof c.endpoint==="string"&&/^https:\/\/hook\.us2\.make\.com\/[a-zA-Z0-9_-]+$/.test(c.endpoint)?c:null}
async function enabled(){const config=await bridgeConfig();if(config){const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}if(!secretsReady()||paymentMode()==="unconfigured")return false;const live=paymentMode()==="live";if(live&&(ENV("POP_PEEL_LIVE_APPROVED")!=="true"||ENV("POP_PEEL_CHECKOUT_ENABLED")!=="true"))return false;const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}
async function validStripeSignature(raw:string,signature:string){const parts=signature.split(",").map(x=>x.trim().split("="));const t=parts.find(x=>x[0]==="t")?.[1];if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return false;const k=await hkey(ENV("STRIPE_WEBHOOK_SECRET"));for(const a of parts.filter(x=>x[0]==="v1")){if(!/^[a-f0-9]{64}$/i.test(a[1]||""))continue;const bytes=new Uint8Array(a[1].match(/../g)!.map(s=>parseInt(s,16)));if(await crypto.subtle.verify("HMAC",k,bytes,enc.encode(t+"."+raw)))return true}return false}
async function dispatch(id:string){const job=await rpc("shop_claim_delivery",{p_order:id});if(!job)return;try{const token=await tokenFor(id);if(await sha(token)!==job.token_hash)throw Error("Access key mismatch");const r=await fetch("https://us2.make.com/api/v2/scenarios/7218707/run",{method:"POST",headers:{"Authorization":"Token "+ENV("MAKE_API_TOKEN"),"Content-Type":"application/json"},body:JSON.stringify({responsive:true,data:{order_id:id,checkout_email:job.email,access_token:token}}),signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error("Make request failed");const result=await r.json();const out=result.outputs||result.output;const msg=out?.message_id;if(!msg||Number(out?.status_code)<200||Number(out?.status_code)>=300)throw Error("Delivery not confirmed");await rpc("shop_finish_delivery",{p_order:id,p_message:String(msg)});}catch(e){await api("shop_delivery_jobs?order_id=eq."+param(id)+"&status=eq.processing","PATCH",{status:"failed"});throw e}}
Deno.serve(async(req:Request)=>{
  const route=new URL(req.url).pathname.split("/").filter(Boolean).at(-1);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  try{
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
      if(!["game-missing-christmas-star","game-great-christmas-game"].includes(gameSlug))return response({error:"Unknown game"},400);
      const path=gameSlug==="game-missing-christmas-star"?"games/missing-christmas-star/index.html":"games/navidad/index.html";
      await verifiedR2Object("pop-peel-games",path);
      const ticket=await issueAdminGamePreview(person.id,gameSlug);
      const url=new URL(req.url);url.pathname=url.pathname.replace(/\/game-preview$/,"/game-launch");url.search="";url.searchParams.set("ticket",ticket);
      return response({url:url.toString(),expires_in:1800,preview:true});
    }
    if(req.method==="GET"&&route==="game-prices"){
      const cfg=(await api("studio_settings?key=eq.pop_peel_games_catalog&select=value"))?.[0]?.value;
      const safe=Array.isArray(cfg?.products)?cfg.products.filter((p:any)=>p&&p.published===true&&p.sale_enabled===true&&p.access_mode==="protected"&&Number.isSafeInteger(p.price_cents)&&p.price_cents>=50&&typeof p.sku==="string"&&/^game-[a-z0-9][a-z0-9_-]{0,100}$/.test(p.sku)).map((p:any)=>({sku:p.sku,id:p.id,name_en:p.name_en,name_es:p.name_es,description_en:p.description_en,description_es:p.description_es,price_cents:p.price_cents,cover_url:project+"/functions/v1/pop-peel-commerce/game-cover?slug="+(p.id==="missing-christmas-star"?"game-missing-christmas-star":"game-great-christmas-game")+"&v=20261201-1"})):[];
      const ready=cfg?.access_ready===true&&cfg?.sales_locked===false&&cfg?.checkout_enabled===true&&safe.length>0&&await enabled();
      return response({currency:"usd",products:ready?safe:[],checkout_enabled:ready});
    }
    if(req.method==="GET"&&route==="planner-prices"){
      const cfg=(await api("studio_settings?key=eq.pop_peel_planner_commerce_draft&select=value"))?.[0]?.value;
      const ready=await rpc("shop_planner_delivery_ready",{});
      const prices:Record<string,number>={};const eds=["everyday","wellness","creative","money"];
      for(const ed of eds){const v=cfg?.products?.find((x:any)=>x.id===ed);for(const [fmt,field] of [["pdf","pdf_cents"],["full","full_cents"]]){const n=v?.[field];if(!Number.isSafeInteger(n)||n<50||n>999999)return response({error:"Planner prices unavailable"},503);prices[ed+"-"+fmt]=n}}
      if(!Number.isSafeInteger(cfg?.bundle_cents)||cfg.bundle_cents<50||cfg.bundle_cents>999999)return response({error:"Planner prices unavailable"},503);prices.collection=cfg.bundle_cents;
      const gifts=ready&&Array.isArray(cfg.gifts)?cfg.gifts.filter((v:any)=>slug.test(v.pack_slug||"")&&eds.includes(v.planner_id)&&["pdf","full"].includes(v.format)).map((v:any)=>({pack_slug:v.pack_slug,planner_id:v.planner_id,format:v.format})):[];return response({currency:"usd",prices,gifts,checkout_enabled:ready===true&&await enabled()});
    }
    if(req.method==="GET"&&route==="card-prices"){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value"),v=rows?.[0]?.value;const prices:Record<string,number>={};for(const f of ["digital","print","animated"]){const n=v?.prices?.[f];if(!Number.isSafeInteger(n)||n<1||n>1000000)return response({error:"Card prices unavailable"},503);prices[f]=n;}const vintageReady=await rpc("shop_vintage_card_assets_ready",{});let new_cards_ready=[];try{const rows=await rpc("shop_card_club_new_ready",{});if(Array.isArray(rows))new_cards_ready=rows}catch{}return response({currency:"usd",prices,checkout_enabled:v.checkout_enabled===true&&await enabled(),vintage_ready:vintageReady===true,new_cards_ready});}
    if(req.method==="GET"&&route==="auto-gift-status"){try{const cfg=await api("shop_card_auto_gift_config?id=eq.true&select=enabled");return response({enabled:cfg?.[0]?.enabled===true,email:true,sms:false})}catch{return response({enabled:false,email:false,sms:false})}}
    if(req.method==="GET"&&route==="status"){const bridge=await bridgeConfig();return response({checkout_enabled:await enabled(),payment_mode:bridge?"live":paymentMode(),configuration_ready:!!bridge||secretsReady()})}
    if(req.method==="GET"&&route==="download")return await serveR2Download(req);
    if(req.method==="GET"&&route==="game-cover")return await serveGameCover(req);
    if(req.method==="GET"&&route==="game-launch")return await serveGameLaunch(req);
    if(req.method==="GET"&&route==="game-file")return await serveGameFile(req);
    if(req.method!=="POST")return response({error:"Method not allowed"},405);
    if(route==="checkout"){
      if(!await enabled())return response({error:"Checkout not available yet"},503);
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const raw=await req.text();if(raw.length>1000000)return response({error:"Invalid selection"},400);
      const d=JSON.parse(raw);if(d.return_key!==undefined&&!tokenPattern.test(d.return_key||""))return response({error:"Invalid return credential"},400);const returnHash=d.return_key?await sha(d.return_key):null;const bindReturn=async()=>returnHash?await rpc("pp_bind_checkout_return",{p_request:d.request_id,p_hash:returnHash})===true:false;const cards=d.cards===undefined?[]:d.cards;if(!Array.isArray(cards)||cards.length>100)return response({error:"Invalid cards"},400);if(cards.length){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value");if(rows?.[0]?.value?.checkout_enabled!==true)return response({error:"Card checkout is not available yet"},409);try{await rpc("shop_quote_cards",{p_cards:cards})}catch{return response({error:"Invalid card selection"},409);}}const singles=d.singles,packs=d.packs,checkoutLang=d.locale==="es"?"es":d.locale==="en"?"en":"auto";
      if(!uuid.test(d.request_id||"")||!Array.isArray(singles)||!Array.isArray(packs)||![...singles,...packs].every(x=>typeof x==="string"&&slug.test(x)))return response({error:"Invalid selection"},400);
      const planners=d.planners??[];if(!Array.isArray(planners)||planners.length>9||!planners.every(x=>typeof x==="string"&&/^(collection|(everyday|wellness|creative|money)-(pdf|full))$/.test(x)))return response({error:"Invalid planners"},400);
      const games=d.games??[];if(!Array.isArray(games)||games.length>10||!games.every(x=>typeof x==="string"&&/^game-(missing-christmas-star|great-christmas-game)$/.test(x))||new Set(games).size!==games.length)return response({error:"Invalid games"},400);
      if((planners.length||games.length||d.expected_total!==undefined)&&(!Number.isSafeInteger(d.expected_total)||d.expected_total<50||d.expected_total>99999999))return response({error:"Invalid quote"},400);
      const selection:any={p_request:d.request_id,p_singles:singles,p_packs:packs,p_cards:cards};
      if(d.expected_total!==undefined){selection.p_planners=planners;selection.p_expected_total=d.expected_total}
      if(games.length)selection.p_games=games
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
      const bridge=await bridgeConfig();if(bridge){const r=await fetch(bridge.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:checkoutLang==="es"?"checkout_es":checkoutLang==="en"?"checkout_en":"checkout",selection_json:JSON.stringify(selection)}),signal:AbortSignal.timeout(30000)});if(!r.ok)return response({error:"Checkout unavailable"},503);const b=await r.json();if(typeof b.url!=="string"||!/^https:\/\/checkout\.stripe\.com\//.test(b.url))return response({error:"Selection or pricing not available"},409);let return_ready=false;try{return_ready=await bindReturn()}catch{}return response({url:b.url,return_ready})}
      let order;try{order=await rpc("shop_prepare_mixed_checkout",selection)}catch{return response({error:"Selection or pricing not available. Review your pack."},409)}
      const form=new URLSearchParams({mode:"payment",success_url:origin+"/pop-and-peel/thank-you/"+(checkoutLang==="auto"?"":"?lang="+checkoutLang),cancel_url:origin+"/#all",locale:checkoutLang==="es"?"es-419":checkoutLang,"branding_settings[display_name]":"Pop & Peel Studio","branding_settings[background_color]":"#FFF8EF","branding_settings[button_color]":"#79425C","branding_settings[border_style]":"rounded","branding_settings[logo][type]":"url","branding_settings[logo][url]":origin+"/pop-and-peel/assets/checkout-logo.png",client_reference_id:order.order_id,"metadata[store]":"pop-peel","metadata[order_id]":order.order_id,"payment_intent_data[metadata][store]":"pop-peel","payment_intent_data[metadata][order_id]":order.order_id,"adaptive_pricing[enabled]":"false"});
      order.lines.forEach((line:any,i:number)=>{const k="line_items["+i+"]";form.set(k+"[quantity]","1");form.set(k+"[price_data][currency]","usd");form.set(k+"[price_data][unit_amount]",String(line.amount));form.set(k+"[price_data][product_data][name]",line.name)});
      const session=await stripe("checkout/sessions","POST",form,"pop-peel-"+order.order_id);
      if(!session.id||!session.url||!/^https:\/\/checkout\.stripe\.com\//.test(session.url))throw Error("Invalid checkout response");
      await api("shop_checkout_attempts?order_id=eq."+param(order.order_id),"PATCH",{stripe_session_id:session.id});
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
      const purchasedGames=await api("shop_order_games?order_id=eq."+param(id)+"&select=game_slug,game_title");const gameSummary=(purchasedGames||[]).map((g:any)=>g.game_title||g.game_slug).join(", ");await notifyAdmin("purchase:"+id,"purchase",session.customer_details?.email||session.customer_email||null,gameSummary?"A customer completed a paid order including: "+gameSummary+".":"A customer completed a paid order.",Number.isSafeInteger(session.amount_total)?session.amount_total:null,session.currency||"USD",{order_id:id,payment_intent:session.payment_intent||null,games:(purchasedGames||[]).map((g:any)=>g.game_slug)});
      // A failed Make call remains recorded and Stripe will retry this signed event.
      if(!ENV("MAKE_API_TOKEN"))return response({error:"Delivery not configured"},503);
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
      const d=JSON.parse(raw);if(typeof d.token!=="string"||!tokenPattern.test(d.token))return response({error:"Invalid access"},404);
      const rows=await api("shop_checkout_attempts?access_token_hash=eq."+await sha(d.token)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id");
      const id=rows?.[0]?.order_id;if(!id)return response({error:"Invalid access"},404);
      const paid=await api("orders?id=eq."+param(id)+"&status=in.(paid,fulfilled)&select=id");if(!paid?.length)return response({error:"Invalid access"},404);
      const assets=await api("shop_order_assets?order_id=eq."+param(id)+"&select=public_id,title,storage_path&order=title.asc");
      const ent=await api("shop_order_planners?order_id=eq."+param(id)+"&select=edition,format,is_gift");
      const editions:Record<string,string>={everyday:"My Everyday Planner",wellness:"The Wellness Club",creative:"The Creative Planner",money:"Money & Goals"};
      if(d.planner_file!==undefined){
        if(typeof d.planner_file!=="string")return response({error:"Not purchased"},404);
        const m=d.planner_file.match(/^(everyday|wellness|creative|money)_(planner|stickers)_(en|es)\.(pdf|png)$/);
        if(!m||((m[2]==="planner")!==(m[4]==="pdf"))||!ent.some((x:any)=>x.edition===m[1]&&(m[2]==="planner"||x.format==="full")))return response({error:"Not purchased"},404);
        const objectPath=(m[2]==="planner"?"v2/":"v1/")+d.planner_file;const inventory=await api("pop_peel_r2_objects?bucket_id=eq.pop-peel-planner-delivery&status=eq.verified&object_path=eq."+param(objectPath)+"&select=r2_key");const item=inventory?.find((x:any)=>typeof x.r2_key==="string"&&x.r2_key==="planner-delivery/"+objectPath);if(!item)return response({error:"Planner download unavailable"},503);return response({url:await issueR2Download(req,"pop-peel-planner-delivery",item.r2_key,d.planner_file)});
      }
      if(d.card_key!==undefined){if(typeof d.card_key!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(d.card_key))return response({error:"Card unavailable"},404);const rows=await api("shop_order_cards?order_id=eq."+param(id)+"&card_key=eq."+param(d.card_key)+"&select=card_key,extras_ref,design_id,format,language,background_id,recipient,sender,message,share_id"),a=rows?.[0];if(!a)return response({error:"Card not purchased"},404);return response({card:{key:a.card_key,id:a.design_id,format:a.format,lang:a.language,bg:a.background_id,to:a.recipient,from:a.sender,message:a.message,...(a.design_id==="vintage-new-personal-cover"?{}:await paidArtwork(a.design_id,a.language)),...await paidExtras(a.extras_ref,a.card_key,a.design_id==="vintage-new-personal-cover"),...(a.format==="animated"?{share_id:a.share_id}:{})}});}
      if(!d.sticker_id){const [cards,bonus,games]=await Promise.all([api("shop_order_cards?order_id=eq."+param(id)+"&select=card_key,design_id,format,language,recipient&order=created_at.asc"),rpc("pp_assign_purchase_bonus",{p_order:id}),api("shop_order_games?order_id=eq."+param(id)+"&select=game_slug,game_title&order=created_at.asc")]);const gameItems=(games||[]).filter((g:any)=>["game-missing-christmas-star","game-great-christmas-game"].includes(g.game_slug)).map((g:any)=>({slug:g.game_slug,title:g.game_title,launch_url:issueGameTicket(req,id,g.game_slug).then((ticket:string)=>"https://"+new URL(req.url).host+"/functions/v1/pop-peel-commerce/game-launch?ticket="+encodeURIComponent(ticket))}));const resolvedGames=await Promise.all(gameItems.map(async(g:any)=>({...g,launch_url:await g.launch_url})));return response({stickers:assets.map((a:any)=>({id:a.public_id,title:a.title})),cards:cards.map((a:any)=>({key:a.card_key,id:a.design_id,format:a.format,lang:a.language,to:a.recipient})),planners:ent.map((v:any)=>({edition:v.edition,title:editions[v.edition],format:v.format,is_gift:v.is_gift})),games:resolvedGames,bonus:bonus?{resource_key:bonus.resource_key,title:bonus.title,delivery_url:bonus.delivery_url}:null});}
      const asset=assets.find((a:any)=>a.public_id===d.sticker_id);if(!asset)return response({error:"Sticker not purchased"},404);
      const objectKey="originals/"+asset.storage_path;
      await verifiedR2Object("pop-peel-originals",objectKey);
      return response({url:await issueR2Download(req,"pop-peel-originals",objectKey,asset.public_id+".png")});
    }
    if(route==="retry-delivery"){
      const secret=ENV("POP_PEEL_RETRY_SECRET");if(secret.length<32||req.headers.get("Authorization")!=="Bearer "+secret)return response({error:"Unauthorized"},401);
      const d=await req.json();if(!uuid.test(d.order_id||""))return response({error:"Invalid order"},400);await dispatch(d.order_id);return response({ok:true});
    }
    return response({error:"Not found"},404);
  }catch(e){console.error("Pop Peel commerce request failed",route,e instanceof Error?e.message:"unknown");return response({error:"Unable to complete request"},500)}
});
