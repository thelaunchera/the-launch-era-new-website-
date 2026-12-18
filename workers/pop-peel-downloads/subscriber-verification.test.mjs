import test from "node:test";
import assert from "node:assert/strict";
import {handleSubscriberVerification} from "./subscriber-verification.mjs";
const base="https://downloads.thelaunchera.com/marketing/verify",origin="https://thelaunchera.com";
const token="12345678-1234-4234-8234-123456789abc."+"a".repeat(43);
const env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"fixture"};
function request(body,site=origin){return new Request(base,{method:"POST",headers:{"Origin":site,"Content-Type":"application/json"},body:JSON.stringify(body)})}
test("valid signed verification calls only isolated Neon verifier, never a download or mail provider",async()=>{
 let calls=0;const q=async(sql,params)=>{calls++;assert.equal(sql,"select public.pp_subscriber_verify($1::text) as ok");assert.deepEqual(params,[token]);return {rows:[{ok:true}]}};
 const r=await handleSubscriberVerification(request({token}),env,{queryFactory:()=>q});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});assert.equal(calls,1);
 assert.equal(r.headers.get("Cache-Control"),"no-store");assert.equal(r.headers.get("Referrer-Policy"),"no-referrer");
});
test("malformed, cross-origin, extra fields, GET and missing production credentials reject without queries",async()=>{
 const noQuery=()=>{throw Error("unexpected query")},deps={queryFactory:noQuery};
 for(const req of [new Request(base),request({token},"https://evil.invalid"),request({token:"bad"}),request({token,extra:true}),new Request(base+"?token="+token,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({token})})]){
  const r=await handleSubscriberVerification(req,env,deps);assert.ok(r.status>=400);
 }
 assert.equal((await handleSubscriberVerification(request({token}),{...env,PP_NEON_TARGET:"staging"},deps)).status,503);
 assert.equal((await handleSubscriberVerification(request({token}),{...env,PP_NEON_DATABASE_URL:""},deps)).status,503);
});
test("invalid Neon signature never grants verification",async()=>{
 const r=await handleSubscriberVerification(request({token}),env,{queryFactory:()=>async()=>({rows:[{ok:false}]})});
 assert.equal(r.status,403);assert.equal((await r.json()).error,"invalid_link");
});
