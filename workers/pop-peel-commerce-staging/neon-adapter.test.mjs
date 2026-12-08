import test from "node:test";
import assert from "node:assert/strict";
import {createNeonAdapter} from "./neon-adapter.mjs";
const id="12345678-1234-4234-8234-123456789abc";
const selection={request_id:id,singles:["one"],packs:[],cards:[],planners:[],expected_total:89,promo_code:"",games:[]};
for(const live of [false,true]){
 test((live?"LIVE":"TEST")+" prepares with correct restricted RPC",async()=>{
   let sql,params;
   const adapter=createNeonAdapter(async(q,p)=>{sql=q;params=p;return {rows:[{quote:{order_id:id,total:89}}]}});
   const quote=await adapter.prepare(selection,{live});
   assert.match(sql,live?/pp_prepare_live_checkout/:/pp_prepare_test_checkout/);
   assert.equal(params[0],id);assert.equal(params[8],false);assert.equal(quote.total,89);
 });
 test((live?"LIVE":"TEST")+" binds expected Stripe session mode",async()=>{
   let sql,params;
   const adapter=createNeonAdapter(async(q,p)=>{sql=q;params=p;return {rows:[{bound:true}]}});
   const bound=await adapter.persist({order_id:id,request_id:id,stripe_session_id:live?"cs_live_FAKE":"cs_test_FAKE",total_cents:89,currency:"usd",live});
   assert.equal(bound,true);assert.match(sql,/pp_bind_stripe_session/);assert.equal(params[5],live);
 });
}
test("wrong Stripe prefix rejected before Neon",async()=>{
 let calls=0;const adapter=createNeonAdapter(async()=>{calls++});
 await assert.rejects(adapter.persist({stripe_session_id:"cs_test_FAKE",live:true}),/Wrong Stripe mode/);
 assert.equal(calls,0);
});
test("LIVE confirmation and finalization call restricted functions only",async()=>{
 let called=[];
 const adapter=createNeonAdapter(async(q,p)=>{called.push(q);return {rows:[{result:{paid:true},finished:true}]}});
 const got=await adapter.confirm({live:true,event_id:"evt_FAKE",order_id:id,session_id:"cs_live_FAKE",payment_intent:"pi_FAKE",amount_total:199,currency:"usd",email:"qa@example.test"});
 assert.equal(got.paid,true);assert.equal(await adapter.finish({order_id:id,message_id:"email_foo"}),true);
 assert.match(called[0],/pp_confirm_verified_live_checkout/);assert.match(called[1],/pp_finish_verified_live_delivery/);
});

test("Neon catalog uses restricted read-only RPC",async()=>{
 const a=createNeonAdapter(async(q)=>{assert.match(q,/pp_public_checkout_catalog/);return {rows:[{snapshot:{status:{checkout_enabled:true}}}]}});
 assert.equal((await a.catalog()).status.checkout_enabled,true);
});
test("promotion quote does not trust client discount",async()=>{
 const a=createNeonAdapter(async(q,params)=>{assert.match(q,/pp_quote_checkout_promotion/);assert.equal(params[3],199);return {rows:[{quote:{valid:true,discount_cents:10}}]}});
 assert.equal((await a.quotePromotion({code:"DEMO",singles:[],packs:[],expected_total:199})).discount_cents,10);
});
test("checkout context and gift intentions use restricted functions",async()=>{
 const sql=[];
 const a=createNeonAdapter(async(q)=>{sql.push(q);return {rows:[{staged:true,saved:true}]}});
 assert.equal(await a.stageGifts({request_id:id,auto_gifts:[]}),true);
 assert.equal(await a.setContext({order_id:id,request_id:id,locale:"en",marketing_consent:false,analytics_context:{}}),true);
 assert.match(sql[0],/pp_stage_live_auto_gifts/);assert.match(sql[1],/pp_set_live_checkout_context/);
});

test("TEST confirmation uses only restricted TEST RPC and rejects mismatched mode",async()=>{
 const called=[];const a=createNeonAdapter(async(q,p)=>{called.push(q);assert.equal(p[2],"cs_test_FAKE");return {rows:[{result:{paid:true,send:false,delivery_status:"test_suppressed"}}]}});
 const payload={event_id:"evt_FAKE",order_id:id,session_id:"cs_test_FAKE",payment_intent:"pi_FAKE",amount_total:199,currency:"usd",email:"qa@example.test"};
 const got=await a.confirm({...payload,live:false});assert.equal(got.delivery_status,"test_suppressed");assert.match(called[0],/pp_confirm_verified_test_checkout/);
 await assert.rejects(a.confirm({...payload,live:true}),/Wrong Stripe confirmation mode/);
 await assert.rejects(a.confirm(payload),/Wrong Stripe confirmation mode/);assert.equal(called.length,1);
});
