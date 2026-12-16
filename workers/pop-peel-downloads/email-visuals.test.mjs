import {generatedHeroes} from "./email-visual-generated.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {PNG} from "pngjs";
import {handleEmailVisuals,emailVisuals,applyPurchaseVisuals,emailTemplateIds} from "./email-visuals.mjs";
const base="https://downloads.thelaunchera.com/email-visuals",origin="https://thelaunchera.com";
const req=(path,method="GET",body,headers={})=>new Request(base+path,{method,body,headers:{Origin:origin,...headers}});
const row=(data)=>({rows:[{data}]});
function fixture(){
 const settings=new Map(),objects=new Map();let saves=0;
 const query=async(sql,p=[])=>{if(sql.includes("pp_everyday_welcome_settings_set")||sql.includes("pp_everyday_recovery_settings_set")){const current=settings.get(p[0])||{},expected=p[1]===null?null:JSON.parse(p[1]);if(JSON.stringify(current.welcome_copy??null)!==JSON.stringify(expected))throw Object.assign(Error("changed"),{code:"40001"});const copy=JSON.parse(p[2]);settings.set(p[0],{...current,welcome_copy:copy});return row(copy)}if(sql.includes("pp_everyday_welcome_copy")){const shell=JSON.parse(p[0]);assert.equal(p.length,2);assert.ok(sql.includes("null::text"));return row(JSON.stringify({...shell,html:shell.html.replace("</h1>",'</h1><table data-everyday-welcome="1"><tr><td>Fixture welcome</td></tr></table>')}))}if(sql.includes("pp_email_visuals_get"))return row(settings.get(p[0])||{});if(sql.includes("pp_email_visuals_list"))return row(Object.fromEntries(settings));if(sql.includes("pp_email_visuals_set")){saves++;const next={...settings.get(p[0]),[p[1]]:p[2]};settings.set(p[0],next);return row(next)}throw Error("unexpected query")};
 const bucket={get:async k=>objects.get(k)||null,head:async k=>objects.get(k)||null,put:async(k,v,m)=>{objects.set(k,{...m,size:v.length,body:v})}};
 const env={PP_NEON_TARGET:"production",ASSETS:bucket},deps={authorize:async()=>true,queryFactory:()=>query,http:async()=>{throw Error("public site unavailable")}};
 return {settings,objects,env,deps,query,saves:()=>saves};
}
const make=(r,g,b)=>{const png=new PNG({width:2,height:2});for(let i=0;i<16;i+=4){png.data[i]=r;png.data[i+1]=g;png.data[i+2]=b;png.data[i+3]=255}return PNG.sync.write(png)};
test("public image defaults are bundled real PNG/WebP bytes and not dependent on website",async()=>{
 const f=fixture(),logo=await handleEmailVisuals(req("/card-gift-es/logo"),f.env,f.deps),photo=await handleEmailVisuals(req("/card-gift-es/hero"),f.env,f.deps);
 assert.equal(logo.status,200);assert.equal(logo.headers.get("content-type"),"image/png");const a=PNG.sync.read(Buffer.from(await logo.arrayBuffer()));assert.ok(a.width>100&&a.height>30);
 assert.equal(photo.status,200);const kind=photo.headers.get("content-type"),raw=Buffer.from(await photo.arrayBuffer());if(Object.keys(generatedHeroes).length){assert.equal(kind,"image/jpeg");assert.equal(raw.subarray(0,3).toString("hex"),"ffd8ff");}else{assert.equal(kind,"image/webp");assert.equal(raw.subarray(8,12).toString(),"WEBP");}
 assert.equal((await handleEmailVisuals(req("/card-gift-es/logo","HEAD"),f.env,f.deps)).status,200);
 assert.equal((await handleEmailVisuals(req("/../../originals/private.png"),f.env,f.deps)),null);
 assert.equal((await handleEmailVisuals(req("/file/"+"a".repeat(64)+".png"),f.env,f.deps)).status,404);
});
test("logo and hero can be independently changed and restored; assets deduplicate and remain email-only",async()=>{
 const f=fixture(),data=make(255,12,170),hdr={"Content-Type":"image/png"};
 let r=await handleEmailVisuals(req("/admin/card-gift-es/logo","POST",data,hdr),f.env,f.deps);assert.equal(r.status,200);const logo=(await r.json()).url;
 r=await handleEmailVisuals(req("/admin/card-gift-es/hero","POST",data,hdr),f.env,f.deps);assert.equal(r.status,200);const hero=(await r.json()).url;
 assert.equal(logo,hero);assert.equal(f.objects.size,1);assert.equal(f.saves(),2);
 const art=await emailVisuals(f.query,"card-gift-es");assert.deepEqual(art,{logo,hero});
 const other=await emailVisuals(f.query,"card-gift-en");assert.match(other.logo,/card-gift-en\/logo/);
 const file=await handleEmailVisuals(new Request(logo),f.env,f.deps);assert.equal(file.status,200);assert.equal(file.headers.get("content-type"),"image/png");
 const reset=await handleEmailVisuals(req("/admin/card-gift-es/logo?reset=1","POST"),f.env,f.deps);assert.equal(reset.status,200);assert.match((await reset.json()).url,/card-gift-es\/logo/);assert.equal((await emailVisuals(f.query,"card-gift-es")).hero,hero);
 const listing=await handleEmailVisuals(req("/admin"),f.env,f.deps);const items=(await listing.json()).items;assert.equal(items.length,emailTemplateIds.length);assert.ok(items.find(x=>x.id==="card-gift-es").hero===hero);
});
test("reject unauthenticated or off-brand edits, invalid PNG, preview and arbitrary source URLs",async()=>{
 const f=fixture(),data=make(1,2,3),hdr={"Content-Type":"image/png"};
 assert.equal((await handleEmailVisuals(req("/admin/card-gift-es/logo","POST",data,hdr),f.env,{...f.deps,authorize:async()=>false})).status,403);
 assert.equal((await handleEmailVisuals(req("/admin/card-gift-es/logo","POST",data,{...hdr,Origin:"https://evil.invalid"}),f.env,f.deps)).status,404);
 assert.equal((await handleEmailVisuals(req("/admin/card-gift-es/logo","POST",new Uint8Array(40),hdr),f.env,f.deps)).status,400);
 assert.equal((await handleEmailVisuals(req("/admin/self-love-gym/logo","POST",data,hdr),f.env,f.deps)).status,400);
 assert.equal((await handleEmailVisuals(req("/card-gift-es/logo"),{...f.env,PP_NEON_TARGET:"preproduction"},f.deps)).status,503);assert.equal(f.saves(),0);
 let called;await handleEmailVisuals(req("/creative-notion-es/hero?source=https://evil.invalid/private"),f.env,{...f.deps,http:async u=>{called=u;throw Error()}});assert.equal(called,undefined);
});
test("purchase keeps actual product and bonus images and private links unless owner changes product photo",async()=>{
 const f=fixture(),html='<html><body><img src="https://thelaunchera.com/pop-and-peel/assets/checkout-logo-email.png" alt="Pop &amp; Peel Studio"><h1>Thanks</h1><img src="https://example.invalid/paid.jpg" alt="Purchased design"><img src="https://example.invalid/bonus.jpg" alt="Bonus"><a href="https://thelaunchera.com/pop-and-peel/download/#PRIVATE">Open</a></body></html>';
 let out=await applyPurchaseVisuals(html,"es",f.query);assert.match(out,/email-visuals\/purchase-es\/logo/);assert.match(out,/paid\.jpg/);assert.match(out,/bonus\.jpg/);assert.match(out,/#PRIVATE/);
 f.settings.set("purchase-es",{hero:"a".repeat(64)});out=await applyPurchaseVisuals(html,"es",f.query);assert.doesNotMatch(out,/paid\.jpg/);assert.match(out,/file\/a{64}\.png/);assert.match(out,/bonus\.jpg/);
 const noPhoto=await applyPurchaseVisuals("<body><h1>Thanks</h1></body>","en",f.query);assert.match(noPhoto,/purchase-en\/hero/);
});

test("generated production defaults preserve every original product image, not a generic envelope",async()=>{
 if(!Object.keys(generatedHeroes).length)return;
 assert.equal(Object.keys(generatedHeroes).length,8);
 assert.equal(new Set(Object.values(generatedHeroes)).size,8);
 const f=fixture();
 for(const [template,key] of [["creative-notion-es","creative-notion-es"],["creative-canva-en","creative-canva-en"],["mini-planner-es","mini-planner"],["purchase-en","general"],["card-gift-es","card-gift"]]){
  const response=await handleEmailVisuals(req("/"+template+"/hero"),f.env,f.deps);
  assert.equal(response.headers.get("content-type"),"image/jpeg");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(generatedHeroes[key],"base64"));
 }
});

