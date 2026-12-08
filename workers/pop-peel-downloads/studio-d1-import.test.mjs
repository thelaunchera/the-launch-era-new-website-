import test from "node:test";
import assert from "node:assert/strict";
import {importAdministrativeBatch,permittedStudioSetting} from "./studio-d1-import.mjs";
const uuid="12345678-1234-4234-8234-123456789abc";
const mock=()=>{
 const operations=[];
 return {operations,prepare(sql){const statement={bind(...values){operations.push({sql,values});return statement;}};return statement;},async batch(list){return list.map(()=>({success:true}))}};
};
test("only noncommercial Studio settings and inert email drafts may be copied",()=>{
 assert.equal(permittedStudioSetting("checkout_enabled"),false);
 assert.equal(permittedStudioSetting("pop_peel_wedding_bundle_sales_enabled"),false);
 assert.equal(permittedStudioSetting("pop_peel_card_pricing"),false);
 assert.equal(permittedStudioSetting("pop_peel_instagram_calendar"),true);
 assert.equal(permittedStudioSetting("pop_peel_creative_email_draft_0_es"),true);
 assert.equal(permittedStudioSetting("admin_notification_email"),false);
});
test("D1 rejects secret, commercial and unrelated source columns",async()=>{
 const db=mock();
 await assert.rejects(importAdministrativeBatch(db,{collection:"orders",rows:[{id:uuid}]}),/invalid_import_batch/);
 await assert.rejects(importAdministrativeBatch(db,{collection:"settings",rows:[{key:"checkout_enabled",value:{value:true}}]}),/unsafe_setting/);
 await assert.rejects(importAdministrativeBatch(db,{collection:"metricool_approvals",rows:[{id:uuid,brand_key:"pop_and_peel",created_by:uuid}]}),/unexpected_private_column/);
 assert.equal(db.operations.length,0);
});
test("daily summaries import as idempotent metadata and require nonnegative counts",async()=>{
 const db=mock(),row={day:"2026-12-08",page_views:5,sessions:3,product_views:1,add_to_cart:0,checkouts:0,freebies:0};
 const result=await importAdministrativeBatch(db,{collection:"daily",rows:[row]});
 assert.deepEqual(result,{ok:true,collection:"daily",imported:1});
 assert.match(db.operations[0].sql,/^INSERT INTO pp_analytics_daily_archive/);
 assert.match(db.operations[0].sql,/ON CONFLICT/);
 await assert.rejects(importAdministrativeBatch(db,{collection:"daily",rows:[{...row,sessions:-1}]}),/invalid_daily_summary/);
});
test("imported Metricool snapshots cannot reactivate paused publishing",async()=>{
 const db=mock();
 await importAdministrativeBatch(db,{collection:"metricool_posts",rows:[{id:uuid,brand_key:"pop_and_peel",is_draft:0,auto_publish:1,synced_at:"2026-12-08T00:00:00Z"}]});
 assert.match(db.operations[0].sql,/studio_metricool_posts/);
 assert.equal(db.operations[0].values[db.operations[0].sql.split(" VALUES")[0].split("auto_publish").length-1],undefined);
 const fields=db.operations[0].sql.match(/\(([^)]+)\) VALUES/)[1].split(",");
 assert.equal(db.operations[0].values[fields.indexOf("auto_publish")],0);
});
test("creative source import accepts metadata only, with bounded batches",async()=>{
 const db=mock();
 const good=await importAdministrativeBatch(db,{collection:"creatives",rows:[{id:"freebie-1",product:"planner",language:"es",title:"Contenido",source_url:"https://example.com",updated_at:"2026-12-08T00:00:00Z"}]});
 assert.equal(good.imported,1);
 await assert.rejects(importAdministrativeBatch(db,{collection:"creatives",rows:Array.from({length:21},()=>({id:"sample"}))}),/invalid_import_batch/);
});
