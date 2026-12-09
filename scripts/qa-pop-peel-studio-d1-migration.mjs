import test from "node:test";
import assert from "node:assert/strict";
const imports=[],source={
 studio_settings:[{key:"checkout_enabled",value:{enabled:true}},{key:"pop_peel_product_roadmap",value:{drafts:2}}],
 pp_metricool_post_snapshot:[{id:"12345678-1234-4234-8234-123456789abc",brand_key:"pop_and_peel",is_draft:false,auto_publish:true,synced_at:"2026-12-08T00:00:00Z"}]
};
globalThis.window={
 PPStudioApi:{
  enabled:()=>true,
  importBatch:async(session,collection,rows)=>{imports.push({collection,rows});return {imported:rows.length};},
  importStatus:async()=>({collections:{studio_settings:1,studio_metricool_posts:1}})
 }
};
await import("../public/pop-peel-studio/pp-studio-d1-migrate.js");
const sb={from(table){return {select(){return {order(){return {range:async(start,end)=>({data:(source[table]||[]).slice(start,end+1),error:null})};}};}}}};
test("migrate only allowed settings and preserve originals",async()=>{
 const before=JSON.stringify(source);
 const result=await window.PPStudioD1Migration.run(sb,{access_token:"verified-fixture"},{collections:["settings"]});
 assert.equal(result.source_preserved,true);
 assert.equal(imports.length,1);
 assert.deepEqual(imports[0].rows,[{key:"pop_peel_product_roadmap",value:{drafts:2}}]);
 assert.equal(JSON.stringify(source),before);
});
test("Metricool snapshot copy does not enable autopublishing",async()=>{
 await window.PPStudioD1Migration.run(sb,{access_token:"verified-fixture"},{collections:["metricool_posts"]});
 assert.equal(imports[1].rows[0].auto_publish,false);
 assert.equal(source.pp_metricool_post_snapshot[0].auto_publish,true);
});
test("invalid source selections and missing sessions cannot access data",async()=>{
 await assert.rejects(window.PPStudioD1Migration.run(sb,{},{}),/session required/);
 await assert.rejects(window.PPStudioD1Migration.run(sb,{access_token:"fixture"},{collections:["orders"]}),/Invalid migration selection/);
 assert.equal(imports.length,2);
});


test("Preview OTP accepts six ASCII digits including leading zero",async()=>{
 const {readFileSync}=await import("node:fs");
 const html=readFileSync(new URL("../public/pop-peel-studio/index.html",import.meta.url),"utf8");
 const match=html.match(/const otp=pw\.value\.trim\(\);if\(!\/(.*?)\/\.test\(otp\)\)/);
 assert.ok(match,"OTP validation must be present");
 const pattern=new RegExp(match[1]);
 for(const value of ["012345","123456","000000"])assert.equal(pattern.test(value),true);
 for(const value of ["12345","1234567","abcdef","12 345","12345a"])assert.equal(pattern.test(value),false);
});
