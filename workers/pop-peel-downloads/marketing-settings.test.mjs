import test from "node:test";
import assert from "node:assert/strict";
import {handleMarketingSettings} from "./marketing-settings.mjs";

const base="https://downloads.thelaunchera.com/studio/api/v1/marketing-settings",subject="11111111-1111-4111-8111-111111111111",token="e30."+Buffer.from(JSON.stringify({sub:subject})).toString("base64url")+".sig",env={PP_NEON_TARGET:"production",PP_NEON_DATABASE_URL:"configured",RESEND_API_KEY:"re_test"};
const req=(path="",options={})=>new Request(base+path,{...options,headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+token,...options.headers}});
const authorize=async()=>true;

test("authenticated reads and optimistic writes use restricted Neon functions",async()=>{
 const key="pop_peel_email_campaign",current={status:"paused",send_enabled:false},next={status:"active",send_enabled:true},calls=[];
 const queryFactory=()=>async(sql,params)=>{calls.push({sql,params});return {rows:[{data:sql.includes("_write")?next:current}]}};
 let r=await handleMarketingSettings(req("?key="+key),env,{authorize,queryFactory});assert.equal(r.status,200);assert.deepEqual(await r.json(),{key,value:current});
 r=await handleMarketingSettings(req("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"write",key,expected:current,value:next})}),env,{authorize,queryFactory});assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,value:next});assert.match(calls[1].sql,/pp_studio_marketing_setting_write/);
});

test("untrusted origins and write conflicts fail closed",async()=>{
 let r=await handleMarketingSettings(new Request(base,{headers:{Origin:"https://evil.example"}}),env,{authorize:async()=>{throw Error("not called")}});assert.equal(r.status,403);
 const error=Object.assign(new Error("changed"),{code:"40001"});
 r=await handleMarketingSettings(req("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"write",key:"pop_peel_email_campaign",expected:{},value:{}})}),env,{authorize,queryFactory:()=>async()=>{throw error}});assert.equal(r.status,409);
});

test("Resend image sync verifies R2, republishes the existing template and confirms Neon",async()=>{
 const alias="pop-peel-postpurchase-day1-en",image="https://pop-peel-previews.thelaunchera.workers.dev/marketing/email/"+"a".repeat(64)+".png",old={image_url:"old"},calls=[];
 const queryFactory=()=>async(sql,params)=>{calls.push({sql,params});return {rows:[{data:sql.includes("_write")?{image_url:image,alias,status:"published"}:old}]}};
 let template='<html><img src="https://thelaunchera.com/pop-and-peel/assets/pop-peel-hero.png"></html>';
 const http=async(url,options={})=>{if(url===image)return new Response(new Uint8Array([137,80,78,71,13,10,26,10]));if(url.endsWith("/publish"))return Response.json({ok:true});if(options.method==="PATCH"){template=JSON.parse(options.body).html;return Response.json({ok:true})}return Response.json({status:"published",html:template})};
 const r=await handleMarketingSettings(req("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"sync_resend_template_image",alias,image_url:image})}),env,{authorize,queryFactory,http});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true,alias,image_url:image,published:true});assert.match(template,new RegExp(image.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));assert.match(calls.at(-1).sql,/pp_studio_marketing_setting_write/);
});


test("marketing settings JSONB key order is not a false save error",async()=>{
 const value={status:"active",send_enabled:true,en:{image_url:"example",subject:"hello"},es:{subject:"hola",image_url:"example"}};
 const reordered={es:{image_url:"example",subject:"hola"},en:{subject:"hello",image_url:"example"},send_enabled:true,status:"active"};
 const r=await handleMarketingSettings(req("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"write",key:"pop_peel_sticker_drop_campaign",expected:{},value})}),env,{authorize,queryFactory:()=>async()=>({rows:[{data:reordered}]})});assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
});
test("sticker history is owner-only and uses Neon subject",async()=>{
 let calls=0;const queryFactory=()=>async(sql,p)=>{calls++;assert.match(sql,/pp_studio_neon_sticker_drop_history/);assert.deepEqual(p,[subject]);return {rows:[{data:{editions:[]}}]}};
 const denied=await handleMarketingSettings(req("?history=sticker-drop"),env,{authorize:async()=>false,queryFactory});assert.equal(denied.status,403);assert.equal(calls,0);
 const r=await handleMarketingSettings(req("?history=sticker-drop"),env,{authorize,queryFactory});assert.equal(r.status,200);assert.deepEqual(await r.json(),{editions:[]});assert.equal(calls,1);
});

test("operational settings route reads and writes only through dedicated Neon RPCs",async()=>{
 const key="pop_peel_content_progress",value={post:{state:"Listo"}},ops=base.replace("marketing-settings","operational-settings"),calls=[];
 const rreq=(suffix="",options={})=>new Request(ops+suffix,{...options,headers:{Origin:"https://thelaunchera.com",Authorization:"Bearer "+token,...options.headers}});
 const queryFactory=()=>async(sql,p)=>{calls.push({sql,p});return {rows:[{data:value}]}};
 let r=await handleMarketingSettings(rreq("?key="+key),env,{authorize,queryFactory});assert.equal(r.status,200);assert.deepEqual(await r.json(),{key,value});assert.match(calls[0].sql,/pp_studio_ops_setting_read/);
 r=await handleMarketingSettings(rreq("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"write",key,expected:{},value})}),env,{authorize,queryFactory});assert.equal(r.status,200);assert.match(calls[1].sql,/pp_studio_ops_setting_write/);
 r=await handleMarketingSettings(rreq(),env,{authorize,queryFactory});assert.equal(r.status,400);
 r=await handleMarketingSettings(rreq("?key="+key),env,{authorize:async()=>false,queryFactory});assert.equal(r.status,403);
 r=await handleMarketingSettings(rreq("",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"sync_resend_template_image"})}),env,{authorize,queryFactory,http:async()=>{throw Error("no provider call")}});assert.equal(r.status,400);assert.equal(calls.length,2);
});
