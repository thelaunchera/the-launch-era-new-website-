import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {handleMiniPlannerAccess} from "./mini-planner-access.mjs";
const env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"fixture",RESEND_API_KEY:"re_fixture"};
const base="https://downloads.thelaunchera.com/freebies/mini-planner";
const req=(body,origin="https://thelaunchera.com")=>new Request(base,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(body)});
const sha=v=>createHash("sha256").update(v).digest("hex");
const row=(key,value)=>({rows:[{[key]:value}]});
test("new request records hash, sends bilingual private link, and records receipt before returning",async()=>{
 let activationHash,sentToken,marks=0;
 const queryFactory=()=>async(sql,params)=>{
  if(sql.includes("pp_mini_request")){assert.deepEqual(params.slice(0,3),["fixture@example.invalid","es",false]);activationHash=params[3];return row("id","12345678-1234-4234-8234-123456789abc")}
  assert.match(sql,/pp_mini_mark/);assert.deepEqual(params.slice(1),["fixture-provider-id",true]);marks++;return row("ok",true);
 };
 const send=async(url,options)=>{assert.equal(url,"https://api.resend.com/emails");const doc=JSON.parse(options.body);assert.equal(doc.to[0],"fixture@example.invalid");assert.match(doc.subject,/Mini Planner/);sentToken=doc.text.match(/#activate=([a-f0-9]{64})/)[1];assert.equal(sha(sentToken),activationHash);return Response.json({id:"fixture-provider-id"})};
 const response=await handleMiniPlannerAccess(req({action:"request",email:" Fixture@Example.Invalid ",language:"es",consent:false}),env,{queryFactory,send});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{verification_pending:true});assert.equal(marks,1);
});
test("request failure or duplicate never reports access or success",async()=>{
 let sends=0;
 const send=async()=>{sends++;return new Response("",{status:503})};
 const d={action:"request",email:"fixture@example.invalid",language:"en",consent:false};
 const duplicate=await handleMiniPlannerAccess(req(d),env,{queryFactory:()=>async()=>row("id",null),send});
 assert.equal(duplicate.status,429);assert.equal(sends,0);
 const failed=await handleMiniPlannerAccess(req(d),env,{queryFactory:()=>async(sql,p)=>sql.includes("pp_mini_request")?row("id","id"):(assert.deepEqual(p,["id",null,false]),row("ok",true)),send});
 assert.equal(failed.status,503);assert.equal(sends,1);assert.equal((await failed.json()).verification_pending,undefined);
});
test("only confirmed server tokens unlock; validation sends no email",async()=>{
 const token="a".repeat(64);let issuedHash;
 const queryFactory=()=>async(sql,params)=>{
  if(sql.includes("pp_mini_confirm")){assert.equal(params[0],sha(token));issuedHash=params[1];return row("ok",true)}
  assert.match(sql,/pp_mini_validate/);return row("ok",params[0]===issuedHash);
 };
 const send=async()=>{throw Error("must not send")};
 const confirmed=await handleMiniPlannerAccess(req({action:"confirm",token}),env,{queryFactory,send});const data=await confirmed.json();assert.equal(data.planner_ready,true);assert.equal(sha(data.access_token),issuedHash);
 const valid=await handleMiniPlannerAccess(req({action:"validate",token:data.access_token}),env,{queryFactory,send});assert.equal(valid.status,200);
 const invalid=await handleMiniPlannerAccess(req({action:"validate",token}),env,{queryFactory,send});assert.equal(invalid.status,401);
});
test("cross-origin and preview requests fail closed",async()=>{
 const queryFactory=()=>{throw Error("must not query")};
 const denied=await handleMiniPlannerAccess(req({action:"request"},"https://other.example"),env,{queryFactory});
 assert.equal(denied.status,403);assert.equal(denied.headers.get("Access-Control-Allow-Origin"),null);
 const preview=await handleMiniPlannerAccess(req({action:"request"}),{...env,PP_NEON_TARGET:"preproduction"},{queryFactory});assert.equal(preview.status,503);
 const preflight=await handleMiniPlannerAccess(new Request(base,{method:"OPTIONS",headers:{Origin:"https://thelaunchera.com"}}),env,{queryFactory});assert.equal(preflight.status,204);
});
