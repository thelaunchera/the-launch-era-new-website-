import test from "node:test";
import assert from "node:assert/strict";
import {createStudioAdminD1Api,authenticatedAdmin} from "./studio-d1-api.mjs";
const user="12345678-1234-4234-8234-123456789abc";
const url="https://preview.example/studio/api/v1/";
const auth=(path,method="GET",body,headers={})=>new Request(url+path,{method,headers:{Authorization:"Bearer header.payload.signature",Origin:"https://thelaunchera.com",...(body?{"Content-Type":"application/json"}:{}),...headers},body:body?JSON.stringify(body):undefined});
const db=()=>{
 const calls=[];let creativeRow=null;
 return {
  calls,
  prepare(sql){
   calls.push(sql);let args=[];
   const statement={
    bind(...values){calls.push(values);args=values;if(sql.startsWith("INSERT INTO studio_creative_resources"))creativeRow={id:values[0],product:values[1],language:values[2],title:values[3],description:values[4],category:values[5],source_url:values[6],cover_url:values[7],email_template_id:values[8],access_verified:values[9],rights_verified:values[10],published:values[11],archived:values[12],updated_at:values[13]};return statement;},
    all:async()=>({results:sql.includes("studio_capacity_daily")?[{day:"2026-12-08",bytes:8192,alert_level:0}]:sql.includes("studio_creative_resources")?[]:sql.includes("studio_settings")?[{key:"pp_calendar_demo",value:"{}"}]:[]}),
    first:async()=>sql.includes("SELECT id FROM studio_creative_resources WHERE product=?")?null:sql.includes("FROM studio_creative_resources WHERE id=?")?creativeRow:{value:"{}"},
    run:async()=>({success:true})
   };
   return statement;
  }
 };
};
const fixtureIssuer="https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech";
const env=(database)=>({PP_NEON_AUTH_ISSUER:fixtureIssuer,PP_NEON_AUTH_AUDIENCE:fixtureIssuer,PP_NEON_AUTH_JWKS_URL:fixtureIssuer+"/neondb/auth/.well-known/jwks.json",PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true",STUDIO_DB:database});
const authorized=async()=>true;
test("unconfigured/production route fails before accessing D1",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 assert.equal((await handler(auth("capacity"),{...env(database),PP_NEON_TARGET:"production"})).status,503);
 assert.equal((await handler(auth("capacity"),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:undefined})).status,503);
 assert.equal(database.calls.length,0);
});
test("unauthenticated user cannot query D1, including explicit denial",async()=>{
 const database=db();
 const handler=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await handler(auth("settings"),env(database))).status,403);
 assert.equal(database.calls.length,0);
});
test("Neon JWT signature, issuer, expiry and administrative subject are verified",async()=>{
 const issuer="https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech";
 const pair=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]);
 const jwk={...await crypto.subtle.exportKey("jwk",pair.publicKey),kid:"qa-key"};
 const now=Math.floor(Date.now()/1000);
 const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
 async function token(overrides={}){
  const input=encode({alg:"EdDSA",kid:"qa-key"})+"."+encode({iss:issuer,aud:issuer,sub:user,iat:now,exp:now+300,...overrides});
  return input+"."+Buffer.from(await crypto.subtle.sign("Ed25519",pair.privateKey,new TextEncoder().encode(input))).toString("base64url");
 }
 const http=async(url)=>{assert.equal(url,issuer+"/neondb/auth/.well-known/jwks.json");return Response.json({keys:[jwk]});};
 let queries=0;
 const queryFactory=()=>async(sql,args)=>{queries++;assert.equal(sql,"SELECT public.pp_studio_neon_admin_allowed($1::uuid) AS allowed");assert.deepEqual(args,[user]);return {rows:[{allowed:true}]};};
 const req=t=>auth("capacity","GET",undefined,{Authorization:"Bearer "+t});
 const valid=await token();
 assert.equal(await authenticatedAdmin(req(valid),http,env(db()),queryFactory),true);
 for(const invalid of [await token({iss:"https://supabase.example"}),await token({aud:"wrong"}),await token({exp:now-1}),await token({sub:"invalid"}),valid.slice(0,valid.lastIndexOf(".")+1)+"AAAA","header.payload.signature"]){
  assert.equal(await authenticatedAdmin(req(invalid),http,env(db()),queryFactory),false);
 }
 assert.equal(queries,1);
 await assert.rejects(authenticatedAdmin(req(valid),http,{...env(db()),PP_NEON_AUTH_JWKS_URL:"https://evil.example/jwks"},queryFactory),/admin_auth_configuration/);
 await assert.rejects(authenticatedAdmin(req(valid),http,{...env(db()),PP_NEON_AUTH_AUDIENCE:undefined},queryFactory),/admin_auth_configuration/);
 await assert.rejects(authenticatedAdmin(req(valid),async()=>{throw Error("network");},env(db()),queryFactory),/admin_auth_connectivity/);
 await assert.rejects(authenticatedAdmin(req(valid),async()=>Response.json({keys:[]}),env(db()),queryFactory),/admin_auth_jwks/);
 assert.equal(await authenticatedAdmin(req(valid),http,env(db()),()=>async()=>({rows:[{allowed:false}]})),false);
 assert.equal(await authenticatedAdmin(req(valid),http,{...env(db()),PP_NEON_TARGET:"production"},queryFactory),false);
});
test("write whitelist rejects commercial and unknown settings",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const blocked=await handler(auth("settings","POST",{key:"shop_checkout_enabled",value:{enabled:true}}),env(database));
 assert.equal(blocked.status,400);
 assert.equal(database.calls.length,0);
 const accepted=await handler(auth("settings","POST",{key:"pp_calendar_demo",value:{note:"draft"}}),env(database));
 assert.equal(accepted.status,200);
 assert.equal(database.calls.length,2);
 assert.match(database.calls[0],/studio_settings/);
 assert.equal((await handler(auth("orders"),env(database))).status,404);
});
test("CORS is allowlisted, rejects unknown origin and unauthorized preflight",async()=>{
 const handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const req=new Request(url+"settings",{method:"OPTIONS",headers:{Origin:"https://untrusted.example","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}});
 assert.equal((await handler(req,env(db()))).status,403);
 const good=new Request(url+"settings",{method:"OPTIONS",headers:{Origin:"https://thelaunchera.com","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}});
 const res=await handler(good,env(db()));
 assert.equal(res.status,204);
 assert.equal(res.headers.get("Access-Control-Allow-Origin"),"https://thelaunchera.com");
 const workerPreview="https://qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev";
 const previewReq=new Request(url+"settings",{method:"OPTIONS",headers:{Origin:workerPreview,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}});
 const previewRes=await handler(previewReq,env(db()));
 assert.equal(previewRes.status,204);
 assert.equal(previewRes.headers.get("Access-Control-Allow-Origin"),workerPreview);
 const spoofed=new Request(url+"settings",{method:"OPTIONS",headers:{Origin:workerPreview+".untrusted.example","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"Authorization, Content-Type"}});
 assert.equal((await handler(spoofed,env(db()))).status,403);
});
test("draft writes are scoped to calendar/campaign/creative and never touch commerce",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const bad=await handler(auth("drafts","POST",{kind:"orders",title:"unsafe",payload:{}}),env(database));
 assert.equal(bad.status,400);
 assert.equal(database.calls.length,0);
 const good=await handler(auth("drafts","POST",{kind:"calendar",title:"Content plan",payload:{format:"reel"}}),env(database));
 assert.equal(good.status,200);
 assert.match(database.calls[0],/^INSERT INTO studio_drafts/);
});

test("email template listing is authenticated and read-only from the allowlisted D1 settings",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const denied=await handler(auth("email-templates"),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(denied.status,200);
 assert.match(database.calls[0],/SELECT key,value FROM studio_settings/);
 assert.match(database.calls[0],/pop_peel_%email_draft_%/);
 assert.match(database.calls[0],/pop_peel_sticker_drop_campaign/);
 assert.deepEqual((await denied.json()).items,[{key:"pp_calendar_demo",value:{}}]);
 const blockedDb=db(),blocked=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await blocked(auth("email-templates"),env(blockedDb))).status,403);
 assert.equal(blockedDb.calls.length,0);
});

test("Instagram calendar settings are admin-only, bounded and persisted in D1",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const value={items:[{date:"2026-12-10",caption:"QA draft",status:"draft"}]};
 const write=await handler(new Request("https://worker.example/studio/api/v1/settings",{method:"POST",headers:{Authorization:"Bearer valid",Origin:"https://thelaunchera.com","Content-Type":"application/json"},body:JSON.stringify({key:"pop_peel_instagram_calendar",value})}),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(write.status,200);
 assert.ok(database.calls.includes("INSERT INTO studio_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"));
 assert.ok(database.calls.some(v=>Array.isArray(v)&&v[0]==="pop_peel_instagram_calendar"));
 const read=await handler(new Request("https://worker.example/studio/api/v1/setting?key=pop_peel_instagram_calendar",{headers:{Authorization:"Bearer valid",Origin:"https://thelaunchera.com"}}),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(read.status,200);
 assert.ok(database.calls.includes("SELECT value FROM studio_settings WHERE key=?"));
 const denied=await handler(new Request("https://worker.example/studio/api/v1/settings",{method:"POST",headers:{Authorization:"Bearer valid",Origin:"https://thelaunchera.com","Content-Type":"application/json"},body:JSON.stringify({key:"stripe_prices",value:{price:1}})}),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(denied.status,400);
});

test("Creative Freebies metadata writes are bounded, verified and never accept request/customer fields",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const body={product:"wellness-planner",language:"en",title:"Wellness Planner",description:"Free planning resource",category:"planner",source_url:"https://www.canva.com/design/abc",cover_url:null,email_template_id:null,access_verified:false,rights_verified:false,published:false,archived:false};
 const saved=await handler(auth("creative-resources","POST",body),env(database));
 assert.equal(saved.status,200);
 const payload=await saved.json();
 assert.equal(payload.ok,true);
 assert.equal(payload.item.product,"wellness-planner");
 assert.equal(payload.item.title,"Wellness Planner");
 assert.ok(database.calls.some(x=>typeof x==="string"&&x.startsWith("INSERT INTO studio_creative_resources")));
 assert.ok(database.calls.some(x=>typeof x==="string"&&x.includes("SELECT id,product,language,title")));
 const blockedDb=db();
 const unsafe=await handler(auth("creative-resources","POST",{...body,email:"customer@example.com"}),env(blockedDb));
 assert.equal(unsafe.status,400);
 assert.equal(blockedDb.calls.length,0);
 const publishDb=db();
 const incomplete=await handler(auth("creative-resources","POST",{...body,published:true}),env(publishDb));
 assert.equal(incomplete.status,400);
 assert.equal(publishDb.calls.length,0);
 const untrustedDb=db();
 const untrusted=await handler(auth("creative-resources","POST",{...body,cover_url:"https://evil.example/cover.png"}),env(untrustedDb));
 assert.equal(untrusted.status,400);
 assert.equal(untrustedDb.calls.length,0);
 const deniedDb=db(),denied=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await denied(auth("creative-resources","POST",body),env(deniedDb))).status,403);
 assert.equal(deniedDb.calls.length,0);
});
test("Games Manager catalog reads and writes Neon while wedding sales verification stays read-only",async()=>{
 const base={version:1,currency:"USD",access_ready:true,sales_locked:false,checkout_enabled:true,updated_at:"2026-12-08T00:00:00.000Z",products:[
  {id:"missing-christmas-star",sku:"game-missing-christmas-star",cover:"/games/missing-christmas-star/assets/cover.webp",name_en:"Missing Star",name_es:"Estrella Perdida",description_en:"A cozy game",description_es:"Un juego acogedor",price_cents:299,published:true,sale_enabled:true,access_mode:"protected"},
  {id:"wedding-guest-quest",sku:"game-wedding-guest-quest",cover:"/games/wedding-guest-quest/index.html",name_en:"Wedding Quest",name_es:"Misión de Boda",description_en:"A wedding game",description_es:"Un juego de boda",price_cents:799,published:false,sale_enabled:false,access_mode:"protected",bundle_only:true,bundle_price_cents:799,bundle_name_en:"WEDDING & PARTY",bundle_name_es:"BODAS Y FIESTAS"}
 ]};
 const weddingVerification={status:"verified",test_order_passed:true};
 let current=structuredClone(base),calls=[];
 const neonQueryFactory=()=>async(sql,args=[])=>{
  calls.push({sql,args});
  if(sql.startsWith("SELECT key,value FROM public.studio_settings"))return {rows:[{key:"pop_peel_games_catalog",value:current},{key:"pop_peel_wedding_bundle_asset_verification",value:weddingVerification},{key:"pop_peel_wedding_bundle_sales_enabled",value:true}]};
  if(sql.startsWith("UPDATE public.studio_settings SET value=")){current=JSON.parse(args[0]);return {rows:[{value:current}]};}
  throw Error("unexpected Neon SQL");
 };
 const handler=createStudioAdminD1Api({verifyAdmin:authorized,neonQueryFactory});
 const read=await handler(auth("game-catalog"),env(db()));
 assert.equal(read.status,200);
 const readBody=await read.json();
 assert.equal(readBody.catalog.products.length,2);
 assert.equal(readBody.weddingVerification.status,"verified");
 assert.equal(readBody.weddingSalesEnabled,true);
 const next={...base,access_ready:false,sales_locked:true,checkout_enabled:false,products:base.products.map((p,i)=>({...p,name_en:i===0?"Missing Star Updated":p.name_en,price_cents:i===0?399:p.price_cents}))};
 const saved=await handler(auth("game-catalog","POST",{catalog:next}),env(db()));
 assert.equal(saved.status,200);
 const savedBody=await saved.json();
 assert.equal(savedBody.catalog.products[0].name_en,"Missing Star Updated");
 assert.equal(savedBody.catalog.products[0].price_cents,399);
 assert.equal(savedBody.catalog.checkout_enabled,true);
 assert.equal(savedBody.catalog.sales_locked,false);
 assert.equal(savedBody.catalog.access_ready,true);
 assert.equal(savedBody.catalog.products[1].sale_enabled,false);
 assert.equal(savedBody.catalog.products[1].price_cents,799);
 assert.equal(savedBody.weddingSalesEnabled,true);
 assert.equal(calls.filter(x=>x.sql.startsWith("UPDATE public.studio_settings")).length,1);
 assert.match(calls.find(x=>x.sql.startsWith("UPDATE public.studio_settings")).sql,/value->>'updated_at'/);
});
test("Games Manager cannot bypass Neon access readiness or alter Wedding sales gate",async()=>{
 const base={version:1,currency:"USD",access_ready:false,sales_locked:true,checkout_enabled:false,updated_at:"2026-12-08T00:00:00.000Z",products:[
  {id:"game-one",sku:"game-one",cover:"/games/game-one/index.html",name_en:"Game One",name_es:"Juego Uno",description_en:"A game",description_es:"Un juego",price_cents:299,published:true,sale_enabled:false,access_mode:"protected_pending"}
 ]};
 let updates=0;
 const neonQueryFactory=()=>async(sql,args=[])=>{
  if(sql.startsWith("SELECT key,value FROM public.studio_settings"))return {rows:[{key:"pop_peel_games_catalog",value:base},{key:"pop_peel_wedding_bundle_asset_verification",value:{}},{key:"pop_peel_wedding_bundle_sales_enabled",value:false}]};
  if(sql.startsWith("UPDATE public.studio_settings")){updates++;return {rows:[{value:JSON.parse(args[0])}]};}
  throw Error("unexpected Neon SQL");
 };
 const handler=createStudioAdminD1Api({verifyAdmin:authorized,neonQueryFactory});
 const bypass={...base,products:[{...base.products[0],sale_enabled:true}]};
 assert.equal((await handler(auth("game-catalog","POST",{catalog:bypass}),env(db()))).status,400);
 assert.equal(updates,0);
 const body={catalog:base,pop_peel_wedding_bundle_sales_enabled:true};
 assert.equal((await handler(auth("game-catalog","POST",body),env(db()))).status,400);
 assert.equal(updates,0);
 const denied=createStudioAdminD1Api({verifyAdmin:async()=>false,neonQueryFactory});
 assert.equal((await denied(auth("game-catalog"),env(db()))).status,403);
 assert.equal(updates,0);
});
test("creative metadata listing is paginated, admin-only and excludes request/customer data",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const ok=await handler(new Request(url+"creative-resources?after=&limit=20",{headers:{Authorization:"Bearer valid"}}),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(ok.status,200);
 assert.match(database.calls[0],/SELECT id,product,language,title,description,category,source_url,cover_url,email_template_id,access_verified,rights_verified,published,archived,updated_at FROM studio_creative_resources/);
 assert.doesNotMatch(database.calls[0],/\b(email|request|customer|recipient)\b/i);
 const blockedDb=db(),blocked=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await blocked(new Request(url+"creative-resources",{headers:{Authorization:"Bearer invalid"}}),{...env(blockedDb),PP_STUDIO_D1_PREVIEW_ENABLED:"true"})).status,403);
 assert.equal(blockedDb.calls.length,0);
});


test("integration snapshots are brand-scoped, aggregate-only and isolate failures",async()=>{
 const calls=[];
 const database={prepare(sql){const entry={sql,args:[]};calls.push(entry);return {bind(...args){entry.args=args;return this;},async first(){if(sql.includes("pp_instagram_snapshot"))return {account:"popandpeelstudio",synced_at:"2026-12-08T12:00:00Z"};if(sql.includes("email_analytics_snapshot"))throw Error("fixture unavailable");if(sql.includes("studio_metricool_approvals"))return {total:12,queued:2};if(sql.includes("studio_metricool_posts"))return {total:8,scheduled:3,published:4,synced_at:"2026-12-08T12:00:00Z"};throw Error("unexpected query");}};}};
 const handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const res=await handler(auth("integration-snapshots"),env(database));
 assert.equal(res.status,200);
 const result=await res.json();
 assert.deepEqual(result.approvals,{data:{total:12,queued:2},error:false});
 assert.deepEqual(result.posts,{data:{total:8,scheduled:3,published:4,synced_at:"2026-12-08T12:00:00Z"},error:false});
 assert.equal(result.instagram.data.account,"popandpeelstudio");
 assert.deepEqual(result.resend,{data:null,error:true});
 assert.deepEqual(calls.map(x=>x.args),[["popandpeelstudio"],[],["pop_and_peel"],["pop_and_peel"]]);
 assert.ok(calls.every(x=>x.sql.startsWith("SELECT")&&!x.sql.includes("SELECT *")));
 const denied=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await denied(auth("integration-snapshots"),env(database))).status,403);
 assert.equal(calls.length,4);
});
