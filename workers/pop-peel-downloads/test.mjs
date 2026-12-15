import "./cart-activity.test.mjs";
import "./inquiry-delivery.test.mjs";
import "./private-mixed-library.test.mjs";
import "./private-quest-rewards.test.mjs";
import "./private-game-asset.test.mjs";
import "./private-planner-file.test.mjs";
import "./studio-card-draft-upload.test.mjs";
import "./commerce-routes.test.mjs";
import './business-surprise.test.mjs';
import './planner-device-session.test.mjs';
import "./neon.test.mjs";
import "./studio-commerce-admin.test.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import worker, {cleanupIncoming,handleStudioLibrary} from "./worker.mjs";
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

test("Creative freebies use owner-only Neon reads and optimistic writes",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const resource={product:"canva",language:"en",title:"Fixture",source_url:"https://www.canva.com/design/fixture",cover_url:null,description:"",category:"Creative resources",email_template_id:null,access_verified:false,rights_verified:false,published:false,archived:false,updated_at:"2026-12-10T14:00:00.000Z",request_count:1,delivered_count:0};
 const registry={resources:[resource],requests:[{id:"22345678-1234-4234-8234-123456789abc",product:"canva",language:"en",email:"owner@example.com",requested_at:"2026-12-10T13:00:00.000Z",delivery_status:"accepted",provider_message_id:"fixture",marketing_consent:false}],total_requests:1};
 const calls=[],queryFactory=()=>async(sql,params)=>{calls.push({sql,params});return {rows:[{data:sql.includes("creative_freebies_read")?registry:resource}]};};
 const config={authorize:async()=>true,queryFactory},e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"};
 const headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 let response=await handleStudioLibrary(new Request("https://downloads.thelaunchera.com/studio/api/v1/library?kind=creative_freebies",{headers}),e,config);
 assert.equal(response.status,200);assert.deepEqual(await response.json(),registry);assert.match(calls[0].sql,/pp_studio_creative_freebies_read/);assert.deepEqual(calls[0].params,[subject]);
 const values={title:"Fixture",source_url:resource.source_url,cover_url:null,description:"",category:"Creative resources",email_template_id:null,access_verified:false,rights_verified:false,published:false,archived:false};
 response=await handleStudioLibrary(new Request("https://downloads.thelaunchera.com/studio/api/v1/library",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({kind:"creative_freebie_write",action:"update",product:"canva",language:"en",expected:{updated_at:resource.updated_at},values})}),e,config);
 assert.equal(response.status,200);assert.equal((await response.json()).ok,true);assert.match(calls[1].sql,/pp_studio_creative_freebie_write/);assert.equal(calls[1].params[0],subject);assert.equal(calls[1].params[1],"update");
 const denied=await handleStudioLibrary(new Request("https://downloads.thelaunchera.com/studio/api/v1/library?kind=creative_freebies",{headers:{...headers,Origin:"https://untrusted.example"}}),e,{...config,queryFactory:()=>async()=>{throw Error("must not query")}});
 assert.equal(denied.status,403);
});

test("Bonus Vault admin read, pause, activation and authorization",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"},headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 let row={resource_key:"matcha-carousels",language:"en",title:"Fixture",source_page_count:50,enabled:true,license_owner_confirmed:true,adaptation_reviewed:true,copy_access_verified:true,updated_at:"2026-12-10T14:00:00Z"};
 const config={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{assert.equal(args[0],subject);if(sql.includes("bonus_resources_read"))return {rows:[{data:[row]}]};assert.match(sql,/bonus_resource_write/);if(args[3]!==row.enabled||args[4]!==row.updated_at)throw Object.assign(Error("stale"),{code:"40001"});row={...row,enabled:args[5],updated_at:args[5]?"2026-12-10T14:02:00Z":"2026-12-10T14:01:00Z"};return {rows:[{data:row}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library";
 const read=()=>handleStudioLibrary(new Request(url+"?kind=bonus_resources",{headers}),e,config);
 const write=(body,c=config)=>handleStudioLibrary(new Request(url,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)}),e,c);
 assert.equal((await (await read()).json()).rows[0].enabled,true);
 const payload={kind:"bonus_resource_write",resource_key:row.resource_key,language:"en",expected:true,updated_at:row.updated_at,enabled:false};
 assert.equal((await write(payload,{...config,authorize:async()=>false})).status,403);
 assert.equal((await write({...payload,extra:true})).status,400);
 assert.equal((await write(payload)).status,200);
 assert.equal((await (await read()).json()).rows[0].enabled,false);
 assert.equal((await write(payload)).status,409);
 assert.equal((await write({...payload,expected:false,updated_at:row.updated_at,enabled:true})).status,200);
 assert.equal((await (await read()).json()).rows[0].enabled,true);
});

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

test("Neon Preview diagnostics distinguish configuration fields without leaking values",async()=>{
 const {validatePopPeelNeonUrl,neonReadiness}=await import("./neon.mjs");
 const base="postgresql://pp_worker:fixture-password@ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";
 assert.equal(validatePopPeelNeonUrl(base,"preproduction"),base);
 const fixtures=[
  ["config_format","not-a-url"],
  ["config_protocol",base.replace("postgresql:","https:")],
  ["config_host",base.replace("ep-lucky-haze-be1p3uwe","ep-mute-hall-be5h4hlz")],
  ["config_user",base.replace("pp_worker","other")],
  ["config_port",base.replace(".tech/",".tech:5432/")],
  ["config_database",base.replace("/neondb","/other")],
  ["config_password_missing",base.replace(":fixture-password","")],
  ["config_tls",base.replace("sslmode=require","sslmode=disable")],
  ["config_fragment",base+"#fragment"],
 ];
 const e={PP_NEON_TARGET:"preproduction",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:secret};
 const req=new Request("https://preview.example/internal/neon-readiness",{headers:{Authorization:"Bearer "+secret}});
 const json=(d,status)=>Response.json(d,{status});
 for(const [code,value] of fixtures){
  assert.throws(()=>validatePopPeelNeonUrl(value,"preproduction"),err=>err.configCode===code&&!err.message.includes("fixture-password"));
  const response=await neonReadiness(req,{...e,PP_NEON_DATABASE_URL:value},json,{neonFactory:()=>{throw Error("must not connect");}});
  assert.equal(response.status,503);assert.deepEqual(await response.json(),{service:"pop-peel",database:"unavailable",diagnostic:code});
 }
 const denied=await neonReadiness(new Request(req.url),{...e,PP_NEON_DATABASE_URL:"not-a-url"},json);
 assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{error:"forbidden"});
 const ok=await neonReadiness(req,{...e,PP_NEON_DATABASE_URL:base},json,{neonFactory:()=>({query:async()=>[{name:"neondb",role:"pp_worker"}]})});
 assert.equal(ok.status,200);assert.deepEqual(await ok.json(),{service:"pop-peel",database:"connected"});
});


