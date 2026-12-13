import {auditCardPhysical} from "./card-physical-audit.mjs";
import {auditGameFiles,auditQuestRewards} from "./game-r2-audit.mjs";
import {auditPlannerFiles} from "./planner-r2-audit.mjs";
// Pop & Peel only. Edge-safe Neon HTTP adapter.
// Secrets belong in Cloudflare Worker bindings, never source or browser code.
// Only Pop & Peel's verified compute hosts. Preview must opt in explicitly.
const NEON_HOSTS = {
  production: new Set([
    "ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech",
  ]),
  preproduction: new Set([
    "ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech",
  ]),
};
const encoder = new TextEncoder();

// Fixed diagnostic identifiers only; never include the connection string or its components.
const CONFIG_CODES = new Set(["config_target","config_format","config_protocol","config_host","config_user","config_port","config_database","config_password_missing","config_tls","config_fragment"]);
function configFailure(code) {
  const error = new Error("Neon connection configuration rejected");
  error.configCode = code;
  throw error;
}
export function validatePopPeelNeonUrl(value, target = "production") {
  const hosts = Object.hasOwn(NEON_HOSTS, target) ? NEON_HOSTS[target] : null;
  if (!hosts) configFailure("config_target");
  if (typeof value !== "string" || value.length > 4096) configFailure("config_format");
  let url;
  try { url = new URL(value); } catch { configFailure("config_format"); }
  if (!["postgresql:", "postgres:"].includes(url.protocol)) configFailure("config_protocol");
  if (!hosts.has(url.hostname)) configFailure("config_host");
  if (url.username !== "pp_worker") configFailure("config_user");
  if (url.port) configFailure("config_port");
  if (url.pathname !== "/neondb") configFailure("config_database");
  if (!url.password) configFailure("config_password_missing");
  if (!["require", "verify-full"].includes(url.searchParams.get("sslmode") || "")) configFailure("config_tls");
  if (url.hash) configFailure("config_fragment");
  return value;
}

export function createPopPeelNeonQuery(env, neonFactory) {
  const connection = validatePopPeelNeonUrl(env?.PP_NEON_DATABASE_URL, env?.PP_NEON_TARGET ?? "production");
  let sqlPromise;
  const getSql = () => {
    if (!sqlPromise) sqlPromise = (neonFactory
      ? Promise.resolve(neonFactory)
      : import("@neondatabase/serverless").then(module => module.neon))
      .then(factory => factory(connection));
    return sqlPromise;
  };
  return async (statement, parameters = []) => {
    if (typeof statement !== "string" || !statement.trim() || !Array.isArray(parameters)) throw Error("Invalid query");
    const sql = await getSql();
    // Neon driver 1.x: .query() is required for the parameterized $1 API.
    return { rows: await sql.query(statement, parameters) };
  };
}

async function sameToken(actual, expected) {
  if (typeof expected !== "string" || expected.length < 32 ||
      typeof actual !== "string" || actual.length < 32 || actual.length > 256) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(actual)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const aa = new Uint8Array(a), bb = new Uint8Array(b);
  let mismatch = 0;
  for (let i = 0; i < aa.length; i++) mismatch |= aa[i] ^ bb[i];
  return mismatch === 0;
}

export async function neonReadiness(request, env, json, options = {}) {
  // Disabled until Cloudflare secrets and an isolated release have been verified.
  if (env?.PP_NEON_READINESS_ENABLED !== "true") return json({error:"not_found"},404);
  if (!env.PP_NEON_PROBE_TOKEN || env.PP_NEON_PROBE_TOKEN.length < 32) return json({error:"unavailable"},503);
  const supplied = request.headers.get("Authorization")?.replace(/^Bearer /, "") || "";
  if (!await sameToken(supplied, env.PP_NEON_PROBE_TOKEN)) return json({error:"forbidden"},403);
  // Authenticated callers may opt into fixed diagnostic codes. Ordinary production responses remain unchanged.
  const detailed = env.PP_NEON_TARGET === "preproduction" ||
    request.headers.get("X-PP-Neon-Diagnostic") === "1";
  let diagnostic = "connection_or_driver_error";
  const ok = await logNeonConnectivity(env, {
    neonFactory: options.neonFactory,
    detailed,
    log: line => {
      diagnostic = line.slice("pp_neon_connectivity: ".length);
      console.log(line);
    },
  });
  return ok
    ? json({service:"pop-peel",database:"connected"},200)
    : json(detailed ? {service:"pop-peel",database:"unavailable",diagnostic}
      : {service:"pop-peel",database:"unavailable"},503);
}

