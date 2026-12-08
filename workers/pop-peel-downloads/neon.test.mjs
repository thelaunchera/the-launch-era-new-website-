import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {createPopPeelNeonQuery, neonReadiness, validatePopPeelNeonUrl} from "./neon.mjs";
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const url = "postgresql://pp_worker_reader:fixture-password@ep-mute-hall-be5h4hlz-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require";
const token = "fixture-token-stronger-than-thirty-two-characters";
const reply=(body,status)=>Response.json(body,{status});
const req=(t="")=>new Request("https://downloads.thelaunchera.com/internal/neon-readiness",{headers:t?{Authorization:"Bearer "+t}:{}});
const env={PP_NEON_DATABASE_URL:url, PP_NEON_PROBE_TOKEN:token, PP_NEON_READINESS_ENABLED:"true"};

test("Neon URL is pinned to Pop & Peel production only",()=>{
  assert.equal(validatePopPeelNeonUrl(url),url);
  for (const malformed of [
    "", "https://example.com/", "postgresql://test:pass@other.neon.tech/neondb?sslmode=require",
    url.replace("ep-mute-hall-be5h4hlz-pooler","ep-slg-production-pooler"),
    url.replace("/neondb","/gym"), url.replace("sslmode=require","sslmode=disable"),
    url.replace("fixture-password",""),url+"#anything"
  ]) assert.throws(()=>validatePopPeelNeonUrl(malformed));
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
    return [{name:"neondb",role:"pp_worker_reader",secret:"must-not-expose"}];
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