test("Stripe TEST webhook remains disabled on production and without staging flags",async()=>{
 const {handleStripeTestWebhook}=await import("./stripe-test-webhook.mjs");
 const connection="postgresql://pp_worker:fixture-only@ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";
 const e={PP_NEON_DATABASE_URL:connection,PP_NEON_TARGET:"preproduction",PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",PP_STAGING_WEBHOOK:"true",STRIPE_TEST_WEBHOOK_SECRET:"whsec_test_fixture_12345"};
 const req=()=>new Request("https://test.example/stripe/webhook",{method:"POST",body:"{}"});
 assert.equal((await worker.fetch(req(),{...e,PP_NEON_TARGET:"production"})).status,503);
 assert.equal((await worker.fetch(req(),{...e,PP_STAGING_WEBHOOK:"false"})).status,503);
 assert.equal((await worker.fetch(req(),{...e,STRIPE_TEST_WEBHOOK_SECRET:undefined})).status,503);
 assert.equal((await worker.fetch(req(),{...e})).status,400);
 assert.equal((await handleStripeTestWebhook(req(),{...e,PP_DATABASE_IS_STAGING:"false"})).status,503);
});

test("Stripe TEST signed webhook confirms only preproduction RPC; never sends email or grants R2",async()=>{
 const {handleStripeTestWebhook}=await import("./stripe-test-webhook.mjs");
 const order="12345678-1234-4234-8234-123456789abc";
 const secret="whsec_test_fixture_12345";
 const e={PP_NEON_DATABASE_URL:"postgresql://pp_worker:fixture-only@ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require",PP_NEON_TARGET:"preproduction",PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",PP_STAGING_WEBHOOK:"true",STRIPE_TEST_WEBHOOK_SECRET:secret,ASSETS:{get(){throw Error("R2 must not be touched")}}};
 const event={id:"evt_testFixture123",type:"checkout.session.completed",livemode:false,data:{object:{object:"checkout.session",id:"cs_test_Fixture123",livemode:false,mode:"payment",payment_status:"paid",metadata:{store:"pop-peel",order_id:order},client_reference_id:order,customer_details:{email:"fixture@example.com"},amount_total:89,amount_subtotal:89,currency:"usd",total_details:{amount_tax:0},automatic_tax:{enabled:false},payment_intent:"pi_fixture123"}}};
 const body=JSON.stringify(event),now=1796740000;
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sign=async str=>Buffer.from(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(now+"."+str))).toString("hex");
 const sig=await sign(body);
 const request=(payload,signature=sig)=>new Request("https://test.example/stripe/webhook",{method:"POST",headers:{"Stripe-Signature":"t="+now+",v1="+signature},body:payload});
 const recorded=[];
 const factory=()=>({query:async(sql,params)=>{recorded.push({sql,params});return [{result:{paid:true,order_id:order,send:false,delivery_status:"test_suppressed"}}]}});
 const config={neonFactory:factory,now:()=>now};
 const wrong=await handleStripeTestWebhook(request(body,"0".repeat(64)),e,config);
 assert.equal(wrong.status,400);assert.equal(recorded.length,0);
 const valid=await handleStripeTestWebhook(request(body),e,config);
 assert.equal(valid.status,200);assert.deepEqual(await valid.json(),{received:true,delivery:"test_suppressed"});
 assert.equal(recorded.length,1);
 assert.match(recorded[0].sql,/^select public\.pp_confirm_verified_test_checkout\(/);
 assert.deepEqual(recorded[0].params,["evt_testFixture123",order,"cs_test_Fixture123","pi_fixture123",89,"usd","fixture@example.com"]);
 const live=JSON.stringify({...event,livemode:true});
 const rejected=await handleStripeTestWebhook(request(live,await sign(live)),e,config);
 assert.equal(rejected.status,422);assert.equal(recorded.length,1);
 const replay=await handleStripeTestWebhook(request(body),e,config);
 assert.equal(replay.status,200);assert.equal(recorded.length,2);
});

 test("Preview health is independent of private storage and preserves isolation",async()=>{
 const e={PP_NEON_TARGET:"preproduction",ASSETS:{list(){throw Error("must not access R2")}}};
 const r=await worker.fetch(new Request("https://preview.example/health"),e);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{service:"Pop & Peel Studio",status:"online",environment:"preview",storage:"disabled"});
 assert.equal((await worker.fetch(new Request("https://preview.example/download"),e)).status,503);
 });

test("Stripe readiness is preview-only and rejects unauthenticated callers before configuration disclosure",async()=>{
 const req=new Request("https://preview.example/internal/stripe-test-readiness");
 assert.equal((await worker.fetch(req,{PP_NEON_TARGET:"production"})).status,404);
 const e={PP_NEON_TARGET:"preproduction",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:secret};
 const r=await worker.fetch(req,e);assert.equal(r.status,403);assert.equal((await r.json()).error,"forbidden");
 assert.equal((await worker.fetch(req,{...e,PP_NEON_READINESS_ENABLED:"false"})).status,403);
});

test("Stripe TEST readiness rejects static probe-token auth and accepts no unsigned identity",async()=>{
 const e={PP_NEON_TARGET:"preproduction",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:"a".repeat(40)};
 const r=await worker.fetch(new Request("https://preview.example/internal/stripe-test-readiness",{headers:{Authorization:"Bearer "+"a".repeat(40)}}),e);
 assert.equal(r.status,403);assert.equal((await r.json()).error,"forbidden");
 const malformed=await worker.fetch(new Request("https://preview.example/internal/stripe-test-readiness",{headers:{Authorization:"Bearer abc.def.ghi"}}),e);
 assert.equal(malformed.status,403);
});


test("Public preview authorizes through Neon before storage; private and invalid IDs never read R2",async()=>{
 const {handlePublicPreview}=await import("./worker.mjs");
 let queries=0,reads=0;
 const e={PP_NEON_TARGET:"production",PP_PUBLIC_CATALOG_ENABLED:"true",ASSETS:{get:async()=>{reads++;throw Error("must not read")}}};
 const factory=()=>async(sql,params)=>{queries++;assert.equal(sql,"select public.pp_public_preview_source($1::text) as data");assert.deepEqual(params,["private-fixture"]);return {rows:[{data:null}]};};
 const call=(path,method="GET",config=e)=>handlePublicPreview(new Request("https://downloads.thelaunchera.com"+path,{method}),config,{queryFactory:factory});
 assert.equal((await call("/public/preview/private-fixture")).status,404);
 assert.equal((await call("/public/preview/private-fixture?review=1")).status,404);
 assert.equal((await call("/public/preview/%2e%2e%2fprivate-fixture")).status,404);
 assert.equal((await call("/public/preview/private-fixture","POST")).status,405);
 assert.equal((await call("/public/preview/private-fixture","GET",{...e,PP_NEON_TARGET:"preproduction"})).status,503);
 assert.equal((await call("/public/preview/private-fixture","GET",{...e,PP_PUBLIC_CATALOG_ENABLED:"false"})).status,503);
 assert.equal(queries,1);assert.equal(reads,0);
});

test("Public preview returns watermarked JPEG only, supports HEAD and check, fails closed on missing cache or bad legacy digest",async()=>{
 const {handlePublicPreview}=await import("./worker.mjs");
 const {renderPreview}=await import("./preview.mjs");
 const {PNG}=await import("pngjs");
 const png=new PNG({width:32,height:32});
 for(let y=8;y<24;y++)for(let x=8;x<24;x++){const p=(y*32+x)*4;png.data[p]=220;png.data[p+1]=80;png.data[p+2]=140;png.data[p+3]=255;}
 const jpg=renderPreview(PNG.sync.write(png),32,32);
 const sha=Buffer.from(await crypto.subtle.digest("SHA-256",jpg)).toString("hex");
 const cache="previews/catalog-r2/v5/thumb/fixture.jpg",legacy="previews/v4/thumb/fixture.jpg";
 let cacheOn=true,legacyOn=true,reads=[];
 const object=bytes=>({size:bytes.length,httpMetadata:{contentType:"image/jpeg"},arrayBuffer:async()=>Uint8Array.from(bytes).buffer});
 const e={PP_NEON_TARGET:"production",PP_PUBLIC_CATALOG_ENABLED:"true",ASSETS:{get:async k=>{reads.push(k);assert.ok([cache,legacy].includes(k),"Never read a private original for public requests");return k===cache&&cacheOn?object(jpg):k===legacy&&legacyOn?object(jpg):null;}}};
 const source={public_id:"fixture",legacy_key:legacy,legacy_size:jpg.length,legacy_sha256:sha};
 const call=(suffix="",method="GET")=>handlePublicPreview(new Request("https://downloads.thelaunchera.com/public/preview/fixture"+suffix,{method}),e,{queryFactory:()=>async()=>({rows:[{data:source}]})});
 let r=await call();assert.equal(r.status,200);assert.equal(r.headers.get("content-type"),"image/jpeg");assert.equal(r.headers.get("cache-control"),"no-store");assert.equal(r.headers.get("access-control-allow-origin"),"*");assert.deepEqual(Buffer.from(await r.arrayBuffer()),Buffer.from(jpg));assert.deepEqual(reads,[cache]);
 r=await call("","HEAD");assert.equal(r.status,200);assert.equal((await r.arrayBuffer()).byteLength,0);
 r=await call("?check=1");assert.equal((await r.json()).ready,true);
 cacheOn=false;r=await call();assert.equal(r.status,200);assert.equal(r.headers.get("x-asset-source"),"cloudflare-r2-legacy-preview");
 source.legacy_sha256="0".repeat(64);r=await call();assert.equal(r.status,503);assert.equal((await r.json()).error,"preview_not_ready");
 legacyOn=false;r=await call();assert.equal(r.status,503);
});

test("Marketing summary and subscriber pages are authenticated, bounded and read-only",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"},headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 const row={id:subject,email:"fixture@example.com",language:"en",consent_at:"2026-12-10T12:00:00Z",unsubscribed_at:null,email_verified_at:null};
 const summary={counts:{fitness_members:5,mini_requests:5,mini_confirmed:4,creative_products:3,creative_variants:5,creative_requests:8},total_subscribers:1,active_consent:1,subscribers:[row]};
 let calls=0;
 const config={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls++;assert.equal(args[0],subject);if(sql.includes("marketing_read"))return {rows:[{data:summary}]};assert.match(sql,/subscribers_read/);assert.equal(args[1],100);return {rows:[{data:[]}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library";
 const get=(qs,c=config,h=headers)=>handleStudioLibrary(new Request(url+qs,{headers:h}),e,c);
 let res=await get("?kind=marketing_summary");assert.equal(res.status,200);assert.deepEqual(await res.json(),summary);
 res=await get("?kind=marketing_subscribers&offset=100");assert.equal(res.status,200);assert.deepEqual(await res.json(),{rows:[],offset:100});
 assert.equal((await get("?kind=marketing_summary&offset=1")).status,400);
 assert.equal((await get("?kind=marketing_subscribers&offset=-1")).status,400);
 assert.equal((await get("?kind=marketing_subscribers&offset=1000001")).status,400);
 assert.equal((await get("?kind=marketing_summary",{...config,authorize:async()=>false})).status,403);
 assert.equal((await get("?kind=marketing_summary",config,{...headers,Origin:"https://untrusted.example"})).status,403);
 assert.equal(calls,2);
});

test("Card Club catalog and artwork reads use owner-only Neon metadata",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"},headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 const row={design_id:"vintage-new-fixture",language:"en",file_format:"png",expected_bytes:10000,verified_at:null};
 let calls=0;
 const config={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls++;assert.deepEqual(args,[subject]);return {rows:[{data:sql.includes("card_catalog_read")?[]:[row]}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library";
 const get=(qs,c=config)=>handleStudioLibrary(new Request(url+qs,{headers}),e,c);
 let res=await get("?kind=card_catalog");assert.equal(res.status,200);assert.deepEqual(await res.json(),{rows:[]});
 res=await get("?kind=card_artwork");assert.equal(res.status,200);assert.deepEqual(await res.json(),{rows:[row]});
 assert.equal((await get("?kind=card_artwork&offset=1")).status,400);
 assert.equal((await get("?kind=card_catalog",{...config,authorize:async()=>false})).status,403);
 assert.equal(calls,2);
 const bad={...config,queryFactory:()=>async()=>({rows:[{data:[{...row,object_path:"private.png"}]}]})};
 assert.equal((await get("?kind=card_artwork",bad)).status,503);
});

test("Card gifts read and atomic replacement use owner-only Neon contract",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"},headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 const original=Array.from({length:10},(_,i)=>"gift-"+i);let current=[...original];
 const cfg={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{assert.equal(args[0],subject);if(sql.includes("gifts_read"))return {rows:[{data:current}]};assert.match(sql,/gifts_write/);if(JSON.stringify(args[1])!==JSON.stringify(current))throw Object.assign(Error("stale"),{code:"40001"});current=[...args[2]];return {rows:[{data:current}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library";
 const read=()=>handleStudioLibrary(new Request(url+"?kind=card_gifts",{headers}),e,cfg);
 const write=(body,c=cfg)=>handleStudioLibrary(new Request(url,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)}),e,c);
 const ids=[...original.slice(0,9),"gift-new"],payload={kind:"card_gifts_write",expected:original,ids};
 assert.deepEqual(await (await read()).json(),{ids:original});
 assert.equal((await write(payload,{...cfg,authorize:async()=>false})).status,403);
 assert.equal((await write({...payload,ids:ids.slice(0,9)})).status,400);
 assert.equal((await write({...payload,ids:Array(10).fill("duplicate")})).status,400);
 assert.equal((await write(payload)).status,200);
 assert.deepEqual(await (await read()).json(),{ids});
 assert.equal((await write(payload)).status,409);
});


test("Integration snapshots preserve #1029 aggregate-only brand-scoped contract",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const e={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true"},headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 const at="2026-12-07T12:00:00Z",data={instagram:{data:{account:"popandpeelstudio",synced_at:at},error:false},resend:{data:null,error:true},approvals:{data:{total:1,queued:1},error:false},posts:{data:{total:44,scheduled:4,published:10,synced_at:at},error:false}};
 let calls=0;
 const config={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls++;assert.match(sql,/pp_studio_integration_snapshots/);assert.deepEqual(args,[subject]);return {rows:[{data}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library?kind=integration_snapshots";
 const get=(suffix="",c=config,h=headers)=>handleStudioLibrary(new Request(url+suffix,{headers:h}),e,c);
 let res=await get();assert.equal(res.status,200);assert.deepEqual(await res.json(),data);
 assert.equal((await get("&offset=1")).status,400);
 assert.equal((await get("",{...config,authorize:async()=>false})).status,403);
 assert.equal((await get("",config,{...headers,Origin:"https://untrusted.example"})).status,403);
 assert.equal(calls,1);
 for(const invalid of [{...data,instagram:{data:{account:"selflovegym",synced_at:at},error:false}},{...data,posts:{data:{...data.posts.data,total:1},error:false}},{...data,approvals:{data:{total:1,queued:1,email:"fixture@example.com"},error:false}}]){
  res=await get("",{...config,queryFactory:()=>async()=>({rows:[{data:invalid}]})});assert.equal(res.status,503);
 }
});


test("Storage inventory uses existing ledger, read-only R2 access and admin gate",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const data={inventory:[{bucket:"pop-peel-originals",total:2,verified:2,pending:0,copied:0,failed:0,verified_bytes:20000}],events:[],event_count:0,latest_event:null};
 let calls=0,lists=0;
 const env={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true",ASSETS:{async list(p){lists++;assert.deepEqual(p,{limit:1});return {objects:[]};}}};
 const opts={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls++;assert.match(sql,/pp_studio_storage_read/);assert.deepEqual(args,[subject]);return {rows:[{data}]};}};
 const url="https://downloads.thelaunchera.com/studio/api/v1/library?kind=storage_read",headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt};
 const get=(suffix="",e=env,o=opts,h=headers)=>handleStudioLibrary(new Request(url+suffix,{headers:h}),e,o);
 let res=await get();assert.equal(res.status,200);assert.deepEqual(await res.json(),{...data,r2_readable:true});
 assert.equal((await get("&offset=1")).status,400);assert.equal((await get("",env,{...opts,authorize:async()=>false})).status,403);assert.equal((await get("",env,opts,{...headers,Origin:"https://untrusted.example"})).status,403);assert.equal((await get("",{...env,PP_NEON_TARGET:"preproduction"})).status,503);
 assert.equal(calls,1);assert.equal(lists,1);
 res=await get("",{...env,ASSETS:{async list(){throw Error("unavailable");}}});assert.equal(res.status,200);assert.equal((await res.json()).r2_readable,false);
 res=await get("",env,{...opts,queryFactory:()=>async()=>({rows:[{data:{...data,inventory:[{...data.inventory[0],bucket:"other-project"}]}}]})});assert.equal(res.status,503);
});


test("Studio physical audit reads exact original and preview receipts without writes",async()=>{
 const {auditStudioR2Page}=await import("./studio-r2-audit.mjs");
 const {createHash}=await import("node:crypto");
 const original=new Uint8Array(33);original.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
 const preview=new Uint8Array([255,216,255,217]);
 const hash=b=>createHash("sha256").update(b).digest("hex");
 const id="fixture",revision="a".repeat(32),originalKey="originals/catalog/fixture.png",previewKey="previews/v5/thumb/fixture.jpg";
 const item=(kind,path,key,b,mime)=>({id,kind,path,receipt:{key,sha256:hash(b),size:b.length,mime,verified:true}});
 const items=[item("original","catalog/fixture.png",originalKey,original,"image/png"),item("preview","v5/thumb/fixture.jpg",previewKey,preview,"image/jpeg")];
 const page={total:1,revision,items};
 const objects=new Map([[originalKey,{b:original,mime:"image/png"}],[previewKey,{b:preview,mime:"image/jpeg"}]]);
 let reads=0;
 const env={ASSETS:{async head(k){const x=objects.get(k);return x?{size:x.b.length,etag:"stable",httpMetadata:{contentType:x.mime}}:null;},async get(k,p){reads++;assert.deepEqual(p,{onlyIf:{etagMatches:"stable"}});const x=objects.get(k);return {size:x.b.length,etag:"stable",body:{},httpMetadata:{contentType:x.mime},arrayBuffer:async()=>x.b.buffer};}}};
 let out=await auditStudioR2Page(env,page,0);
 assert.equal(out.checked,2);assert.equal(out.next,null);assert.deepEqual(out.results.map(x=>x.status),["verified_physical","verified_physical"]);assert.ok(!JSON.stringify(out).includes(originalKey));assert.equal(reads,2);
 const legacyKey="previews/v4/thumb/fixture.jpg";
 objects.set(legacyKey,{b:preview,mime:"image/jpeg"});
 const legacy=item("preview","v4/thumb/fixture.jpg",legacyKey,preview,"image/jpeg");
 out=await auditStudioR2Page(env,{...page,items:[items[0],legacy]},0);
 assert.equal(out.results[1].status,"verified_legacy_v4");
 out=await auditStudioR2Page(env,{...page,items:[items[0],{...legacy,receipt:{...legacy.receipt,sha256:"0".repeat(64)}}]},0);
 assert.equal(out.results[1].status,"integrity_mismatch");
 out=await auditStudioR2Page(env,{...page,items:[items[0],{...items[1],receipt:null}]},0);assert.equal(out.results[1].status,"missing_ledger");
 out=await auditStudioR2Page(env,{...page,items:[{...items[0],receipt:{...items[0].receipt,key:"private/other.png"}},items[1]]},0);assert.equal(out.results[0].status,"invalid_ledger");
 objects.delete(previewKey);out=await auditStudioR2Page(env,page,0);assert.equal(out.results[1].status,"missing_object");
 original[32]=1;out=await auditStudioR2Page(env,page,0);assert.equal(out.results[0].status,"integrity_mismatch");
 await assert.rejects(()=>auditStudioR2Page(env,{...page,items:[items[0],items[0]]},0));
});
test("Studio physical audit rejects non-admin, duplicate offset and preview before SQL",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt},url="https://downloads.thelaunchera.com/studio/api/v1/library?kind=storage_physical_audit&offset=0";
 const env={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true",ASSETS:{}};
 let calls=0;const opts={authorize:async()=>true,queryFactory:()=>async(sql,args)=>{calls++;assert.match(sql,/pp_studio_r2_audit_page/);assert.deepEqual(args,[subject,0]);return {rows:[{data:{total:0,revision:"a".repeat(32),items:[]}}]};}};
 const get=(suffix="",e=env,o=opts)=>handleStudioLibrary(new Request(url+suffix,{headers}),e,o);
 assert.equal((await get("",env,{...opts,authorize:async()=>false})).status,403);
 assert.equal((await get("&offset=5")).status,400);
 assert.equal((await get("",{...env,PP_NEON_TARGET:"preproduction"})).status,503);
 assert.equal(calls,0);
 const res=await get();assert.equal(res.status,200);assert.equal((await res.json()).checked,0);assert.equal(calls,1);
});


test("Natalia readback hashes four fixed private MP3s without writes or source-identity claim",async()=>{
 const {readNataliaAudioInventory,NATALIA_TRACKS}=await import("./studio-natalia-audio.mjs");
 const {createHash}=await import("node:crypto");
 const bytes=new Uint8Array([255,251,144,100,1,2,3,4]);
 const hash=createHash("sha256").update(bytes).digest("hex");
 let reads=0;
 const env={ASSETS:{head:async key=>{assert.ok(NATALIA_TRACKS.some(n=>key==="planner-audio/natalia/"+n));return {etag:"stable",size:bytes.length,httpMetadata:{contentType:"audio/mpeg"}};},get:async(key,opts)=>{reads++;assert.deepEqual(opts,{onlyIf:{etagMatches:"stable"}});return {etag:"stable",size:bytes.length,body:{},httpMetadata:{contentType:"audio/mpeg"},arrayBuffer:async()=>bytes.buffer};}}};
 let result=await readNataliaAudioInventory(env);assert.equal(reads,4);assert.equal(result.confirmed,4);assert.equal(result.source_comparison,"not_performed");assert.ok(result.rows.every(x=>x.sha256===hash));assert.ok(!JSON.stringify(result).includes("planner-audio/"));
 const originalHead=env.ASSETS.head;env.ASSETS.head=async k=>k.endsWith("close-day-en.mp3")?null:originalHead(k);
 result=await readNataliaAudioInventory(env);assert.equal(result.confirmed,3);assert.equal(result.rows[3].status,"missing_object");
 bytes[0]=0;result=await readNataliaAudioInventory(env);assert.equal(result.confirmed,0);assert.equal(result.rows[0].status,"invalid_mp3");
});
test("Natalia inventory uses production owner gate and rejects caller-supplied paths",async()=>{
 const subject="12345678-1234-4234-8234-123456789abc",jwt="x."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".x";
 const headers={Origin:"https://thelaunchera.com",Authorization:"Bearer "+jwt},url="https://downloads.thelaunchera.com/studio/api/v1/library?kind=natalia_audio_inventory";
 let reads=0;const env={PP_NEON_TARGET:"production",PP_STUDIO_PRICING_ENABLED:"true",ASSETS:{head:async()=>{reads++;return null;}}};
 const opts={authorize:async()=>true};
 const call=(suffix="",e=env,o=opts)=>handleStudioLibrary(new Request(url+suffix,{headers}),e,o);
 assert.equal((await call("",env,{authorize:async()=>false})).status,403);
 assert.equal((await call("&key=anything")).status,400);
 assert.equal((await call("",{...env,PP_NEON_TARGET:"preproduction"})).status,503);assert.equal(reads,0);
 const res=await call();assert.equal(res.status,200);assert.equal((await res.json()).confirmed,0);assert.equal(reads,4);
});


test("Private Natalia playback authorizes full planner before reading exact verified MP3",async()=>{
 const {handlePrivateNataliaPlayback}=await import("./studio-natalia-audio.mjs");
 const {createHash}=await import("node:crypto");
 const bytes=new Uint8Array([255,251,144,100,1,2,3,4]);
 const digest=createHash("sha256").update(bytes).digest("hex"),key="planner-audio/natalia/softer-day-es.mp3";
 const input={purchase_token:"A".repeat(43),edition:"everyday",lang:"es",track:"soft"};
 const source={key,bytes:bytes.length,mime:"audio/mpeg",sha256:digest};let queries=0,reads=0,heads=0;
 const e={PP_NEON_TARGET:"production",ASSETS:{head:async k=>{heads++;assert.equal(k,key);return {etag:"stable",size:bytes.length,httpMetadata:{contentType:"audio/mpeg"}};},get:async(k,o)=>{reads++;assert.equal(k,key);assert.deepEqual(o,{onlyIf:{etagMatches:"stable"}});return {etag:"stable",size:bytes.length,body:{},httpMetadata:{contentType:"audio/mpeg"},arrayBuffer:async()=>bytes.buffer};}}};
 const options=data=>({queryFactory:()=>async(sql,args)=>{queries++;assert.match(sql,/pp_private_planner_natalia_audio/);assert.deepEqual(args,[input.purchase_token,input.edition,input.lang,input.track]);return {rows:[{data}]};}});
 const request=(payload=input,origin="https://thelaunchera.com",suffix="",method="POST")=>new Request("https://downloads.thelaunchera.com/planner-audio"+suffix,{method,headers:{Origin:origin,"Content-Type":"application/json"},...(method==="POST"?{body:JSON.stringify(payload)}:{})});
 assert.equal((await handlePrivateNataliaPlayback(request(),e,options(null))).status,404);
 assert.equal((await handlePrivateNataliaPlayback(request({...input,track:"../soft"}),e,options(source))).status,404);
 assert.equal((await handlePrivateNataliaPlayback(request(input,"https://other.example"),e,options(source))).status,404);
 assert.equal((await handlePrivateNataliaPlayback(request(input,undefined,"?token=anything"),e,options(source))).status,404);
 assert.equal((await handlePrivateNataliaPlayback(request(input,undefined,"","GET"),e,options(source))).status,405);
 assert.equal((await handlePrivateNataliaPlayback(request(),{...e,PP_NEON_TARGET:"preproduction"},options(source))).status,503);
 assert.equal(queries,1);assert.equal(heads,0);assert.equal(reads,0);
 assert.equal((await handlePrivateNataliaPlayback(request(),e,options({...source,key:"other"}))).status,503);assert.equal(heads,0);
 const good=await handlePrivateNataliaPlayback(request(),e,options(source));assert.equal(good.status,200);assert.equal(good.headers.get("content-type"),"audio/mpeg");assert.equal(good.headers.get("cache-control"),"private, no-store");assert.deepEqual(new Uint8Array(await good.arrayBuffer()),bytes);
 assert.equal((await handlePrivateNataliaPlayback(request(),e,options({...source,sha256:"0".repeat(64)}))).status,503);
 assert.equal(reads,2);
 const preflight=new Request("https://downloads.thelaunchera.com/planner-audio",{method:"OPTIONS",headers:{Origin:"https://thelaunchera.com","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}});
 assert.equal((await worker.fetch(preflight,e)).status,204);
 assert.equal((await worker.fetch(request({...input,track:"invalid"}),e)).status,404);
});

test("planner download route reaches the actual Worker dispatcher before generic CORS handling",async()=>{
 const url="https://downloads.thelaunchera.com/commerce/planner-file?file=everyday_planner_en.pdf",origin="https://thelaunchera.com";
 const e={PP_NEON_TARGET:"production",PP_PLANNER_FILE_DELIVERY_ENABLED:"true",ASSETS:{head:async()=>{throw Error("must not read storage")}}};
 const pre=await worker.fetch(new Request(url,{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"}}),e);
 assert.equal(pre.status,204);assert.equal(pre.headers.get("Access-Control-Allow-Origin"),origin);
 const anon=await worker.fetch(new Request(url,{headers:{Origin:origin}}),e);
 assert.equal(anon.status,401);assert.deepEqual(await anon.json(),{error:"authorization_required"});
 const bad=await worker.fetch(new Request(url,{headers:{Origin:"https://invalid.example",Authorization:"Bearer "+"X".repeat(43)}}),e);
 assert.equal(bad.status,404);assert.equal(bad.headers.get("Access-Control-Allow-Origin"),null);
 const unknown=await worker.fetch(new Request(url,{headers:{Origin:origin,Authorization:"Bearer "+"X".repeat(43)}}),e);
 assert.equal(unknown.status,503);assert.deepEqual(await unknown.json(),{error:"unavailable"});
});

test("versioned planner engine and sticker routes dispatch privately and remain dormant by default",async()=>{
 const origin="https://thelaunchera.com",base="https://downloads.thelaunchera.com/commerce/planner-engine/";
 const names=["read","save","included-stickers","included-sticker-image","my-stickers","sticker-image"];
 let storage=0;const assets={head:async()=>{storage++;throw Error("unexpected storage")},get:async()=>{storage++;throw Error("unexpected storage")}};
 const e={PP_NEON_TARGET:"production",ASSETS:assets};
 const enabled={...e,PP_PLANNER_ENGINE_ENABLED:"true",PP_PLANNER_INCLUDED_STICKERS_ENABLED:"true",PP_PLANNER_OWNED_STICKERS_ENABLED:"true"};
 for(const name of names){
  const request=(method="POST",headers={},body={edition:"everyday",version:"2027.1"})=>new Request(base+name,{method,headers:{Origin:origin,"Content-Type":"application/json",...headers},...(method==="POST"?{body:JSON.stringify(body)}:{})});
  const pre=await worker.fetch(request("OPTIONS",{"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"}),e);
  assert.equal(pre.status,204);assert.equal(pre.headers.get("Access-Control-Allow-Origin"),origin);
  const off=await worker.fetch(request(),e);assert.equal(off.status,503);assert.deepEqual(await off.json(),{error:"unavailable"});assert.equal(off.headers.get("Cache-Control"),"private, no-store");
  const denied=await worker.fetch(request(),enabled);assert.equal(denied.status,401);assert.deepEqual(await denied.json(),{error:"authorization_required"});
  const preview=await worker.fetch(request(),{...enabled,PP_NEON_TARGET:"preproduction"});assert.equal(preview.status,503);
  const foreign=await worker.fetch(request("POST",{Origin:"https://untrusted.example"}),enabled);assert.equal(foreign.status,404);assert.equal(foreign.headers.get("Access-Control-Allow-Origin"),null);
  assert.equal((await worker.fetch(request("GET"),enabled)).status,405);
 }
 assert.equal(storage,0);
});


test("Public mascot only serves the fixed authorized transparent preview cache",async()=>{
 const {handlePublicMascot}=await import("./public-mascot.mjs");
 const {PNG}=await import("pngjs");
 const id="20261128-creator-coffee-and-work-girl",path="/public/mascot/"+id,key="previews/planner-mascot-v2/640/"+id+".png";
 const png=new PNG({width:640,height:640});png.data[3]=255;
 const bytes=PNG.sync.write(png,{colorType:6});
 let authorized=false,reads=0,queries=0,available=true,bad=false;
 const env={PP_NEON_TARGET:"production",PP_PUBLIC_CATALOG_ENABLED:"true",ASSETS:{get:async k=>{reads++;assert.equal(k,key);return available?{size:bytes.length,httpMetadata:{contentType:bad?"image/jpeg":"image/png"},arrayBuffer:async()=>Uint8Array.from(bytes).buffer}:null;}}};
 const queryFactory=()=>async(sql,params)=>{queries++;assert.equal(sql,"select public.pp_public_preview_source($1::text) as data");assert.deepEqual(params,[id]);return {rows:[{data:authorized?{public_id:id}:null}]};};
 const call=(p=path,method="GET",e=env)=>handlePublicMascot(new Request("https://downloads.thelaunchera.com"+p,{method}),e,{queryFactory});
 assert.equal((await call("/public/mascot/private")).status,404);
 assert.equal((await call(path+"?key=original")).status,404);
 assert.equal((await call(path,"POST")).status,405);
 assert.equal((await call(path,"GET",{...env,PP_PUBLIC_CATALOG_ENABLED:"false"})).status,503);
 assert.equal((await call()).status,404);assert.equal(reads,0);assert.equal(queries,1);
 authorized=true;let res=await call();assert.equal(res.status,200);assert.equal(res.headers.get("content-type"),"image/png");assert.equal(res.headers.get("cache-control"),"no-store");assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);
 res=await call(path,"HEAD");assert.equal(res.status,200);assert.equal((await res.arrayBuffer()).byteLength,0);
 bad=true;assert.equal((await call()).status,503);bad=false;available=false;assert.equal((await call()).status,503);
});