/** Internal scheduled diagnostic; never exposed through a public route. */
export async function logNeonConnectivity(env, options = {}) {
  const log = options.log ?? console.log;
  const fail = reason => { log("pp_neon_connectivity: " + reason); return false; };
  if (!env?.PP_NEON_DATABASE_URL) return fail("missing_binding");
  let query;
  try { query = createPopPeelNeonQuery(env, options.neonFactory); }
  catch (error) { return fail((options.detailed || env.PP_NEON_TARGET === "preproduction") && CONFIG_CODES.has(error?.configCode) ? error.configCode : "configuration_error"); }
  try {
    const result = await query("select current_database() as name, current_user as role");
    if (result.rows?.length !== 1 || result.rows[0]?.name !== "neondb" || result.rows[0]?.role !== "pp_worker") return fail("identity_mismatch");
    log("pp_neon_connectivity: connected");
    return true;
  } catch (error) {
    // Inspect bounded nested driver causes; never emit raw messages, URLs or stacks.
    const seen = new Set();
    let current = error;
    let transport = false;
    for (let depth = 0; current && typeof current === "object" && depth < 8 && !seen.has(current); depth++) {
      seen.add(current);
      const code = current.code;
      if (code === "28P01" || code === "28000") return fail("authentication_error");
      if (code === "42501") return fail("permission_error");
      if (code === "3D000") return fail("database_not_found");
      if (typeof code === "string" && (/^08[A-Z0-9]{3}$/.test(code) || ["ECONNRESET","ECONNREFUSED","ETIMEDOUT","ENOTFOUND","EAI_AGAIN","UND_ERR_CONNECT_TIMEOUT"].includes(code))) transport = true;
      if (current.name === "AbortError" || current.name === "TimeoutError") transport = true;
      if (current.name === "TypeError" && /fetch failed|failed to fetch|network error/i.test(String(current.message ?? ""))) transport = true;
      current = current.cause ?? current.sourceError;
    }
    return fail(transport ? "connection_error" : "connection_or_driver_error");
  }
}


