import {permittedStudioSetting,importAdministrativeBatch} from "./studio-d1-import.mjs";
// Pop & Peel Studio administrative D1 API. No payments, customer records or delivery.
const LEGACY_ORIGIN = "https://ulmjngflopipcradglno.supabase.co";
const PUBLIC_KEY = "sb_publishable_e-XpnRQoCN0smH3mWH4oyQ_sFIdh_9u"; // Existing public Studio key, never a secret.
const ALLOWED_ORIGINS = new Set(["https://thelaunchera.com","https://www.thelaunchera.com"]);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const response = (data, status=200, headers={}) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff",...headers}});
const clampLimit = value => Math.min(50,Math.max(1,Number.isSafeInteger(Number(value))?Number(value):20));
const asJson = v => { try{return typeof v==="string"?JSON.parse(v):v;}catch{return null;} };
const safeKey = permittedStudioSetting;
const fail = (status,error,h)=>response({error},status,h);
const defaultFetch = (...args)=>fetch(...args);
const authHeaders = token => ({apikey:PUBLIC_KEY,Authorization:"Bearer "+token,"Cache-Control":"no-store"});
async function authenticatedAdmin(request, http=defaultFetch) {
  const token=request.headers.get("Authorization")?.match(/^Bearer ([-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+)$/)?.[1];
  if(!token || token.length>8192)return false;
  const opts={headers:authHeaders(token),signal:AbortSignal.timeout(6000)};
  const userResponse=await http(LEGACY_ORIGIN+"/auth/v1/user",opts);
  if(!userResponse.ok)return false;
  const user=await userResponse.json();
  if(!UUID.test(user?.id||""))return false;
  // The user's JWT is forwarded to the existing RLS-protected admin membership query.
  const endpoint=LEGACY_ORIGIN+"/rest/v1/studio_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1";
  const role=await http(endpoint,opts);
  if(!role.ok)return false;
  const admins=await role.json();
  return Array.isArray(admins)&&admins.length===1&&admins[0]?.user_id===user.id;
}

export function createStudioAdminD1Api({fetchImpl=defaultFetch,verifyAdmin=authenticatedAdmin}={}){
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
    try{authorized=await verifyAdmin(request,fetchImpl);}catch{return fail(503,"admin_identity_unavailable",cors);}
    if(!authorized)return fail(403,"admin_authorization_required",cors);
    const route=url.pathname.slice("/studio/api/v1/".length);
    const db=env.STUDIO_DB;
    try{
      if(route==="import-status"&&request.method==="GET"){
        const tables=["studio_settings","pp_analytics_daily_archive","pp_instagram_snapshot","email_analytics_snapshot","studio_metricool_approvals","studio_metricool_posts","studio_creative_resources"];
        const results=await db.batch(tables.map(table=>db.prepare("SELECT COUNT(*) AS total FROM "+table)));
        if(!Array.isArray(results)||results.length!==tables.length||results.some(x=>x.success===false))throw Error("D1 unavailable");
        const counts={};
        tables.forEach((name,i)=>{counts[name]=Number(results[i].results?.[0]?.total??0);});
        return response({collections:counts,source:"d1_admin_only"},200,cors);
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
        if(!safeKey(body?.key)||!body?.value||typeof body.value!=="object"||Array.isArray(body.value))
          return fail(400,"invalid_setting",cors);
        const json=JSON.stringify(body.value);
        if(json.length>16384)return fail(413,"setting_too_large",cors);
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
 if(body.length>40000)throw Error("body_too_large");
 try{return JSON.parse(body);}catch{throw Error("invalid_json");}
}
export const studioAdminD1Api=createStudioAdminD1Api();
