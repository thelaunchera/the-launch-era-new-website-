import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {createPopPeelNeonQuery, logNeonConnectivity, neonReadiness, validatePopPeelNeonUrl} from "./neon.mjs";
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const url = "postgresql://pp_worker:fixture-password@ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";
const previewUrl = "postgresql://pp_worker:fixture-password@ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";
const token = "fixture-token-stronger-than-thirty-two-characters";
const reply=(body,status)=>Response.json(body,{status});
const req=(t="")=>new Request("https://downloads.thelaunchera.com/internal/neon-readiness",{headers:t?{Authorization:"Bearer "+t}:{}});
const env={PP_NEON_DATABASE_URL:url, PP_NEON_PROBE_TOKEN:token, PP_NEON_READINESS_ENABLED:"true"};

test("Neon production URL is pinned to Pop & Peel production only",()=>{
  assert.equal(validatePopPeelNeonUrl(url),url);
  for (const malformed of [
    "", "https://example.com/", "postgresql://test:pass@other.neon.tech/neondb?sslmode=require",
    url.replace("ep-mute-hall-be5h4hlz","ep-slg-production"),
    url.replace("ep-mute-hall-be5h4hlz.c-9","ep-mute-hall-be5h4hlz-pooler.c-9"),
    url.replace("/neondb","/gym"), url.replace("sslmode=require","sslmode=disable"),
    url.replace("fixture-password",""),url+"#anything"
  ]) assert.throws(()=>validatePopPeelNeonUrl(malformed));
});


test("preview Neon target is opt-in, role-restricted and cannot reach production",async()=>{
  assert.equal(validatePopPeelNeonUrl(previewUrl,"preproduction"),previewUrl);
  assert.throws(()=>validatePopPeelNeonUrl(previewUrl));
  assert.throws(()=>validatePopPeelNeonUrl(url,"preproduction"));
  assert.throws(()=>validatePopPeelNeonUrl(previewUrl,"preview"));
  assert.throws(()=>validatePopPeelNeonUrl(previewUrl.replace("pp_worker:","neondb_owner:"),"preproduction"));
  assert.throws(()=>validatePopPeelNeonUrl(url.replace("pp_worker:","neondb_owner:")));
  const previewEnv={...env,PP_NEON_DATABASE_URL:previewUrl,PP_NEON_TARGET:"preproduction"};
  let connected = false;
  const probe=await neonReadiness(req(token),previewEnv,reply,{neonFactory:connection=>{
    assert.equal(connection,previewUrl);
    connected=true;
    return {query:async()=>[{name:"neondb",role:"pp_worker"}]};
  }});
  assert.equal(probe.status,200);
  assert.equal(connected,true);
  const blocked=await neonReadiness(req(token),{...previewEnv,PP_NEON_TARGET:"production"},reply,{neonFactory:()=>{throw Error("Must not connect");}});
  assert.equal(blocked.status,503);
});

test("readiness refuses an administrator account even if database name matches",async()=>{
  const response=await neonReadiness(req(token),env,reply,{neonFactory:()=>({query:async()=>[{name:"neondb",role:"neondb_owner"}]})});
  assert.equal(response.status,503);
});

test("HTTP parameterized query wrapper returns normalized rows",async()=>{
  let count=0;
  const q=createPopPeelNeonQuery(env,connection=>{
    assert.equal(connection,url);
    return {query:async (statement,params)=>{count++;assert.equal(statement,"select $1::integer as number");assert.deepEqual(params,[42]);return [{number:42}];}};
  });
  assert.deepEqual(await q("select $1::integer as number",[42]),{rows:[{number:42}]});
  assert.equal(count,1);
  await assert.rejects(()=>q("",[]));
});

test("readiness probe refuses unauthenticated and disabled access without database queries",async()=>{
  let calls=0;
  const factory=()=>{calls++;return {query:async()=>[]};};
  assert.equal((await neonReadiness(req(token),{...env,PP_NEON_READINESS_ENABLED:"false"},reply,{neonFactory:factory})).status,404);
  assert.equal((await neonReadiness(req(token),{...env,PP_NEON_PROBE_TOKEN:"short"},reply,{neonFactory:factory})).status,503);
  assert.equal((await neonReadiness(req(),env,reply,{neonFactory:factory})).status,403);
  assert.equal((await neonReadiness(req("wrong-but-more-than-32-characters-012345"),env,reply,{neonFactory:factory})).status,403);
  assert.equal(calls,0);
});

test("readiness reports only status, never customer data or connection details",async()=>{
  const result=await neonReadiness(req(token),env,reply,{neonFactory:()=>({query:async statement=>{
    assert.match(statement,/current_database/);
    return [{name:"neondb",role:"pp_worker",secret:"must-not-expose"}];
  }})});
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{service:"pop-peel",database:"connected"});
});