/** Authenticated, bounded, read-only physical commercial R2 audit. No keys or customer data returned. */
export async function commercialR2Readiness(request, env, json, options = {}) {
  if (env?.PP_NEON_TARGET !== "production" || env?.PP_NEON_READINESS_ENABLED !== "true") return json({error:"not_found"},404);
  const supplied = request.headers.get("Authorization")?.replace(/^Bearer /, "") || "";
  if (!await sameToken(supplied, env.PP_NEON_PROBE_TOKEN)) return json({error:"forbidden"},403);
  const url = new URL(request.url);
  // Dedicated private-card audit: same production authentication, one asset per request.
  if(url.searchParams.get("scope")==="card-private-media"){
    if(request.method!=="GET")return json({error:"method_not_allowed"},405);
    const raw=url.searchParams.get("offset");
    if(!/^(0|[1-9][0-9]{0,4})$/.test(raw||"")||Number(raw)>10000||[...url.searchParams].length!==2||url.searchParams.getAll("scope").length!==1||url.searchParams.getAll("offset").length!==1)return json({error:"invalid_offset"},400);
    try{
      const result=await auditCardPhysical(env,Number(raw),createPopPeelNeonQuery(env,options.neonFactory));
      return json(result,result.failed?503:200);
    }catch{return json({error:"audit_unavailable"},503);}
  }
  // Fixed planner manifest; authenticate above before any R2 access.
  if (url.searchParams.get("scope") === "planner-files") {
    if (request.method !== "GET") return json({error:"method_not_allowed"},405);
    const raw=url.searchParams.get("offset");
    if (raw!=="0" || [...url.searchParams].length!==2 || url.searchParams.getAll("scope").length!==1 || url.searchParams.getAll("offset").length!==1) return json({error:"invalid_offset"},400);
    try {
      const result=await auditPlannerFiles(env,Number(raw));
      return json(result,result.failed?503:200);
    } catch { return json({error:"audit_unavailable"},503); }
  }
  // Fixed game manifest, authenticated above. Never returns HTML or private keys.
  if (["game-files","quest-rewards"].includes(url.searchParams.get("scope"))) {
    if (request.method !== "GET") return json({error:"method_not_allowed"},405);
    if (url.searchParams.get("offset")!=="0" || [...url.searchParams].length!==2 || url.searchParams.getAll("scope").length!==1 || url.searchParams.getAll("offset").length!==1) return json({error:"invalid_offset"},400);
    try {
      const result=await (url.searchParams.get("scope")==="game-files"?auditGameFiles:auditQuestRewards)(env,0);
      return json(result,result.failed?503:200);
    } catch { return json({error:"audit_unavailable"},503); }
  }
  // Whole-bucket candidate scan: no prefix restriction, no writes, no key disclosure.
  if (url.searchParams.get("scope") === "candidate-scan") {
    if (request.method !== "GET") return json({error:"method_not_allowed"},405);
    const sizesRaw = url.searchParams.get("sizes") || "";
    const cursor = url.searchParams.get("cursor") || undefined;
    if (sizesRaw.length > 1024 || (cursor && cursor.length > 4096) ||
        !/^[0-9]+(?:,[0-9]+)*$/.test(sizesRaw)) return json({error:"invalid_scan"},400);
    const sizes = new Set(sizesRaw.split(",").map(Number));
    if (sizes.size > 100 || [...sizes].some(n => !Number.isSafeInteger(n) || n < 8 || n > 25*1024*1024))
      return json({error:"invalid_scan"},400);
    if (!env.ASSETS) return json({error:"storage_unavailable"},503);
    try {
      const page = await env.ASSETS.list({limit:10, ...(cursor ? {cursor} : {})});
      if (!Array.isArray(page.objects) || page.objects.length > 10 ||
          typeof page.truncated !== "boolean" ||
          (page.truncated && (!page.cursor || page.cursor === cursor))) throw Error("Invalid listing");
      const digests = [];
      for (const entry of page.objects) {
        if (!sizes.has(entry.size)) continue;
        const object = await env.ASSETS.get(entry.key, {onlyIf:{etagMatches:entry.etag}});
        if (!object || !object.body || object.size !== entry.size || object.etag !== entry.etag) {
          await object?.body?.cancel();
          throw Error("Object changed during scan");
        }
        const bytes = await object.arrayBuffer();
        if (bytes.byteLength !== entry.size) throw Error("Incomplete read");
        const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
        digests.push({size:entry.size,sha256});
      }
      return json({scope:"candidate-scan",listed:page.objects.length,hashed:digests.length,digests,next:page.truncated?page.cursor:null},200);
    } catch { return json({error:"candidate_scan_unavailable"},503); }
  }
  const offset = Number(url.searchParams.get("offset") || "0");
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return json({error:"invalid_offset"},400);
  if (!env.ASSETS) return json({error:"storage_unavailable"},503);
  try {
    const query = createPopPeelNeonQuery(env, options.neonFactory);
    const scope = url.searchParams.get("scope") ?? "commercial";
    if (!["commercial","unpublished"].includes(scope)) return json({error:"invalid_scope"},400);
    const result = scope === "unpublished"
      ? await query("select public.pp_commercial_r2_audit_page($1::integer,$2::text) as page",[offset,scope])
      : await query("select public.pp_commercial_r2_audit_page($1::integer) as page",[offset]);
    const raw = result.rows?.[0]?.page;
    const page = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Number.isSafeInteger(page?.total) || !Array.isArray(page?.items) || page.items.length > 10 ||
        page.items.length !== Math.min(10,Math.max(0,page.total-offset))) throw Error("Invalid audit page");
    let verified=0, failed=0;
    for (const item of page.items) {
      try {
        const key=item.r2_key, size=Number(item.source_bytes);
        if (typeof key !== "string" || !/^(?:originals\/catalog\/[a-z0-9][a-z0-9_./-]{0,200}|originals\/recovered-lab\/[0-9a-f]{64})\.png$/.test(key) ||
            key.includes("..") || !Number.isSafeInteger(size) || size < 8 || size > 25*1024*1024 ||
            !/^[a-f0-9]{64}$/.test(item.sha256 || "")) throw Error("Invalid ledger");
        const head=await env.ASSETS.head(key);
        if (!head || head.size !== size) throw Error("Missing or wrong size");
        const object=await env.ASSETS.get(key);
        if (!object || object.size !== size) { await object?.body?.cancel(); throw Error("Read failed"); }
        const bytes=await object.arrayBuffer();
        const sig=new Uint8Array(bytes,0,8);
        if (bytes.byteLength !== size || sig.join(",") !== "137,80,78,71,13,10,26,10") throw Error("Invalid PNG");
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
        if (digest !== item.sha256) throw Error("Integrity mismatch");
        verified++;
      } catch { failed++; }
    }
    return json({total:page.total,offset,checked:page.items.length,verified,failed,next:offset+page.items.length<page.total?offset+page.items.length:null},failed?503:200);
  } catch { return json({error:"audit_unavailable"},503); }
}


