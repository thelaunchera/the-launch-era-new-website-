import test from "node:test";
import assert from "node:assert/strict";
import {handleCartActivity} from "./cart-activity.mjs";
const id="12345678-1234-4234-8234-123456789abc",env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"configured"},origin="https://thelaunchera.com",root="https://downloads.thelaunchera.com";
const payload={id,singles:["fixture-sticker"],packs:[],revision:Date.now(),request_id:null};
const post=(value=payload,headers={})=>new Request(root+"/commerce/cart-activity",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",...headers},body:JSON.stringify(value)});
test("cart write validates selection and forwards only normalized parameters to restricted Neon RPC",async()=>{
 let calls=0;const q=async(sql,p)=>{calls++;assert.match(sql,/pp_neon_cart_record/);assert.deepEqual(p,[id,JSON.stringify(payload.singles),"[]",payload.revision,null]);return {rows:[{ok:true}]}};
 const deps={queryFactory:()=>q};
 assert.equal((await handleCartActivity(post({...payload,email:"not-allowed"}),env,deps)).status,400);
 assert.equal((await handleCartActivity(post(payload,{Origin:"https://evil.invalid"}),env,deps)).status,403);
 assert.equal(calls,0);
 const r=await handleCartActivity(post(),env,deps);assert.equal(r.status,200);assert.equal((await r.json()).ok,true);assert.equal(calls,1);
 assert.equal((await handleCartActivity(post(),env,{queryFactory:()=>async()=>({rows:[{ok:false}]})})).status,409);
});
test("private cart list refuses anonymous access and pages through Neon for mapped owner",async()=>{
 const token="e30."+Buffer.from(JSON.stringify({sub:id})).toString("base64url")+".sig",cutoff=new Date().toISOString(),req=()=>new Request(root+"/studio/api/v1/cart-activity?cutoff="+encodeURIComponent(cutoff)+"&offset=0",{headers:{Origin:origin,Authorization:"Bearer "+token}});
 let calls=0;const queryFactory=()=>async(sql,p)=>{calls++;assert.match(sql,/pp_studio_neon_cart_read/);assert.deepEqual(p,[id,cutoff,0]);return {rows:[{data:[{id,singles:[],packs:[]}]}]}};
 assert.equal((await handleCartActivity(req(),env,{authorize:async()=>false,queryFactory})).status,403);assert.equal(calls,0);
 const r=await handleCartActivity(req(),env,{authorize:async()=>true,queryFactory});assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,rows:[{id,singles:[],packs:[]}],offset:0,next:null});assert.equal(calls,1);
});
test("preflight supports browser calls without database writes",async()=>{
 for(const path of ["/commerce/cart-activity","/studio/api/v1/cart-activity"]){const r=await handleCartActivity(new Request(root+path,{method:"OPTIONS",headers:{Origin:origin}}),env,{queryFactory:()=>{throw Error("unexpected")}});assert.equal(r.status,204);assert.equal(r.headers.get("Access-Control-Allow-Origin"),origin)}
});
