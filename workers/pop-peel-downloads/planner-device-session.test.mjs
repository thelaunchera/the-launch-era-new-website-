import test from 'node:test';
import assert from 'node:assert/strict';
import {handlePlannerDeviceSession as handle} from './planner-device-session.mjs';

const origin='https://thelaunchera.com',proof='Q'.repeat(43),version='2027.1';
const env={PP_NEON_TARGET:'production',PP_PLANNER_ENGINE_ENABLED:'true',PP_PLANNER_ENGINE_CLAIM_ENABLED:'true',PP_PLANNER_DEVICE_SESSION_ENABLED:'true',DOWNLOAD_SIGNING_SECRET:'s'.repeat(48)};
const record={edition:'everyday',version,expires_at:'2027-06-12T00:00:00+00:00'};
const request=(method='POST',{authorization='',cookie='',body={edition:'everyday',version},headers={}}={})=>new Request('https://downloads.thelaunchera.com/commerce/planner-engine/session',{method,headers:{Origin:origin,'Content-Type':'application/json',...(authorization?{Authorization:'Bearer '+authorization}:{}),...(cookie?{Cookie:cookie}:{}),...headers},body:method==='OPTIONS'?undefined:JSON.stringify(body)});
const fixture=result=>{const calls=[];return {calls,deps:{queryFactory:()=>async(sql,args)=>{calls.push({sql,args});if(result instanceof Error)throw result;return {rows:[{result}]}}}}};

test('issues an HttpOnly device cookie and returns only a derived in-memory access token',async()=>{
 const f=fixture(record),response=await handle(request('POST',{authorization:proof}),env,f.deps),body=await response.json();
 assert.equal(response.status,200);assert.equal(response.headers.get('access-control-allow-credentials'),'true');assert.equal(body.edition,'everyday');assert.match(body.access_token,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(body.access_token,proof);
 const cookie=response.headers.get('set-cookie');assert.match(cookie,/^__Host-pp_planner_everyday=[A-Za-z0-9_-]{43};/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);assert.match(cookie,/SameSite=Strict/);assert.ok(!cookie.includes(proof));
 assert.match(f.calls[0].sql,/pp_planner_device_session_issue/);assert.equal(f.calls[0].args[0],proof);assert.match(f.calls[0].args[3],/^[a-f0-9]{64}$/);assert.match(f.calls[0].args[4],/^[a-f0-9]{64}$/);
});

test('resumes the same device without a purchase proof and derives a stable access token',async()=>{
 const issue=fixture(record),first=await handle(request('POST',{authorization:proof}),env,issue.deps),issued=await first.json(),cookie=first.headers.get('set-cookie').split(';')[0];
 const resume=fixture(record),second=await handle(request('POST',{cookie}),env,resume.deps),body=await second.json();
 assert.equal(second.status,200);assert.equal(body.access_token,issued.access_token);assert.match(resume.calls[0].sql,/pp_planner_device_session_resume/);assert.equal(resume.calls[0].args[2],'everyday');assert.equal(resume.calls[0].args[3],version);assert.ok(!JSON.stringify(resume.calls[0]).includes(proof));
});

test('clears denied cookies but preserves them on a temporary database failure',async()=>{
 const cookie='__Host-pp_planner_everyday='+('D'.repeat(43));
 const denied=await handle(request('POST',{cookie}),env,fixture(null).deps);assert.equal(denied.status,401);assert.match(denied.headers.get('set-cookie'),/Max-Age=0/);
 const temporary=await handle(request('POST',{cookie}),env,fixture(new Error('temporary')).deps);assert.equal(temporary.status,503);assert.equal(temporary.headers.get('set-cookie'),null);
 const unavailable=await handle(request('POST',{cookie}),env,{queryFactory:()=>{throw Error('configuration unavailable')}});assert.equal(unavailable.status,503);assert.equal(unavailable.headers.get('set-cookie'),null);
});

test('revokes the current edition cookie and fails closed before Neon',async()=>{
 const cookie='__Host-pp_planner_money='+('D'.repeat(43)),f=fixture(true),response=await handle(request('DELETE',{cookie,body:{edition:'money',version}}),env,f.deps);
 assert.equal(response.status,204);assert.match(response.headers.get('set-cookie'),/^__Host-pp_planner_money=;/);assert.match(f.calls[0].sql,/pp_planner_device_session_revoke/);
 const untouched=fixture(record);for(const [req,current,status] of [[request('POST',{authorization:proof,body:{edition:'wedding',version}}),env,400],[request('POST',{authorization:proof}),{...env,PP_PLANNER_DEVICE_SESSION_ENABLED:'false'},503],[request('POST',{authorization:proof,headers:{Origin:'https://bad.invalid'}}),env,404]])assert.equal((await handle(req,current,untouched.deps)).status,status);assert.equal(untouched.calls.length,0);
});

test('answers credentialed CORS preflight only for the production origins',async()=>{
 const preflight=new Request('https://downloads.thelaunchera.com/commerce/planner-engine/session',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}});
 const response=await handle(preflight,env,fixture(null).deps);assert.equal(response.status,204);assert.equal(response.headers.get('access-control-allow-origin'),origin);assert.equal(response.headers.get('access-control-allow-credentials'),'true');
});

test('Studio session uses verified Neon subject only; never purchase proof or buyer cookie',async()=>{
 const subject='11111111-1111-4111-8111-111111111111',jwt='header.'+Buffer.from(JSON.stringify({sub:subject})).toString('base64url')+'.signature';
 const envAdmin={...env,PP_STUDIO_PRICING_ENABLED:'true',PP_PLANNER_ADMIN_ENABLED:'true'};
 const f=fixture(record);let verified=0;
 const req=(auth=jwt,body={edition:'everyday',version},originHeader=origin,method='POST')=>new Request('https://downloads.thelaunchera.com/commerce/planner-engine/admin-session',{method,headers:{Origin:originHeader,'Content-Type':'application/json',Authorization:'Bearer '+auth,Cookie:'__Host-pp_planner_everyday='+proof},body:JSON.stringify(body)});
 const response=await handle(req(),envAdmin,{...f.deps,authorize:async request=>{verified++;assert.equal(request.headers.get('Authorization'),'Bearer '+jwt);return true}});
 const data=await response.json();assert.equal(response.status,200);assert.equal(verified,1);assert.equal(response.headers.get('set-cookie'),null);assert.match(response.headers.get('cache-control'),/no-store/);
 assert.match(data.access_token,/^[A-Za-z0-9_-]{43}$/);assert.notEqual(data.access_token,proof);assert.equal(f.calls.length,1);assert.match(f.calls[0].sql,/pp_planner_admin_session_issue/);assert.equal(f.calls[0].args[0],subject);assert.equal(f.calls[0].args[1],'everyday');assert.match(f.calls[0].args[3],/^[a-f0-9]{64}$/);
 for(const [request,current,status] of [[req(proof),envAdmin,403],[req(jwt),{...envAdmin,PP_PLANNER_ADMIN_ENABLED:'false'},503],[req(jwt,{edition:'money',version,order_id:subject}),envAdmin,400],[req(jwt,{edition:'everyday',version},'https://other.invalid'),envAdmin,404],[req(jwt,{edition:'everyday',version},origin,'DELETE'),envAdmin,405]]){
  const denied=fixture(record);assert.equal((await handle(request,current,{...denied.deps,authorize:async()=>false})).status,status);assert.equal(denied.calls.length,0);
 }
 const blocked=fixture(null);assert.equal((await handle(req(),envAdmin,{...blocked.deps,authorize:async()=>true})).status,403);
});
