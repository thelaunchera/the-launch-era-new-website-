import test from "node:test";
import assert from "node:assert/strict";
import {createStudioAdminD1Api} from "./studio-d1-api.mjs";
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
test("legacy session requires authenticated Supabase user AND matching admin membership",async()=>{
 const database=db(),calls=[];
 const http=async target=>{calls.push(String(target));
  if(String(target).includes("/auth/v1/user"))return Response.json({id:user});
  if(String(target).includes("/rest/v1/studio_admins"))return Response.json([{user_id:user}]);
  throw Error("Unexpected auth endpoint");
 };
 const handler=createStudioAdminD1Api({fetchImpl:http});
 const res=await handler(auth("capacity"),env(database));
 assert.equal(res.status,200);
 assert.equal(calls.length,2);
 assert.deepEqual((await res.json()).latest,{day:"2026-12-08",bytes:8192,alert_level:0});
 const wrong=createStudioAdminD1Api({fetchImpl:async target=>Response.json(String(target).includes("/auth/v1/user")?{id:user}:[{user_id:"00000000-0000-4000-8000-000000000000"}])});
 assert.equal((await wrong(auth("capacity"),env(db()))).status,403);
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
