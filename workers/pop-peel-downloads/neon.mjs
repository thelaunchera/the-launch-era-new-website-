// Pop & Peel only. Edge-safe Neon HTTP adapter.
// Secrets belong in Cloudflare Worker bindings, never source or browser code.
// Only Pop & Peel's verified compute hosts. Preview must opt in explicitly.
const NEON_HOSTS = {
  production: new Set([
    "ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech",
    "ep-mute-hall-be5h4hlz-pooler.c-9.us-east-2.aws.neon.tech",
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
  if (env.PP_NEON_TARGET === "preproduction") {
    let diagnostic = "connection_or_driver_error";
    const ok = await logNeonConnectivity(env, {
      neonFactory: options.neonFactory,
      log: line => {
        diagnostic = line.slice("pp_neon_connectivity: ".length);
        console.log(line);
      },
    });
    return ok
      ? json({service:"pop-peel",database:"connected"},200)
      : json({service:"pop-peel",database:"unavailable",diagnostic},503);
  }
  try {
    const query = createPopPeelNeonQuery(env, options.neonFactory);
    const result = await query("select current_database() as name, current_user as role");
    if (result.rows?.length !== 1 || result.rows[0]?.name !== "neondb" || result.rows[0]?.role !== "pp_worker") throw Error("Unexpected database");
    // No database identity, credentials, table contents, or customer data in the response.
    return json({service:"pop-peel",database:"connected"},200);
  } catch {
    return json({service:"pop-peel",database:"unavailable"},503);
  }
}

/** Internal scheduled diagnostic; never exposed through a public route. */
export async function logNeonConnectivity(env, options = {}) {
  const log = options.log ?? console.log;
  const fail = reason => { log("pp_neon_connectivity: " + reason); return false; };
  if (!env?.PP_NEON_DATABASE_URL) return fail("missing_binding");
  let query;
  try { query = createPopPeelNeonQuery(env, options.neonFactory); }
  catch (error) { return fail(env.PP_NEON_TARGET === "preproduction" && CONFIG_CODES.has(error?.configCode) ? error.configCode : "configuration_error"); }
  try {
    const result = await query("select current_database() as name, current_user as role");
    if (result.rows?.length !== 1 || result.rows[0]?.name !== "neondb" || result.rows[0]?.role !== "pp_worker") return fail("identity_mismatch");
    log("pp_neon_connectivity: connected");
    return true;
  } catch (error) {
    const code = error?.code;
    if (code === "28P01" || code === "28000") return fail("authentication_error");
    if (code === "42501") return fail("permission_error");
    if (code === "3D000") return fail("database_not_found");
    if (typeof code === "string" && code.startsWith("08")) return fail("connection_error");
    return fail("connection_or_driver_error");
  }
}
