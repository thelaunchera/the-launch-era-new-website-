import test from "node:test";
import assert from "node:assert/strict";
import {renderMarketing,runMarketingCampaigns,handleMarketingUnsubscribe,handleMarketingOwnerPreview} from "./marketing-campaigns.mjs";
const id="12345678-1234-4234-8234-123456789abc",token=id+"."+"a".repeat(43);
const env={PP_NEON_TARGET:"production",PP_MARKETING_CAMPAIGNS_ENABLED:"true",RESEND_API_KEY:"re_fixture"};
const row=data=>({rows:[{data}]}),ready={enabled:true,signing_ready:true,address_ready:true},job={id,subscriber_id:id,email:"fixture@example.invalid",language:"es",source:"starter-freebie",step:"day1",kind:"sequence"};
function fixture({allow=true,provider=true,state=ready,jobData=job}={}){
 let claim=0,sendCount=0,finish=[],queries=[];
 const q=async(sql,p=[])=>{
  queries.push(sql);
  if(sql.includes("pp_marketing_ready"))return row(state);
  if(sql.includes("pp_marketing_reconcile"))return row(0);
  if(sql.includes("pp_marketing_setting")){
   if(p[0]==="pop_peel_sticker_drop_campaign")return row({status:"paused"});
   if(p[0]==="pp_marketing_mailing_address")return row("100 Example Road, Example City");
   return row({subject:"Una nota para ti",body:"Gracias por estar aquí.",cta:"Visitar la tienda",status:"published"});
  }
  if(sql.includes("pp_marketing_claim"))return row(claim++===0?jobData:null);
  if(sql.includes("pp_marketing_token"))return {rows:[{token}]};
  if(sql.includes("pp_email_visuals_get"))return row({});
  if(sql.includes("pp_marketing_authorize"))return {rows:[{ok:allow}]};
  if(sql.includes("pp_marketing_finish")){finish.push(p);return {rows:[{ok:true}]}}
  if(sql.includes("pp_marketing_unsubscribe")){assert.equal(p[0],token);return {rows:[{ok:true}]}}
  throw Error("unexpected query");
 };
 const send=async(url,opts)=>{
  sendCount++;assert.equal(url,"https://api.resend.com/emails");assert.equal(opts.headers["Idempotency-Key"],"pop-peel-email-"+id);
  const d=JSON.parse(opts.body);assert.deepEqual(d.to,[job.email]);assert.match(d.html,/email-visuals\/subscriber-day1-es\/logo/);assert.match(d.html,/email-visuals\/subscriber-day1-es\/hero/);assert.match(d.headers["List-Unsubscribe"],/\/marketing\/unsubscribe\?token=/);assert.equal(d.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");return provider?Response.json({id:"fixture-provider-id"}):new Response("",{status:503});
 };
 return {q,send,queries,finish,sends:()=>sendCount,deps:{queryFactory:()=>q,send}};
}
test("preview, unset flag and disabled cutover do not claim jobs or call Resend",async()=>{
 for(const e of [{...env,PP_NEON_TARGET:"preproduction"},{...env,PP_MARKETING_CAMPAIGNS_ENABLED:"false"}]){
  const f=fixture();assert.equal((await runMarketingCampaigns(e,f.deps)).enabled,false);assert.equal(f.queries.length,0);assert.equal(f.sends(),0);
 }
 const f=fixture({state:{...ready,enabled:false}});assert.equal((await runMarketingCampaigns(env,f.deps)).enabled,false);assert.equal(f.queries.length,1);assert.equal(f.sends(),0);
});
test("preserves old idempotency key, localized copy, footer, visual slots and receipt",async()=>{
 const f=fixture();const result=await runMarketingCampaigns(env,f.deps);
 assert.equal(result.sent,1);assert.equal(f.sends(),1);assert.deepEqual(f.finish,[[id,"sequence","fixture-provider-id",null]]);
});
test("provider failure is review, not successful; failed final authorization makes no send",async()=>{
 const f=fixture({provider:false});const res=await runMarketingCampaigns(env,f.deps);assert.equal(res.review,1);assert.deepEqual(f.finish,[[id,"sequence",null,"provider_unconfirmed"]]);
 const denied=fixture({allow:false});await runMarketingCampaigns(env,denied.deps);assert.equal(denied.sends(),0);assert.deepEqual(denied.finish,[[id,"sequence",null,"not_authorized"]]);
});
test("one-click unsubscribe requires POST, exact form and valid signature shape; no browser-origin bypass",async()=>{
 const f=fixture(),base="https://downloads.thelaunchera.com/marketing/unsubscribe";
 assert.equal((await handleMarketingUnsubscribe(new Request(base+"?token="+token),env,f.deps)).status,405);
 assert.equal((await handleMarketingUnsubscribe(new Request(base,{method:"POST",body:JSON.stringify({token}),headers:{Origin:"https://evil.invalid"}}),env,f.deps)).status,403);
 assert.equal((await handleMarketingUnsubscribe(new Request(base+"?token=bad",{method:"POST",body:"List-Unsubscribe=One-Click"}),env,f.deps)).status,400);
 const r=await handleMarketingUnsubscribe(new Request(base+"?token="+token,{method:"POST",body:"List-Unsubscribe=One-Click"}),env,f.deps);
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
});

test("legacy server mirror works during dormant cutover and requires exact server credential",async()=>{
 const base="https://downloads.thelaunchera.com/marketing/unsubscribe?token="+token,bridge="b".repeat(72);
 let calls=0;
 const query=async(sql,p)=>{calls++;assert.match(sql,/pp_marketing_legacy_optout/);assert.deepEqual(p,[token,bridge]);return {rows:[{state:"mirrored"}]}};
 const req=(value,body="List-Unsubscribe=One-Click")=>new Request(base,{method:"POST",headers:{"X-Pop-Peel-Worker":value},body});
 const r=await handleMarketingUnsubscribe(req(bridge),env,{queryFactory:()=>query});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,state:"mirrored"});
 assert.equal((await handleMarketingUnsubscribe(req("bad"),env,{queryFactory:()=>query})).status,403);
 assert.equal((await handleMarketingUnsubscribe(req(bridge,"bad"),env,{queryFactory:()=>query})).status,400);
 assert.equal(calls,1);
 const denied=await handleMarketingUnsubscribe(req(bridge),env,{queryFactory:()=>async()=>({rows:[{state:"denied"}]})});
 assert.equal(denied.status,403);
 const missing=await handleMarketingUnsubscribe(req(bridge),env,{queryFactory:()=>async()=>({rows:[{state:"legacy_only"}]})});
 assert.equal(missing.status,200);assert.equal((await missing.json()).state,"legacy_only");
});

