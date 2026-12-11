import test from "node:test";
import assert from "node:assert/strict";
import {auditCardPhysical} from "./card-physical-audit.mjs";
const key="card-delivery/photo/22222222-2222-4222-8222-222222222222";
const b=new Uint8Array(128);b.set([255,216]);b.set([255,217],126);
const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
function fixture(){
 const calls=[],a={kind:"photo",key,bytes:128,mime:"image/jpeg",sha256:sha,certified:true};
 const h={etag:"qa",size:128,httpMetadata:{contentType:"image/jpeg"}};
 const env={ASSETS:{head:async k=>{calls.push(k);return h},get:async(k,o)=>{assert.equal(k,key);assert.deepEqual(o,{onlyIf:{etagMatches:"qa"}});return {...h,body:new ReadableStream(),arrayBuffer:async()=>b.slice().buffer}}}};
 const query=async(sql,p)=>{assert.match(sql,/pp_card_physical_audit_page/);assert.deepEqual(p,[0]);return {rows:[{page:{total:1,items:[a]}}]}};
 return {env,query,calls,a};
}
test("actual reader verifies bytes; response contains counts only",async()=>{const f=fixture(),r=await auditCardPhysical(f.env,0,f.query);assert.deepEqual(r,{scope:"card-private-media",total:1,offset:0,checked:1,verified:1,failed:0,results:[{kind:"photo",status:"verified_physical"}],next:null});assert.doesNotMatch(JSON.stringify(r),/card-delivery|sha256|base64/);});
test("unverified ledger or hash mismatch fails closed",async()=>{for(const mode of ["ledger","hash"]){const f=fixture();if(mode==="ledger")f.a.certified=false;else f.a.sha256="a".repeat(64);const r=await auditCardPhysical(f.env,0,f.query);assert.equal(r.failed,1);assert.equal(r.verified,0);if(mode==="ledger")assert.equal(f.calls.length,0);}});
test("bad offset and malformed page denied",async()=>{const f=fixture();await assert.rejects(auditCardPhysical(f.env,-1,f.query));await assert.rejects(auditCardPhysical(f.env,0,async()=>({rows:[{page:{total:2,items:[]}}]})));assert.equal(f.calls.length,0);});
