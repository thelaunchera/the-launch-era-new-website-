import test from "node:test";
import assert from "node:assert/strict";
import {handlePublicContact} from "./public-contact.mjs";
const data={name:"Fixture Name",email:"fixture@example.invalid",topic:"general",message:"Fixture contact message",reference:"",lang:"es",website:""};
const req=(d=data,origin="https://thelaunchera.com")=>new Request("https://downloads.thelaunchera.com/contact",{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(d)});
const env={PP_NEON_TARGET:"production"};
test("public contact registers only through restricted RPC without mail",async()=>{let calls=0;const r=await handlePublicContact(req(),env,{queryFactory:()=>async(sql,p)=>{calls++;assert.match(sql,/pp_inquiry_public_register/);assert.deepEqual(p,["Fixture Name","fixture@example.invalid","general","Fixture contact message","","es"]);return {rows:[{data:{ok:true}}]}}});assert.equal(r.status,201);assert.deepEqual(await r.json(),{ok:true,email_queued:false});assert.equal(calls,1)});
test("denials and honeypot never write",async()=>{const deps={queryFactory:()=>{throw Error("unexpected query")}};assert.equal((await handlePublicContact(req(data,"https://evil.invalid"),env,deps)).status,403);assert.equal((await handlePublicContact(req({...data,website:"bot"}),env,deps)).status,200);assert.equal((await handlePublicContact(req({...data,topic:"invalid"}),env,deps)).status,400);assert.equal((await handlePublicContact(req(),{PP_NEON_TARGET:"preview"},deps)).status,503)});
test("database limits and disabled gate fail closed",async()=>{for(const [error,status] of [["rate_limit",429],["unavailable",503]])assert.equal((await handlePublicContact(req(),env,{queryFactory:()=>async()=>({rows:[{data:{ok:false,error}}]})})).status,status)});
