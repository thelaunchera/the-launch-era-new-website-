import {applyPurchaseVisuals} from "./email-visuals.mjs";
import {giftReady,sendCardGift} from "./card-gift-delivery.mjs";
import {handleCardDecorVersionSeed} from "./private-card-decor-seed.mjs";
import {stageCardPersonalization} from "./private-card-stage.mjs";
import {isPeelDesign} from "./private-card-peel.mjs";
import {cardStageRate} from "./private-card-stage-rate.mjs";
import {isCardTestAttempt,cardTestQuote,cardTestRedeem} from "./private-card-test-checkout.mjs";
import {isPlannerTestAttempt,plannerTestQuote,plannerTestRedeem} from "./private-planner-test-checkout.mjs";
import {readCardPersonalization} from "./private-card-personalization.mjs";
// Pop & Peel commercial routes mounted on the existing pop-peel-downloads Worker.
// All LIVE mutation and delivery paths are disabled unless the complete release gate is configured.
import { cardArtwork } from "../../supabase/functions/pop-peel-card-gift/card-art.mjs";
import { createPopPeelNeonQuery } from "./neon.mjs";
import { createCheckoutHandler } from "../pop-peel-commerce-staging/checkout-handler.mjs";
import { createNeonAdapter } from "../pop-peel-commerce-staging/neon-adapter.mjs";
import { publicCardClubCatalog, publicCardClubPreview } from "./card-club-public.mjs";
import { createStripeWebhook } from "../pop-peel-commerce-staging/stripe-webhook.mjs";

