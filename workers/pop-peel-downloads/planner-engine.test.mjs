import test from 'node:test';
import assert from 'node:assert/strict';
import {handlePlannerEngine as handle} from './planner-engine.mjs';
const origin='https://thelaunchera.com',token='Q'.repeat(43),id='11111111-1111-4111-8111-111111111111',version='2027.1';
const env={PP_NEON_TARGET:'production',PP_PLANNER_ENGINE_ENABLED:'true'};
const read={edition:'everyday',version},payload={preferences:{theme:'light'},pages:{}},save={...read,instance_id:id,expected_revision:0,payload};
const req=(action='read',body=read,opts={})=>new Request('https://downloads.thelaunchera.com/commerce/planner-engine/'+action,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json',...opts.headers},body:typeof body==='string'?body:JSON.stringify(body),...('method'in opts?{method:opts.method}: {})});
function fixture(record){const calls=[];return {calls,deps:{queryFactory:()=>async(sql,args)=>{calls.push({sql,args});return {rows:[{result:record}]}}}}}
test('read, correct edition and no-store',async()=>{const f=fixture({...read,instance_id:id,revision:0,payload:null});const res=await handle(req(),env,f.deps);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'private, no-store');assert.equal(res.headers.get('access-control-allow-origin'),origin);assert.deepEqual(f.calls[0].args,[token,'everyday',version]);assert.equal((await res.json()).instance_id,id)});
test('save and stale conflict, no automatic retry',async()=>{for(const [record,status] of [[{status:'saved',revision:1},200],[{status:'conflict',revision:1},409],[{status:'invalid_payload'},400],[null,404],[{status:'saved',revision:5},503]]){const f=fixture(record);assert.equal((await handle(req('save',save),env,f.deps)).status,status);assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0].args,[token,'everyday',version,id,0,JSON.stringify(payload)])}});
test('fail closed before Neon for invalid request or disabled env',async()=>{const f=fixture(null);for(const [request,e,status] of [[req('read',read,{headers:{Origin:'https://bad.invalid'}}),env,404],[req('read',read,{headers:{Authorization:''}}),env,401],[req('read',{...read,edition:'wedding'}),env,400],[req('read',{...read,edition:'mini'}),env,400],[req('read',{...read,version:'2028'}),env,400],[req('read',{...read,owner:'x'}),env,400],[req('save',{...save,expected_revision:-1}),env,400],[req('save',{...save,instance_id:'not-an-id'}),env,400],[req('read','{'),env,400],[req('read',' '.repeat(550001)),env,413],[req(),{...env,PP_PLANNER_ENGINE_ENABLED:'false'},503],[req(),{...env,PP_NEON_TARGET:'preproduction'},503]])assert.equal((await handle(request,e,f.deps)).status,status);assert.equal(f.calls.length,0)});
test('CORS preflight, unknown route, and invalid DB response',async()=>{const f=fixture({...read,instance_id:id,revision:0,payload:null,secret:'forbidden'});const pre=new Request(req().url,{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});assert.equal((await handle(pre,env,f.deps)).status,204);assert.equal(await handle(new Request('https://downloads.thelaunchera.com/other'),env,f.deps),null);assert.equal(f.calls.length,0);assert.equal((await handle(req(),env,f.deps)).status,503)});

test('claim requires separate activation and included artwork gate; save cannot provision access',async()=>{
 const record={...read,instance_id:id,revision:0,payload:null};
 for(const [flags,claim] of [[{},false],[{PP_PLANNER_ENGINE_CLAIM_ENABLED:'true'},false],[{PP_PLANNER_INCLUDED_STICKERS_ENABLED:'true'},false],[{PP_PLANNER_ENGINE_CLAIM_ENABLED:'true',PP_PLANNER_INCLUDED_STICKERS_ENABLED:'true'},true]]){
  const f=fixture(record),res=await handle(req(),{...env,...flags},f.deps);assert.equal(res.status,200);assert.equal(f.calls.length,1);assert.match(f.calls[0].sql,claim?/pp_planner_engine_claim\(/:/pp_planner_engine_read\(/);assert.deepEqual(f.calls[0].args,[token,'everyday',version]);
 }
 const enabled={...env,PP_PLANNER_ENGINE_CLAIM_ENABLED:'true',PP_PLANNER_INCLUDED_STICKERS_ENABLED:'true'};
 const denied=fixture(null);assert.equal((await handle(req(),enabled,denied.deps)).status,404);assert.equal(denied.calls.length,1);
 const wrong=fixture({...record,edition:'money'});assert.equal((await handle(req(),enabled,wrong.deps)).status,503);
 const saved=fixture({status:'saved',revision:1});assert.equal((await handle(req('save',save),enabled,saved.deps)).status,200);assert.match(saved.calls[0].sql,/pp_planner_engine_save\(/);
 const gated=fixture(record);assert.equal((await handle(req(),{...enabled,PP_PLANNER_ENGINE_ENABLED:'false'},gated.deps)).status,503);assert.equal(gated.calls.length,0);
});

import './planner-engine-media.test.mjs';

import './planner-engine-release.test.mjs';
import './planner-device-session.test.mjs';