/** Production-only provider probe: no charges, emails, or secret values returned. */
export async function commercialProviderReadiness(request,env,json) {
  if(env?.PP_NEON_TARGET!=="production" || env?.PP_NEON_READINESS_ENABLED!=="true")return json({error:"not_found"},404);
  if(!await sameToken(request.headers.get("Authorization")?.replace(/^Bearer /,"")||"",env.PP_NEON_PROBE_TOKEN))return json({error:"forbidden"},403);
  const checks={stripe:false,webhook_endpoint:false,webhook_secret_present:/^whsec_/.test(env.STRIPE_WEBHOOK_SECRET||""),resend:false,download_signing:typeof env.DOWNLOAD_SIGNING_SECRET==="string"&&env.DOWNLOAD_SIGNING_SECRET.length>=32};
  const diagnostic={stripe_key_present:typeof env.STRIPE_LIVE_SECRET_KEY==="string"&&env.STRIPE_LIVE_SECRET_KEY.length>0,stripe_key_live_format:/^sk_live_/.test(env.STRIPE_LIVE_SECRET_KEY||""),resend_key_present:typeof env.RESEND_API_KEY==="string"&&env.RESEND_API_KEY.length>0,resend_key_format:/^re_/.test(env.RESEND_API_KEY||""),stripe_http:0,webhook_http:0,resend_http:0,stripe_account_matches:false,stripe_charges_enabled:false,stripe_failure:"none",resend_failure:"none",probe_revision:4,stripe_key_whitespace:/\s/.test(env.STRIPE_LIVE_SECRET_KEY||""),resend_key_whitespace:/\s/.test(env.RESEND_API_KEY||"")};
  const get=async(url,key)=>fetch(new Request(url,{method:"GET",headers:{Authorization:"Bearer "+key.trim()},redirect:"manual"}));
  const safeError=e=>{
    const m=String(e?.message||"");
    if(/illegal invocation/i.test(m))return "illegal_invocation";
    if(/header|invalid character|byte.?string|latin.?1/i.test(m))return "invalid_header";
    if(/subrequest|limit/i.test(m))return "subrequest_limit";
    if(/dns|resolve/i.test(m))return "dns";
    if(/tls|ssl|certificate/i.test(m))return "tls";
    if(e?.name==="AbortError")return "timeout";
    if(e?.name==="TypeError")return "transport_or_runtime";
    return "other";
  };
  if(/^sk_live_/.test(env.STRIPE_LIVE_SECRET_KEY||"")){
    try {
      const account=await get("https://api.stripe.com/v1/account",env.STRIPE_LIVE_SECRET_KEY);
      diagnostic.stripe_http=account.status;
      if(account.ok){const a=await account.json();diagnostic.stripe_account_matches=a.id==="acct_1UEwy9CnlGzKRSIM";diagnostic.stripe_charges_enabled=a.charges_enabled===true;checks.stripe=diagnostic.stripe_account_matches&&diagnostic.stripe_charges_enabled;}
      const webhook=await get("https://api.stripe.com/v1/webhook_endpoints/we_1UkqFCCnlGzKRSIMoSP1Wslw",env.STRIPE_LIVE_SECRET_KEY);
      diagnostic.webhook_http=webhook.status;
      if(webhook.ok){const w=await webhook.json();checks.webhook_endpoint=w.livemode===true&&w.status==="enabled"&&w.url==="https://downloads.thelaunchera.com/stripe/webhook"&&["checkout.session.completed","checkout.session.async_payment_succeeded"].every(e=>w.enabled_events?.includes(e));}
    }catch(e){diagnostic.stripe_failure=safeError(e);}
  }
  if(/^re_/.test(env.RESEND_API_KEY||"")){
    try{
      const r=await get("https://api.resend.com/domains",env.RESEND_API_KEY);
      diagnostic.resend_http=r.status;
      if(r.ok){const b=await r.json();checks.resend=b.data?.some(d=>d.name==="thelaunchera.com"&&d.status==="verified")===true;}
      // A sending-only key cannot list domains. Probe the send endpoint with no
      // recipient, sender, subject or content: delivery is impossible.
      if(!checks.resend && [401,403].includes(r.status)){
        const probe=await fetch(new Request("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY.trim(),"Content-Type":"application/json"},body:"{}",redirect:"manual"}));
        diagnostic.resend_send_probe_http=probe.status;
        const error=await probe.json().catch(()=>null);
        const name=String(error?.name||"");
        diagnostic.resend_send_probe_validation=["validation_error","missing_required_field"].includes(name);
        checks.resend=[400,422].includes(probe.status)&&diagnostic.resend_send_probe_validation;
      }
    }catch(e){diagnostic.resend_failure=safeError(e);}
  }
  // Independent read-only permission audit; never affects commercial send readiness.
  const statusKey=(env.PP_RESEND_STATUS_API_KEY||env.RESEND_API_KEY||"").trim();
  diagnostic.resend_status_key_dedicated=Boolean(env.PP_RESEND_STATUS_API_KEY);
  diagnostic.resend_preview_recipient_configured=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((env.PP_MARKETING_PREVIEW_EMAIL||"").trim());
  diagnostic.resend_status_read_http=0;
  diagnostic.resend_status_read_verified=false;
  diagnostic.resend_status_failure="none";
  if(/^re_/.test(statusKey)){
    try{
      const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);
      let response;try{response=await fetch(new Request("https://api.resend.com/emails?limit=1",{method:"GET",headers:{Authorization:"Bearer "+statusKey},redirect:"manual",signal:controller.signal}));}finally{clearTimeout(timer);}
      diagnostic.resend_status_read_http=response.status;
      if(response.ok){const body=await response.json().catch(()=>null);diagnostic.resend_status_read_verified=Array.isArray(body?.data);}
      else await response.body?.cancel();
    }catch(e){diagnostic.resend_status_failure=safeError(e);}
  }
  return json({...checks,diagnostic},Object.values(checks).every(Boolean)?200:503);
}

// One database call: the RPC owns authorization, serialization and atomic registration.
// Call only after verifyImportObject confirms the persisted R2 bytes.
export async function registerStudioSticker(env,subject,details,receipt,queryFactory=createPopPeelNeonQuery){
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
 const slug=/^[a-z0-9][a-z0-9_-]{0,139}$/;
 if(!uuid.test(subject||"")||!details||!slug.test(details.slug||"")||typeof details.title!=="string"||!details.title.trim()||details.title.length>180||!slug.test(details.category||"")||(details.collection_id!=null&&!uuid.test(details.collection_id))||typeof details.commercial!=="boolean")throw Error("invalid_import_details");
 if(!receipt||receipt.ok!==true||receipt.r2_key!=="originals/catalog/"+details.slug+".png"||!(/^[a-f0-9]{64}$/).test(receipt.sha256||"")||receipt.sha256!==details.sha256||receipt.size!==details.size||!Number.isSafeInteger(receipt.size)||receipt.size<33||receipt.size>40*1024*1024||!Number.isSafeInteger(receipt.width)||receipt.width<1||!Number.isSafeInteger(receipt.height)||receipt.height<1||!["passed","pending","rejected"].includes(receipt.preview_qa)||(receipt.preview_qa==="passed"&&receipt.preview_key!=="previews/catalog-r2/v5/thumb/"+details.slug+".jpg"))throw Error("invalid_import_receipt");
 const q=queryFactory(env);
 const result=await q("select public.pp_studio_register_verified_sticker($1::uuid,$2::jsonb,$3::jsonb) as data",[subject,JSON.stringify(details),JSON.stringify(receipt)]);
 const value=result.rows?.[0]?.data;
 const data=typeof value==="string"?JSON.parse(value):value;
 if(!data||data.ok!==true||!uuid.test(data.sticker_id||"")||data.storage_path!=="catalog/"+details.slug+".png"||data.r2_verified!==true)throw Error("sticker_registration_unverified");
 return data;
}
