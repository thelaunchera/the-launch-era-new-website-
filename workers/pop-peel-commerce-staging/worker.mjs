// Existing Cloudflare Worker: pop-peel-contingency. Deployed mode defaults to OFF.
import {createCheckoutHandler} from "./checkout-handler.mjs";
import {createNeonAdapter} from "./neon-adapter.mjs";
import {createStripeWebhook} from "./stripe-webhook.mjs";
const ALLOWED=new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const PROD_HOST="ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech";
const TEST_HOST="ep-mute-frost-bectwk9u.c-9.us-east-2.aws.neon.tech";
function cors(origin) {
 const headers=new Headers({"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"});
 if(ALLOWED.has(origin)){headers.set("Access-Control-Allow-Origin",origin);headers.set("Access-Control-Allow-Methods","POST, OPTIONS");headers.set("Access-Control-Allow-Headers","Content-Type");}
 return headers;
}
function databaseUrl(env){
 const raw=env.PP_NEON_DATABASE_URL||env.DATABASE_URL;
 if(!raw)throw Error("Neon not configured");
 const u=new URL(raw);
 const live=env.PP_COMMERCE_MODE==="LIVE";
 const test=env.PP_COMMERCE_MODE==="TEST";
 if(!live&&!test)throw Error("Checkout disabled");
 const host=live?PROD_HOST:TEST_HOST;
 if(u.protocol!=="postgresql:"&&u.protocol!=="postgres:")throw Error("Invalid DB protocol");
 if(u.username!=="pp_worker"||u.hostname!==host&&u.hostname!==host.replace(".c-", "-pooler.c-")
 ||u.pathname!=="/neondb"||!["require","verify-full"].includes(u.searchParams.get("sslmode"))
 ||(live?env.PP_NEON_TARGET!=="production":env.PP_DATABASE_IS_STAGING!=="true"))throw Error("Wrong Pop & Peel database role/target");
 return {raw,hostname:u.hostname};
}
function createQuery(env,neonFetch=fetch){
 const config=databaseUrl(env);
 const rawQuery=async(sql,params=[])=>{
  const res=await neonFetch("https://"+config.hostname+"/sql",{method:"POST",headers:{"Content-Type":"application/json","Neon-Connection-String":config.raw,"Neon-Array-Mode":"false","Neon-Raw-Text-Output":"false"},body:JSON.stringify({query:sql,params}),signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error("Neon query unavailable");
  const body=await res.json();
  if(!Array.isArray(body.rows))throw Error("Unexpected database response");
  return body;
 };
 return async(sql,params)=>{
  const role=await rawQuery("select current_user as role_name, current_database() as database_name");
  if(role.rows[0]?.role_name!=="pp_worker"||role.rows[0]?.database_name!=="neondb")throw Error("Unverified database identity");
  return rawQuery(sql,params);
 };
}
async function sendResend(env,{order_id,to,locale,html},resendFetch=fetch){
 if(!env.RESEND_API_KEY||!/^re_/.test(env.RESEND_API_KEY)||typeof html!=="string")throw Error("Resend unavailable");
 const resp=await resendFetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"pop-peel-purchase/"+order_id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],subject:locale==="es"?"Tu pedido de Pop & Peel está listo":"Your Pop & Peel order is ready",html}),signal:AbortSignal.timeout(8500)});
 if(!resp.ok)throw Error("Resend failed");
 const payload=await resp.json();
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(payload.id||""))throw Error("Invalid Resend receipt");
 return payload.id;
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),origin=request.headers.get("Origin");
  const headers=cors(origin);
  if(url.pathname==="/health"&&request.method==="GET")return Response.json({service:"pop-peel-commerce",status:"online"},{headers});
  if(url.pathname.startsWith("/catalog/")){
    if(request.method!=="GET")return Response.json({error:"Method not allowed"},{status:405,headers});
    const table=url.pathname.slice("/catalog/".length);
    if(!["shop_catalog","shop_size_prices","shop_categories","shop_packs","shop_pack_members"].includes(table))return Response.json({error:"Not found"},{status:404,headers});
    const limit=Number(url.searchParams.get("limit")||500),offset=Number(url.searchParams.get("offset")||0);
    if(!Number.isSafeInteger(limit)||limit<1||limit>500||!Number.isSafeInteger(offset)||offset<0||offset>100000)return Response.json({error:"Invalid page"},{status:400,headers});
    try{
      const page=await createNeonAdapter(createQuery(env)).catalogPage(table,limit,offset);
      return Response.json(Array.isArray(page)?page:[],{headers});
    }catch{return Response.json({error:"Catalog unavailable"},{status:503,headers});}
  }
  const enabled=env.PP_COMMERCE_MODE==="LIVE"&&env.PP_NEON_TARGET==="production"&&env.PP_LIVE_CHECKOUT_ENABLED==="true"&&env.PP_LIVE_WEBHOOK_ENABLED==="true"&&/^sk_live_/.test(env.STRIPE_LIVE_SECRET_KEY||"")&&/^whsec_/.test(env.STRIPE_WEBHOOK_SECRET||"")&&/^re_/.test(env.RESEND_API_KEY||"");
  const priceRoutes={"/status":"status","/card-prices":"card_prices","/planner-prices":"planner_prices","/game-prices":"game_prices"};
  if(Object.hasOwn(priceRoutes,url.pathname)){
   if(request.method!=="GET")return Response.json({error:"Method not allowed"},{status:405,headers});
   try{
    const data=await createNeonAdapter(createQuery(env)).catalog();
    const result=data?.[priceRoutes[url.pathname]];
    if(!result||typeof result!=="object")throw Error("Missing commerce settings");
    return Response.json({...result,checkout_enabled:enabled&&result.checkout_enabled===true},{headers});
   }catch{return Response.json({error:"Prices unavailable"},{status:503,headers});}
  }
  if(url.pathname==="/discount-quote"){
   if(request.method==="OPTIONS"){
    if(!ALLOWED.has(origin)||request.headers.get("Access-Control-Request-Method")!=="POST")return Response.json({error:"CORS denied"},{status:403,headers});
    return new Response(null,{status:204,headers});
   }
   if(request.method!=="POST"||!ALLOWED.has(origin))return Response.json({error:"Not allowed"},{status:403,headers});
   if(!enabled)return Response.json({error:"Checkout unavailable"},{status:503,headers});
   try{
    const raw=await request.text();
    if(raw.length>8192)return Response.json({error:"Too large"},{status:413,headers});
    const data=JSON.parse(raw);
    if(!Array.isArray(data.singles)||!Array.isArray(data.packs))throw Error("Invalid selection");
    const quote=await createNeonAdapter(createQuery(env)).quotePromotion(data);
    return Response.json(quote||{valid:false},{headers});
   }catch{return Response.json({valid:false,message:"Promotion unavailable"},{status:409,headers});}
  }
  if(url.pathname==="/checkout"&&request.method==="OPTIONS"){
   if(!ALLOWED.has(origin)||request.headers.get("Access-Control-Request-Method")!=="POST")return Response.json({error:"CORS denied"},{status:403,headers});
   return new Response(null,{status:204,headers});
  }
  if(url.pathname==="/checkout"){
   if(!ALLOWED.has(origin))return Response.json({error:"Origin denied"},{status:403,headers});
   try{
    const query=createQuery(env);
    const handler=createCheckoutHandler({query,env,authorize:async()=>true,rateLimit:async r=>{
      if(!env.PP_CHECKOUT_RATE_LIMIT)return true; // optional Cloudflare native rate limiter
      const key=r.headers.get("CF-Connecting-IP")||"unknown";
      return (await env.PP_CHECKOUT_RATE_LIMIT.limit({key})).success===true;
    }});
    const res=await handler(request);
    const h=new Headers(res.headers);
    for(const [k,v] of headers)h.set(k,v);
    return new Response(res.body,{status:res.status,headers:h});
   }catch{return Response.json({error:"Checkout unavailable"},{status:503,headers});}
  }
  if(url.pathname==="/stripe/webhook"){
   const test=env.PP_COMMERCE_MODE==="TEST"&&env.PP_DATABASE_IS_STAGING==="true"&&env.PP_STAGING_WEBHOOK==="true";
   const live=env.PP_COMMERCE_MODE==="LIVE"&&env.PP_NEON_TARGET==="production"&&env.PP_LIVE_WEBHOOK_ENABLED==="true"&&env.PP_LIVE_CHECKOUT_ENABLED==="true";
   if(!test&&!live)return Response.json({error:"Unavailable"},{status:503});
   const webhookSecret=test?env.STRIPE_TEST_WEBHOOK_SECRET:env.STRIPE_WEBHOOK_SECRET;
   if(!/^whsec_/.test(webhookSecret||""))return Response.json({error:"Webhook unavailable"},{status:503});
   try{
    const adapter=createNeonAdapter(createQuery(env));
    // TEST confirmation is database-only: no R2 access grant, Resend or delivery finalization.
    return createStripeWebhook({
     live,confirm:adapter.confirm,secret:webhookSecret,
     finish:live?adapter.finish:undefined,
     sendEmail:live?p=>sendResend(env,p):undefined
    })(request);
   }catch{return Response.json({error:"Webhook unavailable"},{status:503});}
  }
  return Response.json({error:"Not found"},{status:404,headers});
 }
};
export {databaseUrl,createQuery,sendResend};
