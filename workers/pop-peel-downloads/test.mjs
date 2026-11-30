import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import worker from "./worker.mjs";
if(!globalThis.crypto) globalThis.crypto=webcrypto;
const secret="fixture-only-secret-not-for-production-123";
let reads=0;
const env={DOWNLOAD_SIGNING_SECRET:secret,ASSETS:{list:async()=>({}),get:async key=>{reads++;return key==="fixture.png"?{body:"fixture",size:7}:null;}}};
const call=(path,e=env,method="GET")=>worker.fetch(new Request("https://downloads.thelaunchera.com"+path,{method}),e);
async function token(claims){
 const payload=Buffer.from(JSON.stringify(claims)).toString("base64url");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(payload));
 return payload+"."+Buffer.from(sig).toString("base64url");
}
const claims=()=>({aud:"pop-peel-downloads",key:"fixture.png",exp:Math.floor(Date.now()/1000)+300});
test("health and default deny",async()=>{assert.equal((await call("/health")).status,200);assert.equal((await call("/")).status,403);assert.equal((await call("/download")).status,403);assert.equal(reads,0);});
test("valid signed download",async()=>{const res=await call("/download?token="+await token(claims()));assert.equal(res.status,200);assert.equal(await res.text(),"fixture");assert.match(res.headers.get("content-disposition"),/attachment/);});
test("expired, wrong audience, tampered and missing secret",async()=>{const before=reads;for(const c of [{...claims(),exp:1},{...claims(),aud:"other"}])assert.equal((await call("/download?token="+await token(c))).status,403);const t=await token(claims());assert.equal((await call("/download?token="+t.replace(/^[A-Za-z]/,x=>x==="A"?"B":"A"))).status,403);assert.equal((await call("/download?token="+t,{ASSETS:env.ASSETS})).status,503);assert.equal(reads,before);});
test("missing object and unsupported method",async()=>{assert.equal((await call("/download?token="+await token({...claims(),key:"missing.png"}))).status,404);assert.equal((await call("/download",env,"POST")).status,405);});
