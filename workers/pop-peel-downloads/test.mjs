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

test("D1 Studio API and version probe are exposed only with explicit preview D1 binding",async()=>{
 const preview={PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true",STUDIO_DB:{}};
 const version=await call("/__pp_d1_preview_version",preview);
 assert.equal(version.status,200);
 assert.deepEqual(await version.json(),{service:"pop-peel-downloads-studio-d1-preview",revision:"pp-d1-preview-20261208-r6"});
 const denied=await call("/studio/api/v1/setting?key=pp_calendar_probe",preview);
 assert.equal(denied.status,403);
 assert.deepEqual(await denied.json(),{error:"admin_authorization_required"});
 const noBinding=await call("/__pp_d1_preview_version",{PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(noBinding.status,503);
 assert.deepEqual(await noBinding.json(),{error:"preview_storage_disabled"});
 const noFlag=await call("/__pp_d1_preview_version",{PP_NEON_TARGET:"preproduction",STUDIO_DB:{}});
 assert.equal(noFlag.status,503);
 const production=await call("/__pp_d1_preview_version",{...preview,PP_NEON_TARGET:"production"});
 assert.notEqual(production.status,200);
});
test("Studio preview CORS preflight is handled by the D1 API, not the download endpoint",async()=>{
 const response=await worker.fetch(new Request("https://downloads.thelaunchera.com/studio/api/v1/creative-resources",{method:"OPTIONS",headers:{Origin:"https://thelaunchera.com","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}}),{PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true",STUDIO_DB:{}});
 assert.equal(response.status,204);
 assert.equal(response.headers.get("Access-Control-Allow-Origin"),"https://thelaunchera.com");
});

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

test("import authorization rejects download signatures and expired or malformed claims without reading R2",async()=>{
 const before=reads;
 const c={aud:"pp-import-v1",uid:"12345678-1234-1234-1234-123456789abc",slug:"fixture",size:33,sha256:"a".repeat(64),exp:Math.floor(Date.now()/1000)+120};
 const sign=async claims=>{const p=Buffer.from(JSON.stringify(claims)).toString("base64url");const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return p+"."+Buffer.from(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode("pp-import-v1:"+p))).toString("base64url");};
 const invoke=t=>worker.fetch(new Request("https://downloads.thelaunchera.com/internal/verify-import",{method:"POST",headers:{Authorization:"Bearer "+t}}),env);
 for(const t of [await token(c),await sign({...c,exp:1}),await sign({...c,slug:"../fixture"}),await sign({...c,size:41943041}),await sign({...c,sha256:"bad"})])assert.equal((await invoke(t)).status,403);
 assert.equal(reads,before);
 assert.equal((await invoke(await sign(c))).status,404);
});
test("Worker verifies valid transparent PNG, rejects checksum mismatch and preserves conflicting original",async()=>{
 const {PNG}=await import("pngjs");
 const png=new PNG({width:32,height:32});
 for(let y=8;y<24;y++)for(let x=8;x<24;x++){const p=(y*32+x)*4;png.data[p]=200;png.data[p+3]=255;}
 const bytes=PNG.sync.write(png),sha=Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");
 const uid="12345678-1234-1234-1234-123456789abc",slug="fixture",original="originals/catalog/fixture.png",preview="previews/catalog-r2/v5/thumb/fixture.jpg",stage="_incoming/"+uid+"/"+sha+".png";
 const entries=new Map([[stage,{bytes,httpMetadata:{contentType:"image/png"}}]]);
 const object=k=>{const x=entries.get(k);return x?{size:x.bytes.length,httpMetadata:x.httpMetadata,arrayBuffer:async()=>Uint8Array.from(x.bytes).buffer}:null;};
 const bucket={get:async k=>object(k),head:async k=>object(k),put:async(k,b,o)=>{if(o.onlyIf&&entries.has(k))return null;entries.set(k,{bytes:Buffer.from(b),httpMetadata:o.httpMetadata});return object(k);}};
 const c={aud:"pp-import-v1",uid,slug,size:bytes.length,sha256:sha,exp:Math.floor(Date.now()/1000)+120};
 const invoke=async claims=>{const p=Buffer.from(JSON.stringify(claims)).toString("base64url");const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const s=Buffer.from(await crypto.subtle.sign("HMAC",k,new TextEncoder().encode("pp-import-v1:"+p))).toString("base64url");return worker.fetch(new Request("https://downloads.thelaunchera.com/internal/verify-import",{method:"POST",headers:{Authorization:"Bearer "+p+"."+s}}),{DOWNLOAD_SIGNING_SECRET:secret,ASSETS:bucket});};
 const corrupt=Buffer.from(bytes);corrupt[corrupt.length-1]^=1;
 entries.set(stage,{bytes:corrupt});assert.equal((await invoke(c)).status,422);assert.equal(entries.has(original),false);
 entries.set(stage,{bytes});entries.set(original,{bytes:corrupt});assert.equal((await invoke(c)).status,409);assert.deepEqual(entries.get(original).bytes,corrupt);
 entries.delete(original);const r=await invoke(c);assert.equal(r.status,200);const result=await r.json();assert.equal(result.preview_qa,"passed");assert.equal(result.sha256,sha);assert.deepEqual(entries.get(original).bytes,bytes);assert.equal(entries.get(preview).bytes.readUInt16BE(0),0xffd8);
 const jpeg=(await import("jpeg-js")).default.decode(entries.get(preview).bytes);assert.equal(jpeg.width,640);assert.equal(jpeg.height,640);
});


test("both preview entrypoints share revision and reject missing bindings",async()=>{
 const {default: dedicated}=await import("./studio-d1-entry.mjs");
 const req=new Request("https://qa-pp-d1-inventory-20261208-pop-peel-downloads.thelaunchera.workers.dev/__pp_d1_preview_version");
 const e={PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true",STUDIO_DB:{}};
 assert.deepEqual(await (await dedicated.fetch(req,e)).json(),await (await worker.fetch(req,e)).json());
 assert.equal((await dedicated.fetch(req,{})).status,503);
 assert.equal((await dedicated.fetch(req,{...e,PP_NEON_TARGET:"production"})).status,503);
});