test("readiness fails closed on wrong database or missing driver connectivity",async()=>{
  for (const q of [async()=>[{name:"gym"}],async()=>{throw Error("private-db-token")}]){
    const response=await neonReadiness(req(token),env,reply,{neonFactory:()=>({query:q})});
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{service:"pop-peel",database:"unavailable"});
  }
  const mismatch=await neonReadiness(req(token),{...env,PP_NEON_DATABASE_URL:url.replace("mute-hall","other")},reply,{neonFactory:()=>{throw Error("should not run")}});
  assert.equal(mismatch.status,503);
});

test("internal connectivity diagnostic logs only status and rejects wrong identity", async()=>{
  const logs=[];
  const log=value=>logs.push(value);
  assert.equal(await logNeonConnectivity(env,{log,neonFactory:()=>({query:async()=>[{name:"neondb",role:"pp_worker"}]})}),true);
  assert.equal(await logNeonConnectivity(env,{log,neonFactory:()=>({query:async()=>[{name:"neondb",role:"neondb_owner"}]})}),false);
  assert.equal(await logNeonConnectivity(env,{log,neonFactory:()=>{throw Error("secret must not appear");}}),false);
  assert.deepEqual(logs,["pp_neon_connectivity: connected","pp_neon_connectivity: identity_mismatch","pp_neon_connectivity: connection_or_driver_error"]);
});

test("diagnostic distinguishes missing binding, configuration and SQLSTATE failures",async()=>{
 const logs=[];const log=v=>logs.push(v);
 await logNeonConnectivity({}, {log});
 await logNeonConnectivity({...env,PP_NEON_DATABASE_URL:"invalid"},{log});
 for(const code of ["28P01","42501","08006","3D000"]) await logNeonConnectivity(env,{log,neonFactory:()=>({query:async()=>{throw Object.assign(Error("private password"),{code});}})});
 assert.deepEqual(logs,["missing_binding","configuration_error","authentication_error","permission_error","connection_error","database_not_found"].map(x=>"pp_neon_connectivity: "+x));
});

test("production detail header requires authentication and reports only fixed codes",async()=>{
 const detailed=(t)=>new Request(req().url,{headers:{Authorization:"Bearer "+t,"X-PP-Neon-Diagnostic":"1"}});
 let calls=0;
 const factory=()=>{calls++;throw Error("private-fixture");};
 const broken={...env,PP_NEON_DATABASE_URL:url.replace(":fixture-password","")};
 const denied=await neonReadiness(detailed("wrong-token-that-is-longer-than-32-characters"),broken,reply,{neonFactory:factory});
 assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{error:"forbidden"});
 const result=await neonReadiness(detailed(token),broken,reply,{neonFactory:factory});
 assert.equal(result.status,503);assert.deepEqual(await result.json(),{service:"pop-peel",database:"unavailable",diagnostic:"config_password_missing"});
 assert.equal(calls,0);
 const failed=await neonReadiness(detailed(token),env,reply,{neonFactory:()=>({query:async()=>{throw Object.assign(Error("private-fixture"),{code:"28P01"});}})});
 assert.deepEqual(await failed.json(),{service:"pop-peel",database:"unavailable",diagnostic:"authentication_error"});
});


test("nested driver errors are classified without leaking private messages",async()=>{
 const cases=[["28P01","authentication_error"],["42501","permission_error"],["ENOTFOUND","connection_error"],["ETIMEDOUT","connection_error"],["UNKNOWN","connection_or_driver_error"]];
 for(const [code,expected] of cases){
  const logs=[];
  const nested=Object.assign(new Error("private fixture"),{code});
  await logNeonConnectivity(env,{log:v=>logs.push(v),neonFactory:()=>({query:async()=>{throw Object.assign(new Error("private wrapper"),{sourceError:nested});}})});
  assert.deepEqual(logs,["pp_neon_connectivity: "+expected]);
 }
});

