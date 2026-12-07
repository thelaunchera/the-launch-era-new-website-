import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import worker, {cleanupIncoming} from "./worker.mjs";
if(!globalThis.crypto) globalThis.crypto=webcrypto;
const secret="fixture-only-secret-not-for-production-123";
let reads=0;
const env={DOWNLOAD_SIGNING_SECRET:secret,ASSETS:{list:async()=>({}),head:async key=>key==="fixture.png"?{size:7}:null,get:async key=>{reads++;return key==="fixture.png"?{body:"fixture",size:7}:null;}}};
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

test("CORS allowlist and private signed GET and HEAD",async()=>{const t=await token(claims());for(const origin of ["https://thelaunchera.com","https://www.thelaunchera.com","https://untrusted.example"]){const req=(method,path,extra={})=>worker.fetch(new Request("https://downloads.thelaunchera.com"+path,{method,headers:{Origin:origin,...extra}}),env);const allowed=!origin.includes("untrusted");const pre=await req("OPTIONS","/download",{"Access-Control-Request-Method":"GET"});assert.equal(pre.status,allowed?204:403);const r=await req("GET","/download?token="+t);assert.equal(r.status,200);assert.equal(r.headers.get("Access-Control-Allow-Origin"),allowed?origin:null);assert.equal(r.headers.get("Vary"),"Origin");assert.equal(await r.text(),"fixture");const h=await req("HEAD","/download?token="+t);assert.equal(h.status,200);assert.equal(await h.text(),"");assert.equal((await req("GET","/download")).status,403);}});

test("cleanup removes only expired exact staging paths, including later pages",async()=>{
 const now=Date.UTC(2026,11,7),old=new Date(now-49*3600000),fresh=new Date(now-3600000);
 const key=(n)=>"_incoming/12345678-1234-1234-1234-123456789abc/"+n.repeat(64)+".png";
 const removed=[],calls=[];
 const bucket={list:async opt=>{calls.push(opt);return opt.cursor?{objects:[{key:key("c"),uploaded:old}],truncated:false}:{objects:[{key:key("a"),uploaded:old},{key:key("b"),uploaded:fresh},{key:"originals/catalog/foo.png",uploaded:old},{key:"previews/catalog-r2/v5/thumb/foo.jpg",uploaded:old},{key:"_incoming/unrelated.png",uploaded:old},{key:key("d"),uploaded:"invalid"}],truncated:true,cursor:"next"};},delete:async keys=>removed.push(...keys)};
 assert.equal(await cleanupIncoming(bucket,now),2);
 assert.deepEqual(removed,[key("a"),key("c")]);
 assert.ok(calls.every(c=>c.prefix==="_incoming/"));
 assert.equal(calls[1].cursor,"next");
});