test("Everyday welcome edits use existing authenticated storage, independent EN/ES and preserved artwork",async()=>{
 const f=fixture(),headers={"Content-Type":"application/json"},path="/admin/everyday-welcome-en/copy",copy={heading:"Welcome fixture",copy:"Meals & workouts",cta:"Open My Everyday",reminder:"Keep your private email."};
 f.settings.set("everyday-welcome-en",{logo:"a".repeat(64)});
 const edit=(expected,value=copy)=>req(path,"POST",JSON.stringify({expected,copy:value}),headers);
 assert.equal((await handleEmailVisuals(edit(null),f.env,{...f.deps,authorize:async()=>false})).status,403);
 assert.equal((await handleEmailVisuals(edit(null,{...copy,href:"https://evil.invalid"}),f.env,f.deps)).status,400);
 assert.equal((await handleEmailVisuals(edit(null,{...copy,cta:" "}),f.env,f.deps)).status,400);
 let r=await handleEmailVisuals(edit(null),f.env,f.deps);assert.equal(r.status,200);assert.deepEqual((await r.json()).copy,copy);
 assert.equal(f.settings.get("everyday-welcome-en").logo,"a".repeat(64));assert.equal(f.settings.has("everyday-welcome-es"),false);
 assert.equal((await handleEmailVisuals(edit(null),f.env,f.deps)).status,409);
 const listing=await handleEmailVisuals(req("/admin"),f.env,f.deps),items=(await listing.json()).items;
 assert.deepEqual(items.find(x=>x.id==="everyday-welcome-en").welcome_expected,copy);assert.equal(items.find(x=>x.id==="everyday-welcome-es").welcome_expected,null);
});
test("Everyday preview renders without purchase proof, sends only to configured owner and rejects caller recipient",async()=>{
 const f=fixture(),env={...f.env,PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid",RESEND_API_KEY:"re_fixture"},calls=[];
 const deps={...f.deps,http:async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body),headers:opts.headers});return Response.json({id:"fixture-preview-id"})}};
 const path="/admin/everyday-welcome-es/preview",id="11111111-1111-4111-8111-111111111111",headers={"Content-Type":"application/json"};
 assert.equal((await handleEmailVisuals(req(path,"POST",JSON.stringify({request_id:id,to:"other@example.invalid"}),headers),env,deps)).status,400);
 assert.equal(calls.length,0);
 assert.equal((await handleEmailVisuals(req(path,"POST",JSON.stringify({request_id:id}),headers),env,deps)).status,200);
 assert.equal(calls.length,1);assert.deepEqual(calls[0].body.to,["owner@example.invalid"]);assert.match(calls[0].body.subject,/^\[PRUEBA\]/);assert.match(calls[0].body.html,/data-everyday-welcome/);assert.doesNotMatch(calls[0].body.html,/#purchase=|#[A-Za-z0-9_-]{43}/);assert.match(calls[0].headers["Idempotency-Key"],/everyday-welcome-es/);
});