const scanReq=(query="",auth=token,method="GET")=>new Request("https://downloads.thelaunchera.com/internal/commercial-r2-readiness?scope=candidate-scan&sizes=8"+query,{method,headers:{Authorization:"Bearer "+auth}});
test("candidate scan traverses alternate keys, filters sizes and returns only hashes",async()=>{
 const {commercialR2Readiness}=await import("./neon.mjs");
 const bytes=new Uint8Array(8); const expected=Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");
 const calls=[];
 const ASSETS={list:async opts=>{calls.push(opts);return opts.cursor?{objects:[],truncated:false}:{objects:[{key:"private/alternate.bin",size:8,etag:"a"},{key:"skip",size:9,etag:"b"}],truncated:true,cursor:"next"};},get:async(key,opts)=>{assert.equal(key,"private/alternate.bin");assert.equal(opts.onlyIf.etagMatches,"a");return {size:8,etag:"a",body:{},arrayBuffer:async()=>bytes.buffer};}};
 const e={...env,PP_NEON_TARGET:"production",ASSETS};
 const first=await commercialR2Readiness(scanReq(),e,reply);
 assert.equal(first.status,200);assert.deepEqual(await first.json(),{scope:"candidate-scan",listed:2,hashed:1,digests:[{size:8,sha256:expected}],next:"next"});
 const second=await commercialR2Readiness(scanReq("&cursor=next"),e,reply);
 assert.equal((await second.json()).next,null);assert.deepEqual(calls,[{limit:10},{limit:10,cursor:"next"}]);
});
test("candidate scan rejects unauthorized, non-GET, invalid sizes and changed objects",async()=>{
 const {commercialR2Readiness}=await import("./neon.mjs");
 let calls=0;const e={...env,PP_NEON_TARGET:"production",ASSETS:{list:async()=>{calls++;return {objects:[{key:"x",size:8,etag:"a"}],truncated:false};},get:async()=>({size:8,etag:"b",body:{cancel:async()=>{}}})}};
 assert.equal((await commercialR2Readiness(scanReq("","bad"),e,reply)).status,403);
 assert.equal((await commercialR2Readiness(scanReq("",token,"POST"),e,reply)).status,405);
 assert.equal((await commercialR2Readiness(scanReq(",0"),e,reply)).status,400);
 assert.equal(calls,0);
 assert.equal((await commercialR2Readiness(scanReq(),e,reply)).status,503);
});

