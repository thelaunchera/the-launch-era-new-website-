import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { Buffer } from "node:buffer";
import { PNG } from "npm:pngjs@7.0.0";
import jpeg from "npm:jpeg-js@0.4.4";

const project = Deno.env.get("SUPABASE_URL") || "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const accessSecret = Deno.env.get("POP_PEEL_ACCESS_SECRET") || "";
const serviceHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
const allowedOrigins = new Set([
  "https://thelaunchera.com",
  "https://www.thelaunchera.com",
  "https://thelaunchera.github.io",
]);
const migrationKeyHash = "9f073df3dc3ed160dd4812f99bf78860b0d7702d67f63164e71376548a2f40ad";
const expectedBucket = "pop-peel-assets";
const slugPattern = /^[a-z0-9][a-z0-9_-]{0,160}$/;
const sourcePathPattern = /^(?:catalog\/[a-zA-Z0-9_-]+|recovered-lab\/[0-9a-f]{64})\.png$/;
const purchaseTokenPattern = /^[A-Za-z0-9_-]{43}$/;
const encoder = new TextEncoder();

const hex = (value: ArrayBuffer) =>
  Array.from(new Uint8Array(value), (byte) => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async (value: Uint8Array | string) =>
  hex(await crypto.subtle.digest("SHA-256", typeof value === "string" ? encoder.encode(value) : value));
const safeJson = async (req: Request) => {
  const raw = await req.text();
  if (raw.length > 20_000) throw new Error("request_too_large");
  return raw ? JSON.parse(raw) : {};
};
const encodePath = (value: string) => value.split("/").map(encodeURIComponent).join("/");
const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://thelaunchera.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-pop-peel-migration-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "content-disposition, content-type, x-asset-source",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  Vary: "Origin",
});

function cleanSecret(value: string) {
  return value.trim().replace(/^["']|["']$/g, "").trim();
}

function r2Config() {
  const accessKeyId = cleanSecret(Deno.env.get("R2_ACCESS_KEY_ID") || "");
  const secretAccessKey = cleanSecret(Deno.env.get("R2_SECRET_ACCESS_KEY") || "");
  const configuredBucket = cleanSecret(Deno.env.get("R2_BUCKET") || "");
  let raw = cleanSecret(Deno.env.get("R2_ENDPOINT") || "");
  if (!accessKeyId || !secretAccessKey || !raw) throw new Error("r2_credentials_missing");
  if (/^[a-f0-9]{32}$/i.test(raw)) raw = `https://${raw}.r2.cloudflarestorage.com`;
  else if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  const parsed = new URL(raw);
  if (
    parsed.protocol !== "https:" ||
    !/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(parsed.hostname) ||
    parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash
  ) throw new Error("r2_endpoint_invalid");
  const suppliedPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
  if (suppliedPath && suppliedPath !== expectedBucket) throw new Error("r2_endpoint_path_invalid");
  const aws = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 1 });
  return {
    aws,
    base: `${parsed.origin}/${expectedBucket}`,
    configuredBase: /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/i.test(configuredBucket) ? `${parsed.origin}/${configuredBucket}` : "",
    configuredBucket,
    bucketSecretCorrect: configuredBucket === expectedBucket,
    endpoint: parsed.origin,
  };
}

function r2Url(base: string, key = "", query = "") {
  return `${base}${key ? `/${encodePath(key)}` : ""}${query}`;
}

async function r2Get(key: string) {
  const { aws, base } = r2Config();
  return aws.fetch(r2Url(base, key), { signal: AbortSignal.timeout(30_000) });
}

async function r2Put(key: string, bytes: Uint8Array, contentType: string, metadata: Record<string, string>) {
  const { aws, base } = r2Config();
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=0, no-store",
  };
  for (const [name, value] of Object.entries(metadata)) headers[`x-amz-meta-${name}`] = value;
  const response = await aws.fetch(r2Url(base, key), {
    method: "PUT",
    headers,
    body: bytes,
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    const detail = await response.text();
    const code = detail.match(/<Code>([A-Za-z0-9]+)<\/Code>/)?.[1] || "unknown";
    throw new Error(`r2_put_${response.status}_${code}`);
  }
  await response.body?.cancel();
}