const ORIGINS = new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const PUBLIC_TABLES = new Set(["shop_catalog","shop_size_prices","shop_categories","shop_packs","shop_pack_members"]);
const HEADERS = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Vary":"Origin"};
const json=(payload,status=200,headers={})=>Response.json(payload,{status,headers:{...HEADERS,...headers}});
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const assetPattern=/^[a-z0-9][a-z0-9_-]{0,159}$/;
function cors(request){
  const origin=request.headers.get("Origin");
  const h={...HEADERS};
  if(ORIGINS.has(origin)){
    h["Access-Control-Allow-Origin"]=origin;
    h["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"]="Content-Type, Authorization";
    h["Access-Control-Expose-Headers"]="Content-Disposition, Content-Length, Content-Type";
  }
  return h;
}
function isProduction(env){return env?.PP_NEON_TARGET==="production";}
function catalogReady(env){return isProduction(env)&&env?.PP_PUBLIC_CATALOG_ENABLED==="true"&&!!env?.PP_NEON_DATABASE_URL;}
export function liveCheckoutReady(env){
  return catalogReady(env) && env?.PP_COMMERCE_MODE==="LIVE" &&
    env?.PP_LIVE_CHECKOUT_ENABLED==="true" && env?.PP_LIVE_WEBHOOK_ENABLED==="true" &&
    env?.PP_DELIVERY_R2_READY==="true" &&
    env?.PP_LIVE_ORIGIN==="https://thelaunchera.com" &&
    /^sk_live_/.test(env?.STRIPE_LIVE_SECRET_KEY||"") &&
    /^whsec_/.test(env?.STRIPE_WEBHOOK_SECRET||"") &&
    /^re_/.test(env?.RESEND_API_KEY||"") &&
    typeof env?.DOWNLOAD_SIGNING_SECRET==="string" &&
    env.DOWNLOAD_SIGNING_SECRET.length>=32 && !!env?.ASSETS;
}
// Never charge for cards, planners or games before their private library and entitlement migration is complete.
function mixedDeliveryReady(env){return env?.PP_DELIVERY_MIXED_READY==="true";}
// A personal cover must use the same private stage, quote, historical delivery and verified reader as ordinary cards.
export function cardPurchaseCapabilities(env,prices){
  const checkout_enabled=liveCheckoutReady(env)&&mixedDeliveryReady(env)&&prices?.checkout_enabled===true&&env.PP_CARD_HISTORICAL_DELIVERY_ENABLED==="true";
  const custom_cover_ready=checkout_enabled&&env.PP_CARD_STAGE_ENABLED==="true"&&env.PP_CARD_PERSONALIZATION_ENABLED==="true",peel=prices?.prices?.peel;
  // The peel card stays off sale until the owner saves its own price.
  return {checkout_enabled,custom_cover_ready,peel_ready:custom_cover_ready&&Number.isSafeInteger(peel)&&peel>0&&peel<=1000000};
}
function freeCheckoutReady(env){return liveCheckoutReady(env)&&env?.PP_FREE_CHECKOUT_ENABLED==="true";}
function cardTestReady(env){return freeCheckoutReady(env)&&mixedDeliveryReady(env)&&env.PP_CARD_TEST_CHECKOUT_ENABLED==="true"&&env.PP_CARD_STAGE_ENABLED==="true"&&env.PP_CARD_PERSONALIZATION_ENABLED==="true"&&env.PP_CARD_HISTORICAL_DELIVERY_ENABLED==="true";}
function plannerTestReady(env){return freeCheckoutReady(env)&&mixedDeliveryReady(env)&&env.PP_PLANNER_TEST_CHECKOUT_ENABLED==="true";}
function validatedQuery(env){
  if(!isProduction(env))throw Error("Cross-environment commerce disabled");
  return createPopPeelNeonQuery(env);
}
function parseRow(row,key){
  const value=row?.[key];
  return typeof value==="string"?JSON.parse(value):value;
}
async function resendPaidOrder(env,{order_id,to,locale,html}){
  if(!liveCheckoutReady(env)||!/^[0-9a-f-]{36}$/i.test(order_id||"")||
    typeof to!=="string"||to.length>254||!/^\S+@\S+\.\S+$/.test(to)||
    typeof html!=="string"||!html||html.length>150000)throw Error("Unsafe delivery");
  // Neon supplies the verified order envelope for the versioned Everyday welcome.
  // Preserve the existing idempotency key, recipient and all other order behavior.
  let text;
  if(html.startsWith("{")){let doc;try{doc=JSON.parse(html)}catch{}
   if(typeof doc?.html==="string"&&doc.html.includes('data-everyday-welcome="1"')){
    if(doc.from!=="Pop & Peel Studio <hello@thelaunchera.com>"||!Array.isArray(doc.to)||doc.to.length!==1||doc.to[0]!==to||typeof doc.text!=="string"||doc.html.length>150000)throw Error("Unsafe welcome delivery");
    html=doc.html;text=doc.text;
   }
  }
  html=await applyPurchaseVisuals(html,locale,validatedQuery(env));
  const result=await fetch(new Request("https://api.resend.com/emails",{
    method:"POST",
    headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pop-peel-purchase/"+order_id},
    body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",
      to:[to],subject:locale==="es"?"Tu pedido de Pop & Peel está listo":"Your Pop & Peel order is ready",html,...(text?{text}:{})}),
    redirect:"manual"
  }));
  if(!result.ok)throw Error("Resend unavailable");
  const receipt=await result.json();
  if(!/^[A-Za-z0-9_-]{8,128}$/.test(receipt?.id||""))throw Error("Invalid delivery receipt");
  return receipt.id;
}
async function resendFreeOrder(env,order){
  const doc=JSON.parse(order.email_payload||"null");
  if(!freeCheckoutReady(env)||!doc||doc.from!=="Pop & Peel Studio <hello@thelaunchera.com>"||
    !Array.isArray(doc.to)||doc.to.length!==1||doc.to[0]!==order.email||
    typeof doc.html!=="string"||!doc.html.startsWith("<!doctype html>")||
    doc.html.length>150000||typeof doc.subject!=="string"||doc.subject.length>160)throw Error("Unsafe free delivery");
  doc.html=await applyPurchaseVisuals(doc.html,order.locale,validatedQuery(env));
  const response=await fetch(new Request("https://api.resend.com/emails",{
    method:"POST",redirect:"manual",headers:{
      "Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json",
      "Idempotency-Key":"pop-peel-free/"+order.order_id
    },body:JSON.stringify({from:doc.from,to:doc.to,subject:doc.subject,html:doc.html,text:doc.text,reply_to:"hello@thelaunchera.com"})
  }));
  if(!response.ok)throw Error("Free delivery provider unavailable");
  const receipt=await response.json();
  if(!/^[A-Za-z0-9_-]{8,128}$/.test(receipt?.id||""))throw Error("Invalid free delivery receipt");
  return receipt.id;
}
export async function handlePopPeelLiveWebhook(request,env){
  if(!liveCheckoutReady(env))return json({error:"live_webhook_unavailable"},503);
  if(request.method!=="POST")return json({error:"method_not_allowed"},405);
  try{
    const adapter=createNeonAdapter(validatedQuery(env));
    return createStripeWebhook({live:true,secret:env.STRIPE_WEBHOOK_SECRET,
      confirm:adapter.confirm,finish:adapter.finish,
      sendEmail:payload=>resendPaidOrder(env,payload)})(request);
  }catch{return json({error:"live_webhook_unavailable"},503);}
}
async function paidLibrary(request,env,adapter,headers,url){
  if(!liveCheckoutReady(env))return json({error:"delivery_unavailable"},503,headers);
  const token=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
  if(!tokenPattern.test(token))return json({error:"authorization_required"},401,headers);
  if(url.pathname==="/commerce/library"){
    const reply=await adapter.privateLibrary(token);
    if(!reply||!Array.isArray(reply.stickers))return json({error:"authorization_required"},403,headers);
    return json(reply,200,headers);
  }
  const asset=url.searchParams.get("asset")||"";
  if(!assetPattern.test(asset))return json({error:"invalid_asset"},400,headers);
  const key=await adapter.authorizeAsset(token,asset);
  if(typeof key!=="string"||!(/^(?:originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}|originals\/recovered-lab\/[0-9a-f]{64})\.png$/.test(key))||key.includes(".."))
    return json({error:"not_found"},404,headers);
  const object=await env.ASSETS.get(key);
  if(!object)return json({error:"not_found"},404,headers);
  const name=(key.split("/").pop()||"sticker.png").replace(/[^a-zA-Z0-9._-]/g,"_");
  const h=new Headers(headers);h.set("Content-Type","image/png");h.set("Content-Disposition",'attachment; filename="'+name+'"');
  h.set("Content-Length",String(object.size));
  return new Response(object.body,{status:200,headers:h});
}
// Isolated historical-card delivery; no checkout or sticker entitlement changes.
export async function historicalCardAsset(request,env,query,headers,url){
  if(!liveCheckoutReady(env)||env.PP_CARD_HISTORICAL_DELIVERY_ENABLED!=="true")return json({error:"delivery_unavailable"},503,headers);
  const token=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
  if(!tokenPattern.test(token))return json({error:"authorization_required"},401,headers);
  const card=url.searchParams.get("card_key");
  if(!card||card.length>200||url.searchParams.getAll("card_key").length!==1)return json({error:"invalid_card"},400,headers);
  const result=await query("select public.pp_card_order_artwork_resolve($1::text,$2::text) as asset",[token,card]);
  return verifiedHistoricalCard(result,env,headers);
}
export async function sharedHistoricalCardAsset(request,env,query,headers){
  if(!liveCheckoutReady(env)||env.PP_CARD_HISTORICAL_DELIVERY_ENABLED!=="true")return json({error:"delivery_unavailable"},503,headers);
  const share=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(share))return json({error:"authorization_required"},401,headers);
  const result=await query("select public.pp_card_share_artwork_resolve($1::uuid) as asset",[share]);
  return verifiedHistoricalCard(result,env,headers);
}
async function verifiedHistoricalCard(result,env,headers){
  const v=parseRow(result.rows?.[0],"asset");
  if(result.rows?.length!==1||!v||!["en","es"].includes(v.language)||!Number.isSafeInteger(v.version_no)||v.version_no<1||!["image/png","image/jpeg"].includes(v.mime_type)||!/^[a-f0-9]{64}$/.test(v.sha256||"")||!Number.isSafeInteger(Number(v.size_bytes))||Number(v.size_bytes)<10000||Number(v.size_bytes)>20971520||typeof v.r2_key!=="string"||v.r2_key.includes("..")||!/^card-delivery\/vintage\/(en|es)\/[a-zA-Z0-9_./-]+\.(png|jpg)$/.test(v.r2_key)||!v.r2_key.startsWith("card-delivery/vintage/"+v.language+"/")||!v.r2_key.endsWith(v.mime_type==="image/png"?".png":".jpg"))return json({error:"not_found"},404,headers);
  const object=await env.ASSETS.get(v.r2_key);
  if(!object||object.size!==Number(v.size_bytes)||object.httpMetadata?.contentType!==v.mime_type){await object?.body?.cancel();return json({error:"not_found"},404,headers);}
  const bytes=await object.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(bytes.byteLength!==Number(v.size_bytes)||digest!==v.sha256)return json({error:"not_found"},404,headers);
  const h=new Headers(headers);h.set("Content-Type",v.mime_type);h.set("Content-Disposition",'attachment; filename="card-original.'+(v.mime_type==="image/png"?"png":"jpg")+'"');h.set("Content-Length",String(bytes.byteLength));
  return new Response(bytes,{status:200,headers:h});
}

