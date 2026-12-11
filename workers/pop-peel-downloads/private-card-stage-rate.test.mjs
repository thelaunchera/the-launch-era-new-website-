import test from "node:test";
import assert from "node:assert/strict";
import {cardStageRate} from "./private-card-stage-rate.mjs";
const req=ip=>new Request("https://downloads.thelaunchera.com/commerce/card-stage",{headers:ip?{"CF-Connecting-IP":ip}:{}});
test("trusted edge address maps to fixed slot and only slot reaches Neon",async()=>{
 const seen=[];const q=async(sql,p)=>{assert.match(sql,/pp_card_stage_rate_allow/);assert.equal(p.length,1);assert(Number.isInteger(p[0])&&p[0]>=0&&p[0]<1024);seen.push(p[0]);return {rows:[{allowed:true}]}};
 assert.equal(await cardStageRate(req("192.0.2.9"),q),"allowed");
 assert.equal(await cardStageRate(req("192.0.2.9"),q),"allowed");assert.equal(seen[0],seen[1]);
 assert.equal(await cardStageRate(req("2001:db8::9"),q),"allowed");
});
test("limit, missing edge identity and failed database deny before payload",async()=>{
 assert.equal(await cardStageRate(req("192.0.2.9"),async()=>({rows:[{allowed:false}]})),"limited");
 for(const ip of [undefined,"not-an-address"])assert.equal(await cardStageRate(req(ip),async()=>{throw Error("no query");}),"unavailable");
 for(const q of [async()=>({rows:[]}),async()=>({rows:[{allowed:"true"}]}),async()=>{throw Error("database unavailable")}])assert.equal(await cardStageRate(req("192.0.2.9"),q),"unavailable");
});