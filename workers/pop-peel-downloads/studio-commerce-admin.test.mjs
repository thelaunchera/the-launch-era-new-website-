import test from "node:test";
import assert from "node:assert/strict";
import {createStudioCommerceAdmin} from "./studio-commerce-admin.mjs";

const subject="86c23643-383c-43f4-96a8-0dad667e1ff0";
const token="a."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".z";
const production={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"};
const makeRequest=(suffix="?kind=orders",method="GET",origin="https://thelaunchera.com",bearer=token,extra={})=>new Request("https://downloads.thelaunchera.com/studio/api/v1/commerce-admin"+suffix,{method,headers:{Origin:origin,Authorization:"Bearer "+bearer,...extra}});
test("Studio commerce admin denies cross origin, writes, invalid filter and inactive preview without Neon reads",async()=>{
 let reads=0,authCalls=0;
 const endpoint=createStudioCommerceAdmin({
  authorize:async()=>{authCalls++;return true;},
  queryFactory:()=>async()=>{reads++;throw Error("must not query")}
 });
 assert.equal((await endpoint(makeRequest("?kind=orders","GET","https://wrong.example"),production)).status,403);
 assert.equal((await endpoint(makeRequest("?kind=orders","POST"),production)).status,405);
 assert.equal((await endpoint(makeRequest("?kind=orders&kind=customers"),production)).status,400);
 assert.equal((await endpoint(makeRequest("?kind=customer_orders"),production)).status,400);
 assert.equal((await endpoint(makeRequest("?kind=customers&status=free"),production)).status,400);
 assert.equal((await endpoint(makeRequest("?kind=orders&limit=200"),production)).status,400);
 assert.equal((await endpoint(makeRequest("?kind=orders"),{...production,PP_NEON_TARGET:"preproduction"})).status,503);
 assert.equal(reads,0);assert.equal(authCalls,0);
});
test("Studio commerce admin requires owner JWT and fails closed",async()=>{
 let reads=0;
 const endpoint=createStudioCommerceAdmin({
  authorize:async()=>false,queryFactory:()=>async()=>{reads++;return {rows:[]}}
 });
 const result=await endpoint(makeRequest(),production);
 assert.equal(result.status,403);assert.deepEqual(await result.json(),{error:"forbidden"});assert.equal(reads,0);
});
test("Studio commerce admin permits read-only owner listings, paginates and returns no-store",async()=>{
 let sqlCalls=0;
 const result={kind:"orders",total:1,offset:0,limit:50,rows:[{id:"e4c23643-383c-43f4-96a8-0dad667e1ff0",status:"fulfilled",payment_kind:"free",total_cents:0,items:Array.from({length:10},(_,i)=>({public_id:"sticker"+i,quantity:1}))}]};
 const endpoint=createStudioCommerceAdmin({
  authorize:async()=>true,
  queryFactory:()=>async(sql,params)=>{
   sqlCalls++;assert.match(sql,/pp_studio_commerce_read/);
   assert.deepEqual(params,[subject,"orders",0,50,"e4c23643","all",null]);
   return {rows:[{data:result}]};
  }
 });
 const answer=await endpoint(makeRequest("?kind=orders&search=e4c23643"),production);
 assert.equal(answer.status,200);assert.equal(answer.headers.get("Cache-Control"),"private, no-store");
 assert.equal(answer.headers.get("Access-Control-Allow-Origin"),"https://thelaunchera.com");
 assert.equal((await answer.json()).rows[0].items.length,10);assert.equal(sqlCalls,1);
});
test("Studio commerce admin answers only authorized preflight and rejects unverified subject",async()=>{
 const endpoint=createStudioCommerceAdmin({authorize:async()=>true,queryFactory:()=>async()=>({rows:[]})});
 const ok=await endpoint(makeRequest("?kind=orders","OPTIONS","https://thelaunchera.com",token,{"Access-Control-Request-Method":"GET"}),production);
 assert.equal(ok.status,204);
 const bad=await endpoint(makeRequest("?kind=orders","GET","https://thelaunchera.com","invalid"),production);
 assert.equal(bad.status,403);
});


test("commercial reports use restricted Neon projections and deny unauthorized access",async()=>{
 const url="https://downloads.thelaunchera.com/studio/api/v1/commercial-rows?kind=orders&offset=0",req=()=>new Request(url,{headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+token}});
 let reads=0;
 const queryFactory=()=>async(sql,p)=>{reads++;assert.match(sql,/pp_studio_commercial_rows/);assert.deepEqual(p,[subject,"orders",0]);return {rows:[{data:[{id:subject,status:"fulfilled"}]}]}};
 const denied=createStudioCommerceAdmin({authorize:async()=>false,queryFactory});
 assert.equal((await denied(req(),production)).status,403);assert.equal(reads,0);
 const ok=createStudioCommerceAdmin({authorize:async()=>true,queryFactory});
 const r=await ok(req(),production);assert.equal(r.status,200);assert.deepEqual(await r.json(),{kind:"orders",offset:0,rows:[{id:subject,status:"fulfilled"}],next:null});assert.equal(reads,1);
 const bad=await ok(new Request(url.replace("orders","studio_settings"),{headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+token}}),production);assert.equal(bad.status,400);assert.equal(reads,1);
});
test("recovery eligibility is read-only, owner-authorized and bound to the recipient",async()=>{
 const order="e4c23643-383c-43f4-96a8-0dad667e1ff0",email="fixture@example.invalid",req=()=>new Request("https://downloads.thelaunchera.com/studio/api/v1/recovery-eligibility",{method:"POST",headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({order,email})});
 let reads=0;
 const queryFactory=()=>async(sql,p)=>{reads++;assert.match(sql,/pp_studio_recovery_eligible/);assert.deepEqual(p,[subject,order,email]);return {rows:[{eligible:false}]}};
 const denied=createStudioCommerceAdmin({authorize:async()=>false,queryFactory});assert.equal((await denied(req(),production)).status,403);assert.equal(reads,0);
 const allowed=createStudioCommerceAdmin({authorize:async()=>true,queryFactory});const r=await allowed(req(),production);assert.equal(r.status,200);assert.deepEqual(await r.json(),{eligible:false});assert.equal(reads,1);
});
