import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const project = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const cors = {
  "Access-Control-Allow-Origin": "https://thelaunchera.com",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "X-Content-Type-Options": "nosniff",
};
const reply = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

import { AwsClient } from "npm:aws4fetch@1.0.20";
function r2Config(){
 const clean=(s:string)=>s.trim().replace(/^["']|["']$/g,"").trim();
 let endpoint=clean(Deno.env.get("R2_ENDPOINT")||"");if(/^[a-f0-9]{32}$/i.test(endpoint))endpoint="https://"+endpoint+".r2.cloudflarestorage.com";else if(!endpoint.startsWith("https://"))endpoint="https://"+endpoint;
 const u=new URL(endpoint),accessKeyId=clean(Deno.env.get("R2_ACCESS_KEY_ID")||""),secretAccessKey=clean(Deno.env.get("R2_SECRET_ACCESS_KEY")||"");
 if(!accessKeyId||!secretAccessKey||clean(Deno.env.get("R2_BUCKET")||"")!=="pop-peel-assets"||u.protocol!=="https:"||!/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname)||u.port||u.username||u.password||u.search||u.hash)throw Error("R2 unavailable");
 return {aws:new AwsClient({accessKeyId,secretAccessKey,service:"s3",region:"auto",retries:0}),base:u.origin+"/pop-peel-assets/"};
}

const digest=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function copyOriginalToR2(path:string,bytes:Uint8Array){
 const {aws,base}=r2Config(),bucket="pop-peel-originals",r2_key="originals/"+path,url=base+r2_key.split("/").map(encodeURIComponent).join("/"),sha256=await digest(bytes);
 let get=await aws.fetch(url,{signal:AbortSignal.timeout(20000)});
 if(get.status===404){await get.body?.cancel();const put=await aws.fetch(url,{method:"PUT",headers:{"Content-Type":"image/png","If-None-Match":"*"},body:bytes,signal:AbortSignal.timeout(30000)});if(!put.ok&&put.status!==412)throw Error("R2 upload failed: "+put.status);await put.body?.cancel();get=await aws.fetch(url,{signal:AbortSignal.timeout(30000)});}
 if(!get.ok)throw Error("R2 readback failed: "+get.status);
 const read=new Uint8Array(await get.arrayBuffer());if(read.length!==bytes.length||await digest(read)!==sha256)throw Error("R2 existing asset differs or verification failed");
 const now=new Date().toISOString();
 const ledger=await fetch(project+"/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path",{method:"POST",headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bucket_id:bucket,object_path:path,r2_key,source_bytes:bytes.length,mime_type:"image/png",sha256,status:"verified",attempts:1,copied_at:now,verified_at:now,updated_at:now,consumers:["shop_catalog"]})});if(!ledger.ok)throw Error("R2 ledger update failed");await ledger.body?.cancel();
 return {status:"verified",verified:true,error:undefined};
}
const safeSlug = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 140);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    if (!project || !service) return reply({ error: "Import service unavailable" }, 503);
    const origin = req.headers.get("Origin") || "";
    if (origin && origin !== "https://thelaunchera.com" && origin !== "https://www.thelaunchera.com") return reply({ error: "Origin not allowed" }, 403);
    const bearer = req.headers.get("Authorization") || "";
    if (!bearer.startsWith("Bearer ")) return reply({ error: "Sign in required" }, 401);
    const userRes = await fetch(project + "/auth/v1/user", { headers: { apikey: service, Authorization: bearer } });
    if (!userRes.ok) return reply({ error: "Session expired. Sign in again." }, 401);
    const user = await userRes.json();
    const auth = { apikey: service, Authorization: "Bearer " + service, "Content-Type": "application/json" };
    const adminsRes = await fetch(project + "/rest/v1/studio_admins?select=user_id&user_id=eq." + encodeURIComponent(user.id), { headers: auth });
    if (!adminsRes.ok || !(await adminsRes.json()).length) return reply({ error: "Studio admin access required" }, 403);

    const form = await req.formData();
    const file = form.get("file");
    const title = String(form.get("title") || "").trim().slice(0, 180);
    const rawSlug = String(form.get("slug") || "");
    const id = safeSlug(rawSlug);
    const category = safeSlug(String(form.get("category") || ""));
    const collectionId = String(form.get("collection_id") || "").trim() || null;
    if (!(file instanceof File) || !title || !id || !category || !/^[a-z0-9][a-z0-9_-]{0,140}$/.test(id)) return reply({ error: "Invalid sticker details" }, 400);
    if (file.size < 33 || !/\.png$/i.test(file.name)) return reply({ error: "PNG file is empty or invalid" }, 422);
    if (file.size > 40 * 1024 * 1024) return reply({ error: "PNG must be 40 MB or smaller for automatic R2 sync." }, 413);
    if (collectionId) {
      const c = await fetch(project + "/rest/v1/collections?select=id&id=eq." + encodeURIComponent(collectionId), { headers: auth });
      if (!c.ok || !(await c.json()).length) return reply({ error: "Collection not found" }, 400);
    }
    const duplicate = await fetch(project + "/rest/v1/stickers?select=id&slug=eq." + encodeURIComponent(id), { headers: auth });
    if (!duplicate.ok) return reply({ error: "Could not check duplicate stickers" }, 503);
    if ((await duplicate.json()).length) return reply({ error: "A sticker with this filename already exists" }, 409);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== file.size || bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) return reply({ error: "File is not a valid PNG" }, 422);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16), height = view.getUint32(20);
    if (!width || !height) return reply({ error: "PNG dimensions are invalid" }, 422);

    // Bucket limits are managed by the project administrator, not during user uploads.
    // The private bucket was configured to the current plan's 50 MB per-file maximum.

    const path = "catalog/" + id + ".png";
    const r2Copy=await copyOriginalToR2(path,bytes);

    const stickerRes = await fetch(project + "/rest/v1/stickers", { method: "POST", headers: { ...auth, Prefer: "return=representation" }, body: JSON.stringify({ slug: id, title, collection_id: collectionId, storage_path: path, status: "ready" }) });
    if (!stickerRes.ok) {
      const detail = await stickerRes.text();
      return reply({ error: "Could not register sticker", detail: detail.slice(0, 180) }, 409);
    }
    const stickerRows = await stickerRes.json();
    const sticker = stickerRows[0];
    const catalogRes = await fetch(project + "/rest/v1/shop_catalog", { method: "POST", headers: { ...auth, Prefer: "return=representation" }, body: JSON.stringify({
      public_id: id, title, category, sticker_id: sticker.id, storage_path: path,
      original_verified: true, sale_enabled: false, published: false,
      preview_path: id + ".jpg", preview_qa: "pending", review_state: "pending"
    }) });
    if (!catalogRes.ok) {
      await fetch(project + "/rest/v1/stickers?id=eq." + encodeURIComponent(sticker.id), { method: "DELETE", headers: auth });
      const detail = await catalogRes.text();
      return reply({ error: "Could not create catalog entry", detail: detail.slice(0, 180) }, 409);
    }
    const catalogRows = await catalogRes.json();
    const publicId = catalogRows[0]?.public_id || id;

    // Build the protected, watermarked preview immediately while the catalog row
    // is still private and pending review. The preview endpoint re-checks this
    // user's Studio admin status before reading the private original.
    let previewReady = false;
    let previewQa = "pending";
    let previewError = "";
    try {
      const previewRes = await fetch(
        project + "/functions/v1/pop-peel-preview/" + encodeURIComponent(publicId) + "?review=1&check=1",
        { method: "GET", headers: { apikey: service, Authorization: bearer }, signal: AbortSignal.timeout(45000) }
      );
      const previewData = await previewRes.json().catch(() => ({}));
      previewReady = previewRes.ok && previewData.ready === true;
      previewQa = previewReady ? "passed" : (previewRes.status === 422 ? "rejected" : "pending");
      if (!previewReady) previewError = String(previewData.error || "Preview generation is still pending").slice(0, 160);
    } catch (previewFailure) {
      previewError = previewFailure instanceof Error ? previewFailure.message.slice(0, 160) : "Preview generation is still pending";
    }



    return reply({
      ok: true,
      sticker_id: sticker.id,
      public_id: publicId,
      storage_path: path,
      width,
      height,
      bytes: bytes.length,
      preview_ready: previewReady,
      preview_qa: previewQa,
      r2_status:r2Copy.status,
      r2_verified:r2Copy.verified,
      ...(r2Copy.error?{r2_message:r2Copy.error}:{}),
      ...(previewError ? { preview_message: previewError } : {}),
    });
  } catch (error) {
    console.error("Sticker ZIP import failed", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Sticker import failed" }, 500);
  }
});