// Keep the recovery route regression in the existing email QA suite.
import './everyday-recovery.test.mjs';

test("Everyday recovery editor saves separate language copy and sends a safe owner-only preview",async()=>{
 const f=fixture(),headers={"Content-Type":"application/json"},path="/admin/everyday-recovery-es",copy={heading:"Vuelve <a> & organiza",copy:"Tu agenda privada",cta:"Abrir",reminder:"Conserva este correo"};
 f.settings.set("everyday-recovery-es",{logo:"a".repeat(64)});
 const edit=req(path+"/copy","POST",JSON.stringify({expected:null,copy}),headers);
 assert.equal((await handleEmailVisuals(edit,f.env,f.deps)).status,200);
 assert.equal(f.settings.get("everyday-recovery-es").logo,"a".repeat(64));
 assert.equal(f.settings.has("everyday-recovery-en"),false);
 assert.equal(f.settings.has("everyday-welcome-es"),false);
 const env={...f.env,PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid",RESEND_API_KEY:"re_fixture"},calls=[];
 const deps={...f.deps,http:async(url,opts)=>{calls.push(JSON.parse(opts.body));return Response.json({id:"fixture-preview-id"})}};
 const id="11111111-1111-4111-8111-111111111111";
 assert.equal((await handleEmailVisuals(req(path+"/preview","POST",JSON.stringify({request_id:id,to:"other@example.invalid"}),headers),env,deps)).status,400);
 assert.equal((await handleEmailVisuals(req(path+"/preview","POST",JSON.stringify({request_id:id}),headers),env,deps)).status,200);
 assert.equal(calls.length,1);assert.deepEqual(calls[0].to,["owner@example.invalid"]);assert.ok(calls[0].html.includes("Vuelve &lt;a&gt; &amp; organiza"));assert.ok(!calls[0].html.includes("/planners/everyday/#"));assert.ok(!calls[0].text.includes("/planners/everyday/#"));
});
