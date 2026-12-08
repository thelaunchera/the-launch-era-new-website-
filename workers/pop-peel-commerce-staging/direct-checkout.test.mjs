import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectCheckout} from './direct-checkout.mjs';
const id='12345678-1234-4234-8234-123456789abc';
const selection={request_id:id,expected_final_total:199};
function fixture(live, overrides={}) {
 let calls=0, saved;
 const checkout=createDirectCheckout({live,enabled:true,secret:live?'sk_live_FAKE':'sk_test_FAKE',origin:'https://thelaunchera.com',setContext:async()=>true,stageGifts:async()=>true,prepare:async(s,m)=>{assert.equal(m.live,live);return {order_id:id,total:199}},persist:async v=>{saved=v;return true},stripeFetch:async(url,opts)=>{calls++;assert.equal(opts.body.get('automatic_tax[enabled]'),'false');assert.equal(opts.body.get('line_items[0][price_data][tax_behavior]'),'exclusive');assert.equal(opts.headers['Idempotency-Key'],'pop-peel-'+(live?'live-':'test-')+id);return Response.json({id:live?'cs_live_FAKE':'cs_test_FAKE',livemode:live,amount_subtotal:199,amount_total:199,automatic_tax:{enabled:false},currency:'usd',url:'https://checkout.stripe.com/c/pay/fake'})},...overrides});
 return {checkout,calls:()=>calls,saved:()=>saved};
}
for(const live of [false,true]) test('mock mode '+live,async()=>{const f=fixture(live);await f.checkout(selection);assert.equal(f.saved().live,live);assert.equal(f.saved().total_cents,199);assert.equal(f.saved().request_id,id);});
test('wrong key rejected before Stripe',async()=>{const f=fixture(true,{secret:'sk_test_FAKE'});await assert.rejects(f.checkout(selection));assert.equal(f.calls(),0)});
test('disabled live rejected',async()=>{const f=fixture(true,{enabled:false});await assert.rejects(f.checkout(selection));assert.equal(f.calls(),0)});
test('price mismatch rejected',async()=>{const f=fixture(true);await assert.rejects(f.checkout({...selection,expected_final_total:200}));assert.equal(f.calls(),0)});
test('wrong Stripe mode rejected',async()=>{const f=fixture(true,{stripeFetch:async()=>Response.json({id:'cs_test_FAKE',livemode:false,amount_subtotal:199,amount_total:199,automatic_tax:{enabled:false},currency:'usd',url:'https://checkout.stripe.com/c/pay/fake'})});await assert.rejects(f.checkout(selection));assert.equal(f.saved(),undefined)});
test('unpersisted session never returned',async()=>{const f=fixture(true,{persist:async()=>false});await assert.rejects(f.checkout(selection))});

test('LIVE retains opt-in, locale and analytics before Stripe',async()=>{
 let saved;
 const f=fixture(true,{setContext:async info=>{saved=info;return true}});
 await f.checkout({...selection,locale:'es',marketing_consent:true,analytics_context:{utm_source:'instagram'}});
 assert.equal(saved.locale,'es');assert.equal(saved.marketing_consent,true);assert.equal(saved.analytics_context.utm_source,'instagram');
});
test('LIVE refuses Stripe session if metadata cannot be preserved',async()=>{
 const f=fixture(true,{setContext:async()=>false});
 await assert.rejects(f.checkout(selection),/consent/);assert.equal(f.calls(),0);
});
test('LIVE stages optional pre-confirmed card gifts',async()=>{
 let gifts;
 const f=fixture(true,{stageGifts:async x=>{gifts=x;return true}});
 await f.checkout({...selection,auto_gifts:[{card_key:'gift-1',email:'example@example.test'}]});
 assert.equal(gifts.auto_gifts[0].card_key,'gift-1');
});
test('final total may be server-sourced when no explicit final total provided',async()=>{
 const f=fixture(true);
 await f.checkout({request_id:id,expected_total:199});
 assert.equal(f.calls(),1);
});

test('unexpected tax or other added amount is rejected',async()=>{const f=fixture(false,{stripeFetch:async()=>Response.json({id:'cs_test_FAKE',livemode:false,amount_subtotal:199,amount_total:213,automatic_tax:{enabled:false},currency:'usd',url:'https://checkout.stripe.com/c/pay/fake'})});await assert.rejects(f.checkout(selection),/Invalid Stripe session/);assert.equal(f.saved(),undefined)});
test('enabled automatic tax or incorrect subtotal rejected',async()=>{for(const patch of [{automatic_tax:{enabled:true}},{amount_subtotal:200}]){const f=fixture(false,{stripeFetch:async()=>Response.json({id:'cs_test_FAKE',livemode:false,amount_subtotal:199,amount_total:199,automatic_tax:{enabled:false},currency:'usd',url:'https://checkout.stripe.com/c/pay/fake',...patch})});await assert.rejects(f.checkout(selection),/Invalid Stripe session/);assert.equal(f.saved(),undefined)}});
