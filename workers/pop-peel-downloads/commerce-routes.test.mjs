import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createCheckoutHandler } from "../pop-peel-commerce-staging/checkout-handler.mjs";
import { createNeonAdapter } from "../pop-peel-commerce-staging/neon-adapter.mjs";
import { createStripeWebhook } from "../pop-peel-commerce-staging/stripe-webhook.mjs";
import { liveCheckoutReady, handlePopPeelCommerce, handlePopPeelLiveWebhook, cardDelivery, cardPurchaseCapabilities } from "./commerce-routes.mjs";
import worker from "./worker.mjs";
import { publicCardClubCatalog, publicCardClubPreview } from "./card-club-public.mjs";
import jpeg from "jpeg-js";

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

test("Retired planner SKUs cannot reach checkout, including stale bags and wedding bundle",async()=>{
 for(const sku of ["wellness-full","creative-full","money-full","collection","everyday-pdf","wedding-party-bundle"]){
  const request=new Request("https://downloads.thelaunchera.com/commerce/checkout",{method:"POST",headers:{"Origin":"https://thelaunchera.com","Content-Type":"application/json"},body:JSON.stringify({planners:[sku],wedding_bundle:sku==="wedding-party-bundle"})});
  const res=await handlePopPeelCommerce(request,{...base,PP_DELIVERY_MIXED_READY:"true"});
  assert.equal(res.status,409,sku);
  assert.equal((await res.json()).error,"planner_unavailable",sku);
 }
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

test("mixed checkout preserves all product families through payment and sends one receipt", async () => {
  const orderId = "12345678-1234-4234-8234-123456789abc";
  const requestId = "12345678-1234-4234-8234-123456789def";
  const sessionId = "cs_live_Fixture123";
  const email = "buyer@example.invalid";
  const total = 1296;
  const selection = {
    request_id: requestId,
    singles: ["sticker-fixture"],
    packs: [],
    cards: [{ id: "card-fixture", lang: "es" }],
    planners: ["everyday-full"],
    games: ["game-fixture"],
    expected_total: total,
    locale: "es",
    marketing_consent: false,
  };
  const fixtureSteps = [];

  async function query(sql, params) {
    if (sql.includes("pp_prepare_live_checkout")) {
      assert.deepEqual(params, [requestId, selection.singles, [], JSON.stringify(selection.cards),
        selection.planners, total, selection.games, "", false]);
      fixtureSteps.push("quote");
      return { rows: [{ quote: { order_id: orderId, total } }] };
    }
    if (sql.includes("pp_set_live_checkout_context")) {
      assert.deepEqual(params, [orderId, requestId, "es", false, "{}"]);
      fixtureSteps.push("consent");
      return { rows: [{ saved: true }] };
    }
    if (sql.includes("pp_bind_stripe_session")) {
      assert.deepEqual(params, [orderId, requestId, sessionId, total, "usd", true]);
      fixtureSteps.push("bound");
      return { rows: [{ bound: true }] };
    }
    if (sql.includes("pp_confirm_verified_live_checkout")) {
      assert.deepEqual(params, ["evt_Fixture", orderId, sessionId, "pi_Fixture", total, "usd", email]);
      const sent = fixtureSteps.includes("finished");
      fixtureSteps.push("confirmed");
      return { rows: [{ result: { order_id: orderId, paid: true, send: !sent,
        delivery_status: sent ? "sent" : "pending", email, locale: "es", html: "<p>Pedido listo</p>" } }] };
    }
    if (sql.includes("pp_finish_verified_live_delivery")) {
      assert.deepEqual(params, [orderId, "provider-fixture"]);
      fixtureSteps.push("finished");
      return { rows: [{ finished: true }] };
    }
    throw Error("Unexpected database call");
  }

  const checkout = createCheckoutHandler({
    query, env: base, authorize: async () => true, rateLimit: async () => true,
    stripeFetch: async (url, options) => {
      assert.equal(url, "https://api.stripe.com/v1/checkout/sessions");
      assert.equal(options.headers["Idempotency-Key"], "pop-peel-live-" + orderId);
      assert.equal(options.body.get("automatic_tax[enabled]"), "false");
      assert.equal(options.body.get("line_items[0][price_data][unit_amount]"), String(total));
      fixtureSteps.push("session");
      return Response.json({ id: sessionId, url: "https://checkout.stripe.com/c/pay/fixture",
        livemode: true, amount_subtotal: total, amount_total: total, currency: "usd",
        automatic_tax: { enabled: false } });
    },
  });
  const checkoutResponse = await checkout(new Request("https://downloads.thelaunchera.com/commerce/checkout", {
    method: "POST", body: JSON.stringify(selection),
  }));
  assert.equal(checkoutResponse.status, 200);
  assert.equal((await checkoutResponse.json()).url, "https://checkout.stripe.com/c/pay/fixture");

  const adapter = createNeonAdapter(query);
  const now = 1797033600;
  const webhook = createStripeWebhook({
    confirm: adapter.confirm, finish: adapter.finish, secret: base.STRIPE_WEBHOOK_SECRET, now: () => now,
    sendEmail: async payload => {
      assert.deepEqual(payload, { order_id: orderId, to: email, locale: "es", html: "<p>Pedido listo</p>" });
      fixtureSteps.push("accepted");
      return "provider-fixture";
    },
  });
  const event = JSON.stringify({
    id: "evt_Fixture", type: "checkout.session.completed", livemode: true,
    data: { object: {
      object: "checkout.session", id: sessionId, livemode: true, mode: "payment", payment_status: "paid",
      metadata: { store: "pop-peel", order_id: orderId }, client_reference_id: orderId,
      payment_intent: "pi_Fixture", customer_details: { email },
      amount_subtotal: total, amount_total: total, total_details: { amount_tax: 0 },
      automatic_tax: { enabled: false }, currency: "usd",
    } },
  });
  const signature = createHmac("sha256", base.STRIPE_WEBHOOK_SECRET).update(now + "." + event).digest("hex");
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await webhook(new Request("https://downloads.thelaunchera.com/stripe/webhook", {
      method: "POST", headers: { "Stripe-Signature": "t=" + now + ",v1=" + signature }, body: event,
    }));
    assert.equal(reply.status, 200);
    assert.equal((await reply.json()).delivery, "sent");
  }
  assert.deepEqual(fixtureSteps, ["quote", "consent", "session", "bound",
    "confirmed", "accepted", "finished", "confirmed"]);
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

test("Card Club public catalog exposes approved bilingual metadata, never original keys",async()=>{
 const id="vintage-new-studio-fixture",row={id,en:"Birthday",es:"Cumpleaños",cat:"birthday",collection:"Studio",bg:"#f2e6dd",ink:"#754358",r2_key:"card-delivery/private-original.png"};
 const data={vintage_ready:true,new_cards_ready:[{id,lang:"en"},{id,lang:"es"},{id:"vintage-new-birthday-gold-cake",lang:"en"}],catalog:[row]};
 const q=async(sql,args)=>{assert.match(sql,/pp_public_card_club_catalog/);assert.deepEqual(args,[]);return {rows:[{data}]};};
 const result=await publicCardClubCatalog(q);assert.equal(result.new_cards_ready.length,3);assert.equal(result.catalog[0].id,id);
 assert.equal(result.catalog[0].previewUrlEn,"https://downloads.thelaunchera.com/commerce/card-preview?design_id="+id+"&lang=en");
 assert.ok(!JSON.stringify(result).includes("private-original"));
 await assert.rejects(()=>publicCardClubCatalog(async()=>({rows:[{data:{...data,new_cards_ready:[{id,lang:"en"}]}}]})),/Invalid card metadata/);
});
test("Card Club preview reads only verified reduced JPEG, not draft, original, preview environment or corrupted bytes",async()=>{
 const id="vintage-new-studio-fixture",lang="en",url=new URL("https://downloads.thelaunchera.com/commerce/card-preview?design_id="+id+"&lang="+lang);
 const pixels=Buffer.alloc(256*256*4);let seed=17;for(let i=0;i<pixels.length;i+=4){seed=(seed*1664525+1013904223)>>>0;pixels[i]=seed&255;pixels[i+1]=(seed>>>8)&255;pixels[i+2]=(seed>>>16)&255;pixels[i+3]=255;}
 const bytes=jpeg.encode({data:pixels,width:256,height:256},85).data;assert.ok(bytes.length>=10000&&bytes.length<=1048576);
 const sha256=Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");
 const receipt={r2_key:"previews/card-catalog/"+id+"/"+lang+"/"+sha256+".jpg",sha256,size:bytes.length};
 let reads=0;const env={...base,ASSETS:{async get(k){reads++;assert.equal(k,receipt.r2_key);return {size:bytes.length,httpMetadata:{contentType:"image/jpeg"},arrayBuffer:async()=>bytes};}}};
 const q=async(sql,args)=>{assert.match(sql,/pp_public_card_preview_source/);assert.deepEqual(args,[id,lang]);return {rows:[{data:receipt}]};};
 let result=await publicCardClubPreview(url,env,q,{});assert.equal(result.status,200);assert.equal(result.headers.get("Content-Type"),"image/jpeg");
 assert.equal((await publicCardClubPreview(url,env,async()=>({rows:[{data:null}]}),{})).status,404);
 assert.equal((await publicCardClubPreview(url,env,async()=>({rows:[{data:{...receipt,r2_key:"card-delivery/private.png"}}]}),{})).status,404);
 assert.equal((await publicCardClubPreview(url,{...env,PP_NEON_TARGET:"preproduction"},q,{})).status,503);
 assert.equal((await publicCardClubPreview(new URL(url+"&lang=es"),env,q,{})).status,404);
 assert.equal(reads,1);
 const bad=Buffer.from(bytes);bad[50]^=255;
 assert.equal((await publicCardClubPreview(url,{...env,ASSETS:{async get(){return {size:bad.length,httpMetadata:{contentType:"image/jpeg"},arrayBuffer:async()=>bad};}}},q,{})).status,404);
});

test("recipient delivery only classifies explicit SQL null as legacy and rejects malformed or buyer results",async()=>{
 const env={...base,PP_CARD_HISTORICAL_DELIVERY_ENABLED:"true"},share="12345678-1234-4234-8234-123456789abc";
 const get=(token=share,path="/commerce/card-delivery")=>req(path,"GET","https://thelaunchera.com",{Authorization:"Bearer "+token});
 for(const [rows,status,error] of [[[ {delivery:null} ],404,"legacy_required"],[[{delivery:{unavailable:true}}],403,"card_unavailable"],[[],503,"delivery_unavailable"],[[{}],503,"delivery_unavailable"],[[{delivery:[]}],503,"delivery_unavailable"]]){
  const r=get(),res=await cardDelivery(r,env,async()=>({rows}),{},new URL(r.url));
  assert.equal(res.status,status);assert.equal((await res.json()).error,error);
 }
 const buyer=get("Q".repeat(43),"/commerce/card-delivery?card_key=qa"),res=await cardDelivery(buyer,env,async()=>({rows:[{delivery:null}]}),{},new URL(buyer.url));
 assert.equal(res.status,404);assert.equal((await res.json()).error,"not_found");
 const malformed=get(share,"/commerce/card-delivery?unexpected=1"),bad=await cardDelivery(malformed,env,async()=>{throw Error("must not query")},{},new URL(malformed.url));assert.equal(bad.status,400);
});

test("Personal cover availability follows all existing production private-delivery gates",()=>{
 const env={...base,PP_DELIVERY_MIXED_READY:"true",PP_CARD_HISTORICAL_DELIVERY_ENABLED:"true",PP_CARD_STAGE_ENABLED:"true",PP_CARD_PERSONALIZATION_ENABLED:"true"};
 assert.deepEqual(cardPurchaseCapabilities(env,{checkout_enabled:true}),{checkout_enabled:true,custom_cover_ready:true,peel_ready:false});
 assert.equal(cardPurchaseCapabilities(env,{checkout_enabled:true,prices:{peel:700}}).peel_ready,true);
 for(const peel of [0,-1,"700",1.5,null])assert.equal(cardPurchaseCapabilities(env,{checkout_enabled:true,prices:{peel}}).peel_ready,false);
 for(const k of ["PP_CARD_STAGE_ENABLED","PP_CARD_PERSONALIZATION_ENABLED"])assert.deepEqual(cardPurchaseCapabilities({...env,[k]:"false"},{checkout_enabled:true}),{checkout_enabled:true,custom_cover_ready:false,peel_ready:false});
 for(const k of ["PP_DELIVERY_MIXED_READY","PP_CARD_HISTORICAL_DELIVERY_ENABLED","PP_LIVE_CHECKOUT_ENABLED","PP_DELIVERY_R2_READY","PP_PUBLIC_CATALOG_ENABLED","PP_NEON_DATABASE_URL","ASSETS"])assert.deepEqual(cardPurchaseCapabilities({...env,[k]:undefined},{checkout_enabled:true}),{checkout_enabled:false,custom_cover_ready:false,peel_ready:false});
 assert.deepEqual(cardPurchaseCapabilities({...env,PP_NEON_TARGET:"preproduction"},{checkout_enabled:true}),{checkout_enabled:false,custom_cover_ready:false,peel_ready:false});
 assert.deepEqual(cardPurchaseCapabilities(env,{checkout_enabled:false}),{checkout_enabled:false,custom_cover_ready:false,peel_ready:false});
});