test("owner preview reads Neon while campaigns paused, rejects recipient overrides and never claims or signs customer jobs",async()=>{
 const f=fixture(),e={...env,PP_MARKETING_CAMPAIGNS_ENABLED:"false",PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};
 const payload={family:"subscriber",language:"es",step:"day1",batch:id};
 const req=(d=payload)=>new Request("https://downloads.thelaunchera.com/marketing/owner-preview",{method:"POST",headers:{Origin:"https://thelaunchera.com"},body:JSON.stringify(d)});
 let sends=0;
 const deps={authorize:async()=>true,queryFactory:()=>f.q,send:async(url,opts)=>{
  sends++;const doc=JSON.parse(opts.body);assert.deepEqual(doc.to,["owner@example.invalid"]);assert.deepEqual(doc.headers,{});assert.match(doc.subject,/^\[Preview\]/);assert.match(doc.html,/email-visuals\/subscriber-day1-es\/hero/);assert.match(doc.html,/email-visuals\/subscriber-day1-es\/logo/);assert.equal(opts.headers["Idempotency-Key"],"pp-owner-preview-"+id+"-subscriber-es-day1");return Response.json({id:"fixture-preview-id"});
 }};
 assert.equal((await handleMarketingOwnerPreview(req(),e,{...deps,authorize:async()=>false})).status,403);
 assert.equal((await handleMarketingOwnerPreview(req({...payload,email:"other@example.invalid"}),e,deps)).status,400);
 assert.equal((await handleMarketingOwnerPreview(req(),{...e,PP_MARKETING_PREVIEW_EMAIL:undefined},deps)).status,503);
 assert.equal((await handleMarketingOwnerPreview(req(),e,deps)).status,200);
 assert.equal(sends,1);assert.ok(f.queries.every(q=>! /claim|finish|reconcile|marketing_token/.test(q)));
});


