import {createPopPeelNeonQuery} from "./neon.mjs";
import {permittedStudioSetting,importAdministrativeBatch,importNeonAdministrativeExport} from "./studio-d1-import.mjs";
// Pop & Peel Studio administrative D1 API. No payments, customer records or delivery.
// QA build trigger: calendar test now asserts recorded SQL and bound args 33f8011.
const ALLOWED_ORIGINS = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://qa-pp-d1-inventory-20261208.the-launch-era-new-website.pages.dev","https://qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev"]);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const response = (data, status=200, headers={}) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...headers}});
const clampLimit = value => Math.min(50,Math.max(1,Number.isSafeInteger(Number(value))?Number(value):20));
const asJson = v => { try{return typeof v==="string"?JSON.parse(v):v;}catch{return null;} };
const GAME_CATALOG_KEY="pop_peel_games_catalog";
const GAME_WEDDING_VERIFY_KEY="pop_peel_wedding_bundle_asset_verification";
const GAME_WEDDING_SALES_KEY="pop_peel_wedding_bundle_sales_enabled";
async function readNeonGameSettings(query){
 const result=await query("SELECT key,value FROM public.studio_settings WHERE key IN ($1,$2,$3)",[GAME_CATALOG_KEY,GAME_WEDDING_VERIFY_KEY,GAME_WEDDING_SALES_KEY]);
 const values=Object.fromEntries((result.rows||[]).map(row=>[row.key,asJson(row.value)]));
 const catalog=values[GAME_CATALOG_KEY];
 if(!catalog||!Array.isArray(catalog.products)||!catalog.products.length||typeof catalog.updated_at!=="string")throw Error("game_catalog_unavailable");
 return {catalog,weddingVerification:values[GAME_WEDDING_VERIFY_KEY]||{},weddingSalesEnabled:values[GAME_WEDDING_SALES_KEY]===true};
}
function validateGameCatalogUpdate(input,current){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("invalid_game_catalog");
 const topAllowed=new Set(["version","currency","sales_locked","access_ready","checkout_enabled","updated_at","products"]);
 if(Object.keys(input).some(key=>!topAllowed.has(key))||input.version!==1||input.currency!=="USD"||!Array.isArray(input.products)||input.products.length!==current.products.length)throw Error("invalid_game_catalog");
 const ids=new Set(),products=[];
 for(const base of current.products){
  const submitted=input.products.find(item=>item&&item.id===base.id);
  if(!submitted||ids.has(submitted.id))throw Error("invalid_game_catalog");
  ids.add(submitted.id);
  const allowed=new Set([...Object.keys(base),"name_en","name_es","description_en","description_es","price_cents","published","sale_enabled","bundle_price_cents"]);
  if(Object.keys(submitted).some(key=>!allowed.has(key)))throw Error("invalid_game_catalog");
  for(const key of ["sku","cover","bundle_only","bundle_name_en","bundle_name_es"])if((base[key]??null)!==(submitted[key]??null))throw Error("immutable_game_field");
  const nameEn=typeof submitted.name_en==="string"?submitted.name_en.trim():"";
  const nameEs=typeof submitted.name_es==="string"?submitted.name_es.trim():"";
  const descriptionEn=typeof submitted.description_en==="string"?submitted.description_en.trim():"";
  const descriptionEs=typeof submitted.description_es==="string"?submitted.description_es.trim():"";
  if(!nameEn||!nameEs||nameEn.length>180||nameEs.length>180||!descriptionEn||!descriptionEs||descriptionEn.length>2400||descriptionEs.length>2400)throw Error("invalid_game_copy");
  const bundle=base.bundle_only===true;
  const price=Number(submitted.price_cents),bundlePrice=Number(submitted.bundle_price_cents);
  const published=submitted.published===true,sale=submitted.sale_enabled===true;
  if(typeof submitted.published!=="boolean"||typeof submitted.sale_enabled!=="boolean")throw Error("invalid_game_flags");
  if(bundle){
   if(published||sale||price!==Number(base.price_cents)||!Number.isInteger(bundlePrice)||bundlePrice<50||bundlePrice>99999)throw Error("invalid_bundle_gate");
  }else{
   if(!Number.isInteger(price)||price<50||price>99999||submitted.bundle_price_cents!==undefined)throw Error("invalid_game_price");
   if(sale&&(!current.access_ready||!published))throw Error("game_sales_gate_locked");
  }
  products.push({...base,name_en:nameEn,name_es:nameEs,description_en:descriptionEn,description_es:descriptionEs,price_cents:bundle?base.price_cents:price,...(bundle?{bundle_price_cents:bundlePrice}:{}),published,sale_enabled:sale,access_mode:current.access_ready===true?"protected":"protected_pending"});
 }
 const live=current.access_ready===true&&products.some(product=>product.sale_enabled===true);
 return {...current,version:1,currency:"USD",products,access_ready:current.access_ready===true,sales_locked:!live,checkout_enabled:live,updated_at:new Date().toISOString()};
}

