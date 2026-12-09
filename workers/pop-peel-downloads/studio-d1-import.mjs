// One-way, admin-authenticated, metadata-only source import. No commerce, recipients or publish actions.
const sourceKeys=new Set(["pop_peel_content_progress","pop_peel_instagram_calendar","pop_peel_product_roadmap","pop_peel_email_strategy","pop_peel_sticker_drop_campaign","pop_peel_promo_email_campaign"]);
export function permittedStudioSetting(key){
 return typeof key==="string" && key.length<=140 && (
  /^(?:pp_calendar_|pp_content_|pp_creative_|pp_campaign_draft_|studio_ui_)[a-z0-9_-]+$/.test(key) ||
  sourceKeys.has(key) || /^pop_peel_(?:creative_)?email_draft_[0-9]+_(en|es)$/.test(key)
 );
}
const config={
 settings:{table:"studio_settings",fields:["key","value"],conflict:["key"]},
 daily:{table:"pp_analytics_daily_archive",fields:["day","page_views","sessions","product_views","add_to_cart","checkouts","freebies"],conflict:["day"]},
 instagram:{table:"pp_instagram_snapshot",fields:["account","period_start","period_end","synced_at","metrics"],json:["metrics"],conflict:["account","period_start","period_end"]},
 resend_summary:{table:"email_analytics_snapshot",fields:["id","synced_at","metrics"],json:["metrics"],conflict:["id"]},
 metricool_approvals:{table:"studio_metricool_approvals",fields:["id","brand_key","source_url","title","scheduled_date","format","language","caption","asset_url","status","metricool_post_id","notion_sync_status","created_at","updated_at"],conflict:["id"]},
 metricool_posts:{table:"studio_metricool_posts",fields:["id","brand_key","metricool_brand_id","metricool_post_id","metricool_post_uuid","notion_page_id","title","caption","scheduled_at","timezone","status","media_urls","instagram_url","is_draft","auto_publish","synced_at"],json:["media_urls"],conflict:["id"]},
 creatives:{table:"studio_creative_resources",fields:["id","product","language","title","description","category","source_url","cover_url","email_template_id","access_verified","rights_verified","published","archived","updated_at"],conflict:["id"]}
};
const SUMMARY_KEYS={
 resend_summary:new Set(["test","scope","total","source","partial","unknown","external","internal","external_failed","external_opened","external_clicked","external_delivered"]),
 instagram:new Set(["content","followers","followers_date","interactions","partial","views"])
};
function sanitizedMetrics(collection,values){
 if(!safeObject(values))throw Error("unsafe_summary_metrics");
 const keys=SUMMARY_KEYS[collection];
 if(!keys||Object.keys(values).some(key=>!keys.has(key)))throw Error("unsafe_summary_metrics");
 for(const [key,value] of Object.entries(values)){
  if(typeof value==="number"){if(!Number.isFinite(value)||value<0)throw Error("unsafe_summary_metrics");continue;}
  if(typeof value==="boolean"&&key==="partial")continue;
  if(typeof value==="string"&&["source","scope","followers_date"].includes(key)&&value.length<=80&&!value.includes("@")&&!value.includes("://"))continue;
  throw Error("unsafe_summary_metrics");
 }
 return values;
}
const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);
const validUUID=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const safeObject=v=>typeof v==="object"&&v!==null&&!Array.isArray(v);
function cleanRow(collection,input){
 if(!safeObject(input))throw Error("invalid_import_row");
 const cfg=config[collection],allowed=new Set(cfg.fields);
 if(Object.keys(input).some(k=>!allowed.has(k)))throw Error("unexpected_private_column");
 const row={};
 for(const field of cfg.fields){
  let value=input[field];
  if(field==="value" && collection==="settings"){
   if(!permittedStudioSetting(input.key)||!safeObject(value))throw Error("unsafe_setting");
   value=JSON.stringify(value);
  }else if(cfg.json?.includes(field)&&value!=null){
   if(collection==="resend_summary"||collection==="instagram")value=sanitizedMetrics(collection,value);
   if(!safeObject(value)&&!Array.isArray(value))throw Error("invalid_json_field");
   value=JSON.stringify(value);
  }else if(typeof value==="boolean")value=Number(value);
  if(value!==undefined&&value!==null&&!["string","number"].includes(typeof value))throw Error("invalid_field");
  if(typeof value==="string"&&new TextEncoder().encode(value).length>(collection==="settings"&&field==="value"?65536:16000))throw Error("field_too_large");
  row[field]=value??null;
 }
 if(collection==="daily"){
  if(!validDate(row.day)||cfg.fields.slice(1).some(k=>!Number.isSafeInteger(row[k])||row[k]<0))throw Error("invalid_daily_summary");
 }
 if(collection==="settings"&&!permittedStudioSetting(row.key))throw Error("unsafe_setting");
 if(collection==="resend_summary"&&row.id!==1)throw Error("invalid_resend_summary_id");
 if(collection==="instagram"&&!/^popandpeelstudio$/.test(row.account||""))throw Error("wrong_instagram_brand");
 if(collection==="metricool_approvals"||collection==="metricool_posts"){
  if(!validUUID(row.id)||row.brand_key!=="pop_and_peel")throw Error("wrong_metricool_brand");
  // A snapshot must never turn on a publishing or paused analytics job.
  if(collection==="metricool_posts")row.auto_publish=0;
 }
 if(collection==="creatives"){
  if(!["en","es"].includes(row.language)||typeof row.product!=="string"||row.product.length>100)throw Error("invalid_creative_metadata");
  if(!row.id||typeof row.id!=="string"||row.id.length>140)throw Error("invalid_creative_id");
 }
 return row;
}
export async function importAdministrativeBatch(db,body){
 const cfg=config[body?.collection];
 if(!cfg||!Array.isArray(body.rows)||body.rows.length<1||body.rows.length>20)throw Error("invalid_import_batch");
 const rows=body.rows.map(row=>cleanRow(body.collection,row));
 const fields=cfg.fields;
 const insert=fields.map(()=>"?").join(",");
 const update=fields.filter(k=>!cfg.conflict.includes(k)).map(k=>k+"=excluded."+k).join(",");
 const statement="INSERT INTO "+cfg.table+"("+fields.join(",")+") VALUES("+insert+") ON CONFLICT("+cfg.conflict.join(",")+") DO UPDATE SET "+update;
 const batch=rows.map(row=>db.prepare(statement).bind(...fields.map(k=>row[k])));
 const result=await db.batch(batch);
 if(!Array.isArray(result)||result.length!==rows.length||result.some(x=>x.success===false))throw Error("d1_import_failed");
 return {ok:true,collection:body.collection,imported:rows.length};
}
export const administrativeImportCollections=Object.freeze(Object.keys(config));

