import test from "node:test";
import assert from "node:assert/strict";
import {handleCreativeStarterKit} from "./creative-starter-kit.mjs";

const base="https://downloads.thelaunchera.com/freebies/creative-starter-kit",resource={product:"canva",language:"en",title:"Canva planner",description:"Editable",category:"Creative resources",cover_url:"https://thelaunchera.com/pop-and-peel/assets/cover.png"};
const env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"configured",DOWNLOAD_SIGNING_SECRET:"s".repeat(48),RESEND_API_KEY:"re_test",PP_MARKETING_PREVIEW_EMAIL:"owner@example.com"};
const request=(method="GET",body,origin="https://thelaunchera.com")=>new Request(base,{method,headers:{Origin:origin,...(body?{"Content-Type":"application/json","CF-Connecting-IP":"192.0.2.8"}:{})},...(body?{body:JSON.stringify(body)}:{})});

test("catalog and status expose only safe public metadata",async()=>{
 const queryFactory=()=>async()=>({rows:[{data:[resource]}]});
 let r=await handleCreativeStarterKit(request(),env,{queryFactory});assert.equal(r.status,200);assert.deepEqual((await r.json()).resources,[resource]);
 r=await handleCreativeStarterKit(new Request(base+"/status"),env,{queryFactory});assert.equal(r.status,503);assert.deepEqual(await r.json(),{ready:false,count:1});
});

test("successful delivery uses the existing template and records the provider receipt",async()=>{
 const calls=[],claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Canva planner",source_url:"https://www.canva.com/design/example",cover_url:resource.cover_url,email_template_id:"template-1"};
 const queryFactory=()=>async(sql,params)=>{calls.push({sql,params});return {rows:[sql.includes("starter_claim")?{data:claim}:{ok:true}]}};
 const sent=[];const send=async(url,options)=>{sent.push({url,options,body:JSON.parse(options.body)});return Response.json({id:"provider_message_123"})};
 const r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"Hello@Example.com",marketing_consent:false,website:""}),env,{queryFactory,send});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:"accepted"});assert.equal(sent.length,2);
 assert.equal(sent[0].body.template.id,"template-1");assert.deepEqual(sent[0].body.template.variables,{RESOURCE_URL:claim.source_url,COVER_URL:claim.cover_url});assert.equal(sent[0].body.to[0],"hello@example.com");
 assert.match(calls[0].sql,/pp_creative_starter_claim/);assert.match(calls[1].sql,/pp_creative_starter_mark/);assert.equal(calls[1].params[1],"accepted");
});

test("accepted duplicates do not send another email",async()=>{
 const queryFactory=()=>async()=>({rows:[{data:{status:"received"}}]});let sends=0;
 const r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"hello@example.com",marketing_consent:true,website:""}),env,{queryFactory,send:async()=>{sends++;throw Error()}});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{status:"received"});assert.equal(sends,0);
});

test("rate limits, origin, shape and honeypot fail closed",async()=>{
 const limited=()=>async()=>({rows:[{data:{status:"limited",retry_after:600}}]});
 let r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory:limited});assert.equal(r.status,429);
 r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"hello@example.com",marketing_consent:false,website:"bot"}),env,{queryFactory:()=>async()=>{throw Error("no query")}});assert.equal(r.status,400);
 r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"hello@example.com",marketing_consent:false,website:""},"https://evil.example"),env,{queryFactory:()=>async()=>{throw Error("no query")}});assert.equal(r.status,403);
});