export async function cardDelivery(request,env,query,headers,url){
  if(!liveCheckoutReady(env)||env.PP_CARD_HISTORICAL_DELIVERY_ENABLED!=="true")
    return json({error:"delivery_unavailable"},503,headers);
  const bearer=request.headers.get("Authorization")?.replace(/^Bearer /,"")||"";
  const keys=url.searchParams.getAll("card_key"),key=keys[0];
  const buyer=keys.length===1&&key.length>0&&key.length<=200&&tokenPattern.test(bearer);
  const recipient=keys.length===0&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(bearer);
  if([...url.searchParams.keys()].some(k=>k!=="card_key"))return json({error:"invalid_request"},400,headers);
  if(!buyer&&!recipient)return json({error:"authorization_required"},401,headers);
  const result=await query("select public.pp_card_delivery_read($1::uuid,$2::text,$3::text) as delivery",
    buyer?[null,bearer,key]:[bearer,null,null]);
  if(result.rows?.length!==1||!Object.hasOwn(result.rows[0],"delivery"))return json({error:"delivery_unavailable"},503,headers);
  // Only a verified NULL for a recipient UUID may be a pre-migration share.
  if(result.rows[0].delivery===null)return json({error:recipient?"legacy_required":"not_found"},404,headers);
  const delivery=parseRow(result.rows[0],"delivery");
  if(!delivery||typeof delivery!=="object"||Array.isArray(delivery))return json({error:"delivery_unavailable"},503,headers);
  if(delivery.unavailable)return json({error:"card_unavailable"},403,headers);
  const card=delivery.card;
  if(!card||typeof card.id!=="string")return json({error:"card_unavailable"},503,headers);
  let personalization={};
  if(delivery.has_extras){
    if(env.PP_CARD_PERSONALIZATION_ENABLED!=="true")return json({error:"card_customization_unavailable"},409,headers);
    try{
      personalization=await readCardPersonalization({env,query,params:buyer?[null,bearer,key]:[bearer,null,null],card});
    }catch{return json({error:"card_customization_unavailable"},409,headers);}
  }else if(card.id==="vintage-new-personal-cover"||isPeelDesign(card.id))return json({error:"card_customization_unavailable"},409,headers);
  const artwork=card.id.startsWith("vintage-")||isPeelDesign(card.id)?{}:cardArtwork(card.id,card.lang);
  return json({card:{...card,...artwork,...personalization},...(buyer?{share_id:delivery.share_id}:{})},200,headers);
}

