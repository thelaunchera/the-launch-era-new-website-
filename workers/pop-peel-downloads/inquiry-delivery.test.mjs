import test from "node:test";
import assert from "node:assert/strict";
import {handleInquiryDelivery} from "./inquiry-delivery.mjs";
const origin="https://thelaunchera.com",actor="00000000-0000-4000-8000-000000000001",id="00000000-0000-4000-8000-000000000002",inquiry="00000000-0000-4000-8000-000000000003";
const env={PP_NEON_TARGET:"production",PP_INQUIRY_DELIVERY_ENABLED:"true",RESEND_API_KEY:"re_fixture_only"};
const payload={id,inquiry_id:inquiry,mode:"reply",subject:"Fixture",message:"<fixture>",expected_recipient:"fixture@example.invalid"};
const request=(body=payload,method="POST",site=origin)=>new Request("https://downloads.thelaunchera.com/studio/api/v1/inquiry-delivery",{method,headers:{Origin:site,Authorization:"Bearer fixture."+Buffer.from(JSON.stringify({sub:actor})).toString("base64url")+".fixture","Content-Type":"application/json"},...(method==="POST"?{body:JSON.stringify(body)}:{})});
function fixture({claim,provider,allow=true}={}){
 const calls=[],sent=[];
 const deps={authorize:async()=>allow,queryFactory:()=>async(sql,args)=>{calls.push({sql,args});return {rows:[{data:sql.includes("_reserve")?(claim||{claimed:true,id,state:"reserved",recipient:"fixture@example.invalid"}):{ok:true,state:args[2]}}]}},http:async(url,opts)=>{sent.push({url,opts});return provider?provider():Response.json({id:"fixture-receipt-001"})}};
 return {calls,sent,deps};
}
test("inquiry route denies unauthorized and disabled requests without writes",async()=>{
 for(const [e,allow,status] of [[env,false,403],[{...env,PP_INQUIRY_DELIVERY_ENABLED:"false"},true,503],[{...env,PP_NEON_TARGET:"preproduction"},true,503]]){
  const f=fixture({allow});assert.equal((await handleInquiryDelivery(request(),e,f.deps)).status,status);assert.equal(f.calls.length,0);assert.equal(f.sent.length,0);
 }
 const f=fixture();const pre=await handleInquiryDelivery(request(payload,"OPTIONS"),env,f.deps);assert.equal(pre.status,204);assert.equal(pre.headers.get("Access-Control-Allow-Origin"),origin);
 assert.equal((await handleInquiryDelivery(request(payload,"POST","https://invalid.example"),env,f.deps)).status,403);
 assert.equal((await handleInquiryDelivery(request({...payload,recipient:"other@example.invalid"}),env,f.deps)).status,400);assert.equal(f.calls.length,0);
});
test("inquiry acceptance requires provider receipt and durable resolution",async()=>{
 const f=fixture();const res=await handleInquiryDelivery(request(),env,f.deps);assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true,accepted:true,duplicate:false});
 assert.equal(f.sent.length,1);assert.equal(f.calls.length,2);assert.equal(f.calls[1].args[2],"accepted");assert.equal(f.calls[1].args[3],"fixture-receipt-001");
 const mail=JSON.parse(f.sent[0].opts.body);assert.deepEqual(mail.to,["fixture@example.invalid"]);assert.ok(mail.html.includes("&lt;fixture&gt;"));assert.equal(f.sent[0].opts.headers["Idempotency-Key"],"pp-inquiry-"+id);
});
test("inquiry duplicate and unresolved claims never send",async()=>{
 for(const state of ["accepted","reserved","unknown","rejected"]){const f=fixture({claim:{claimed:false,id,state}});const res=await handleInquiryDelivery(request(),env,f.deps);assert.equal(res.status,state==="accepted"?200:409);assert.equal(f.sent.length,0);assert.equal(f.calls.length,1)}
});
test("inquiry ambiguous transport is recorded without retry",async()=>{
 const f=fixture({provider:()=>{throw Error("fixture timeout")}});const res=await handleInquiryDelivery(request(),env,f.deps);assert.equal(res.status,409);assert.equal(f.sent.length,1);assert.equal(f.calls[1].args[2],"unknown");assert.equal(f.calls[1].args[3],null);
});

test("inquiry refuses mismatched displayed recipient before transport",async()=>{const f=fixture();const res=await handleInquiryDelivery(request({...payload,expected_recipient:"other@example.invalid"}),env,f.deps);assert.equal(res.status,409);assert.equal(f.sent.length,0);assert.equal(f.calls[1].args[2],"rejected");});

