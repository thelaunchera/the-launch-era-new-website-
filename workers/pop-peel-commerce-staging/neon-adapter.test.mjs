import test from "node:test";
import assert from "node:assert/strict";
import {createNeonAdapter} from "./neon-adapter.mjs";
const selection={request_id:"12345678-1234-4234-8234-123456789abc",singles:["one"],packs:[],cards:[],planners:[],expected_total:89,promo_code:"",games:[]};
test("TEST prepares via atomic classification RPC",async()=>{
 let sql,params;
 const adapter=createNeonAdapter(async(q,p)=>{sql=q;params=p;return {rows:[{quote:{order_id:selection.request_id,total:89}}]}});
 const quote=await adapter.prepare(selection,{live:false});
 assert.match(sql,/pp_prepare_test_checkout/);
 assert.equal(params[0],selection.request_id);
 assert.equal(params[8],false);
 assert.equal(quote.total,89);
});
test("LIVE preparation is disabled before any Neon call",async()=>{
 let calls=0;
 const adapter=createNeonAdapter(async()=>{calls++;return {rows:[]}});
 await assert.rejects(adapter.prepare(selection,{live:true}),/LIVE preparation disabled/);
 assert.equal(calls,0);
});
test("TEST persistence binds through restricted RPC",async()=>{
 let sql,params;
 const adapter=createNeonAdapter(async(q,p)=>{sql=q;params=p;return {rows:[{bound:true}]}});
 const bound=await adapter.persist({order_id:selection.request_id,request_id:selection.request_id,stripe_session_id:"cs_test_FAKE",total_cents:89,currency:"usd",live:false});
 assert.equal(bound,true);
 assert.match(sql,/pp_bind_stripe_session/);
 assert.equal(params[5],false);
});
test("LIVE persistence rejected before Neon call",async()=>{
 let calls=0;const adapter=createNeonAdapter(async()=>{calls++;return {rows:[]}});
 await assert.rejects(adapter.persist({stripe_session_id:"cs_live_FAKE",live:true}),/Staging only/);
 assert.equal(calls,0);
});
