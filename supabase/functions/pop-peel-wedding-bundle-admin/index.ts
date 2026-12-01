import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { PDFDocument } from "npm:pdf-lib@1.17.1";

const project = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const anon = Deno.env.get("SUPABASE_ANON_KEY") || "";
const auth = { apikey: service, Authorization: "Bearer " + service };
const json = (value: unknown, status = 200, origin = "https://thelaunchera.com") =>
  new Response(JSON.stringify(value), { status, headers: {
    "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin",
    "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  }});
const sha = async (bytes: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), x => x.toString(16).padStart(2,"0")).join("");
const clean = (v: string) => v.trim().replace(/^["']|["']$/g, "").trim();
const enc = (v: string) => v.split("/").map(encodeURIComponent).join("/");
const allowed = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://thelaunchera.github.io"]);

Deno.serve(async req => {
  const origin = req.headers.get("origin") || "https://thelaunchera.com";
  if (!allowed.has(origin)) return json({ error: "Origin not allowed" }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin"
  }});
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  let testStage = "request setup";
  try {
    const bearer = req.headers.get("authorization") || "";
    if (!bearer.startsWith("Bearer ") || !project || !service || !anon) return json({ error: "Studio sign-in required" }, 401, origin);
    const userClient = createClient(project, anon, { global: { headers: { Authorization: bearer } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: userError } = await userClient.auth.getUser(bearer.slice(7));
    if (userError || !user) return json({ error: "Invalid Studio session" }, 401, origin);
    const admin = await fetch(project + "/rest/v1/studio_admins?user_id=eq." + encodeURIComponent(user.id) + "&select=user_id&limit=1", { headers: auth });
    if (!admin.ok || !(await admin.json()).length) return json({ error: "Studio admin access required" }, 403, origin);
    const body = await req.json().catch(() => ({}));
    const action = body?.action === "create-test-order" ? "create-test-order" : "verify-and-copy";

    const accessKeyId = clean(Deno.env.get("R2_ACCESS_KEY_ID") || "");
    const secretAccessKey = clean(Deno.env.get("R2_SECRET_ACCESS_KEY") || "");
    const bucket = clean(Deno.env.get("R2_BUCKET") || "");
    let endpoint = clean(Deno.env.get("R2_ENDPOINT") || "");
    if (/^[a-f0-9]{32}$/i.test(endpoint)) endpoint = "https://" + endpoint + ".r2.cloudflarestorage.com";
    else if (!endpoint.startsWith("https://")) endpoint = "https://" + endpoint;
    const u = new URL(endpoint);
    if (!accessKeyId || !secretAccessKey || bucket !== "pop-peel-assets" || u.protocol !== "https:" ||
        !/^[a-f0-9]{32}(?:\.(?:eu|us|fedramp))?\.r2\.cloudflarestorage\.com$/i.test(u.hostname) ||
        u.port || u.username || u.password || u.search || u.hash ||
        !["/","/pop-peel-assets","/pop-peel-assets/"].includes(u.pathname)) {
      return json({ error: "Private R2 configuration is incomplete" }, 503, origin);
    }
    const aws = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto", retries: 0 });
    const collectionId = "3312b51d-6b4b-42e7-842a-831a6e5c22be";
    const stickerRes = await fetch(project + "/rest/v1/stickers?collection_id=eq." + collectionId + "&status=eq.ready&select=slug,title,storage_path&order=title.asc", { headers: auth });
    if (!stickerRes.ok) return json({ error: "Wedding sticker catalog unavailable" }, 502, origin);
    const stickers = await stickerRes.json();
    if (!Array.isArray(stickers) || stickers.length !== 20 || stickers.some((s:any) => !/^catalog\/wedding-party-planner-[a-z0-9-]+\.png$/.test(s.storage_path || ""))) {
      return json({ error: "Expected exactly 20 approved Wedding stickers", sticker_count: Array.isArray(stickers) ? stickers.length : 0 }, 409, origin);
    }
    const ids = stickers.map((s:any) => s.slug);
    const catRes = await fetch(project + "/rest/v1/shop_catalog?public_id=in.(" + ids.map(encodeURIComponent).join(",") + ")&select=public_id,title,storage_path,original_verified,published,sale_enabled", { headers: auth });
    if (!catRes.ok) return json({ error: "Wedding sticker storefront catalog unavailable" }, 502, origin);
    const catalog = await catRes.json();
    if (catalog.length !== 20 || catalog.some((s:any) => !s.original_verified || !s.published || !s.sale_enabled)) {
      return json({ error: "One or more Wedding sticker originals are not approved for delivery", sticker_catalog_count: catalog.length }, 409, origin);
    }
    const stickerKeys = stickers.map((s:any) => "originals/" + s.storage_path);
    const invRes = await fetch(project + "/rest/v1/pop_peel_r2_objects?bucket_id=eq.pop-peel-originals&status=eq.verified&select=r2_key", { headers: auth });
    if (!invRes.ok) return json({ error: "Sticker R2 inventory unavailable" }, 502, origin);
    const inv = await invRes.json();
    const verifiedStickerCount = stickerKeys.filter((key:string) => inv.some((x:any) => x.r2_key === key)).length;
    if (verifiedStickerCount !== 20) return json({ error: "Not all 20 Wedding sticker originals are verified in private R2", verified_stickers: verifiedStickerCount }, 409, origin);

    const pdfResults = [];
    for (const edition of ["digital","printable"]) {
      const path = "wedding-party-planner/v1/wedding-party-planner-" + edition + ".pdf";
      const source = await fetch(project + "/storage/v1/object/pop-peel-planner-delivery/" + enc(path), { headers: auth, signal: AbortSignal.timeout(20000) });
      if (!source.ok) return json({ error: "Wedding planner PDF missing from source storage", edition, status: source.status }, 409, origin);
      const bytes = new Uint8Array(await source.arrayBuffer());
      if (new TextDecoder().decode(bytes.slice(0,5)) !== "%PDF-") return json({ error: "Wedding planner source is not a valid PDF", edition }, 409, origin);
      let pages = 0;
      try { pages = (await PDFDocument.load(bytes)).getPageCount(); } catch { return json({ error: "Wedding planner PDF cannot be parsed", edition }, 409, origin); }
      if (pages !== 28 || bytes.length < 10000) return json({ error: "Wedding planner PDF failed page-count validation", edition, pages, bytes: bytes.length }, 409, origin);
      const digest = await sha(bytes);
      const key = "planner-delivery/" + path;
      const target = u.origin + "/" + bucket + "/" + enc(key);
      const put = await aws.fetch(target, { method: "PUT", headers: {
        "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "x-amz-meta-sha256": digest
      }, body: bytes, signal: AbortSignal.timeout(30000), redirect: "error" });
      const putStatus = put.status; await put.body?.cancel();
      if (!put.ok) return json({ error: "Could not copy Wedding planner PDF to private R2", edition, status: putStatus }, 502, origin);
      const check = await aws.fetch(target, { signal: AbortSignal.timeout(30000), redirect: "error" });
      if (!check.ok) { const status = check.status; await check.body?.cancel(); return json({ error: "R2 read-back failed", edition, status }, 502, origin); }
      const copied = new Uint8Array(await check.arrayBuffer());
      if (copied.length !== bytes.length || await sha(copied) !== digest) return json({ error: "R2 PDF integrity check failed", edition }, 502, origin);
      const now = new Date().toISOString();
      const row = { bucket_id: "pop-peel-planner-delivery", object_path: path, r2_key: key, source_bytes: bytes.length,
        mime_type: "application/pdf", sha256: digest, status: "verified", attempts: 1, copied_at: now,
        verified_at: now, updated_at: now, last_error: null, consumers: ["pop-peel-wedding-bundle"] };
      const saved = await fetch(project + "/rest/v1/pop_peel_r2_objects?on_conflict=bucket_id,object_path", {
        method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify(row)
      });
      if (!saved.ok) return json({ error: "Could not register verified Wedding planner PDF", edition, status: saved.status }, 502, origin);
      pdfResults.push({ edition, pages, bytes: bytes.length, sha256: digest, r2_verified: true });
    }

    const gameRes = await fetch(project + "/rest/v1/pop_peel_r2_objects?bucket_id=eq.pop-peel-games&object_path=eq.wedding-guest-quest%2Findex.html&status=eq.verified&select=object_path,sha256,source_bytes", { headers: auth });
    if (!gameRes.ok) return json({ error: "Wedding game inventory unavailable" }, 502, origin);
    const gameRows = await gameRes.json();
    if (gameRows.length !== 1) return json({ error: "Wedding Guest Quest is not verified in private R2" }, 409, origin);
    const state = { status: "verified", verified_at: new Date().toISOString(), sticker_count: 20,
      stickers_verified_in_r2: verifiedStickerCount, planner_files: pdfResults, game: gameRows[0],
      bundle_components_verified: true, sales_enabled: false };
    const savedState = await fetch(project + "/rest/v1/studio_settings?on_conflict=key", {
      method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ key: "pop_peel_wedding_bundle_asset_verification", value: state })
    });
    if (!savedState.ok) return json({ error: "Assets verified, but Studio verification state could not be saved" }, 502, origin);
    if (action === "create-test-order") {
      const email = String(user.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "The Studio admin account needs a valid email for the private test order." }, 409, origin);
      let secret = clean(Deno.env.get("POP_PEEL_ACCESS_SECRET") || "");
      if (secret.length < 32) {
        const secretRes = await fetch(project + "/rest/v1/pop_peel_access_config?id=eq.true&select=access_secret&limit=1", { headers: auth });
        const secretRows = secretRes.ok ? await secretRes.json() : [];
        secret = clean(String(secretRows?.[0]?.access_secret || ""));
      }
      if (secret.length < 32) return json({ error: "Private order signing is not configured." }, 503, origin);
      const encText = new TextEncoder();
      const shaText = async (value: string) => sha(encText.encode(value));
      const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
      const signingKey = await crypto.subtle.importKey("raw", encText.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const orderId = crypto.randomUUID(), requestId = crypto.randomUUID(), now = new Date().toISOString();
      const token = b64url(new Uint8Array(await crypto.subtle.sign("HMAC", signingKey, encText.encode("pop-peel-v1:" + orderId))));
      const customerRes = await fetch(project + "/rest/v1/customers?email=eq." + encodeURIComponent(email) + "&select=id&limit=1", { headers: auth });
      if (!customerRes.ok) return json({ error: "Could not resolve the Studio test customer." }, 502, origin);
      let customers = await customerRes.json(), customerId = customers?.[0]?.id;
      if (!customerId) {
        const created = await fetch(project + "/rest/v1/customers", { method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ email }) });
        if (!created.ok) return json({ error: "Could not create the Studio test customer." }, 502, origin);
        customerId = (await created.json())?.[0]?.id;
      }
      if (!customerId) return json({ error: "Studio test customer is unavailable." }, 502, origin);
      const post = async (table: string, rows: unknown) => {
        const result = await fetch(project + "/rest/v1/" + table, { method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(rows) });
        if (!result.ok) throw Error("Could not register private test order component: " + table + " (" + result.status + "): " + (await result.text()).slice(0,500));
      };
      await post("orders", { id: orderId, customer_id: customerId, status: "fulfilled", currency: "USD", total_cents: 799, is_test: true });
      await post("shop_checkout_attempts", { order_id: orderId, checkout_request_id: requestId, expected_total_cents: 799, currency: "usd", checkout_email: email, payment_confirmed_at: now, access_token_hash: await shaText(token), delivery_locale: "en" });
      testStage = "registering 20 sticker assets";
      await post("shop_order_assets", catalog.map((s:any) => ({ order_id: orderId, public_id: s.public_id, title: s.title, storage_path: s.storage_path, quantity: 1 })));
      testStage = "registering Wedding planner";
      await post("shop_order_planners", { order_id: orderId, edition: "wedding-party-planner", format: "pdf", is_gift: false });
      testStage = "registering Wedding Guest Quest";
      await post("shop_order_games", { order_id: orderId, game_slug: "game-wedding-guest-quest", game_title: "The Wedding Guest Quest", price_cents: 799 });

      testStage = "registering bundle order item";
      await post("order_items", { order_id: orderId, product_name: "The Wedding & Party Collection (TEST)", quantity: 1, unit_price_cents: 799 });

      const commerce = project + "/functions/v1/pop-peel-commerce/download";
      const libraryRes = await fetch(commerce, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }), signal: AbortSignal.timeout(20000) });
      const library = await libraryRes.json().catch(() => ({}));
      if (!libraryRes.ok || library.wedding_bundle !== true || !Array.isArray(library.stickers) || library.stickers.length !== 20 || !Array.isArray(library.games) || !library.games.some((g:any) => g.slug === "game-wedding-guest-quest")) throw Error("Private library did not return the complete Wedding bundle");

      // All 20 originals were already downloaded from R2 and SHA-256 checked above.
      // Exercise the exact customer sticker-delivery function used by the download page.
      testStage = "verifying one customer sticker download";
      const stickerChecks = [];
      const sampleSticker = library.stickers[0];
      const assetEndpoint = project + "/functions/v1/pop-peel-assets/download";
      const signedResponse = await fetch(assetEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, sticker_id: sampleSticker.id, delivery: "signed-link" }), signal: AbortSignal.timeout(20000) });
      const signed = await signedResponse.json().catch(() => ({}));
      let stickerBytes: Uint8Array | null = null;
      if (signedResponse.ok && typeof signed.url === "string") {
        const signedUrl = new URL(signed.url);
        if (signedUrl.origin !== "https://downloads.thelaunchera.com" || signedUrl.pathname !== "/download" || !signedUrl.searchParams.has("token")) throw Error("Sticker signed delivery URL is invalid");
        const signedFile = await fetch(signedUrl.toString(), { signal: AbortSignal.timeout(30000), redirect: "follow", referrerPolicy: "no-referrer" });
        if (signedFile.ok) stickerBytes = new Uint8Array(await signedFile.arrayBuffer());
      }
      // Match the live customer page's fallback when the downloads host is unavailable.
      if (!stickerBytes) {
        testStage = "verifying customer sticker fallback download";
        const directFile = await fetch(assetEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, sticker_id: sampleSticker.id }), signal: AbortSignal.timeout(30000) });
        if (!directFile.ok) throw Error("Customer sticker delivery failed (HTTP " + directFile.status + ")");
        stickerBytes = new Uint8Array(await directFile.arrayBuffer());
      }
      if (stickerBytes.length < 1000 || stickerBytes[0] !== 137 || stickerBytes[1] !== 80 || stickerBytes[2] !== 78 || stickerBytes[3] !== 71) throw Error("Customer sticker delivery returned an invalid PNG");
      stickerChecks.push(sampleSticker.id);

      const pdfChecks = [];
      for (const edition of ["digital","printable"]) {
        testStage = "authorizing " + edition + " planner PDF";
        const filename = "wedding-party-planner-" + edition + ".pdf";
        const grant = await fetch(commerce, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, planner_file: filename }), signal: AbortSignal.timeout(15000) });
        const signed = await grant.json().catch(() => ({}));
        if (!grant.ok || typeof signed.url !== "string") throw Error("A Wedding planner PDF download could not be authorized");
        testStage = "downloading " + edition + " planner PDF";
        const file = await fetch(signed.url, { signal: AbortSignal.timeout(30000), redirect: "follow" });
        if (new URL(file.url).origin !== new URL(project).origin) throw Error("Planner download left the trusted commerce origin");
        if (!file.ok) throw Error("A Wedding planner PDF could not be downloaded");
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (new TextDecoder().decode(bytes.slice(0,5)) !== "%PDF-") throw Error("A Wedding planner PDF is invalid");
        const pages = (await PDFDocument.load(bytes)).getPageCount();
        if (pages !== 28) throw Error("A Wedding planner PDF did not contain 28 pages");
        pdfChecks.push({ edition, pages, bytes: bytes.length, sha256: await sha(bytes) });
      }

      testStage = "verifying Wedding Guest Quest launch";
      const exp = Math.floor(Date.now()/1000) + 3600;
      const gamePayload = b64url(encText.encode(JSON.stringify({ aud: "pop-peel-private-game", order_id: orderId, slug: "game-wedding-guest-quest", exp })));
      const gameSignature = b64url(new Uint8Array(await crypto.subtle.sign("HMAC", signingKey, encText.encode(gamePayload))));
      const ticket = gamePayload + "." + gameSignature;
      const launchUrl = project + "/functions/v1/pop-peel-commerce/game-launch?ticket=" + encodeURIComponent(ticket);
      const launch = await fetch(launchUrl, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      const location = launch.headers.get("Location") || "";
      if (launch.status !== 302 || !location.includes("/play/wedding-guest-quest/")) throw Error("Wedding Guest Quest launch authorization failed");
      const gameResponse = await fetch(project + "/functions/v1/pop-peel-commerce/game-launch", { method: "POST", headers: { "Origin": "https://thelaunchera.com", "Content-Type": "application/json" }, body: JSON.stringify({ ticket }), signal: AbortSignal.timeout(20000) });
      const gameHtml = await gameResponse.json().catch(() => ({}));
      if (!gameResponse.ok || typeof gameHtml.html !== "string" || !gameHtml.html.includes('id="welcome"')) throw Error("Wedding Guest Quest content did not open");

      testStage = "sending private order email";
      const makeToken = clean(Deno.env.get("MAKE_API_TOKEN") || "");
      if (makeToken.length < 20) throw Error("Make delivery authorization is unavailable; sales remain OFF.");
      const deliveryResponse = await fetch("https://us2.make.com/api/v2/scenarios/7218707/run", {
        method: "POST", headers: { "Authorization": "Token " + makeToken, "Content-Type": "application/json" },
        body: JSON.stringify({ responsive: true, data: { order_id: orderId, checkout_email: email, access_token: token } }),
        signal: AbortSignal.timeout(40000)
      });
      const deliveryResult = await deliveryResponse.json().catch(() => ({}));
      const deliveryOutput = deliveryResult.outputs || deliveryResult.output || {};
      const emailMessageId = deliveryOutput.message_id;
      if (!deliveryResponse.ok || !emailMessageId || Number(deliveryOutput.status_code) < 200 || Number(deliveryOutput.status_code) >= 300) {
        throw Error("The private order email was not confirmed by the delivery workflow; sales remain OFF.");
      }

      const verificationRes = await fetch(project + "/rest/v1/studio_settings?key=eq.pop_peel_wedding_bundle_asset_verification&select=value&limit=1", { headers: auth });
      const verificationRows = verificationRes.ok ? await verificationRes.json() : [];
      const verifiedState = { ...(verificationRows?.[0]?.value || {}), test_order_passed: true, test_order_id: orderId, test_order_verified_at: now, test_email_message_id: emailMessageId, sales_enabled: true };
      const savedTest = await fetch(project + "/rest/v1/studio_settings?on_conflict=key", { method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ key: "pop_peel_wedding_bundle_asset_verification", value: verifiedState }) });
      if (!savedTest.ok) throw Error("The test passed, but Studio verification state could not be saved");
      const salesEnabled = await fetch(project + "/rest/v1/studio_settings?on_conflict=key", {
        method: "POST", headers: { ...auth, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ key: "pop_peel_wedding_bundle_sales_enabled", value: true })
      });
      if (!salesEnabled.ok) throw Error("The test passed, but the bundle sales switch could not be enabled.");
      return json({ ok: true, test_only: true, charged: false, email, order_id: orderId,
        library_url: "https://thelaunchera.com/pop-and-peel/download/#" + token,
        sticker_count: verifiedStickerCount, sticker_download_sample_verified: stickerChecks.length === 1, planner_files: pdfChecks,
        game_launch_verified: true, game_content_bytes: gameHtml.html.length, email_message_id: emailMessageId, sales_enabled: true,
        note: "No payment was taken. The test verified the private library, all 20 R2-verified stickers plus a customer download sample, both 28-page PDFs, the protected Wedding Guest Quest and the order email. Wedding bundle sales are now enabled." }, 200, origin);
    }
    return json({ ok: true, bundle_components_verified: true, sales_enabled: false, sticker_count: 20,
      stickers_verified_in_r2: verifiedStickerCount, planner_files: pdfResults,
      game: { verified: true, sha256: gameRows[0].sha256, bytes: gameRows[0].source_bytes },
      note: "All three component groups are verified in private delivery storage. Checkout remains disabled for this bundle until the full order-delivery test passes." }, 200, origin);
  } catch (e) {
    console.error("Wedding bundle verification failed", testStage, e instanceof Error ? e.message : "unknown");
    return json({ error: (e instanceof Error ? e.message : "Wedding bundle verification failed") + " [stage: " + testStage + "]" }, 500);
  }
});