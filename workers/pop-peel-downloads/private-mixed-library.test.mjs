import test from "node:test";
import assert from "node:assert/strict";
import {handlePrivateMixedLibrary,sanitizeMixedLibrary} from "./private-mixed-library.mjs";
import {questRewardIds} from "./private-quest-rewards.mjs";
const token="M".repeat(43),origin="https://thelaunchera.com";
const library={stickers:[{id:"qa-sticker",title:"QA sticker",quantity:1,r2_key:"secret"}],cards:[{key:"qa-card",id:"qa-design",format:"digital",lang:"es",to:"QA"}],planners:[{edition:"everyday",format:"full",is_gift:false,title:"Everyday"}],games:[{slug:"game-sticker-quest",title:"Quest"}],quest_rewards:questRewardIds.map(id=>({id,title:id,category:"creator",source_bytes:12,key:"secret"})),bonus:{resource_key:"qa",title:"QA bonus",delivery_url:"https://canva.com/qa"},wedding_bundle:true,sticker_count:1,other_product_count:4,order_id:"secret"};
const req=(headers={},query="",method="GET")=>new Request("https://downloads.thelaunchera.com/commerce/mixed-library"+query,{method,headers:{Origin:origin,Authorization:"Bearer "+token,...headers}});
const env={PP_NEON_TARGET:"production",PP_MIXED_LIBRARY_ENABLED:"true",PP_GAME_ASSET_DELIVERY_ENABLED:"true",PP_PLANNER_FILE_DELIVERY_ENABLED:"true",PP_CARD_HISTORICAL_DELIVERY_ENABLED:"true",ASSETS:{}};
function fixture(dispatch={route:"worker",library}){let n=0;return {deps:{queryFactory:()=>async(sql,args)=>{n++;assert.match(sql,/pp_private_mixed_library_route/);assert.deepEqual(args,[token]);return {rows:[{dispatch}]}}},calls:()=>n}}
test("mixed library preserves all product families, reward catalog and existing bonus without storage keys",async()=>{
 const f=fixture(),res=await handlePrivateMixedLibrary(req(),env,f.deps),d=await res.json();assert.equal(res.status,200);assert.equal(d.quest_rewards.length,12);assert.equal(d.other_product_count,4);assert.equal(d.wedding_bundle,true);assert.equal(d.bonus.title,"QA bonus");assert.equal(d.cards[0].lang,"es");assert.equal(res.headers.get("Cache-Control"),"private, no-store");assert.ok(!JSON.stringify(d).includes("secret"));assert.equal(f.calls(),1);
});
test("only explicitly unknown token may be classified legacy; known denied stays denied",async()=>{
 for(const [route,error] of [["legacy","legacy_required"],["denied","not_found"]]){const f=fixture({route}),res=await handlePrivateMixedLibrary(req(),env,f.deps);assert.equal(res.status,404);assert.deepEqual(await res.json(),{error});}
});
test("disabled flags, preview, malformed credentials and foreign origin never query Neon",async()=>{
 const f=fixture();
 for(const flag of ["PP_MIXED_LIBRARY_ENABLED","PP_GAME_ASSET_DELIVERY_ENABLED","PP_PLANNER_FILE_DELIVERY_ENABLED","PP_CARD_HISTORICAL_DELIVERY_ENABLED"])assert.equal((await handlePrivateMixedLibrary(req(),{...env,[flag]:"false"},f.deps)).status,503);
 assert.equal((await handlePrivateMixedLibrary(req(),{...env,PP_NEON_TARGET:"preproduction"},f.deps)).status,503);
 assert.equal((await handlePrivateMixedLibrary(req({Origin:"https://invalid.example"}),env,f.deps)).status,404);
 assert.equal((await handlePrivateMixedLibrary(req({Authorization:""}),env,f.deps)).status,401);
 assert.equal((await handlePrivateMixedLibrary(req({},"?token=bad"),env,f.deps)).status,404);
 assert.equal((await handlePrivateMixedLibrary(req({"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"},"","OPTIONS"),env,f.deps)).status,204);
 assert.equal(f.calls(),0);
});
test("reject missing entitlements, unknown products, unsafe bonus and incomplete Quest rewards",()=>{
 for(const d of [{...library,other_product_count:5},{...library,stickers:[]},{...library,games:[{slug:"outside",title:"outside"}]},{...library,quest_rewards:[]},{...library,bonus:{...library.bonus,delivery_url:"https://canva.com.evil.example/"}},{...library,bonus:{...library.bonus,delivery_url:"https://user@canva.com/"}}])assert.equal(sanitizeMixedLibrary(d),null);
});
