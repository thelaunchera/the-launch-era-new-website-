import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plannerTestQuote,plannerTestRedeem} from './private-planner-test-checkout.mjs';
const cart={code:'PLANNERTEST100',singles:[],packs:[],cards:[],games:[],planners:['everyday-full','wellness-full','creative-full','money-full'],expected_total:3196};
test('accept verified zero quote only',async()=>{
 const q=await plannerTestQuote(cart,async()=>({rows:[{quote:{valid:true,code:'PLANNERTEST100',total_cents:0,discount_cents:3196}}]}));
 assert.equal(q.total_cents,0);assert.equal(q.valid,true);
});
test('reject mixed, duplicate, PDF, wrong amount or unavailable database',async()=>{
 for(const patch of [{singles:['x']},{planners:['everyday-full','everyday-full']},{planners:['everyday-pdf']}]) assert.deepEqual(await plannerTestQuote({...cart,...patch},async()=>{throw Error('unexpected query')}),{valid:false});
 assert.deepEqual(await plannerTestQuote(cart,async()=>({rows:[{quote:{valid:true,code:'PLANNERTEST100',total_cents:89,discount_cents:3107}}]})),{valid:false});
 assert.deepEqual(await plannerTestQuote(cart,async()=>{throw Error('unavailable')}),{valid:false});
});
test('invalid redemption never sends email or writes',async()=>{
 const {code,...s}=cart;const reply=await plannerTestRedeem({...s,promo_code:code,request_id:'bad',email:'a@example.com',locale:'en'},{query:async()=>{throw Error('unexpected query')},send:async()=>{throw Error('unexpected send')}});
 assert.equal(reply.status,400);
});
