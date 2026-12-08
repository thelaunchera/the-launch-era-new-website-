import test from "node:test";
import assert from "node:assert/strict";
import { liveCheckoutReady, handlePopPeelCommerce, handlePopPeelLiveWebhook } from "./commerce-routes.mjs";
import worker from "./worker.mjs";
import {webcrypto} from "node:crypto";
import {createStripeWebhook} from "../pop-peel-commerce-staging/stripe-webhook.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;

const base={
  PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"postgresql://pp_worker:fixture@ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require",
  PP_PUBLIC_CATALOG_ENABLED:"true",PP_COMMERCE_MODE:"LIVE",
  PP_LIVE_CHECKOUT_ENABLED:"true",PP_LIVE_WEBHOOK_ENABLED:"true",PP_DELIVERY_R2_READY:"true",
  PP_LIVE_ORIGIN:"https://thelaunchera.com",
  STRIPE_LIVE_SECRET_KEY:"sk_live_fixture_not_real",STRIPE_WEBHOOK_SECRET:"whsec_fixture_not_real",
  RESEND_API_KEY:"re_fixture_not_real",DOWNLOAD_SIGNING_SECRET:"not-a-live-secret-32-characters-long",
  ASSETS:{get(){throw Error("R2 must never be touched in gate tests");}},
};
const req=(route,method="GET",origin="https://thelaunchera.com",headers={})=>new Request("https://downloads.thelaunchera.com"+route,{method,headers:{"Origin":origin,...headers},...(method==="POST"?{body:"{}"}:{})});
test("LIVE requires every production, Stripe, Neon, delivery, origin and catalog flag",()=>{
 assert.equal(liveCheckoutReady(base),true);
 for(const [key,value] of [
  ["PP_NEON_TARGET","preproduction"],["PP_NEON_TARGET",undefined],["PP_NEON_DATABASE_URL",undefined],
  ["PP_PUBLIC_CATALOG_ENABLED","false"],["PP_COMMERCE_MODE","TEST"],
  ["PP_LIVE_CHECKOUT_ENABLED","false"],["PP_LIVE_WEBHOOK_ENABLED","false"],["PP_DELIVERY_R2_READY","false"],
  ["PP_LIVE_ORIGIN","https://evil.example"],["STRIPE_LIVE_SECRET_KEY","sk_test_fixture"],
  ["STRIPE_WEBHOOK_SECRET",undefined],["RESEND_API_KEY",undefined],["DOWNLOAD_SIGNING_SECRET","short"],["ASSETS",undefined]
 ]) assert.equal(liveCheckoutReady({...base,[key]:value}),false,key);
});
test("Commerce routes never operate in TEST Preview or on missing LIVE gates",async()=>{
 let r=await worker.fetch(req("/commerce/status"),{...base,PP_NEON_TARGET:"preproduction"});
 assert.equal(r.status,503);
 r=await worker.fetch(req("/commerce/checkout","POST"),{...base,PP_LIVE_CHECKOUT_ENABLED:"false"});
 assert.equal(r.status,503);
 r=await worker.fetch(req("/stripe/webhook","POST"),{...base,PP_LIVE_WEBHOOK_ENABLED:"false"});
 assert.equal(r.status,503);
});
test("Preflight is origin-allowlisted and does not grant R2 or payment access",async()=>{
 const opts=orig=>new Request("https://downloads.thelaunchera.com/commerce/checkout",{
  method:"OPTIONS",headers:{"Origin":orig,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}});
 const approved=await worker.fetch(opts("https://thelaunchera.com"),base);
 assert.equal(approved.status,204);
 assert.equal(approved.headers.get("Access-Control-Allow-Origin"),"https://thelaunchera.com");
 const denied=await worker.fetch(opts("https://untrusted.example"),base);
 assert.equal(denied.status,403);
 const hostile=await worker.fetch(req("/commerce/checkout","POST","https://untrusted.example"),base);
 assert.equal(hostile.status,403);
 const publicRead=await worker.fetch(req("/commerce/asset?asset=fixture"),{...base,PP_DELIVERY_R2_READY:"false"});
 assert.equal(publicRead.status,503);
});
test("Private purchase endpoints reject missing token without accessing R2",async()=>{
 const response=await handlePopPeelCommerce(req("/commerce/library"),base);
 assert.equal(response.status,401);
 const asset=await handlePopPeelCommerce(req("/commerce/asset?asset=fixture"),base);
 assert.equal(asset.status,401);
});
test("Payment webhook rejects absent signatures before confirming an order",async()=>{
 const response=await handlePopPeelLiveWebhook(req("/stripe/webhook","POST"),base);
 assert.equal(response.status,400);
});

