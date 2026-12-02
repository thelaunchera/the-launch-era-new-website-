import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const PROJECT=Deno.env.get("SUPABASE_URL")??"",SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}){const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});const t=await r.text();if(!r.ok)throw new Error("DB "+r.status+" "+t.slice(0,250));return t?JSON.parse(t):null}
async function webhookSecret(){const r=await fetch(PROJECT+"/rest/v1/rpc/slg_app_billing_webhook_secret",{method:"POST",headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"},body:"{}"});if(!r.ok)throw new Error("Webhook secret unavailable");return await r.json()}
function equal(a:Uint8Array,b:Uint8Array){if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a[i]^b[i];return x===0}
async function verify(raw:string,header:string,secret:string){const parts=Object.fromEntries(header.split(",").map(x=>x.split("=",2)));const ts=parts.t;if(!ts||!parts.v1||Math.abs(Date.now()/1000-Number(ts))>300)return false;const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(ts+"."+raw)));const expected=[...sig].map(b=>b.toString(16).padStart(2,"0")).join("");return equal(new TextEncoder().encode(expected),new TextEncoder().encode(parts.v1))}
function iso(sec:any){return Number.isFinite(Number(sec))&&Number(sec)>0?new Date(Number(sec)*1000).toISOString():null}
async function entitlement(userId:string,appId:string,payload:any){await db("slg_app_entitlements?on_conflict=user_id,app_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:userId,app_id:appId,...payload,updated_at:new Date().toISOString()})})}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const raw=await req.text(),sig=req.headers.get("stripe-signature")??"",secret=await webhookSecret();
  if(typeof secret!=="string"||!secret.startsWith("whsec_")||!await verify(raw,sig,secret))return json({error:"Invalid Stripe signature"},400);
  const event=JSON.parse(raw),obj=event.data?.object??{},type=String(event.type??"");
  const claimed=await db("slg_app_billing_events?on_conflict=stripe_event_id",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({stripe_event_id:event.id,event_type:type,app_id:obj.metadata?.app_id??obj.subscription_details?.metadata?.app_id??null})});
  if(!Array.isArray(claimed)||!claimed.length)return json({received:true,duplicate:true});
  try {
  if(type==="checkout.session.completed"||type==="checkout.session.async_payment_succeeded"){
   const appId=String(obj.metadata?.app_id??""),userId=String(obj.metadata?.user_id??obj.client_reference_id??"");
   if(appId&&userId&&(obj.payment_status==="paid"||obj.payment_status==="no_payment_required")){
    const sub=typeof obj.subscription==="string"?obj.subscription:obj.subscription?.id??null;
    await entitlement(userId,appId,{status:"active",stripe_customer_id:typeof obj.customer==="string"?obj.customer:obj.customer?.id??null,stripe_subscription_id:sub,stripe_checkout_session_id:obj.id,stripe_payment_intent_id:typeof obj.payment_intent==="string"?obj.payment_intent:null,stripe_price_id:obj.metadata?.price_id??null,access_granted_at:new Date().toISOString()});
   }
  } else if(type.startsWith("customer.subscription.")){
   const appId=String(obj.metadata?.app_id??""),userId=String(obj.metadata?.user_id??"");
   if(appId&&userId){const rawStatus=String(obj.status??"inactive");const status=type==="customer.subscription.deleted"?"canceled":(["active","trialing","past_due","canceled","expired","inactive"].includes(rawStatus)?rawStatus:(rawStatus==="unpaid"?"past_due":rawStatus==="incomplete_expired"?"expired":"inactive"));await entitlement(userId,appId,{status,stripe_customer_id:typeof obj.customer==="string"?obj.customer:null,stripe_subscription_id:obj.id,stripe_price_id:obj.items?.data?.[0]?.price?.id??null,current_period_end:iso(obj.current_period_end),access_granted_at:["active","trialing"].includes(status)?new Date().toISOString():null});}
  } else if(type==="invoice.paid"||type==="invoice.payment_failed"){
   const meta=obj.parent?.subscription_details?.metadata??obj.subscription_details?.metadata??obj.lines?.data?.[0]?.metadata??{};
   const appId=String(meta.app_id??""),userId=String(meta.user_id??"");
   if(appId&&userId){await entitlement(userId,appId,{status:type==="invoice.paid"?"active":"past_due",stripe_customer_id:typeof obj.customer==="string"?obj.customer:null,stripe_subscription_id:typeof obj.subscription==="string"?obj.subscription:obj.parent?.subscription_details?.subscription??null,current_period_end:iso(obj.period_end),access_granted_at:type==="invoice.paid"?new Date().toISOString():null});}
  } else if(type==="charge.refunded"&&obj.refunded===true){
   const pi=typeof obj.payment_intent==="string"?obj.payment_intent:null;
   if(pi){const rows=await db("slg_app_entitlements?select=user_id,app_id&stripe_payment_intent_id=eq."+encodeURIComponent(pi));for(const row of rows??[])await entitlement(row.user_id,row.app_id,{status:"expired",access_granted_at:null});}
  }
  return json({received:true});
  } catch(processingError) {
    await db("slg_app_billing_events?stripe_event_id=eq."+encodeURIComponent(String(event.id)),{method:"DELETE"});
    throw processingError;
  }
 }catch(e){console.error("SLG app billing webhook",e);return json({error:"Webhook processing failed"},500)}
});