test("the four original JPG Canva/Notion covers remain eligible for delivery",async()=>{
 const products=["canva","notion"],languages=["en","es"];
 for(const product of products)for(const language of languages){
  const cover="https://thelaunchera.com/pop-and-peel/assets/pp-creative-freebie-"+product+"-"+language+".jpg";
  const entry={...resource,product,language,cover_url:cover};
  const claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Original resource",source_url:product==="canva"?"https://www.canva.com/d/original":"https://app.notion.com/p/original",cover_url:cover,email_template_id:"published-template"};
  const queryFactory=()=>async sql=>({rows:[sql.includes("starter_catalog")?{data:[entry]}:sql.includes("starter_claim")?{data:claim}:{ok:true}]});
  let sent=0;const send=async()=>{sent++;return Response.json({id:"provider_message_123"})};
  const catalog=await handleCreativeStarterKit(request(),env,{queryFactory,send});
  assert.equal(catalog.status,200,product+" "+language+" catalog");
  assert.equal((await catalog.json()).resources[0].cover_url,cover);
  const result=await handleCreativeStarterKit(request("POST",{product,language,email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory,send});
  assert.equal(result.status,200,product+" "+language+" delivery");
  assert.equal((await result.json()).status,"accepted");
  assert.equal(sent,2);
 }
});

test("untrusted or malformed cover URLs are rejected before sending",async()=>{
 const covers=["https://attacker.example/cover.jpg","https://thelaunchera.com/elsewhere/cover.jpg","https://thelaunchera.com/pop-and-peel/assets/cover.jpg?source=untrusted"];
 for(const cover of covers){
  const queryFactory=()=>async sql=>({rows:[sql.includes("starter_claim")?{data:{status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Rejected",source_url:"https://www.canva.com/d/original",cover_url:cover,email_template_id:"published-template"}}:{ok:true}]});
  let sent=0;
  const r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"en",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory,send:async()=>{sent++;return Response.json({id:"provider_message_123"})}});
  assert.equal(r.status,409);
  assert.equal(sent,0);
 }
});


test("ambiguous Resend transport is retried once using identical idempotency key and body",async()=>{
 const claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Canva planner",source_url:"https://www.canva.com/d/original",cover_url:"https://thelaunchera.com/pop-and-peel/assets/pp-creative-freebie-canva-es.jpg",email_template_id:"published-template"};
 const calls=[],queries=[];
 const queryFactory=()=>async(sql,p)=>{queries.push([sql,p]);return {rows:[sql.includes("starter_claim")?{data:claim}:{ok:true}]}};
 const send=async(url,opts)=>{calls.push({url,key:opts.headers["Idempotency-Key"],body:opts.body});if(calls.length===1)throw Error("transient connection interruption");return Response.json({id:"accepted-provider-id"})};
 const r=await handleCreativeStarterKit(request("POST",{product:"canva",language:"es",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory,send});
 assert.equal(r.status,200);
 assert.equal((await r.json()).status,"accepted");
 assert.equal(calls.length,3,"two matching customer attempts and one admin notice");
 assert.equal(calls[0].key,calls[1].key);
 assert.equal(calls[0].body,calls[1].body);
 assert.equal(queries.filter(([sql])=>sql.includes("starter_claim")).length,1);
 assert.equal(queries.find(([sql])=>sql.includes("starter_mark"))[1][1],"accepted");
});

test("definitive Resend 422 is not retried or reported as delivered",async()=>{
 const claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Notion planner",source_url:"https://app.notion.com/p/original",cover_url:"https://thelaunchera.com/pop-and-peel/assets/pp-creative-freebie-notion-es.jpg",email_template_id:"published-template"};
 let sends=0,marked;
 const queryFactory=()=>async(sql,p)=>{if(sql.includes("starter_mark"))marked=p;return {rows:[sql.includes("starter_claim")?{data:claim}:{ok:true}]}};
 const r=await handleCreativeStarterKit(request("POST",{product:"notion",language:"es",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory,send:async()=>{sends++;return Response.json({name:"missing_required_field"},{status:422})}});
 assert.equal(r.status,503);
 assert.equal((await r.json()).status,"failed");
 assert.equal(sends,1);
 assert.equal(marked[1],"failed");
 assert.equal(marked[2],null);
});

test("default Worker fetch preserves receiver and works without AbortSignal.timeout",async()=>{
 const originalFetch=globalThis.fetch, timeoutDescriptor=Object.getOwnPropertyDescriptor(AbortSignal,"timeout");
 const claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Notion planner",source_url:"https://app.notion.com/p/original",cover_url:resource.cover_url,email_template_id:"published-template"};
 const queryFactory=()=>async sql=>({rows:[sql.includes("starter_claim")?{data:claim}:{ok:true}]});
 let calls=0;
 try{
  Object.defineProperty(AbortSignal,"timeout",{configurable:true,value:undefined});
  globalThis.fetch=async function(url,options){
   assert.equal(this,globalThis);
   assert.ok(options.signal instanceof AbortSignal);
   calls++;
   return Response.json({id:"provider_message_123"});
  };
  const response=await handleCreativeStarterKit(request("POST",{product:"notion",language:"es",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory});
  assert.equal(response.status,200);assert.equal(calls,2);
 }finally{
  globalThis.fetch=originalFetch;
  if(timeoutDescriptor)Object.defineProperty(AbortSignal,"timeout",timeoutDescriptor);else delete AbortSignal.timeout;
 }
});
test("ambiguous conflict remains unknown and never changes idempotency key",async()=>{
 const claim={status:"claimed",id:"11111111-1111-4111-8111-111111111111",title:"Notion",source_url:"https://app.notion.com/p/original",cover_url:resource.cover_url,email_template_id:"published-template"};
 let marked;const keys=[];
 const queryFactory=()=>async(sql,p)=>{if(sql.includes("starter_mark"))marked=p;return {rows:[sql.includes("starter_claim")?{data:claim}:{ok:true}]}};
 const response=await handleCreativeStarterKit(request("POST",{product:"notion",language:"es",email:"hello@example.com",marketing_consent:false,website:""}),env,{queryFactory,send:async(_,options)=>{keys.push(options.headers["Idempotency-Key"]);return Response.json({},{status:409})}});
 assert.equal(response.status,503);assert.equal(marked[1],"unknown");assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
});