test("private inquiry preview only uses configured owner and never touches inquiry records",async()=>{
 const previewEnv={...env,PP_INQUIRY_DELIVERY_ENABLED:"false",PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};
 const req=(key=id)=>new Request("https://downloads.thelaunchera.com/studio/api/v1/inquiry-delivery/owner-preview",{method:"POST",headers:{Origin:origin,"Idempotency-Key":key},body:JSON.stringify({recipient:"customer@example.invalid"})});
 const f=fixture();const res=await handleInquiryDelivery(req(),previewEnv,f.deps);assert.equal(res.status,200);assert.equal(f.calls.length,0);assert.equal(f.sent.length,1);assert.deepEqual(JSON.parse(f.sent[0].opts.body).to,["owner@example.invalid"]);assert.equal(f.sent[0].opts.headers["Idempotency-Key"],"pp-inquiry-owner-preview-"+id);
 const denied=fixture({allow:false});assert.equal((await handleInquiryDelivery(req(),previewEnv,denied.deps)).status,403);assert.equal(denied.sent.length,0);
 const bad=fixture();assert.equal((await handleInquiryDelivery(req("invalid"),previewEnv,bad.deps)).status,400);assert.equal(bad.sent.length,0);
 const missing=fixture();assert.equal((await handleInquiryDelivery(req(),{...previewEnv,PP_MARKETING_PREVIEW_EMAIL:""},missing.deps)).status,503);assert.equal(missing.sent.length,0);
 const fail=fixture({provider:()=>{throw Error("fixture")}});assert.equal((await handleInquiryDelivery(req(),previewEnv,fail.deps)).status,409);assert.equal(fail.sent.length,1);
});

test("owner preview distinguishes configuration and definite provider rejection",async()=>{const e={...env,PP_MARKETING_PREVIEW_EMAIL:" owner@example.invalid "};const req=()=>new Request("https://downloads.thelaunchera.com/studio/api/v1/inquiry-delivery/owner-preview",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({request_id:id})});for(const [status,error] of [[401,"preview_provider_denied"],[403,"preview_provider_denied"],[422,"preview_provider_rejected"]]){const f=fixture({provider:()=>new Response(null,{status})});const res=await handleInquiryDelivery(req(),e,f.deps);assert.equal((await res.json()).error,error);assert.equal(f.sent.length,1);assert.deepEqual(JSON.parse(f.sent[0].opts.body).to,["owner@example.invalid"]);}const f=fixture();const res=await handleInquiryDelivery(req(),{...e,PP_MARKETING_PREVIEW_EMAIL:""},f.deps);assert.equal((await res.json()).error,"preview_recipient_unavailable");assert.equal(f.sent.length,0);});

test("history reads only ledger-bound receipt and persists verified provider event without sending",async()=>{const calls=[];const provider="00000000-0000-4000-8000-000000000004";const req=new Request("https://downloads.thelaunchera.com/studio/api/v1/inquiry-delivery/history",{method:"POST",headers:{Origin:origin,Authorization:"Bearer fixture."+Buffer.from(JSON.stringify({sub:actor})).toString("base64url")+".fixture"},body:JSON.stringify({inquiry_id:inquiry})});const res=await handleInquiryDelivery(req,env,{authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls.push(sql);return {rows:[{data:sql.includes("_history")?[{id,provider_id:provider,state:"accepted",mode:"reply"}]:true}]}},http:async(url,opts)=>{assert.equal(opts.method,"GET");assert.ok(url.endsWith(provider));return Response.json({id:provider,last_event:"delivered"})}});assert.equal(res.status,200);const body=await res.json();assert.equal(body.rows[0].delivery_event,"delivered");assert.equal(body.rows[0].provider_id,undefined);assert.equal(calls.length,2);});

test("history identifies denied provider read without touching send ledger",async()=>{const calls=[];const provider="00000000-0000-4000-8000-000000000004";const req=new Request("https://downloads.thelaunchera.com/studio/api/v1/inquiry-delivery/history",{method:"POST",headers:{Origin:origin,Authorization:"Bearer fixture."+Buffer.from(JSON.stringify({sub:actor})).toString("base64url")+".fixture"},body:JSON.stringify({inquiry_id:inquiry})});const res=await handleInquiryDelivery(req,env,{authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls.push(sql);return {rows:[{data:[{id,provider_id:provider,state:"accepted",mode:"reply"}]}]}},http:async(url,opts)=>{assert.equal(opts.method,"GET");return new Response(null,{status:403})}});assert.equal(res.status,200);const body=await res.json();assert.equal(body.reason,"status_permission");assert.equal(body.unavailable,true);assert.equal(body.rows[0].state,"accepted");assert.equal(calls.length,1);});