export async function importNeonAdministrativeExport(db,query,subject,collection,offset=0){
 const result=await query("SELECT collection,payload FROM public.pp_export_studio_admin_data($1)",[subject]);
 if(!Array.isArray(result.rows)||result.rows.length!==84)throw Error("unexpected_source_total");
 const groups=new Map();
 for(const item of result.rows||[]){
  if(!administrativeImportCollections.includes(item.collection))throw Error("unexpected_collection");
  const row=typeof item.payload==="string"?JSON.parse(item.payload):item.payload;
  if(item.collection==="creatives"){
   const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode([row.product,row.language,row.title].join("|")));
   row.id="creative-"+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("").slice(0,32);
  }
  if(!groups.has(item.collection))groups.set(item.collection,[]);
  groups.get(item.collection).push(row);
 }
 if(groups.size!==administrativeImportCollections.length)throw Error("incomplete_export");
 const expectedCounts={settings:23,daily:9,instagram:1,resend_summary:1,metricool_approvals:1,metricool_posts:44,creatives:5};
 if(Object.entries(expectedCounts).some(([name,n])=>groups.get(name)?.length!==n))throw Error("unexpected_collection_total");
 // Validate every row before any write.
 for(const [collection,rows] of groups){
  const seen=new Set();
  for(const input of rows){
   const row=cleanRow(collection,input),key=JSON.stringify(config[collection].conflict.map(k=>row[k]));
   if(seen.has(key))throw Error("duplicate_source_key");seen.add(key);
  }
 }
 if(!groups.has(collection)||!Number.isSafeInteger(offset)||offset<0||offset%20!==0)throw Error("invalid_import_batch");
 const counts={};
 const selected=groups.get(collection).sort((a,b)=>JSON.stringify(config[collection].conflict.map(k=>a[k])).localeCompare(JSON.stringify(config[collection].conflict.map(k=>b[k]))));
 if(offset>=selected.length)throw Error("invalid_import_batch");
 {
  const rows=selected.slice(offset,offset+20);
  const cfg=config[collection];
  for(let i=0;i<rows.length;i+=20)await importAdministrativeBatch(db,{collection,rows:rows.slice(i,i+20)});
  for(const input of rows){
   const expected=cleanRow(collection,input);
   const actual=await db.prepare("SELECT "+cfg.fields.join(",")+" FROM "+cfg.table+" WHERE "+cfg.conflict.map(k=>k+"=?").join(" AND ")).bind(...cfg.conflict.map(k=>expected[k])).first();
   if(!actual||cfg.fields.some(k=>{const left=actual[k],right=expected[k];if((cfg.json?.includes(k)||k==="value")&&left!=null&&right!=null){try{return JSON.stringify(JSON.parse(left))!==JSON.stringify(JSON.parse(right));}catch{return true;}}return left!==right;}))throw Error("import_reconciliation_failed");
  }
  counts[collection]=rows.length;
 }
 return {ok:true,verified:counts,sourceTotal:selected.length,next:offset+20<selected.length?offset+20:null};
}