async function r2Delete(key: string) {
  const { aws, base } = r2Config();
  const response = await aws.fetch(r2Url(base, key), {
    method: "DELETE",
    signal: AbortSignal.timeout(20_000),
  });
  await response.body?.cancel();
  if (!response.ok && response.status !== 404) throw new Error(`r2_delete_${response.status}`);
}

async function api(path: string, method = "GET", data?: unknown) {
  const response = await fetch(`${project}/rest/v1/${path}`, {
    method,
    headers: { ...serviceHeaders, "Content-Type": "application/json", Prefer: "return=representation" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`database_${response.status}`);
  return response.status === 204 ? null : response.json();
}

async function storageList(bucket: string, offset: number, limit: number) {
  const response = await fetch(`${project}/rest/v1/rpc/pop_peel_storage_object_batch`, {
    method: "POST",
    headers: { ...serviceHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ p_bucket: bucket, p_offset: offset, p_limit: limit }),
  });
  if (!response.ok) throw new Error(`storage_list_${response.status}`);
  const value = await response.json();
  return Array.isArray(value) ? value.filter((row) => typeof row?.name === "string") : [];
}

async function storageGet(bucket: string, name: string) {
  const response = await fetch(`${project}/storage/v1/object/${bucket}/${encodePath(name)}`, { headers: serviceHeaders });
  if (!response.ok) throw new Error(`storage_get_${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function storageRemove(bucket: string, names: string[]) {
  const client = createClient(project, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.storage.from(bucket).remove(names);
  if (error || !Array.isArray(data) || data.length !== names.length) throw new Error("storage_delete_failed");
}

function jpegDimensions(bytes: Uint8Array) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("invalid_jpeg");
  let cursor = 2;
  while (cursor + 9 < bytes.length) {
    if (bytes[cursor] !== 0xff) { cursor++; continue; }
    const marker = bytes[cursor + 1];
    cursor += 2;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) continue;
    if (cursor + 2 > bytes.length) break;
    const length = (bytes[cursor] << 8) | bytes[cursor + 1];
    if (length < 2 || cursor + length > bytes.length) break;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { height: (bytes[cursor + 3] << 8) | bytes[cursor + 4], width: (bytes[cursor + 5] << 8) | bytes[cursor + 6] };
    }
    cursor += length;
  }
  throw new Error("jpeg_dimensions_missing");
}

function validateOriginal(bytes: Uint8Array) {
  if (bytes.length < 33 || bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) {
    throw new Error("invalid_png");
  }
  const decoded = PNG.sync.read(Buffer.from(bytes), { checkCRC: true });
  if (decoded.width < 512 || decoded.height < 512) throw new Error("original_resolution_low");
  let transparent = false;
  let visible = false;
  for (let index = 3; index < decoded.data.length; index += 4) {
    const alpha = decoded.data[index];
    if (alpha < 255) transparent = true;
    if (alpha > 0) visible = true;
    if (transparent && visible) break;
  }
  if (!transparent || !visible) throw new Error("original_transparency_invalid");
  return { width: decoded.width, height: decoded.height, transparent: true };
}

function validatePreview(bytes: Uint8Array) {
  const dimensions = jpegDimensions(bytes);
  if (dimensions.width < 320 || dimensions.height < 320) throw new Error("preview_resolution_low");
  return { ...dimensions, transparent: false };
}

async function validateAsset(bucket: string, bytes: Uint8Array) {
  const dimensions = bucket === "pop-peel-originals" ? validateOriginal(bytes) : validatePreview(bytes);
  return { ...dimensions, sha256: await sha256(bytes), bytes: bytes.length };
}

function destination(bucket: string, name: string) {
  if (bucket === "pop-peel-originals") return `originals/${name}`;
  if (bucket === "pop-peel-previews") return `previews/${name}`;
  throw new Error("bucket_not_allowed");
}

async function migrateOne(bucket: string, name: string, mode: "migrate" | "verify") {
  const source = await storageGet(bucket, name);
  const sourceMeta = await validateAsset(bucket, source);
  const key = destination(bucket, name);
  if (mode === "migrate") {
    await r2Put(key, source, bucket === "pop-peel-originals" ? "image/png" : "image/jpeg", {
      sha256: sourceMeta.sha256,
      width: String(sourceMeta.width),
      height: String(sourceMeta.height),
      transparency: sourceMeta.transparent ? "verified" : "not-applicable",
      "source-bucket": bucket,
    });
  }
  const targetResponse = await r2Get(key);
  if (!targetResponse.ok) { await targetResponse.body?.cancel(); throw new Error(`r2_get_${targetResponse.status}`); }
  const target = new Uint8Array(await targetResponse.arrayBuffer());
  const targetMeta = await validateAsset(bucket, target);
  if (sourceMeta.bytes !== targetMeta.bytes || sourceMeta.sha256 !== targetMeta.sha256) throw new Error("integrity_mismatch");
  return { bytes: sourceMeta.bytes, width: sourceMeta.width, height: sourceMeta.height, transparent: sourceMeta.transparent };
}

async function verifyDuplicate(bucket: string, name: string) {
  const source = await storageGet(bucket, name);
  const targetResponse = await r2Get(destination(bucket, name));
  if (!targetResponse.ok) { await targetResponse.body?.cancel(); throw new Error(`r2_get_${targetResponse.status}`); }
  const target = new Uint8Array(await targetResponse.arrayBuffer());
  if (source.length !== target.length) throw new Error("size_mismatch");
  const [sourceSha, targetSha] = await Promise.all([sha256(source), sha256(target)]);
  if (sourceSha !== targetSha) throw new Error("integrity_mismatch");
  return { bytes: source.length, sha256: sourceSha };
}

async function auditSourceOne(bucket: string, name: string) {
  const source = await storageGet(bucket, name);
  return validateAsset(bucket, source);
}

async function migrationAuthorized(req: Request) {
  const supplied = req.headers.get("x-pop-peel-migration-key") || "";
  if (supplied.length !== 64) return false;
  return (await sha256(supplied)) === migrationKeyHash;
}

async function adminUser(req: Request) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const response = await fetch(`${project}/auth/v1/user`, { headers: { apikey: serviceKey, Authorization: auth } });
  if (!response.ok) return null;
  const user = await response.json();
  if (typeof user?.id !== "string") return null;
  const rows = await api(`studio_admins?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`);
  return rows?.length ? user : null;
}

const glyph: Record<string, string[]> = {
  P: ["1110", "1001", "1110", "1000", "1000"], O: ["0110", "1001", "1001", "1001", "0110"],
  E: ["1111", "1000", "1110", "1000", "1111"], L: ["1000", "1000", "1000", "1000", "1111"],
  S: ["0111", "1000", "0110", "0001", "1110"], T: ["111", "010", "010", "010", "010"],
  U: ["1001", "1001", "1001", "1001", "0110"], D: ["1110", "1001", "1001", "1001", "1110"],
  I: ["111", "010", "010", "010", "111"], V: ["1001", "1001", "1001", "1001", "0110"],
  R: ["1110", "1001", "1110", "1010", "1001"], W: ["10001", "10001", "10101", "10101", "01010"],
};

function watermark(out: Uint8Array, size: number) {
  const label = "POP PEEL STUDIO", scale = Math.max(2, Math.round(size / 320));
  const angle = -Math.PI / 9, cosine = Math.cos(angle), sine = Math.sin(angle);
  const width = [...label].reduce((value, letter) => value + (glyph[letter] ? (glyph[letter][0].length + 1) * scale : 4 * scale), 0);
  const spacingX = width + Math.round(size * .12), spacingY = Math.round(size * .20);
  const ink = (x: number, y: number, tone: number[], alpha: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const pixel = (y * size + x) * 4;
    for (let channel = 0; channel < 3; channel++) out[pixel + channel] = Math.round(out[pixel + channel] * (1 - alpha) + tone[channel] * alpha);
  };
  for (let y = -size; y < size * 2; y += spacingY) for (let x = -size; x < size * 2; x += spacingX) {
    let cursor = x + (Math.round(y / spacingY) % 2 === 0 ? 0 : Math.round(spacingX / 2));
    for (const letter of label) {
      const shape = glyph[letter];
      if (!shape) { cursor += 4 * scale; continue; }
      for (let row = 0; row < shape.length; row++) for (let column = 0; column < shape[row].length; column++) if (shape[row][column] === "1") {
        for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
          const u = cursor + column * scale + sx - size / 2, v = y + row * scale + sy - size / 2;
          const px = Math.round(size / 2 + u * cosine - v * sine), py = Math.round(size / 2 + u * sine + v * cosine);
          ink(px + 1, py + 1, [255, 255, 255], .58); ink(px, py, [92, 45, 75], .49);
        }
      }
      cursor += (shape[0].length + 1) * scale;
    }
  }
}

async function previewBytes(publicId: string) {
  const cachedKey = `previews/v4/thumb/${publicId}.jpg`;
  const cached = await r2Get(cachedKey);
  if (cached.ok) return new Uint8Array(await cached.arrayBuffer());
  await cached.body?.cancel();
  const rows = await api(`shop_catalog?public_id=eq.${encodeURIComponent(publicId)}&select=public_id,storage_path,preview_qa`);
  const row = rows?.[0];
  if (!row || !sourcePathPattern.test(row.storage_path || "")) throw new Error("preview_not_found");
  const originalResponse = await r2Get(`originals/${row.storage_path}`);
  if (!originalResponse.ok) { await originalResponse.body?.cancel(); throw new Error("original_not_found"); }
  const original = new Uint8Array(await originalResponse.arrayBuffer());
  const verified = validateOriginal(original);
  const decoded = PNG.sync.read(Buffer.from(original));
  const size = 640, rgba = new Uint8Array(size * size * 4).fill(255);
  const scale = Math.min(size / decoded.width, size / decoded.height) * .86;
  const drawWidth = Math.max(1, Math.round(decoded.width * scale)), drawHeight = Math.max(1, Math.round(decoded.height * scale));
  const offsetX = Math.floor((size - drawWidth) / 2), offsetY = Math.floor((size - drawHeight) / 2);
  for (let y = 0; y < drawHeight; y++) for (let x = 0; x < drawWidth; x++) {
    const sourceX = Math.min(decoded.width - 1, Math.floor(x / scale)), sourceY = Math.min(decoded.height - 1, Math.floor(y / scale));
    const sourcePixel = (sourceY * decoded.width + sourceX) * 4, targetPixel = ((offsetY + y) * size + offsetX + x) * 4;
    const alpha = decoded.data[sourcePixel + 3] / 255;
    for (let channel = 0; channel < 3; channel++) rgba[targetPixel + channel] = Math.round(decoded.data[sourcePixel + channel] * alpha + 255 * (1 - alpha));
    rgba[targetPixel + 3] = 255;
  }
  watermark(rgba, size);
  const jpg = new Uint8Array(jpeg.encode({ data: Buffer.from(rgba), width: size, height: size }, 88).data);
  await r2Put(cachedKey, jpg, "image/jpeg", {
    sha256: await sha256(jpg), width: String(size), height: String(size), transparency: "not-applicable", generated: "r2-original",
  });
  await api(`shop_catalog?public_id=eq.${encodeURIComponent(publicId)}`, "PATCH", {
    preview_qa: "passed", preview_width: verified.width, preview_height: verified.height,
  });
  return jpg;
}

async function hmacKey() {
  if (accessSecret.length < 32) throw new Error("access_secret_missing");
  return crypto.subtle.importKey("raw", encoder.encode(accessSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const unbase64url = (value: string) => new Uint8Array([...atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4))].map((c) => c.charCodeAt(0)));
async function freebieToken(publicId: string) {
  const payload = base64url(encoder.encode(JSON.stringify({ id: publicId, exp: Date.now() + 600_000 })));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(`freebie:${payload}`)));
  return `${payload}.${base64url(signature)}`;
}
async function verifyFreebieToken(token: string) {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(), unbase64url(signature), encoder.encode(`freebie:${payload}`));
  if (!ok) return null;
  const value = JSON.parse(new TextDecoder().decode(unbase64url(payload)));
  return typeof value?.id === "string" && value.exp > Date.now() ? value.id : null;
}

async function verifyR2FreebieToken(token: string) {
  const [payload, signature] = token.split(".");
  const claims = JSON.parse(new TextDecoder().decode(unbase64url(payload)));
  if (typeof claims?.id !== "string" || !slugPattern.test(claims.id) ||
      !Number.isSafeInteger(claims.exp) || claims.exp <= Date.now() || claims.exp > Date.now()+600_000) return null;
  const [config] = await api("shop_email_worker_config?id=eq.true&select=signing_secret");
  const secret = config?.signing_secret;
  if (typeof secret !== "string" || secret.length < 32) return null;
  const key = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  const valid = await crypto.subtle.verify("HMAC",key,unbase64url(signature),encoder.encode(`freebie-r2:${payload}`));
  return valid ? claims.id : null;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const common = cors(origin);
  const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { ...common, "Content-Type": "application/json" } });
  if (origin && !allowedOrigins.has(origin)) return json({ error: "origin" }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: common });
  const parts = new URL(req.url).pathname.split("/").filter(Boolean);
  const marker = parts.indexOf("pop-peel-assets");
  const route = marker >= 0 ? parts[marker + 1] || "" : "";
  const id = marker >= 0 ? parts[marker + 2] || "" : "";
  try {
    if (route === "preview" && req.method === "GET") {
      if (!slugPattern.test(id)) return json({ error: "not_found" }, 404);
      const review = new URL(req.url).searchParams.get("review") === "1";
      const rows = await api(`shop_catalog?public_id=eq.${encodeURIComponent(id)}&select=public_id,published,review_state,preview_qa`);
      const row = rows?.[0];
      if (!row || row.preview_qa === "rejected") return json({ error: "not_found" }, 404);
      if (review) { if (!await adminUser(req)) return json({ error: "forbidden" }, 403); }
      else if (!row.published) return json({ error: "not_found" }, 404);
      if (new URL(req.url).searchParams.get("check") === "1") {
        const dimensions = validatePreview(await previewBytes(id));
        return json({ ready: true, format: "jpeg", width: dimensions.width, height: dimensions.height, source: "r2" });
      }
      const key = `previews/v4/thumb/${id}.jpg`;
      const {aws,base}=r2Config();
      const existing=await aws.fetch(r2Url(base,key),{method:"HEAD"});
      if (!existing.ok) {
        if(existing.status!==404) return json({error:"unavailable"},503);
        await previewBytes(id);
      }
      const signed=await aws.sign(new Request(r2Url(base,key,"?X-Amz-Expires=300")),{aws:{signQuery:true}});
      return new Response(null,{status:302,headers:{...common,Location:signed.url,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
    }

    if (route === "download" && req.method === "POST") {
      const body = await safeJson(req);
      if (typeof body.token !== "string" || !purchaseTokenPattern.test(body.token) || !slugPattern.test(body.sticker_id || "")) return json({ error: "not_found" }, 404);
      const tokenHash = await sha256(body.token);
      const accessRows = await api(`shop_checkout_attempts?access_token_hash=eq.${tokenHash}&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id`);
      const orderId = accessRows?.[0]?.order_id;
      if (!orderId) return json({ error: "not_found" }, 404);
      const paid = await api(`orders?id=eq.${encodeURIComponent(orderId)}&status=in.(paid,fulfilled)&select=id`);
      if (!paid?.length) return json({ error: "not_found" }, 404);
      const assets = await api(`shop_order_assets?order_id=eq.${encodeURIComponent(orderId)}&public_id=eq.${encodeURIComponent(body.sticker_id)}&select=public_id,title,storage_path`);
      const asset = assets?.[0];
      if (!asset || !sourcePathPattern.test(asset.storage_path || "")) return json({ error: "not_found" }, 404);
      // All authorized customer downloads use Cloudflare signed delivery.
      {
        const secret = Deno.env.get("DOWNLOAD_SIGNING_SECRET") || "";
        if (secret.length < 32) { console.error("signed_download: signing_secret_missing"); return json({error:"unavailable",stage:"signing_secret_missing"},503); }
        const objectKey = `originals/${asset.storage_path}`;
        let inventory; try { inventory = await api(`pop_peel_r2_objects?bucket_id=eq.pop-peel-originals&status=eq.verified&r2_key=eq.${encodeURIComponent(objectKey)}&select=r2_key`); } catch { console.error("signed_download: inventory_query_failed"); return json({error:"unavailable",stage:"inventory_query_failed"},503); }
        if (!inventory?.some((row:any)=>row.r2_key===objectKey)) { console.error("signed_download: inventory_not_verified"); return json({error:"unavailable",stage:"inventory_not_verified"},503); }
        const b64 = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
        const exp = Math.floor(Date.now()/1000)+300;
        const payload = b64(encoder.encode(JSON.stringify({aud:"pop-peel-downloads",key:objectKey,exp})));
        const signingKey = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
        const signature = b64(new Uint8Array(await crypto.subtle.sign("HMAC",signingKey,encoder.encode(payload))));
        return json({url:"https://downloads.thelaunchera.com/download?token="+payload+"."+signature,expires_at:exp});
      }
    }

    if ((route === "admin-original" || route === "admin-original-url") && req.method === "POST") {
      if (!await adminUser(req)) return json({ error: "forbidden" }, 403);
      const body = await safeJson(req);
      let path: string;
      if (typeof body.storage_path === "string" && sourcePathPattern.test(body.storage_path)) {
        path = body.storage_path;
        const records = await api(`pop_peel_r2_objects?bucket_id=eq.pop-peel-originals&object_path=eq.${encodeURIComponent(path)}&status=eq.verified&select=r2_key`);
        if (!records.some((row: {r2_key: string}) => row.r2_key === `originals/${path}`)) return json({ error: "not_found" }, 404);
      } else {
        if (!slugPattern.test(body.public_id || "")) return json({ error: "not_found" }, 404);
        const rows = await api(`shop_catalog?public_id=eq.${encodeURIComponent(body.public_id)}&select=storage_path`);
        path = rows?.[0]?.storage_path;
        if (!sourcePathPattern.test(path || "")) return json({ error: "not_found" }, 404);
      }
      const key = `originals/${path}`;
      if (route === "admin-original-url") {
        const { aws, base } = r2Config();
        const signed = await aws.sign(new Request(r2Url(base, key, "?X-Amz-Expires=300")), {aws:{signQuery:true}});
        return json({signedUrl:signed.url});
      }
      const response = await r2Get(key);
      if (!response.ok) { await response.body?.cancel(); return json({ error: "unavailable" }, 503); }
      const bytes = new Uint8Array(await response.arrayBuffer());
      validateOriginal(bytes);
      return new Response(bytes, { headers: { ...common, "Content-Type": "image/png", "Content-Disposition": "attachment", "X-Asset-Source": "R2" } });
    }

    if (route === "freebie" && req.method === "POST") {
      const body = await safeJson(req);
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || body.consent !== true || !["en", "es"].includes(body.language)) return json({ error: "invalid_request" }, 400);
      const rows = await api("shop_freebie_members?select=public_id,shop_catalog!inner(public_id,title,storage_path,original_verified,sale_enabled,published)");
      const assets = rows.map((row: any) => row.shop_catalog).filter((row: any) => row.original_verified && row.sale_enabled && row.published && sourcePathPattern.test(row.storage_path || ""));
      if (assets.length !== 5) return json({ error: "unavailable" }, 503);
      const existing = await api(`shop_subscribers?email=eq.${encodeURIComponent(email)}&select=id`);
      if (!existing.length) {
        const response = await fetch(`${project}/rest/v1/shop_subscribers?on_conflict=email`, {
          method: "POST", headers: { ...serviceHeaders, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify({ email, language: body.language, source: "starter-freebie" }),
        });
        if (!response.ok) throw new Error("subscriber_save_failed");
      }
      return json({ stickers: await Promise.all(assets.map(async (asset: any) => ({ id: asset.public_id, title: asset.title, token: await freebieToken(asset.public_id) }))), subscription_recorded: true });
    }

    if (route === "freebie-download" && (req.method === "GET" || req.method === "POST")) {
      const token = req.method === "GET" ? new URL(req.url).searchParams.get("token") : (await safeJson(req)).token;
      const publicId = typeof token === "string" && /^[A-Za-z0-9_-]{1,350}\.[A-Za-z0-9_-]{43}$/.test(token) ? await (req.method === "GET" ? verifyR2FreebieToken(token) : verifyFreebieToken(token)).catch(() => null) : null;
      if (!publicId) return json({ error: "not_found" }, 404);
      const rows = await api(`shop_freebie_members?public_id=eq.${encodeURIComponent(publicId)}&select=public_id,shop_catalog!inner(storage_path,original_verified,sale_enabled,published)`);
      const asset = rows?.[0]?.shop_catalog;
      if (!asset?.original_verified || !asset?.sale_enabled || !asset?.published || !sourcePathPattern.test(asset.storage_path || "")) return json({ error: "not_found" }, 404);
      const response = await r2Get(`originals/${asset.storage_path}`);
      if (!response.ok) { await response.body?.cancel(); return json({ error: "unavailable" }, 503); }
      const bytes = new Uint8Array(await response.arrayBuffer());
      validateOriginal(bytes);
      return new Response(bytes, { headers: { ...common, "Content-Type": "image/png", "Content-Disposition": "attachment", "X-Asset-Source": "R2" } });
    }

    if (route === "migration" && req.method === "POST") {
      if (!await migrationAuthorized(req)) return json({ error: "forbidden" }, 403);
      const body = await safeJson(req);
      if (body.action === "groq_probe") {
        const properKey = cleanSecret(Deno.env.get("GROQ_API_KEY") || "");
        const legacyKey = cleanSecret(Deno.env.get("Gock api key") || "");
        const key = properKey || legacyKey;
        if (!key) return json({ ok: false, provider: "Groq", error: "missing", secret_name_correct: false, legacy_secret_detected: false }, 503);
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST", signal: AbortSignal.timeout(25_000),
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "openai/gpt-oss-120b", messages: [{ role: "user", content: "Reply only with OK." }], reasoning_effort: "low", max_completion_tokens: 20 }),
        });
        const result = await response.json().catch(() => ({}));
        const answer = result?.choices?.[0]?.message?.content;
        return json({ ok: response.ok && typeof answer === "string" && answer.trim().length > 0, provider: "Groq", model: "openai/gpt-oss-120b", status: response.status, secret_name_correct: !!properKey, legacy_secret_detected: !properKey && !!legacyKey }, response.ok ? 200 : 502);
      }
      const bucket = body.bucket;
      if (body.action === "source_audit") {
        if (!["pop-peel-originals", "pop-peel-previews"].includes(bucket)) return json({ error: "bucket" }, 400);
        const offset = Number.isSafeInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
        const limit = Number.isSafeInteger(body.limit) ? Math.max(1, Math.min(8, body.limit)) : 4;
        const rows = await storageList(bucket, offset, limit);
        let bytes = 0, passed = 0;
        const failures: Array<{ key_hash: string; error: string }> = [];
        for (const row of rows) try {
          const result = await auditSourceOne(bucket, row.name);
          bytes += result.bytes;
          passed++;
        } catch (error) {
          failures.push({ key_hash: (await sha256(row.name)).slice(0, 12), error: error instanceof Error ? error.message : "unknown" });
        }
        return json({ action: "source_audit", bucket, offset, requested: rows.length, passed, failed: failures.length, failures, bytes, complete: rows.length < limit });
      }
      const config = r2Config();
      if (body.action === "probe") {
        const list = await config.aws.fetch(r2Url(config.base, "", "?list-type=2&max-keys=1"), { signal: AbortSignal.timeout(15_000) });
        const listStatus = list.status;
        const listDetail = list.ok ? "" : await list.text();
        const listCode = listDetail.match(/<Code>([A-Za-z0-9]+)<\/Code>/)?.[1] || null;
        if (list.ok) await list.body?.cancel();
        if (!list.ok) {
          let configuredStatus: number | null = null;
          if (config.configuredBase) {
            const configuredList = await config.aws.fetch(r2Url(config.configuredBase, "", "?list-type=2&max-keys=1"), { signal: AbortSignal.timeout(15_000) });
            configuredStatus = configuredList.status; await configuredList.body?.cancel();
          }
          const key = `_connection-tests/${crypto.randomUUID()}.txt`, value = encoder.encode("pop-peel-r2-private-check");
          try {
            await r2Put(key, value, "text/plain", { purpose: "connection-test" });
            const check = await r2Get(key); const read = check.ok ? new Uint8Array(await check.arrayBuffer()) : new Uint8Array();
            if (!check.ok || new TextDecoder().decode(read) !== "pop-peel-r2-private-check") return json({ ok: false, stage: "verify", list_status: listStatus, list_code: listCode, configured_bucket_status: configuredStatus, bucket_secret_correct: config.bucketSecretCorrect }, 502);
            return json({ ok: true, read: true, write: true, cleanup: true, list_status: listStatus, list_code: listCode, bucket: expectedBucket, bucket_secret_correct: config.bucketSecretCorrect });
          } catch (error) {
            return json({ ok: false, stage: error instanceof Error ? error.message : "object_access", list_status: listStatus, list_code: listCode, configured_bucket_status: configuredStatus, bucket_secret_correct: config.bucketSecretCorrect }, 502);
          } finally { await r2Delete(key).catch(() => {}); }
        }
        const key = `_connection-tests/${crypto.randomUUID()}.txt`, value = encoder.encode("pop-peel-r2-private-check");
        try {
          await r2Put(key, value, "text/plain", { purpose: "connection-test" });
          const check = await r2Get(key); const read = check.ok ? new Uint8Array(await check.arrayBuffer()) : new Uint8Array();
          if (!check.ok || new TextDecoder().decode(read) !== "pop-peel-r2-private-check") return json({ ok: false, stage: "verify" }, 502);
        } finally { await r2Delete(key); }
        return json({ ok: true, read: true, write: true, cleanup: true, bucket: expectedBucket, bucket_secret_correct: config.bucketSecretCorrect });
      }
      if (!["pop-peel-originals", "pop-peel-previews"].includes(bucket)) return json({ error: "bucket" }, 400);
      const offset = Number.isSafeInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
      const limit = Number.isSafeInteger(body.limit) ? Math.max(1, Math.min(20, body.limit)) : 4;
      const rows = await storageList(bucket, offset, limit);
      if (body.action === "migrate" || body.action === "verify") {
        let bytes = 0, passed = 0; const failures: Array<{ key_hash: string; error: string }> = [];
        for (const row of rows) try {
          const result = await migrateOne(bucket, row.name, body.action);
          bytes += result.bytes; passed++;
        } catch (error) {
          failures.push({ key_hash: (await sha256(row.name)).slice(0, 12), error: error instanceof Error ? error.message : "unknown" });
        }
        return json({ action: body.action, bucket, offset, requested: rows.length, passed, failed: failures.length, failures, bytes, complete: rows.length < limit });
      }
      if (body.action === "cleanup") {
        if (body.confirm !== "delete-supabase-after-r2-verified") return json({ error: "confirmation" }, 400);
        const verified: string[] = []; const failures: Array<{ key_hash: string; error: string }> = [];
        for (const row of rows) try { await verifyDuplicate(bucket, row.name); verified.push(row.name); }
        catch (error) { failures.push({ key_hash: (await sha256(row.name)).slice(0, 12), error: error instanceof Error ? error.message : "unknown" }); }
        if (verified.length) await storageRemove(bucket, verified);
        return json({ action: "cleanup", bucket, requested: rows.length, deleted: verified.length, failed: failures.length, failures, complete: rows.length < limit });
      }
      return json({ error: "action" }, 400);
    }
    return json({ error: "not_found" }, 404);
  } catch (error) {
    const code = error instanceof Error ? error.message : "unknown";
    console.error("Pop Peel asset service failure", route, code);
    const safe: Record<string, string> = {
      r2_credentials_missing: "R2 credentials are incomplete",
      r2_endpoint_invalid: "R2_ENDPOINT is invalid",
      r2_endpoint_path_invalid: "R2_ENDPOINT contains an invalid bucket path",
      access_secret_missing: "Download service is not configured",
    };
    return json({ error: safe[code] || "Asset service unavailable", stage: safe[code] ? code : undefined }, safe[code] ? 503 : 500);
  }
});
