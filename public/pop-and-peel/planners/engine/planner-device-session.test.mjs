import test from 'node:test';
import assert from 'node:assert/strict';
import {openPlannerDeviceSession,revokePlannerDeviceSession,openPlannerAdminSession} from './planner-device-session.mjs';

const proof='Q'.repeat(43),access='A'.repeat(43);
const response=(status=200,body={edition:'everyday',version:'2027.1',access_token:access,expires_at:'2027-06-12T00:00:00Z'})=>new Response(status===204?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});

test('exchanges a purchase proof without persisting it in the request URL',async()=>{
 let call;
 const result=await openPlannerDeviceSession({edition:'everyday',purchaseProof:proof,fetcher:async(url,options)=>{call={url,options};return response()}});
 assert.equal(result.accessToken,access);assert.equal(call.url,'https://downloads.thelaunchera.com/commerce/planner-engine/session');assert.equal(call.options.credentials,'include');assert.equal(call.options.headers.Authorization,'Bearer '+proof);assert.ok(!call.url.includes(proof));assert.deepEqual(JSON.parse(call.options.body),{edition:'everyday',version:'2027.1'});
});

test('resumes from the HttpOnly device cookie without a browser-stored credential',async()=>{
 let call;
 await openPlannerDeviceSession({edition:'everyday',fetcher:async(url,options)=>{call={url,options};return response()}});
 assert.equal(call.options.credentials,'include');assert.equal(call.options.headers.Authorization,undefined);assert.equal(call.options.cache,'no-store');
});

test('distinguishes denied sessions from temporary transport failures',async()=>{
 await assert.rejects(()=>openPlannerDeviceSession({edition:'everyday',fetcher:async()=>response(401,{})}),error=>error.code==='planner_session_denied');
 await assert.rejects(()=>openPlannerDeviceSession({edition:'everyday',fetcher:async()=>response(503,{})}),error=>error.code==='planner_session_temporary');
 await assert.rejects(()=>openPlannerDeviceSession({edition:'everyday',fetcher:async()=>{throw Error()}}),error=>error.code==='planner_session_temporary');
});

test('revocation uses the cookie and never requires the purchase proof',async()=>{
 let call;
 await revokePlannerDeviceSession({edition:'money',fetcher:async(url,options)=>{call={url,options};return response(204)}});
 assert.equal(call.options.method,'DELETE');assert.equal(call.options.credentials,'include');assert.equal(call.options.headers.Authorization,undefined);assert.deepEqual(JSON.parse(call.options.body),{edition:'money',version:'2027.1'});
});

test('admin session uses Neon relay and separate endpoint without a buyer credential or cookie',async()=>{
 let calls=[];const fetcher=async(url,options)=>{calls.push({url,options});return calls.length===1?Response.json({user:{emailVerified:true},session:{}},{headers:{'set-auth-jwt':'test.jwt.signature'}}):response()};
 const result=await openPlannerAdminSession({edition:'everyday',fetcher});assert.equal(result.accessToken,access);assert.equal(calls.length,2);
 assert.equal(calls[0].url,'https://downloads.thelaunchera.com/studio/pricing-auth/get-session');assert.equal(calls[0].options.credentials,'include');
 assert.equal(calls[1].url,'https://downloads.thelaunchera.com/commerce/planner-engine/admin-session');assert.equal(calls[1].options.credentials,'omit');assert.equal(calls[1].options.headers.Authorization,'Bearer test.jwt.signature');assert.deepEqual(JSON.parse(calls[1].options.body),{edition:'everyday',version:'2027.1'});
 for(const details of [{user:{emailVerified:false},session:{}},{user:{emailVerified:true}}]){let count=0;await assert.rejects(()=>openPlannerAdminSession({edition:'everyday',fetcher:async()=>{count++;return Response.json(details,{headers:{'set-auth-jwt':'test.jwt.signature'}})}}),e=>e.code==='planner_session_denied');assert.equal(count,1)}
});
