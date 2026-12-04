import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { AwsClient } from "npm:aws4fetch@1.0.20";

const project = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
const allowedOrigins = new Set([
  "https://thelaunchera.com",
  "https://www.thelaunchera.com",
  "https://thelaunchera.github.io",
]);
const planners = new Set(["everyday", "wellness", "creative", "money", "wedding"]);
const maxBytes = 20 * 1024 * 1024;

const clean = (value: string) => value.trim().replace(/^["']|["']$/g, "").trim();
const encodeKey = (value: string) => value.split("/").map(encodeURIComponent).join("/");
const digest = async (bytes: Uint8Array) => Array.from(
  new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
  value => value.toString(16).padStart(2, "0"),
).join("");

function responseHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://thelaunchera.com",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Expose-Headers": "content-length, content-type, etag",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };
}

function json(value: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...responseHeaders(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function imageType(bytes: Uint8Array) {
  if (bytes.length >= 24 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 &&
      bytes[12] === 73 && bytes[13] === 72 && bytes[14] === 68 && bytes[15] === 82) return "image/png";
  if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217) return "image/jpeg";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return "";
}

function r2Client() {
  const accessKeyId = clean(Deno.env.get("R2_ACCESS_KEY_ID") || "");
  const secretAccessKey = clean(Deno.env.get("R2_SECRET_ACCESS_KEY") || "");
  const bucket = clean(Deno.env.get("R2_BUCKET") || "");
  let endpoint = clean(Deno.env.get("R2_ENDPOINT") || "");
  if (/^[a-f0-9]{32}$/i.test(endpoint)) endpoint = "https://" + endpoint + ".r2.cloudflarestorage.com";
  else if (!endpoint.startsWith("https://")) endpoint = "https://" + endpoint;
  const url = new URL(endpoint);
  if (!accessKeyId || !secretAccessKey || bucket !== "pop-peel-assets" || url.protocol !== "https:" ||
      !/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(url.hostname) ||
      url.port || url.username || url.password || url.search || url.hash ||
      !["/", "/pop-peel-assets", "/pop-peel-assets/"].includes(url.pathname)) throw Error("Private R2 configuration is incomplete");
  return {
    aws: new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 0 }),
    target: (key: string) => url.origin + "/" + bucket + "/" + encodeKey(key),
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "https://thelaunchera.com";
  if (req.method === "OPTIONS") {
    if (!allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, origin);
    return new Response(null, { status: 204, headers: responseHeaders(origin) });
  }
  const planner = new URL(req.url).pathname.split("/").filter(Boolean).at(-1) || "";
  if (!planners.has(planner)) return json({ error: "Planner preview not found" }, 404, origin);
  const key = "planner-previews/v1/" + planner;

  try {
    const r2 = r2Client();
    if (req.method === "GET") {
      const asset = await r2.aws.fetch(r2.target(key), { signal: AbortSignal.timeout(20000), redirect: "error" });
      if (!asset.ok) {
        const status = asset.status === 404 ? 404 : 502;
        await asset.body?.cancel();
        return json({ error: status === 404 ? "Planner preview not uploaded" : "Planner preview unavailable" }, status, origin);
      }
      const type = asset.headers.get("content-type") || "";
      if (!/^image\/(?:png|jpeg|webp)$/.test(type)) {
        await asset.body?.cancel();
        return json({ error: "Stored planner preview is invalid" }, 502, origin);
      }
      const headers = new Headers(responseHeaders(origin));
      headers.set("Content-Type", type);
      headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate");
      const length = asset.headers.get("content-length");
      const etag = asset.headers.get("etag");
      if (length) headers.set("Content-Length", length);
      if (etag) headers.set("ETag", etag);
      return new Response(asset.body, { status: 200, headers });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
    if (!allowedOrigins.has(origin)) return json({ error: "Origin not allowed" }, 403, origin);
    if (!project || !service || !anon) return json({ error: "Planner preview service unavailable" }, 503, origin);
    const bearer = req.headers.get("authorization") || "";
    if (!bearer.startsWith("Bearer ")) return json({ error: "Studio sign-in required" }, 401, origin);
    const userClient = createClient(project, anon, {
      global: { headers: { Authorization: bearer } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser(bearer.slice(7));
    if (userError || !user) return json({ error: "Invalid Studio session" }, 401, origin);
    const adminHeaders = { apikey: service, Authorization: "Bearer " + service };
    const admin = await fetch(project + "/rest/v1/studio_admins?user_id=eq." + encodeURIComponent(user.id) + "&select=user_id&limit=1", { headers: adminHeaders });
    if (!admin.ok || !(await admin.json()).length) return json({ error: "Studio admin access required" }, 403, origin);

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Choose a PNG, JPG or WebP image" }, 400, origin);
    if (file.size < 128 || file.size > maxBytes) return json({ error: "Image must be between 128 bytes and 20 MB" }, 422, origin);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== file.size) return json({ error: "The uploaded image is incomplete" }, 422, origin);
    const type = imageType(bytes);
    if (!type) return json({ error: "Only valid PNG, JPG and WebP images are accepted" }, 422, origin);
    const sha256 = await digest(bytes);
    const uploaded = await r2.aws.fetch(r2.target(key), {
      method: "PUT",
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, no-store",
        "x-amz-meta-sha256": sha256,
        "x-amz-meta-planner": planner,
      },
      body: bytes,
      signal: AbortSignal.timeout(30000),
      redirect: "error",
    });
    const uploadStatus = uploaded.status;
    await uploaded.body?.cancel();
    if (!uploaded.ok) return json({ error: "Could not save the planner preview", status: uploadStatus }, 502, origin);

    const checked = await r2.aws.fetch(r2.target(key), { signal: AbortSignal.timeout(30000), redirect: "error" });
    if (!checked.ok) {
      const status = checked.status;
      await checked.body?.cancel();
      return json({ error: "Planner preview read-back failed", status }, 502, origin);
    }
    const copied = new Uint8Array(await checked.arrayBuffer());
    if (copied.length !== bytes.length || await digest(copied) !== sha256) return json({ error: "Planner preview integrity check failed" }, 502, origin);

    const updatedAt = new Date().toISOString();
    const saved = await fetch(project + "/rest/v1/studio_settings?on_conflict=key", {
      method: "POST",
      headers: { ...adminHeaders, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        key: "pop_peel_planner_preview_" + planner,
        value: { planner, r2_key: key, mime_type: type, bytes: bytes.length, sha256, updated_at: updatedAt },
      }),
    });
    if (!saved.ok) return json({ error: "Image saved, but the Studio status could not be updated" }, 502, origin);
    return json({
      ok: true,
      planner,
      mime_type: type,
      bytes: bytes.length,
      sha256,
      updated_at: updatedAt,
      url: project + "/functions/v1/pop-peel-planner-preview/" + planner,
    }, 200, origin);
  } catch (error) {
    console.error("Planner preview request failed", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Planner preview request failed" }, 500, origin);
  }
});
