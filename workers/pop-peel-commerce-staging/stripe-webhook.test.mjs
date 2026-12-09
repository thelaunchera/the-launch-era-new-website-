import test from "node:test";
import assert from "node:assert/strict";
import {verifyStripeSignature,createStripeWebhook} from "./stripe-webhook.mjs";
const uuid="12345678-1234-4234-8234-123456789abc";
const sess={object:"checkout.session",id:"cs_live_FAKE",livemode:true,mode:"payment",payment_status:"paid",amount_subtotal:199,amount_total:199,total_details:{amount_tax:0},automatic_tax:{enabled:false},currency:"usd",client_reference_id:uuid,payment_intent:"pi_FAKE",customer_details:{email:"fixture@example.test"},metadata:{store:"pop-peel",order_id:uuid}};
const event={id:"evt_FAKE",livemode:true,type:"checkout.session.completed",data:{object:sess}};
const secret="whsec_FAKE";
const now=1786190400;
async function signed(obj=event,stamp=now){
 const raw=JSON.stringify(obj),k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const signature=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode(stamp+"."+raw))),v=>v.toString(16).padStart(2,"0")).join("");
 return new Request("https://worker.example/stripe/webhook",{method:"POST",headers:{"Stripe-Signature":"t="+stamp+",v1="+signature},body:raw});
}
test("HMAC raw body, timestamp and modification are enforced",async()=>{
 let r=await signed();assert.equal(await verifyStripeSignature(await r.text(),r.headers.get("Stripe-Signature"),secret,now),true);
 r=await signed();assert.equal(await verifyStripeSignature((await r.text())+"x",r.headers.get("Stripe-Signature"),secret,now),false);
 r=await signed(event,now-301);assert.equal(await verifyStripeSignature(await r.text(),r.headers.get("Stripe-Signature"),secret,now),false);
});
test("paid LIVE checkout confirms and finishes once",async()=>{
 let confirmed=0,mail=0,finished=0;
 const handler=createStripeWebhook({secret,now:()=>now,confirm:async p=>{confirmed++;assert.equal(p.amount_total,199);return {paid:true,send:true,order_id:uuid,email:"fixture@example.test",html:"<p>test</p>",locale:"en"}},sendEmail:async()=>{mail++;return "resend_id_123456"},finish:async()=>{finished++;return true}});
 const res=await handler(await signed());assert.equal(res.status,200);assert.equal(confirmed,1);assert.equal(mail,1);assert.equal(finished,1);
});
test("a signed unpaid event does not confirm",async()=>{let c=0;const handler=createStripeWebhook({secret,now:()=>now,confirm:async()=>{c++}});const r=await handler(await signed({...event,data:{object:{...sess,payment_status:"unpaid"}}}));assert.equal(r.status,200);assert.equal(c,0)});
test("a signed TEST session is never confirmed by LIVE handler",async()=>{let c=0;const handler=createStripeWebhook({secret,now:()=>now,confirm:async()=>{c++}});const r=await handler(await signed({...event,data:{object:{...sess,livemode:false}}}));assert.equal(r.status,200);assert.equal(c,0)});
test("unsent delivery forces Stripe retry instead of false success",async()=>{const handler=createStripeWebhook({secret,now:()=>now,confirm:async()=>({paid:true,send:false,order_id:uuid,delivery_status:"processing"})});assert.equal((await handler(await signed())).status,503)});
test("invalid metadata does not touch DB",async()=>{let c=0;const handler=createStripeWebhook({secret,now:()=>now,confirm:async()=>{c++}});const r=await handler(await signed({...event,data:{object:{...sess,metadata:{store:"other",order_id:uuid}}}}));assert.equal(r.status,422);assert.equal(c,0)});

test("TEST event confirms without email or fulfillment",async()=>{let c=0;const handler=createStripeWebhook({live:false,secret,now:()=>now,confirm:async p=>{c++;assert.equal(p.live,false);return {paid:true,order_id:uuid,send:false,delivery_status:"test_suppressed"}},sendEmail:async()=>{throw Error("TEST email forbidden")},finish:async()=>{throw Error("TEST fulfillment forbidden")}});const e={...event,livemode:false,data:{object:{...sess,id:"cs_test_FAKE",livemode:false}}};const r=await handler(await signed(e));assert.equal(r.status,200);assert.equal(c,1);assert.equal((await r.json()).delivery,"test_suppressed")});
test("wrong event mode and unexpected tax never touch DB",async()=>{let c=0;const handler=createStripeWebhook({secret,now:()=>now,confirm:async()=>{c++}});for(const e of [{...event,livemode:false},{...event,data:{object:{...sess,total_details:{amount_tax:14}}}}])assert.equal((await handler(await signed(e))).status,422);assert.equal(c,0)});
