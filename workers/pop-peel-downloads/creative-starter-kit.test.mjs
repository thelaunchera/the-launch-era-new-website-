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
