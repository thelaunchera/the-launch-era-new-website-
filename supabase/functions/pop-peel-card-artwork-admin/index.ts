const project = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const origin = "https://thelaunchera.com";
const headers = { apikey: service, Authorization: "Bearer " + service, "Content-Type": "application/json" };
const cors = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const enc = encodeURIComponent;
const digest = async (bytes: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
function validBytes(bytes: Uint8Array, mime: string) {
  if (bytes.length < 10000 || bytes.length > 20971520) return false;
  if (mime === "image/png") {
    if (bytes.length < 33) return false;
    const sig = [137,80,78,71,13,10,26,10], end = [0,0,0,0,73,69,78,68,174,66,96,130];
    if (!sig.every((v,i)=>bytes[i]===v) || !end.every((v,i)=>bytes[bytes.length-12+i]===v)) return false;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return dv.getUint32(16)>0 && dv.getUint32(20)>0 && dv.getUint32(16)*dv.getUint32(20)<=40000000;
  }
  if (mime === "image/jpeg") return bytes[0]===255 && bytes[1]===216 && bytes[2]===255 && bytes[bytes.length-2]===255 && bytes[bytes.length-1]===217;
  return false;
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST" || req.headers.get("origin") !== origin) return reply({ error: "Unavailable" }, 403);
  try {
    const authorization = req.headers.get("authorization") || "";
    if (!/^Bearer\\s+\\S+$/i.test(authorization) || !service) return reply({ error: "Studio sign-in required" }, 401);
    const auth = await fetch(project + "/auth/v1/user", { headers: { apikey: service, Authorization: authorization } });
    if (!auth.ok) return reply({ error: "Studio sign-in required" }, 401);
    const identity = await auth.json();
    const admin = await fetch(project + "/rest/v1/studio_admins?user_id=eq." + enc(identity.id) + "&select=user_id", { headers });
    if (!admin.ok || !(await admin.json()).length) return reply({ error: "Studio admin access required" }, 403);
    const form = await req.formData();
    const designId = String(form.get("design_id") || "");
    const language = String(form.get("language") || "");
    const replace = form.get("replace") === "true";
    const file = form.get("file");
    if (!/^vintage-new-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(designId) || !["en","es"].includes(language) || !(file instanceof File)) return reply({ error: "Choose a valid card and artwork file" }, 400);
    const path = "design_id=eq." + enc(designId) + "&language=eq." + enc(language) + "&select=design_id,language,expected_bytes,object_path,verified_at";
    const found = await fetch(project + "/rest/v1/shop_vintage_card_artwork?" + path, { headers });
    if (!found.ok) throw Error("Artwork record unavailable");
    const rows = await found.json();
    const row = rows[0];
    if (!row) return reply({ error: "This card is not in the approved catalog yet" }, 404);
    if (row.verified_at && !replace) return reply({ error: "Artwork already verified. Confirm replacement first." }, 409);
    const ext = row.object_path.endsWith(".png") ? "png" : row.object_path.endsWith(".jpg") ? "jpg" : "";
    const mime = ext === "png" ? "image/png" : ext === "jpg" ? "image/jpeg" : "";
    if (!mime || file.type !== mime) return reply({ error: "Use " + (ext === "png" ? "PNG" : "JPG") + " artwork for this card" }, 415);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validBytes(bytes, mime)) return reply({ error: "Artwork must be a valid card image between 10 KB and 20 MB" }, 422);
    const sha = await digest(bytes);
    const objectPath = row.object_path.split("/").map(enc).join("/");
    const upload = await fetch(project + "/storage/v1/object/pop-peel-card-delivery/" + objectPath, { method: "POST", headers: { apikey: service, Authorization: "Bearer " + service, "Content-Type": mime, "x-upsert": "true" }, body: bytes });
    if (!upload.ok) return reply({ error: "Private artwork storage failed" }, 502);
    const readback = await fetch(project + "/storage/v1/object/authenticated/pop-peel-card-delivery/" + objectPath, { headers: { apikey: service, Authorization: "Bearer " + service } });
    if (!readback.ok) return reply({ error: "Private artwork readback failed" }, 502);
    const stored = new Uint8Array(await readback.arrayBuffer());
    if (stored.length !== bytes.length || await digest(stored) !== sha) return reply({ error: "Stored artwork did not match the uploaded file" }, 409);
    const patch = await fetch(project + "/rest/v1/shop_vintage_card_artwork?design_id=eq." + enc(designId) + "&language=eq." + enc(language), { method: "PATCH", headers: { ...headers, Prefer: "return=representation" }, body: JSON.stringify({ expected_bytes: bytes.length, verified_sha256: sha, verified_at: new Date().toISOString() }) });
    if (!patch.ok) return reply({ error: "Artwork verification record could not be saved" }, 502);
    const updated = await patch.json();
    if (!Array.isArray(updated) || updated.length !== 1) return reply({ error: "Artwork verification was not confirmed" }, 409);
    return reply({ success: true, design_id: designId, language, bytes: bytes.length, sha256: sha, verified: true });
  } catch {
    return reply({ error: "Card artwork upload failed" }, 503);
  }
});
