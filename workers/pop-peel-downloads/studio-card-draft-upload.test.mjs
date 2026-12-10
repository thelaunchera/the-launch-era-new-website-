import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {PNG} from "pngjs";
import jpeg from "jpeg-js";
import {handleStudioCardDraftUpload} from "./studio-card-draft-upload.mjs";
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const subject="12345678-1234-4234-8234-123456789abc";
const jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
const pixels=Buffer.alloc(256*256*4);let seed=123456789;for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=i%4===3?255:seed>>>24;}
const png=PNG.sync.write({width:256,height:256,data:pixels}),jpg=jpeg.encode({width:256,height:256,data:pixels},90).data;
function request(bad=false){const form=new FormData();for(const [k,v] of Object.entries({design_id:"qa-card",title_en:"QA card",title_es:"Tarjeta QA",category:"birthday",collection:"QA cards",bg:"#ffffff",ink:"#191919"}))form.append(k,v);for(const lang of ["en","es"]){form.append("art_"+lang,new Blob([lang==="en"?png:jpg],{type:lang==="en"?"image/png":"image/jpeg"}),"original");form.append("preview_"+lang,new Blob([bad&&lang==="es"?new Uint8Array(10000):jpg],{type:"image/jpeg"}),"preview.jpg");}return new Request("https://downloads.thelaunchera.com/studio/api/v1/card-draft-upload",{method:"POST",headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt},body:form});}
function fixture(){const objects=new Map(),calls=[];const env={PP_NEON_TARGET:"production",PP_STUDIO_CARD_UPLOAD_ENABLED:"true",ASSETS:{async put(k,v,o){if(!objects.has(k))objects.set(k,{bytes:v.slice(0),meta:o.httpMetadata});return {};},async get(k){const o=objects.get(k);return o?{size:o.bytes.byteLength,httpMetadata:o.meta,arrayBuffer:async()=>o.bytes.slice(0)}:null;}}};const deps={authorize:async()=>true,queryFactory:()=>async(sql,params)=>{calls.push({sql,params});return {rows:[{data:sql.includes("register_verified_file")?{registered:true}:{design_id:"vintage-new-studio-qa-card",status:"draft",verified:true,file_count:4}}]};}};return {env,deps,objects,calls};}
test("card draft upload: four actual encoded PNG/JPEG images, verified immutable R2 reads and draft RPC",async()=>{const f=fixture();assert.ok(png.length>=10000&&jpg.length>=10000);const res=await handleStudioCardDraftUpload(request(),f.env,f.deps);assert.equal(res.status,200);assert.equal((await res.json()).file_count,4);assert.equal(f.objects.size,4);assert.equal(f.calls.length,5);assert.ok(f.calls.slice(0,4).every(x=>x.sql.includes("register_verified_file")));assert.match(f.calls[4].sql,/create_draft/);const receipts=JSON.parse(f.calls[4].params[2]);for(const x of receipts){const obj=f.objects.get(x.r2_key);assert.equal(x.size,obj.bytes.byteLength);assert.equal(x.sha256,Buffer.from(await crypto.subtle.digest("SHA-256",obj.bytes)).toString("hex"));}});
test("card upload rejects invalid fourth image before storage or SQL",async()=>{const f=fixture();assert.equal((await handleStudioCardDraftUpload(request(true),f.env,f.deps)).status,422);assert.equal(f.objects.size,0);assert.equal(f.calls.length,0);});
test("card upload rejects corrupt readback, non-admin, preview and disabled flag",async()=>{const f=fixture();f.env.ASSETS.get=async()=>({size:1});assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,409);assert.equal(f.calls.length,0);const a=fixture();assert.equal((await handleStudioCardDraftUpload(request(),a.env,{...a.deps,authorize:async()=>false})).status,403);assert.equal((await handleStudioCardDraftUpload(request(),{...a.env,PP_NEON_TARGET:"preproduction"},a.deps)).status,503);assert.equal((await handleStudioCardDraftUpload(request(),{...a.env,PP_STUDIO_CARD_UPLOAD_ENABLED:"false"},a.deps)).status,503);assert.equal(a.objects.size,0);});

test("existing binding: repeat immutable upload reads existing bytes without replacing originals",async()=>{
 const f=fixture();
 assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,200);
 const snapshot=Array.from(f.objects,([k,v])=>[k,Buffer.from(v.bytes).toString("hex")]);
 assert.equal((await handleStudioCardDraftUpload(request(),f.env,f.deps)).status,200);
 assert.equal(f.objects.size,4);
 assert.deepEqual(Array.from(f.objects,([k,v])=>[k,Buffer.from(v.bytes).toString("hex")]),snapshot);
});