const safeKey = permittedStudioSetting;
const fail = (status,error,h)=>response({error},status,h);
const defaultFetch = (...args)=>fetch(...args);
const SUPABASE_URL = "https://ulmjngflopipcradglno.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_e-XpnRQoCN0smH3mWH4oyQ_sFIdh_9u";

/**
 * Validate the existing Pop & Peel Studio Supabase session without changing
 * its login provider. Map its verified email to exactly one active, verified
 * identity already present in Neon Auth and public.studio_admins.
 * No identity is created, modified, or granted access.
 */
const PP_AUTH_ISSUER="https://ep-lucky-haze-be1p3uwe.neonauth.c-9.us-east-2.aws.neon.tech";
export function studioAuthConfig(env){
 const issuer=env?.PP_NEON_AUTH_ISSUER, audience=env?.PP_NEON_AUTH_AUDIENCE, jwks=env?.PP_NEON_AUTH_JWKS_URL;
 if(env?.PP_NEON_TARGET!=="preproduction"||issuer!==PP_AUTH_ISSUER||typeof audience!=="string"||!audience.trim()||audience.length>512||typeof jwks!=="string")throw Error("admin_auth_configuration");
 let u;try{u=new URL(jwks);}catch{throw Error("admin_auth_configuration");}
 if(u.origin!==PP_AUTH_ISSUER||u.username||u.password||u.search||u.hash||!/^\/neondb\/auth\/(?:\.well-known\/jwks\.json|jwks)$/.test(u.pathname))throw Error("admin_auth_configuration");
 return {issuer,audience,jwks};
}
const decodeJwtPart=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
export async function authenticatedAdmin(request,http=defaultFetch,env,queryFactory=createPopPeelNeonQuery) {
 const token=request.headers.get("Authorization")?.match(/^Bearer ([-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+)$/)?.[1];
 if(!token||token.length>8192||env?.PP_NEON_TARGET!=="preproduction")return false;
 let header,payload,parts;
 try {parts=token.split(".");header=JSON.parse(new TextDecoder().decode(decodeJwtPart(parts[0])));payload=JSON.parse(new TextDecoder().decode(decodeJwtPart(parts[1])));}catch{return false;}
 const {issuer,audience,jwks}=studioAuthConfig(env);
 const now=Math.floor(Date.now()/1000);
 if(header.alg!=="EdDSA"||typeof header.kid!=="string"||payload.iss!==issuer||!(payload.aud===audience||Array.isArray(payload.aud)&&payload.aud.includes(audience))||!UUID.test(payload.sub||"")||!Number.isFinite(payload.exp)||!Number.isFinite(payload.iat)||payload.exp<=now||payload.iat>now+5||now-payload.iat>960||(payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>now+5)))return false;
 let res;try{res=await http(jwks,{redirect:"error",signal:AbortSignal.timeout(6000)});}catch{throw Error("admin_auth_connectivity");}
 if(!res.ok)throw Error("admin_auth_jwks");
 let keys;try{keys=(await res.json()).keys;}catch{throw Error("admin_auth_jwks");}
 if(!Array.isArray(keys)||!keys.some(k=>k?.kty==="OKP"&&k.crv==="Ed25519"&&typeof k.kid==="string"))throw Error("admin_auth_jwks");
 const matches=Array.isArray(keys)?keys.filter(k=>k.kid===header.kid&&k.kty==="OKP"&&k.crv==="Ed25519"):[];
 if(matches.length!==1)return false;
 try {const key=await crypto.subtle.importKey("jwk",matches[0],{name:"Ed25519"},false,["verify"]);if(!await crypto.subtle.verify("Ed25519",key,decodeJwtPart(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1])))return false;}catch{return false;}
 let query;try{query=queryFactory(env);}catch{throw Error("admin_neon_configuration");}
 let result;try{result=await query("SELECT public.pp_studio_neon_admin_allowed($1::uuid) AS allowed",[payload.sub]);}catch{throw Error("admin_neon_query");}
 return result.rows?.length===1&&result.rows[0].allowed===true;
}

