import test from "node:test";
import assert from "node:assert/strict";
import { liveCheckoutReady, handlePopPeelCommerce, handlePopPeelLiveWebhook } from "./commerce-routes.mjs";
import worker from "./worker.mjs";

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

test("Free checkout is separately gated, strict-origin and never accepts malformed or mixed orders",async()=>{
  const disabled=await worker.fetch(req("/commerce/free-checkout","POST"),base);
  assert.equal(disabled.status,503);
  const enabled={...base,PP_FREE_CHECKOUT_ENABLED:"true"};
  const hostile=await worker.fetch(req("/commerce/free-checkout","POST","https://untrusted.example"),enabled);
  assert.equal(hostile.status,403);
  const malformed=await worker.fetch(req("/commerce/free-checkout","POST"),enabled);
  assert.equal(malformed.status,400);
  assert.equal((await malformed.json()).error,"invalid_free_selection");
  const preflight=new Request("https://downloads.thelaunchera.com/commerce/free-checkout",{
    method:"OPTIONS",headers:{"Origin":"https://thelaunchera.com","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}
  });
  assert.equal((await worker.fetch(preflight,enabled)).status,204);
  const denied=await worker.fetch(req("/commerce/free-checkout","POST"),{...enabled,PP_NEON_TARGET:"preproduction"});
  assert.equal(denied.status,503);
  const protectedPaid=new Request("https://downloads.thelaunchera.com/commerce/checkout",{
    method:"POST",headers:{"Origin":"https://thelaunchera.com","Content-Type":"application/json"},
    body:JSON.stringify({promo_code:"BUILDTEST100",singles:["fixture"],packs:[]})
  });
  const paid=await worker.fetch(protectedPaid,enabled);
  assert.equal(paid.status,503);
  assert.equal((await paid.json()).error,"mixed_product_delivery_unavailable");
});
