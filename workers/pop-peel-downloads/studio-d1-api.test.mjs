import test from "node:test";
import assert from "node:assert/strict";
import {createStudioAdminD1Api,authenticatedAdmin} from "./studio-d1-api.mjs";
const user="12345678-1234-4234-8234-123456789abc";
const url="https://preview.example/studio/api/v1/";
const auth=(path,method="GET",body,headers={})=>new Request(url+path,{method,headers:{Authorization:"Bearer header.payload.signature",Origin:"https://thelaunchera.com",...(body?{"Content-Type":"application/json"}:{}),...headers},body:body?JSON.stringify(body):undefined});
const db=()=>{
 const calls=[];
 return {
  calls,
  prepare(sql){
   calls.push(sql);
   const statement={
    bind(...args){calls.push(args);return statement;},
    all:async()=>({results:sql.includes("studio_capacity_daily")?[{day:"2026-12-08",bytes:8192,alert_level:0}]:sql.includes("studio_settings")?[{key:"pp_calendar_demo",value:"{}"}]:[]}),
    first:async()=>({value:"{}"}),
    run:async()=>({success:true})
   };
   return statement;
  }
 };
};
const env=(database)=>({PP_NEON_TARGET:"preproduction",PP_STUDIO_D1_PREVIEW_ENABLED:"true",STUDIO_DB:database});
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
test("Neon JWT signature, issuer, expiry and admin membership",async()=>{
 const issuer="https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech";
 const pair=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]);
 const jwk={...await crypto.subtle.exportKey("jwk",pair.publicKey),kid:"test-key",alg:"EdDSA"};
 const encode=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const token=async claims=>{
  const input=encode({alg:"EdDSA",kid:"test-key"})+"."+encode(claims);
  return input+"."+Buffer.from(await crypto.subtle.sign("Ed25519",pair.privateKey,new TextEncoder().encode(input))).toString("base64url");
 };
 const claims={iss:issuer,sub:user,exp:Math.floor(Date.now()/1000)+60};
 const http=async()=>Response.json({keys:[jwk]});
 let calls=0;
 const queryFactory=()=>async(sql,args)=>{calls++;assert.equal(sql,"SELECT public.pp_is_studio_admin($1) AS allowed");assert.deepEqual(args,[user]);return {rows:[{allowed:true}]};};
 const req=t=>auth("capacity","GET",undefined,{Authorization:"Bearer "+t});
 const good=await token(claims);
 assert.equal(await authenticatedAdmin(req(good),http,env(db()),queryFactory),true);
 assert.equal(await authenticatedAdmin(req(good),http,env(db()),()=>async()=>({rows:[{allowed:false}]})),false);
 assert.equal(await authenticatedAdmin(req(await token({...claims,iss:"https://wrong.example"})),http,env(db()),queryFactory),false);
 assert.equal(await authenticatedAdmin(req(await token({...claims,exp:1})),http,env(db()),queryFactory),false);
 assert.equal(await authenticatedAdmin(req(await token({...claims,aud:"wrong"})),http,env(db()),queryFactory),false);
 const pieces=good.split(".");pieces[1]=encode({...claims,exp:claims.exp+1});
 assert.equal(await authenticatedAdmin(req(pieces.join(".")),http,env(db()),queryFactory),false);
 assert.equal(calls,1);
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

test("creative metadata listing is paginated, admin-only and excludes request/customer data",async()=>{
 const database=db(),handler=createStudioAdminD1Api({verifyAdmin:authorized});
 const ok=await handler(new Request(url+"creative-resources?after=&limit=20",{headers:{Authorization:"Bearer valid"}}),{...env(database),PP_STUDIO_D1_PREVIEW_ENABLED:"true"});
 assert.equal(ok.status,200);
 assert.match(database.calls[0],/SELECT id,product,language,title,description,category,source_url,cover_url,access_verified,rights_verified,published,archived,updated_at FROM studio_creative_resources/);
 assert.doesNotMatch(database.calls[0],/email|request|customer|recipient/i);
 const blockedDb=db(),blocked=createStudioAdminD1Api({verifyAdmin:async()=>false});
 assert.equal((await blocked(new Request(url+"creative-resources",{headers:{Authorization:"Bearer invalid"}}),{...env(blockedDb),PP_STUDIO_D1_PREVIEW_ENABLED:"true"})).status,403);
 assert.equal(blockedDb.calls.length,0);
});
