import test from "node:test";
import assert from "node:assert/strict";
import {sendCardGift,runCardGifts} from "./card-gift-delivery.mjs";
const env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"fixture",RESEND_API_KEY:"re_fixture"};
const id="12345678-1234-4234-8234-123456789abc",j={order_id:id,card_key:id,share_id:id,recipient_email:"recipient@example.invalid",locale:"es"};
const row=(k,v)=>({rows:[{[k]:v}]});
test("only sends recipient card link after verified matching entitlement, records Resend acceptance",async()=>{
 let sendCount=0,finishCount=0;
 const query=async(sql,p)=>{if(sql.includes("pp_email_visuals_get"))return row("data",{});if(sql.includes("authorize_card")){assert.deepEqual(p,[id,id,j.recipient_email,id]);return row("ok",true)}assert.match(sql,/finish_card/);assert.deepEqual(p,[id,id,"fixture-message"]);finishCount++;return row("ok",true)};
 const send=async(url,options)=>{sendCount++;assert.equal(url,"https://api.resend.com/emails");assert.equal(options.headers["Idempotency-Key"],"pp-gift-"+id);const d=JSON.parse(options.body);assert.deepEqual(d.to,[j.recipient_email]);assert.match(d.html,/cards\/receive\/\?lang=es#/);assert.doesNotMatch(d.html,/\/download\//);assert.match(d.subject,/sorpresa/);assert.match(d.html,/email-visuals\/card-gift-es\/logo/);assert.match(d.html,/email-visuals\/card-gift-es\/hero/);return Response.json({id:"fixture-message"})};
 assert.equal(await sendCardGift(env,j,{query,send}),"accepted");assert.equal(sendCount,1);assert.equal(finishCount,1);
});
test("revoked or provider failure is not called sent",async()=>{
 let sends=0,finishes=0;
 const query=async(sql,p)=>{if(sql.includes("pp_email_visuals_get"))return row("data",{});if(sql.includes("authorize_card"))return row("ok",false);assert.equal(p[2],null);finishes++;return row("ok",true)};
 assert.equal(await sendCardGift(env,j,{query,send:async()=>{sends++;throw Error("unexpected")}}),"review");assert.equal(sends,0);assert.equal(finishes,1);
 assert.equal(await sendCardGift(env,j,{query:async(sql,p)=>sql.includes("authorize_card")?row("ok",true):(assert.equal(p[2],null),row("ok",true)),send:async()=>new Response("",{status:503})}),"review");
});
test("scheduled paid gift claim does not send from preview or duplicate accepted job",async()=>{
 let claims=0,sends=0;
 const queryFactory=()=>async(sql)=>{if(sql.includes("claim_paid")){claims++;return row("gift",claims===1?j:null)}return row("ok",true)};
 const send=async()=>{sends++;return Response.json({id:"fixture-message"})};
 await runCardGifts({...env,PP_NEON_TARGET:"preproduction"},{queryFactory,send});assert.equal(claims,0);
 await runCardGifts(env,{queryFactory,send});assert.equal(sends,1);assert.equal(claims,2);
});