// Return null for unrelated R2 paths. No path reaches this router in Preview mode.
export async function handlePopPeelCommerce(request,env){
  const seed=await handleCardDecorVersionSeed(request,env);if(seed)return seed;
  const url=new URL(request.url),path=url.pathname;
  const isCatalog=path.startsWith("/commerce/catalog/");
  const isCommerce=isCatalog||new Set(["/commerce/status","/commerce/card-prices","/commerce/planner-prices",
    "/commerce/game-prices","/commerce/auto-gift-status","/commerce/discount-quote","/commerce/checkout","/commerce/free-checkout",
    "/commerce/library","/commerce/asset","/commerce/card-original","/commerce/shared-card-original","/commerce/card-delivery","/commerce/card-preview","/commerce/card-stage"]).has(path);
  if(!isCommerce)return null;
  const headers=cors(request);
  const origin=request.headers.get("Origin");
  if(!isProduction(env))return json({error:"commerce_not_available_in_preview"},503,headers);
  if(request.method==="OPTIONS"){
    const method=request.headers.get("Access-Control-Request-Method");
    if(!ORIGINS.has(origin)||!["GET","POST"].includes(method)||request.headers.get("Access-Control-Request-Headers")?.toLowerCase().split(",").some(v=>!["content-type","authorization"].includes(v.trim())))
      return json({error:"cors_denied"},403,headers);
    return new Response(null,{status:204,headers});
  }
  const post=path==="/commerce/checkout"||path==="/commerce/free-checkout"||path==="/commerce/discount-quote"||path==="/commerce/card-stage";
  if(request.method!==(post?"POST":"GET"))return json({error:"method_not_allowed"},405,headers);
  if(post&&!ORIGINS.has(origin))return json({error:"origin_denied"},403,headers);
  if(path==="/commerce/checkout"&&!liveCheckoutReady(env))return json({error:"checkout_unavailable"},503,headers);
  if(path==="/commerce/free-checkout"&&!freeCheckoutReady(env))return json({error:"free_checkout_unavailable"},503,headers);
  if((isCatalog||path.startsWith("/commerce/")&&!["/commerce/status"].includes(path))&&!catalogReady(env))
    return json({error:"commerce_unavailable"},503,headers);
  let phase="connection_configuration";
  try{
    const query=validatedQuery(env),adapter=createNeonAdapter(query);
    phase="database_operation";
    if(isCatalog){
      const table=path.slice("/commerce/catalog/".length);
      const limit=Number(url.searchParams.get("limit")||"500"),offset=Number(url.searchParams.get("offset")||"0");
      if(!PUBLIC_TABLES.has(table))return json({error:"not_found"},404,headers);
      if(!Number.isSafeInteger(limit)||limit<1||limit>500||!Number.isSafeInteger(offset)||offset<0||offset>100000)
        return json({error:"invalid_page"},400,headers);
      const page=await adapter.catalogPage(table,limit,offset);
      if(!Array.isArray(page))throw Error("Invalid catalog");
      return json(page,200,headers);
    }
    if(path==="/commerce/auto-gift-status"){const enabled=giftReady(env)&&liveCheckoutReady(env)&&(await query("select public.pp_card_gift_enabled() as enabled")).rows?.[0]?.enabled===true;return json({enabled,email:enabled,sms:false},200,headers);}
    if(path==="/commerce/card-stage"){
      if(env.PP_CARD_STAGE_ENABLED==="true"&&env.ASSETS&&origin==="https://thelaunchera.com"&&!url.search&&/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")||"")){
        const allowance=await cardStageRate(request,query);
        if(allowance==="limited")return json({error:"rate_limited"},429,{...headers,"Retry-After":"60"});
        if(allowance!=="allowed")return json({error:"private_storage_unavailable"},503,headers);
      }
      return await stageCardPersonalization(request,env,query);
    }
    if(path==="/commerce/card-preview")return await publicCardClubPreview(url,env,query,headers);
    if(path==="/commerce/card-delivery")return await cardDelivery(request,env,query,headers,url);
    if(path==="/commerce/shared-card-original")return await sharedHistoricalCardAsset(request,env,query,headers);
    if(path==="/commerce/card-original")return await historicalCardAsset(request,env,query,headers,url);
    if(path==="/commerce/library"||path==="/commerce/asset")
      return await paidLibrary(request,env,adapter,headers,url);
    if(path==="/commerce/free-checkout"){
      const raw=await request.text();
      if(raw.length>8192)return json({error:"request_too_large"},413,headers);
      let s;
      try{s=JSON.parse(raw);}catch{return json({error:"invalid_selection"},400,headers);}
      if(isPlannerTestAttempt(s?.promo_code)){
        if(!plannerTestReady(env))return json({error:"free_planner_unavailable"},503,headers);
        if(await cardStageRate(request,query)!=="allowed")return json({error:"rate_limited"},429,headers);
        const result=await plannerTestRedeem(s,{query,send:order=>resendFreeOrder(env,order),finish:adapter.finish});
        return json(result.body,result.status,headers);
      }
      if(isCardTestAttempt(s?.promo_code)){
        if(!cardTestReady(env))return json({error:"free_card_unavailable"},503,headers);
        const allowance=await cardStageRate(request,query);
        if(allowance!=="allowed")return json({error:allowance==="limited"?"rate_limited":"free_card_unavailable"},allowance==="limited"?429:503,headers);
        const result=await cardTestRedeem(s,{query,send:order=>resendFreeOrder(env,order),finish:adapter.finish,sendGift:gift=>sendCardGift(env,gift,{query})});
        return json(result.body,result.status,headers);
      }
      if(!s||typeof s!=="object"||Object.keys(s).some(k=>!["request_id","promo_code","singles","packs","expected_total","email","locale"].includes(k))||s.promo_code!=="BUILDTEST100"||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s.request_id||"")||
        !Array.isArray(s.singles)||s.singles.length<1||s.singles.length>10||
        s.singles.some(id=>typeof id!=="string"||!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(id))||
        !Array.isArray(s.packs)||s.packs.length!==0||
        ["cards","planners","games","auto_gifts"].some(k=>s[k]!==undefined&&(!Array.isArray(s[k])||s[k].length!==0))||
        s.wedding_bundle===true||
        !Number.isSafeInteger(s.expected_total)||s.expected_total<89||s.expected_total>100000||
        typeof s.email!=="string"||s.email.length>254||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)||!["en","es"].includes(s.locale))
        return json({error:"invalid_free_selection"},400,headers);
      if(env.PP_CHECKOUT_RATE_LIMIT &&
        !(await env.PP_CHECKOUT_RATE_LIMIT.limit({key:request.headers.get("CF-Connecting-IP")||"unknown"})).success)
        return json({error:"rate_limited"},429,headers);
      let order;
      try{order=await adapter.redeemFree(s);}
      catch{return json({error:"free_code_unavailable_or_quote_changed"},409,headers);}
      if(order?.status!=="ready"||!/^[A-Za-z0-9_-]{43}$/.test(order.token||""))
        return json({error:"free_checkout_unavailable"},503,headers);
      let emailSent=order.email_status==="sent";
      if(order.send===true){
        try{
          const message=await resendFreeOrder(env,order);
          if(!await adapter.finish({order_id:order.order_id,message_id:message}))
            throw Error("Free delivery receipt not committed");
          emailSent=true;
        }catch(error){
          console.error("pp_free_delivery_pending");
          try{await adapter.freeDeliveryFailed(order.order_id);}catch{}
        }
      }
      const locale=order.locale==="es"?"es":"en";
      return json({status:"ready",order_id:order.order_id,total_cents:0,
        email_sent:emailSent,email_status:emailSent?"sent":"pending",
        url:"https://thelaunchera.com/pop-and-peel/download/?lang="+locale+"#"+order.token},200,headers);
    }
    if(path==="/commerce/checkout"){
      let promoGuard;try{promoGuard=await request.clone().json();}catch{return json({error:"invalid_selection"},400,headers);}
      if(promoGuard?.wedding_bundle===true||(Array.isArray(promoGuard?.planners)&&promoGuard.planners.some(sku=>sku!=="everyday-full")))return json({error:"planner_unavailable"},409,headers);
      if(isPlannerTestAttempt(promoGuard?.promo_code))return json({error:"free_planner_checkout_required"},400,headers);
      if(isCardTestAttempt(promoGuard?.promo_code))return json({error:"free_card_checkout_required"},400,headers);
      if(!mixedDeliveryReady(env)){
        let requestSelection;
        try{requestSelection=await request.clone().json();}catch{return json({error:"invalid_selection"},400,headers);}
        if(!requestSelection || typeof requestSelection!=="object" ||
            String(requestSelection.promo_code||"").toUpperCase()==="BUILDTEST100" ||
            ["cards","planners","games","auto_gifts"].some(k=>Array.isArray(requestSelection[k])&&requestSelection[k].length>0) ||
            requestSelection.wedding_bundle===true)
          return json({error:"mixed_product_delivery_unavailable"},503,headers);
      }
      const checkout=createCheckoutHandler({query,env,
        authorize:async req=>ORIGINS.has(req.headers.get("Origin"))&&liveCheckoutReady(env),
        rateLimit:async req=>!env.PP_CHECKOUT_RATE_LIMIT||
          (await env.PP_CHECKOUT_RATE_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"})).success===true});
      const reply=await checkout(request);
      const h=new Headers(reply.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
      return new Response(reply.body,{status:reply.status,headers:h});
    }
    if(path==="/commerce/discount-quote"){
      if(!liveCheckoutReady(env))return json({error:"checkout_unavailable"},503,headers);
      const raw=await request.text();
      if(raw.length>8192)return json({error:"request_too_large"},413,headers);
      const selection=JSON.parse(raw);
      if(isPlannerTestAttempt(selection?.code)){
        if(!plannerTestReady(env))return json({valid:false},200,headers);
        if(await cardStageRate(request,query)!=="allowed")return json({valid:false},200,headers);
        return json(await plannerTestQuote(selection,query),200,headers);
      }
      if(isCardTestAttempt(selection?.code)){
        if(!cardTestReady(env))return json({valid:false},200,headers);
        const allowance=await cardStageRate(request,query);
        if(allowance!=="allowed")return json({valid:false},allowance==="limited"?429:503,headers);
        return json(await cardTestQuote(selection,query),200,headers);
      }
      if(!Array.isArray(selection.singles)||!Array.isArray(selection.packs))
        return json({error:"invalid_selection"},400,headers);
      const quote=await adapter.quotePromotion(selection);
      return json(quote||{valid:false},200,headers);
    }
    const snapshot=await adapter.catalog();
    if(!snapshot||typeof snapshot!=="object")throw Error("Invalid commerce snapshot");
    if(path==="/commerce/status")return json({...(snapshot.status||{}),
      checkout_enabled:liveCheckoutReady(env)&&snapshot.status?.checkout_enabled===true,
      free_checkout_enabled:freeCheckoutReady(env)&&snapshot.status?.checkout_enabled===true,
      free_planner_checkout_enabled:plannerTestReady(env)&&snapshot.status?.checkout_enabled===true,
      free_card_checkout_enabled:cardTestReady(env)&&snapshot.status?.checkout_enabled===true,
      catalog_enabled:catalogReady(env),card_historical_delivery_enabled:liveCheckoutReady(env)&&env.PP_CARD_HISTORICAL_DELIVERY_ENABLED==='true'},200,headers);
    const mapping={"/commerce/card-prices":"card_prices",
      "/commerce/planner-prices":"planner_prices","/commerce/game-prices":"game_prices"};
    const result=snapshot[mapping[path]];
    if(!result||typeof result!=="object")return json({error:"not_found"},404,headers);
    const isMixed=path==="/commerce/card-prices"||path==="/commerce/planner-prices"||path==="/commerce/game-prices";
    const cardMetadata=path==="/commerce/card-prices"?await publicCardClubCatalog(query):{};
    return json({...result,...cardMetadata,
      checkout_enabled:liveCheckoutReady(env)&&(!isMixed||mixedDeliveryReady(env))&&result.checkout_enabled===true&&(path!=="/commerce/card-prices"||env.PP_CARD_HISTORICAL_DELIVERY_ENABLED==="true"),
      ...(path==="/commerce/card-prices"?cardPurchaseCapabilities(env,result):{}),
      ...(path==="/commerce/planner-prices"&&!mixedDeliveryReady(env)?{wedding_bundle_enabled:false}:{})
    },200,headers);
  }catch(error){
    const code=error?.code;
    const diagnostic=phase==="connection_configuration"
      ? (!env.PP_NEON_DATABASE_URL?"missing_binding":(/^config_(target|binding|url|protocol|host|role|port|database|password_missing|tls|fragment)$/.test(error?.configCode||"")?error.configCode:"invalid_connection_configuration"))
      : code==="28P01"||code==="28000"?"database_authentication"
      : code==="42501"?"database_permission"
      : code==="42883"?"database_function_missing"
      : typeof code==="string"&&code.startsWith("08")?"database_connection"
      :"database_operation_failed";
    console.error("pp_commerce_diagnostic: "+diagnostic);
    return json({error:"commerce_backend_unavailable",diagnostic},503,headers);
  }
}