export function createStudioAdminD1Api({fetchImpl=defaultFetch,verifyAdmin=authenticatedAdmin,neonQueryFactory=createPopPeelNeonQuery}={}){
  return async function handleStudioAdminD1(request,env){
    const origin=request.headers.get("Origin")||"";
    const cors=ALLOWED_ORIGINS.has(origin)?{"Access-Control-Allow-Origin":origin,"Vary":"Origin"}:{"Vary":"Origin"};
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/studio/api/v1/"))return fail(404,"not_found",cors);
    if(request.method==="OPTIONS"){
      if(!ALLOWED_ORIGINS.has(origin)||request.headers.get("Access-Control-Request-Method")!=="POST"&&request.headers.get("Access-Control-Request-Method")!=="GET")
        return fail(403,"cors_denied",cors);
      const reqHeaders=(request.headers.get("Access-Control-Request-Headers")||"").toLowerCase().replace(/\s/g,"");
      if(reqHeaders && !["authorization,content-type","content-type,authorization","authorization"].includes(reqHeaders))return fail(403,"cors_denied",cors);
      return new Response(null,{status:204,headers:{...cors,"Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Max-Age":"300"}});
    }
    // Fail closed: production can never access the staged administrative D1.
    if(env?.PP_STUDIO_D1_PREVIEW_ENABLED!=="true"||env?.PP_NEON_TARGET!=="preproduction"||!env.STUDIO_DB)
      return fail(503,"studio_d1_preview_disabled",cors);
    let authorized=false;
    try{authorized=await verifyAdmin(request,fetchImpl,env);}catch(error){const reason=["admin_neon_configuration","admin_neon_query","admin_auth_configuration","admin_auth_connectivity","admin_auth_jwks"].includes(error?.message)?error.message:"admin_identity_provider";return fail(503,reason,cors);}
    if(!authorized)return fail(403,"admin_authorization_required",cors);
    const route=url.pathname.slice("/studio/api/v1/".length);
    const db=env.STUDIO_DB;
    try{
      if(route==="game-catalog"&&request.method==="GET"){
        try{
          const query=neonQueryFactory(env);
          const settings=await readNeonGameSettings(query);
          return response(settings,200,cors);
        }catch{return fail(503,"game_catalog_unavailable",cors);}
      }
      if(route==="game-catalog"&&request.method==="POST"){
        let body;
        try{body=await limitedJson(request);}catch(error){if(error?.message==="body_too_large")return fail(413,"body_too_large",cors);return fail(400,"invalid_json",cors);}
        if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||!Object.hasOwn(body,"catalog"))return fail(400,"invalid_game_catalog",cors);
        try{
          const query=neonQueryFactory(env);
          const settings=await readNeonGameSettings(query);
          if(body.catalog?.updated_at!==settings.catalog.updated_at)return fail(409,"game_catalog_changed_refresh_and_retry",cors);
          let next;
          try{next=validateGameCatalogUpdate(body.catalog,settings.catalog);}catch(error){return fail(400,error?.message||"invalid_game_catalog",cors);}
          const saved=await query("UPDATE public.studio_settings SET value=$1::jsonb WHERE key=$2 AND value->>'updated_at'=$3 RETURNING value",[JSON.stringify(next),GAME_CATALOG_KEY,settings.catalog.updated_at]);
          if(saved.rows?.length!==1)return fail(409,"game_catalog_changed_refresh_and_retry",cors);
          const verified=asJson(saved.rows[0].value);
          if(!verified||verified.updated_at!==next.updated_at||verified.checkout_enabled!==next.checkout_enabled||verified.sales_locked!==next.sales_locked||!next.products.every(product=>verified.products?.some(row=>row.id===product.id&&row.price_cents===product.price_cents&&row.bundle_price_cents===product.bundle_price_cents&&row.published===product.published&&row.sale_enabled===product.sale_enabled&&row.name_en===product.name_en&&row.name_es===product.name_es)))return fail(503,"game_catalog_write_unverified",cors);
          return response({ok:true,catalog:verified,weddingVerification:settings.weddingVerification,weddingSalesEnabled:settings.weddingSalesEnabled},200,cors);
        }catch{return fail(503,"game_catalog_unavailable",cors);}
      }
      if(route==="import-status"&&request.method==="GET"){
        const tables=["studio_settings","pp_analytics_daily_archive","pp_instagram_snapshot","email_analytics_snapshot","studio_metricool_approvals","studio_metricool_posts","studio_creative_resources"];
        const results=await db.batch(tables.map(table=>db.prepare("SELECT COUNT(*) AS total FROM "+table)));
        if(!Array.isArray(results)||results.length!==tables.length||results.some(x=>x.success===false))throw Error("D1 unavailable");
        const counts={};
        tables.forEach((name,i)=>{counts[name]=Number(results[i].results?.[0]?.total??0);});
        return response({collections:counts,source:"d1_admin_only"},200,cors);
      }
      if(route==="import-neon"&&request.method==="POST"){
        const body=await limitedJson(request);
        const token=request.headers.get("Authorization")?.slice(7);
        const subject=parse(token.split(".")[1]).sub;
        return response(await importNeonAdministrativeExport(db,createPopPeelNeonQuery(env),subject,body.collection,body.offset??0),200,cors);
      }
      if(route==="import"&&request.method==="POST"){
        const body=await limitedJson(request);
        try{
          const result=await importAdministrativeBatch(db,body);
          return response(result,200,cors);
        }catch(error){
          const code=String(error?.message||"");
          if(["invalid_import_batch","invalid_import_row","unexpected_private_column","unsafe_setting","unsafe_resend_metrics","unsafe_summary_metrics","invalid_json_field","invalid_field","field_too_large","invalid_daily_summary","invalid_resend_summary_id","wrong_instagram_brand","wrong_metricool_brand","invalid_creative_metadata","invalid_creative_id"].includes(code))
            return fail(400,code,cors);
          return fail(503,"studio_d1_import_unavailable",cors);
        }
      }
      if(route==="setting"&&request.method==="GET"){
        const key=url.searchParams.get("key");
        if(!safeKey(key))return fail(400,"invalid_setting",cors);
        const row=await db.prepare("SELECT value FROM studio_settings WHERE key=?").bind(key).first();
        return response({value:row?asJson(row.value):null},200,cors);
      }
      if(route==="email-templates"&&request.method==="GET"){
        const rows=await db.prepare("SELECT key,value FROM studio_settings WHERE key LIKE 'pop_peel_%email_draft_%' OR key IN ('pop_peel_sticker_drop_campaign','pop_peel_promo_email_campaign') ORDER BY key ASC LIMIT 100").all();
        return response({items:(rows.results||[]).filter(row=>safeKey(row.key)).map(row=>({key:row.key,value:asJson(row.value)}))},200,cors);
      }
      if(route==="creative-resources"&&request.method==="GET"){
        const limit=clampLimit(url.searchParams.get("limit"));
        const after=url.searchParams.get("after")||"";
        if(after.length>140)return fail(400,"invalid_cursor",cors);
        const rows=await db.prepare("SELECT id,product,language,title,description,category,source_url,cover_url,email_template_id,access_verified,rights_verified,published,archived,updated_at FROM studio_creative_resources WHERE id>? ORDER BY id ASC LIMIT ?")
          .bind(after,limit+1).all();
        const items=(rows.results||[]).slice(0,limit);
        return response({items,next:(rows.results||[]).length>limit?items.at(-1)?.id:null},200,cors);
      }
      if(route==="creative-resources"&&request.method==="POST"){
        const body=await limitedJson(request);
        const keys=["id","product","language","title","description","category","source_url","cover_url","email_template_id","access_verified","rights_verified","published","archived"];
        if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k)))return fail(400,"invalid_creative_metadata",cors);
        if(body.id!==undefined&&(typeof body.id!=="string"||!/^[a-z0-9][a-z0-9-]{0,139}$/.test(body.id)))return fail(400,"invalid_creative_metadata",cors);
        const id=body.id||"creative-"+crypto.randomUUID();
        const product=typeof body.product==="string"&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(body.product)?body.product:"";
        const language=body.language;
        const title=typeof body.title==="string"?body.title.trim():"";
        const description=typeof body.description==="string"?body.description.trim():"";
        const category=typeof body.category==="string"?body.category.trim():"";
        const template=typeof body.email_template_id==="string"?body.email_template_id.trim():"";
        const access=body.access_verified===true,rights=body.rights_verified===true,published=body.published===true,archived=body.archived===true;
        const safeUrl=(value,cover=false)=>{
          if(value===null||value==="")return true;
          if(typeof value!=="string"||value.length>2048||/[\s"'<>]/.test(value))return false;
          try{
            const u=new URL(value);
            if(u.protocol!=="https:"||u.username||u.password)return false;
            if(cover){
              if(["thelaunchera.com","www.thelaunchera.com"].includes(u.hostname))return true;
              if(u.hostname==="pop-peel-previews.thelaunchera.workers.dev")return /^\/marketing\/email\/[a-f0-9]{64}\.png$/.test(u.pathname);
              if(u.hostname==="raw.githubusercontent.com")return /^\/thelaunchera\/the-launch-era-new-website-\/[a-f0-9]{40}\/public\/pop-and-peel\/assets\/[a-z0-9-]+\.png$/.test(u.pathname);
              return false;
            }
            return ["www.canva.com","canva.com","canva.link","www.notion.so","notion.so","app.notion.com","thelaunchera.notion.site","thelaunchera.com","www.thelaunchera.com"].includes(u.hostname);
          }catch{return false;}
        };
        if(!product||!["en","es"].includes(language)||!title||title.length>180||description.length>2400||category.length>100||template.length>200||!safeUrl(body.source_url)||!safeUrl(body.cover_url,true)||typeof body.access_verified!=="boolean"||typeof body.rights_verified!=="boolean"||typeof body.published!=="boolean"||typeof body.archived!=="boolean"||(published&&archived)||(published&&(!body.cover_url||!template||!access||!rights)))return fail(400,"invalid_creative_metadata",cors);
        const source=body.source_url||null,cover=body.cover_url||null,now=new Date().toISOString();
        const duplicate=await db.prepare("SELECT id FROM studio_creative_resources WHERE product=? AND language=? AND id<>? LIMIT 1").bind(product,language,id).first();
        if(duplicate)return fail(409,"creative_variant_exists",cors);
        await db.prepare("INSERT INTO studio_creative_resources(id,product,language,title,description,category,source_url,cover_url,email_template_id,access_verified,rights_verified,published,archived,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,category=excluded.category,source_url=excluded.source_url,cover_url=excluded.cover_url,email_template_id=excluded.email_template_id,access_verified=excluded.access_verified,rights_verified=excluded.rights_verified,published=excluded.published,archived=excluded.archived,updated_at=excluded.updated_at WHERE studio_creative_resources.product=excluded.product AND studio_creative_resources.language=excluded.language")
          .bind(id,product,language,title,description||null,category||null,source,cover,template||null,Number(access),Number(rights),Number(published),Number(archived),now).run();
        const verified=await db.prepare("SELECT id,product,language,title,description,category,source_url,cover_url,email_template_id,access_verified,rights_verified,published,archived,updated_at FROM studio_creative_resources WHERE id=?").bind(id).first();
        if(!verified||verified.product!==product||verified.language!==language||verified.title!==title||verified.source_url!==source||verified.cover_url!==cover||verified.email_template_id!==(template||null)||Number(verified.published)!==Number(published)||Number(verified.archived)!==Number(archived))throw Error("creative_write_unverified");
        return response({ok:true,item:verified},200,cors);
      }
      if(route==="integration-snapshots"&&request.method==="GET"){
        const statements=[
          db.prepare("SELECT account,synced_at FROM pp_instagram_snapshot WHERE account=? ORDER BY synced_at DESC LIMIT 1").bind("popandpeelstudio"),
          db.prepare("SELECT synced_at FROM email_analytics_snapshot WHERE id=1 LIMIT 1"),
          db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN notion_sync_status='queued' THEN 1 ELSE 0 END),0) AS queued FROM studio_metricool_approvals WHERE brand_key=?").bind("pop_and_peel"),
          db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status='Scheduled' THEN 1 ELSE 0 END),0) AS scheduled, COALESCE(SUM(CASE WHEN status='Published' THEN 1 ELSE 0 END),0) AS published, MAX(synced_at) AS synced_at FROM studio_metricool_posts WHERE brand_key=?").bind("pop_and_peel")
        ];
        const result=await Promise.allSettled(statements.map(statement=>statement.first()));
        const part=r=>r.status==="fulfilled"?{data:r.value,error:false}:{data:null,error:true};
        return response({instagram:part(result[0]),resend:part(result[1]),approvals:part(result[2]),posts:part(result[3])},200,cors);
      }
      if(route==="summaries"&&request.method==="GET"){
        const tables=["pp_instagram_snapshot","email_analytics_snapshot"];
        const results=await db.batch(tables.map(table=>db.prepare("SELECT * FROM "+table+" ORDER BY synced_at DESC LIMIT 1")));
        if(results.some(x=>x.success===false))throw Error("D1 unavailable");
        const snapshot=row=>row?{...row,metrics:asJson(row.metrics)}:null;
        return response({instagram:snapshot(results[0].results?.[0]),resend:snapshot(results[1].results?.[0])},200,cors);
      }
      if(route==="settings"&&request.method==="GET"){
        const limit=clampLimit(url.searchParams.get("limit")),prefix=url.searchParams.get("prefix")||"pp_calendar_";
        if(!safeKey(prefix+"x"))return fail(400,"invalid_prefix",cors);
        const rows=await db.prepare("SELECT key,value FROM studio_settings WHERE key > ? AND key LIKE ? ORDER BY key ASC LIMIT ?")
          .bind(url.searchParams.get("after")||"",prefix+"%",limit+1).all();
        const filtered=(rows.results||[]).filter(row=>safeKey(row.key));
        return response({items:filtered.slice(0,limit).map(row=>({key:row.key,value:asJson(row.value)})),next:filtered.length>limit?filtered[limit-1].key:null},200,cors);
      }
      if(route==="settings"&&request.method==="POST"){
        const body=await limitedJson(request);
        if(!safeKey(body?.key)||!body?.value||typeof body.value!=="object"||(Array.isArray(body.value)?body.key!=="pop_peel_product_roadmap"||body.value.some(item=>!item||typeof item!=="object"||Array.isArray(item)):body.key==="pop_peel_product_roadmap"))
          return fail(400,"invalid_setting",cors);
        const json=JSON.stringify(body.value);
        if(new TextEncoder().encode(json).length>65536)return fail(413,"setting_too_large",cors);
        await db.prepare("INSERT INTO studio_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(body.key,json).run();
        return response({ok:true,key:body.key},200,cors);
      }
      if(route==="drafts"&&request.method==="GET"){
        const kind=url.searchParams.get("kind")||"calendar";
        if(!["calendar","campaign","creative"].includes(kind))return fail(400,"invalid_kind",cors);
        const limit=clampLimit(url.searchParams.get("limit"));
        const before=url.searchParams.get("before")||"9999-12-31T23:59:59.999Z";
        if(before.length>32)return fail(400,"invalid_cursor",cors);
        const rows=await db.prepare("SELECT id,kind,title,payload,updated_at,archived_at FROM studio_drafts WHERE kind=? AND updated_at < ? ORDER BY updated_at DESC,id DESC LIMIT ?")
          .bind(kind,before,limit+1).all();
        const items=(rows.results||[]).slice(0,limit).map(x=>({...x,payload:asJson(x.payload)}));
        return response({items,next:(rows.results||[]).length>limit?items.at(-1)?.updated_at:null},200,cors);
      }
      if(route==="drafts"&&request.method==="POST"){
        const body=await limitedJson(request);
        if(!["calendar","campaign","creative"].includes(body?.kind)||typeof body.title!=="string"||!body.title.trim()||body.title.length>160||!body.payload||typeof body.payload!=="object"||Array.isArray(body.payload))
          return fail(400,"invalid_draft",cors);
        const id=body.id||crypto.randomUUID(),payload=JSON.stringify(body.payload);
        if(!UUID.test(id)||payload.length>32768)return fail(400,"invalid_draft",cors);
        const now=new Date().toISOString();
        await db.prepare("INSERT INTO studio_drafts(id,kind,title,payload,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,payload=excluded.payload,updated_at=excluded.updated_at WHERE studio_drafts.kind=excluded.kind")
          .bind(id,body.kind,body.title.trim(),payload,now).run();
        return response({ok:true,id,updated_at:now},200,cors);
      }
      if(route==="daily"&&request.method==="GET"){
        const after=url.searchParams.get("after")||"1970-01-01",limit=clampLimit(url.searchParams.get("limit"));
        if(!isoDay.test(after))return fail(400,"invalid_day",cors);
        const rows=await db.prepare("SELECT * FROM pp_analytics_daily_archive WHERE day>? ORDER BY day ASC LIMIT ?").bind(after,limit).all();
        return response({items:rows.results||[]},200,cors);
      }
      if(route==="capacity"&&request.method==="GET"){
        const rows=await db.prepare("SELECT * FROM studio_capacity_daily ORDER BY day DESC LIMIT 1").all();
        return response({latest:rows.results?.[0]||null,limits:{bytes:500*1024*1024,thresholds:[60,80,90]}},200,cors);
      }
      return fail(404,"administrative_route_not_found",cors);
    }catch(error){
      if(error?.message==="invalid_json")return fail(400,"invalid_json",cors);
      if(error?.message==="body_too_large")return fail(413,"body_too_large",cors);
      return fail(503,"studio_d1_unavailable",cors);
    }
  };
}
async function limitedJson(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("Content-Type")||""))throw Error("invalid_json");
 const body=await request.text();
 if(new TextEncoder().encode(body).length>70000)throw Error("body_too_large");
 try{return JSON.parse(body);}catch{throw Error("invalid_json");}
}
export const studioAdminD1Api=createStudioAdminD1Api();
