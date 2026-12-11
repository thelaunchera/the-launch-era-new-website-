import test from "node:test";
import assert from "node:assert/strict";
import {cardTestQuote,cardTestRedeem,isCardTestAttempt} from "./private-card-test-checkout.mjs";
const code="CARDTEST100-0000000000000000",id="12345678-1234-4234-8234-123456789abc",card={key:id,extras_ref:id,format:"animated",id:"birthday"};
const cart={singles:[],packs:[],planners:[],games:[],cards:[card],expected_total:299};
const request={...cart,promo_code:code,request_id:id,email:"owner@example.invalid",locale:"es"};
test("private card coupon excludes stickers, multiple cards and bare code",async()=>{
 let calls=0;const query=async(sql,p)=>{calls++;assert.match(sql,/pp_card_test_quote/);assert.equal(p[0],code);return {rows:[{quote:{valid:true,code:"CARDTEST100",discount_cents:299,total_cents:0}}]}};
 assert(isCardTestAttempt("CARDTEST100"));assert.equal((await cardTestQuote({...cart,code},query)).valid,true);
 for(const change of [{code:"CARDTEST100"},{singles:["x"]},{cards:[card,card]},{cards:[{...card,format:"print"}]},{games:["game-x"]}])assert.deepEqual(await cardTestQuote({...cart,code,...change},query),{valid:false});
 assert.equal(calls,1);
});
test("dedicated RPC, one email, no internal payload in response",async()=>{
 const order={status:"ready",order_id:id,token:"A".repeat(43),email:request.email,locale:"es",send:true,email_status:"processing",email_payload:"private"};
 let sends=0,finishes=0;const q=async(sql,p)=>{assert.match(sql,/pp_card_test_redeem/);assert.equal(p[1],code);return {rows:[{result:order}]}};
 const result=await cardTestRedeem(request,{query:q,send:async()=>{sends++;return "message"},finish:async()=>{finishes++;return true}});
 assert.equal(result.status,200);assert.equal(result.body.total_cents,0);assert.equal(result.body.email_sent,true);assert.equal(sends,1);assert.equal(finishes,1);assert(!("email_payload" in result.body));assert(!("email" in result.body));
 assert.equal((await cardTestRedeem({...request,cards:[],singles:["x"]},{query:async()=>{throw Error("unexpected")}})).status,400);
 assert.equal((await cardTestRedeem(request,{query:async()=>{throw Error("wrong owner")}})).status,409);
});
test("provider failure not reported as sent",async()=>{
 let failure=0;const q=async(sql)=>{if(sql.includes("delivery_failed")){failure++;return {rows:[{result:true}]}}return {rows:[{result:{status:"ready",order_id:id,token:"B".repeat(43),email:request.email,locale:"es",send:true,email_status:"processing"}}]}};
 const r=await cardTestRedeem(request,{query:q,send:async()=>{throw Error("provider")},finish:async()=>{throw Error("must not finish")}});
 assert.equal(r.status,200);assert.equal(r.body.email_sent,false);assert.equal(failure,1);
});