test("planner physical audit is authenticated, bounded and never returns private keys",async()=>{
 const {commercialR2Readiness}=await import("./neon.mjs");
 const {plannerAuditManifest}=await import("./planner-r2-audit.mjs");
 assert.equal(plannerAuditManifest.length,18);
 assert.equal(new Set(plannerAuditManifest.map(x=>x.file)).size,18);
 let reads=0;
 const e={PP_NEON_TARGET:"production",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:token,ASSETS:{head:async()=>{reads++;return null;}}};
 const request=(offset,auth=token,extra="")=>new Request("https://downloads.thelaunchera.com/internal/commercial-r2-readiness?scope=planner-files&offset="+offset+extra,{headers:auth?{Authorization:"Bearer "+auth}:{}});
 assert.equal((await commercialR2Readiness(request(0,""),e,reply)).status,403);
 assert.equal((await commercialR2Readiness(request(1),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(request(0,token,"&key=other"),e,reply)).status,400);
 assert.equal(reads,0);
 for(const offset of [6,12])assert.equal((await commercialR2Readiness(request(offset),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(request(0,token,"&offset=0"),e,reply)).status,400);
 assert.equal(reads,0);
 const res=await commercialR2Readiness(request(0),e,reply),b=await res.json();
 assert.equal(res.status,503);assert.equal(b.checked,18);assert.equal(b.failed,18);assert.equal(b.verified,0);
 assert.equal(b.next,null);
 assert.deepEqual(b.results,Array.from({length:18},(_,i)=>({index:i,status:"missing_object"})));
 assert.ok(!JSON.stringify(b).includes("planner-delivery/"));
 assert.equal(reads,18);
});
test("planner physical audit rejects corrupt bytes even when size, MIME and ETag match",async()=>{
 const {auditPlannerFiles,plannerAuditManifest}=await import("./planner-r2-audit.mjs");
 const index=new Map(plannerAuditManifest.map(x=>["planner-delivery/"+x.file,x]));
 let gets=0;
 const e={ASSETS:{head:async k=>{const item=index.get(k);return {etag:"same",size:item.bytes,httpMetadata:{contentType:item.mime}};},
 get:async(k,opts)=>{const item=index.get(k);assert.equal(opts.onlyIf.etagMatches,"same");gets++;return {body:{cancel:async()=>{}},etag:"same",size:item.bytes,httpMetadata:{contentType:item.mime},arrayBuffer:async()=>new ArrayBuffer(item.bytes)};}}};
 const b=await auditPlannerFiles(e,0);
 assert.equal(gets,18);assert.equal(b.failed,18);assert.ok(b.results.every(x=>x.status==="integrity_mismatch"));
});

test("game physical readback is authenticated, bounded and exposes only indexes",async()=>{
 const {commercialR2Readiness}=await import("./neon.mjs");
 const {gameAuditManifest}=await import("./game-r2-audit.mjs");
 assert.equal(gameAuditManifest.length,10);assert.equal(new Set(gameAuditManifest.map(x=>x.file)).size,10);
 let reads=0;
 const e={PP_NEON_TARGET:"production",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:token,ASSETS:{head:async()=>{reads++;return null;}}};
 const request=(offset=0,auth=token,extra="")=>new Request("https://downloads.thelaunchera.com/internal/commercial-r2-readiness?scope=game-files&offset="+offset+extra,{headers:auth?{Authorization:"Bearer "+auth}:{}});
 assert.equal((await commercialR2Readiness(request(0,""),e,reply)).status,403);
 assert.equal((await commercialR2Readiness(request(1),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(request(0,token,"&offset=0"),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(request(0,token,"&file=index.html"),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(request(),{...e,PP_NEON_TARGET:"preproduction"},reply)).status,404);
 assert.equal(reads,0);
 const res=await commercialR2Readiness(request(),e,reply),b=await res.json();
 assert.equal(res.status,503);assert.equal(b.total,10);assert.equal(b.checked,10);assert.equal(b.failed,10);assert.equal(b.verified,0);assert.equal(b.next,null);
 assert.deepEqual(b.results,Array.from({length:10},(_,i)=>({index:i,status:"missing_object"})));
 assert.ok(!JSON.stringify(b).includes("games/"));assert.equal(reads,10);
});
test("game physical readback rejects wrong hashes and invalid document or WebP bytes",async()=>{
 const {auditGameFiles,gameAuditManifest}=await import("./game-r2-audit.mjs");
 const index=new Map(gameAuditManifest.map(x=>["games/"+x.file,x]));
 let gets=0;
 const e={ASSETS:{head:async k=>{const item=index.get(k);return {etag:"same",size:item.bytes,httpMetadata:{contentType:item.mime}};},
 get:async(k,opts)=>{const item=index.get(k);assert.equal(opts.onlyIf.etagMatches,"same");gets++;return {body:{cancel:async()=>{}},etag:"same",size:item.bytes,httpMetadata:{contentType:item.mime},arrayBuffer:async()=>new ArrayBuffer(item.bytes)};}}};
 const b=await auditGameFiles(e,0);
 assert.equal(gets,10);assert.equal(b.failed,10);assert.ok(b.results.every(x=>x.status==="integrity_mismatch"));
});

test("Quest reward audit is authenticated, bounded and never discloses keys",async()=>{
 const {commercialR2Readiness}=await import("./neon.mjs");
 const {questRewardAuditManifest}=await import("./game-r2-audit.mjs");
 const {questRewardIds}=await import("./private-quest-rewards.mjs");
 assert.equal(questRewardAuditManifest.length,12);
 assert.deepEqual(questRewardAuditManifest.map(x=>x.file).sort(),questRewardIds.map(x=>"catalog/"+x+".png").sort());
 let reads=0;
 const e={PP_NEON_TARGET:"production",PP_NEON_READINESS_ENABLED:"true",PP_NEON_PROBE_TOKEN:token,ASSETS:{head:async()=>{reads++;return null;}}};
 const req=(offset=0,auth=token,extra="")=>new Request("https://downloads.thelaunchera.com/internal/commercial-r2-readiness?scope=quest-rewards&offset="+offset+extra,{headers:auth?{Authorization:"Bearer "+auth}:{}});
 assert.equal((await commercialR2Readiness(req(0,""),e,reply)).status,403);
 assert.equal((await commercialR2Readiness(req(1),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(req(0,token,"&offset=0"),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(req(0,token,"&key=other"),e,reply)).status,400);
 assert.equal((await commercialR2Readiness(req(),{...e,PP_NEON_TARGET:"preproduction"},reply)).status,404);
 assert.equal(reads,0);
 const res=await commercialR2Readiness(req(),e,reply),b=await res.json();
 assert.equal(res.status,503);assert.equal(b.total,12);assert.equal(b.verified,0);assert.equal(b.failed,12);
 assert.deepEqual(b.results,Array.from({length:12},(_,i)=>({index:i,status:"missing_object"})));
 assert.ok(!JSON.stringify(b).includes("catalog/"));assert.equal(reads,12);
});
test("Quest reward audit rejects incorrect hashes even with PNG signature and matching metadata",async()=>{
 const {auditQuestRewards,questRewardAuditManifest}=await import("./game-r2-audit.mjs");
 const index=new Map(questRewardAuditManifest.map(x=>["originals/"+x.file,x]));
 let gets=0;
 const e={ASSETS:{head:async k=>{const x=index.get(k);return {etag:"same",size:x.bytes,httpMetadata:{contentType:x.mime}};},
 get:async(k,opts)=>{const x=index.get(k);assert.equal(opts.onlyIf.etagMatches,"same");gets++;const b=new Uint8Array(x.bytes);b.set([137,80,78,71,13,10,26,10]);return {body:{cancel:async()=>{}},etag:"same",size:x.bytes,httpMetadata:{contentType:x.mime},arrayBuffer:async()=>b.buffer};}}};
 const b=await auditQuestRewards(e,0);
 assert.equal(gets,12);assert.equal(b.failed,12);assert.ok(b.results.every(x=>x.status==="integrity_mismatch"));
});