test("owner preview repeats only one ambiguous request with the exact original Resend key and payload",async()=>{
 const f=fixture(),e={...env,PP_MARKETING_CAMPAIGNS_ENABLED:"false",PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};
 const r=new Request("https://downloads.thelaunchera.com/marketing/owner-preview",{method:"POST",headers:{Origin:"https://thelaunchera.com"},body:JSON.stringify({family:"creative",language:"es",step:"day1",batch:id})});
 const opts=[],deps={authorize:async()=>true,queryFactory:()=>f.q,send:async(url,options)=>{
  opts.push({url,key:options.headers["Idempotency-Key"],body:options.body});
  if(opts.length===1)throw Error("transient network error");
  return Response.json({id:"accepted-preview-id"});
 }};
 const res=await handleMarketingOwnerPreview(r,e,deps);
 assert.equal(res.status,200);
 assert.equal((await res.json()).accepted,true);
 assert.equal(opts.length,2);
 assert.equal(opts[0].key,opts[1].key);
 assert.equal(opts[0].body,opts[1].body);
 assert.ok(f.queries.every(q=>!/claim|finish|reconcile|marketing_token/.test(q)));
});

test("owner preview definitive provider 422 is not retried",async()=>{
 const f=fixture(),e={...env,PP_MARKETING_CAMPAIGNS_ENABLED:"false",PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};
 const r=new Request("https://downloads.thelaunchera.com/marketing/owner-preview",{method:"POST",headers:{Origin:"https://thelaunchera.com"},body:JSON.stringify({family:"buyer",language:"en",step:"confirm",batch:id})});
 let sends=0;
 const res=await handleMarketingOwnerPreview(r,e,{authorize:async()=>true,queryFactory:()=>f.q,send:async()=>{sends++;return Response.json({name:"missing_required_field"},{status:422})}});
 assert.equal(res.status,502);assert.equal(sends,1);
 assert.equal((await res.json()).error,"provider_unconfirmed");
});

 test("visible bilingual unsubscribe button retains exact signed landing and one-click headers",async()=>{
  for(const language of ["en","es"]){
   const f=fixture();const doc=await renderMarketing(f.q,{...job,language},{http:async()=>new Response(null,{status:200})});
   const label=language==="es"?"Cancelar suscripción":"Unsubscribe from emails";
   assert.ok(doc.html.includes('href="https://thelaunchera.com/pop-and-peel/email/#unsubscribe='+token+'&amp;lang='+language+'"'));
   assert.ok(doc.html.includes('padding:13px 18px;color:#79425C;font-size:14px;line-height:20px;font-weight:bold;text-decoration:underline;border-radius:12px">'+label+'</a>'));
   assert.ok(doc.text.includes(label+": https://thelaunchera.com/pop-and-peel/email/#unsubscribe="+token+"&lang="+language));
   assert.ok(doc.html.includes("100 Example Road, Example City"));
   assert.equal(doc.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");
  }
 });

test("owner preview uses bounded manual redirect transport without native timeout",async()=>{
 const f=fixture(),e={...env,PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};
 const req=new Request("https://downloads.thelaunchera.com/marketing/owner-preview",{method:"POST",headers:{Origin:"https://thelaunchera.com"},body:JSON.stringify({family:"subscriber",language:"es",step:"confirm",batch:id})});
 let sends=0;const original=AbortSignal.timeout;
 try{AbortSignal.timeout=undefined;const res=await handleMarketingOwnerPreview(req,e,{authorize:async()=>true,queryFactory:()=>f.q,send:async(url,opts)=>{sends++;assert.equal(opts.redirect,"manual");assert.ok(opts.signal instanceof AbortSignal);return Response.json({id:"fixture-preview-id"})}});assert.equal(res.status,200);assert.equal(sends,1)}finally{AbortSignal.timeout=original}
});
test("owner preview refuses redirects without another provider request",async()=>{
 const f=fixture(),e={...env,PP_MARKETING_PREVIEW_EMAIL:"owner@example.invalid"};let sends=0;
 const req=new Request("https://downloads.thelaunchera.com/marketing/owner-preview",{method:"POST",headers:{Origin:"https://thelaunchera.com"},body:JSON.stringify({family:"subscriber",language:"es",step:"confirm",batch:id})});
 const res=await handleMarketingOwnerPreview(req,e,{authorize:async()=>true,queryFactory:()=>f.q,send:async()=>{sends++;return new Response(null,{status:302,headers:{Location:"https://example.invalid"}})}});assert.equal(res.status,502);assert.equal(sends,1)
});
