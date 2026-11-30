import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto,createHmac} from "node:crypto";
import worker from "./src/index.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const secret="fixture-only-123456789012345678901234567890";
const data=Buffer.from("%PDF-1.7 synthetic");
const payload={aud:"pop-peel-downloads",key:"planner-delivery/v2/everyday_planner_es.pdf",exp:Math.floor(Date.now()/1000)+300};
function token(p=payload){const v=Buffer.from(JSON.stringify(p)).toString("base64url");return v+"."+createHmac("sha256",secret).update("pp-download-v1:"+v).digest("base64url")}
let reads=0;
const env={DOWNLOAD_SIGNING_SECRET:secret,ASSETS:{async head(k){reads++;return k===payload.key?{size:data.length}:null},async get(k,opts){const r=opts?.range;return {body:r?data.subarray(r.offset,r.offset+r.length):data}}}};
const req=(p,opts)=>new Request("https://downloads.thelaunchera.com"+p,opts);
test("unsigned and tampered requests never read storage",async()=>{reads=0;for(const path of ["/d/invalid","/d/"+token()+"x","/originals/file.png"]){assert.equal((await worker.fetch(req(path),env)).status,404)}assert.equal(reads,0)});
test("expired, wrong audience and traversal tokens denied",async()=>{for(const p of [{...payload,exp:1},{...payload,aud:"other"},{...payload,key:"originals/../private.pdf"}])assert.equal((await worker.fetch(req("/d/"+token(p)),env)).status,404)});
test("authorized PDF and range",async()=>{const path="/d/"+token();const a=await worker.fetch(req(path),env);assert.equal(a.status,200);assert.equal(a.headers.get("content-type"),"application/pdf");assert.equal(await a.text(),data.toString());const b=await worker.fetch(req(path,{headers:{Range:"bytes=0-4"}}),env);assert.equal(b.status,206);assert.equal(await b.text(),"%PDF-");const c=await worker.fetch(req(path,{headers:{Range:"bytes=999-"}}),env);assert.equal(c.status,416)});
test("missing signing secret fails closed",async()=>{assert.equal((await worker.fetch(req("/d/"+token()),{ASSETS:env.ASSETS})).status,404)});