test("Mixed-product checkout must fail closed without delivery capability",async()=>{
 const selection={request_id:"12345678-1234-4234-8234-123456789abc",cards:[{id:"birthday"}],singles:[],packs:[]};
 const request=new Request("https://downloads.thelaunchera.com/commerce/checkout",{
   method:"POST",headers:{"Origin":"https://thelaunchera.com","Content-Type":"application/json"},body:JSON.stringify(selection)
 });
 const res=await handlePopPeelCommerce(request,base);
 assert.equal(res.status,503);
 assert.equal((await res.json()).error,"mixed_product_delivery_unavailable");
});

const refundSecret="whsec_refund_fixture_only";
async function signedRefundRequest(event,timestamp=1733700000){
 const raw=JSON.stringify(event);
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(refundSecret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=Buffer.from(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(timestamp+"."+raw))).toString("hex");
 return new Request("https://downloads.thelaunchera.com/stripe/webhook",{method:"POST",headers:{"Stripe-Signature":"t="+timestamp+",v1="+sig},body:raw});
}
const refundEvent=(overrides={})=>({id:"evt_refund123",type:"charge.refunded",livemode:true,data:{object:{
 object:"charge",id:"ch_refund123",livemode:true,payment_intent:"pi_refund123",currency:"usd",
 amount:299,amount_refunded:299,refunded:true,...overrides
}}});
test("signed full LIVE charge refund revokes matching order access",async()=>{
 let calls=0;
 const handler=createStripeWebhook({live:true,secret:refundSecret,now:()=>1733700000,
  revokeRefund:async value=>{calls++;assert.deepEqual(value,{event_id:"evt_refund123",payment_intent:"pi_refund123"});return {matched:true};}});
 const response=await handler(await signedRefundRequest(refundEvent()));
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{received:true,refund:"access_revoked"});
 assert.equal(calls,1);
});
test("partial refunds never revoke full-order access",async()=>{
 let calls=0;
 const handler=createStripeWebhook({live:true,secret:refundSecret,now:()=>1733700000,
  revokeRefund:async()=>{calls++;return {matched:true};}});
 const response=await handler(await signedRefundRequest(refundEvent({amount_refunded:100,refunded:false})));
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{received:true,ignored:true});
 assert.equal(calls,0);
});
test("TEST-mode, wrong-currency, malformed and unsigned refund events fail closed",async()=>{
 let calls=0;
 const handler=createStripeWebhook({live:true,secret:refundSecret,now:()=>1733700000,
  revokeRefund:async()=>{calls++;return {matched:true};}});
 const testMode={...refundEvent(),livemode:false,data:{object:{...refundEvent().data.object,livemode:false}}};
 assert.equal((await handler(await signedRefundRequest(testMode))).status,422);
 assert.equal((await handler(await signedRefundRequest(refundEvent({currency:"eur"})))).status,200);
 assert.equal((await handler(new Request("https://downloads.thelaunchera.com/stripe/webhook",{method:"POST",body:JSON.stringify(refundEvent())}))).status,400);
 assert.equal(calls,0);
});
test("refund event retries when the private revocation endpoint is unavailable",async()=>{
 const handler=createStripeWebhook({live:true,secret:refundSecret,now:()=>1733700000,
  revokeRefund:async()=>{throw Error("database unavailable");}});
 const response=await handler(await signedRefundRequest(refundEvent()));
 assert.equal(response.status,503);
});
test("valid full refund with no matching Pop & Peel order is acknowledged without revoking access",async()=>{
 const handler=createStripeWebhook({live:true,secret:refundSecret,now:()=>1733700000,
  revokeRefund:async()=>({matched:false})});
 const response=await handler(await signedRefundRequest(refundEvent()));
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{received:true,refund:"no_matching_order"});
});
