## 2026-12-15 — Neon commercial Studio reporting candidate
- Owner-only GET `/studio/api/v1/commercial-rows?kind=...&offset=...` uses six fixed, sanitized Neon projections with 200-row pages. Studio Dashboard, activity, recovery, finance, global search and email history consume the existing authoritative database. POST `/studio/api/v1/recovery-eligibility` is read-only and verifies current unpaid status, age, recipient, non-revoked access and verified consent in one database query. Existing checkout, commercial admin, delivery and marketing sends unchanged. Metricool and Instagram statistics explicitly excluded.

## 2026-12-15 — Studio operational settings Neon candidate
- Owner-only GET/POST `/studio/api/v1/operational-settings` uses restricted Neon functions for seven allowlisted operational documents. Calendar, roadmap and operations snapshot read-only via this route; progress, expenses, promotion drafts and recovery history writable with optimistic compare-and-set. Existing live pricing, marketing and Resend paths unchanged. No Supabase fallback for these keys in candidate. Browser rollout and external writer reconciliation pending.

## 2026-12-15 — Neon cart activity cutover candidate
- Storefront anonymous POST `/commerce/cart-activity` on existing `downloads.thelaunchera.com` Worker, same opt-out, validated IDs/revision, bounded arrays, server-calculated prices and checkout-request linkage. No email or payment information accepted. Studio owner-only GET `/studio/api/v1/cart-activity?cutoff=...&offset=...` uses mapped Neon JWT and restricted RPC, paginated 200 rows. Dashboard, shopping activity, recovery and assistant cart reads switch to this route. Other order/analytics/settings/AI dependencies remain; do not retire entire Supabase project.

## 2026-12-15 — Sticker launch Neon cutover candidate
- Storefront and Studio sticker previews: https://downloads.thelaunchera.com/public/preview/{public_id}; published records only. Worker returns protected JPEG, never original PNG. Catalog and commerce use /commerce; public contact uses /contact. No Supabase catalog/preview fallback.
- Sticker drop art: authenticated /email-visuals/admin/sticker-drop-{en|es}/hero; immutable /email-visuals/file/{hash}.png. Campaign settings via /studio/api/v1/marketing-settings; history via ?history=sticker-drop (requires Neon migration); owner test via /marketing/owner-preview family drop. Both languages snapshot on save. Existing seven-day and consent gates retained. Legacy shared image is not proof that both uploads persisted.
- Production marketing readiness currently disabled; do not enable or retry queued sends until legacy retirement, consent and delivery ledger reconciliation are verified. Cart activity remains a separate legacy endpoint pending migration. Candidate only, pending CI, Neon migration and deployment.

## 2026-12-14 — SOVA Pages artifact correction (candidate)
- Owner reported canonical /demos/sova/ returns 404 after #1243. Existing Pages workflow copied only storefront, Studio and legacy redirects, not SOVA or its shared CSS/JS. Candidate copies exact SOVA directory and explicit dependency allowlist, validates the actual deployable artifact and preserves other retired routes and commercial sitemap. CI, merge and canonical live verification pending.

## 2026-12-14 — SOVA portfolio demo recovery (candidate)
- Restore only `/demos/sova/` from the exact pre-removal static Git tree `d42056872324979aa3b7937506f48a0916e6eafb` (parent of December 4 removal). Original brand imagery, interactions and demo-only order behavior retained. Shared assets already present. No other demos, commercial offerings, backend or customer data reactivated. Release requires static route QA and live browser verification.

## 2026-12-14 — Studio V3 independent workspace candidate
- Existing Neon Auth relay supplies a verified JWT; separate POST /commerce/planner-engine/admin-session verifies Studio membership and issues an edition-bound token (no buyer cookie). Admin access via Studio > Digital Planners or protected editor with buyer=2027.1&studio=neon; commercial URL unchanged. Grant has exactly one owner (order or admin subject), separate admin token hashes, shared private editor and R2 grant-ID namespace. Existing claim recognizes authorized device tokens rather than treating them as purchase proofs. No fake orders. SQL and deployment verification required before certification.

## 2026-12-14 — Planner V3 PWA candidate
- Four edition-specific V3 manifests start at the existing authorized engine routes with `?buyer=2027.1`, with edition-specific IDs, scopes and icons. Historical manifests and entry routes remain untouched. Shared worker only caches exact public PNG icon URLs, never navigation or private data. Offline planner editing is not enabled. Release requires browser/CI and physical iPhone/iPad verification.

## 2026-12-14 — Pop & Peel planner device-session route (PR #1235 candidate)
- Existing Worker: `POST|DELETE|OPTIONS https://downloads.thelaunchera.com/commerce/planner-engine/session`; official Origins only, credentialed CORS, production/engine/claim/session flags required. No query parameters, public cache, direct R2 key, order ID or diagnostic output.
- `POST` accepts an existing 43-character purchase proof in `Authorization` only for initial device registration, or resumes an edition-specific `Secure; HttpOnly; SameSite=Strict; Path=/` host cookie. Response access token remains in page memory and is authorized by the existing planner engine RPC boundary. `DELETE` revokes the current device/edition cookie.
- Existing commercial routes `/pop-and-peel/planners/engine/{everyday,wellness,creative,money}-review/` remove legacy fragment/history proof immediately, distinguish authorization denial from temporary connectivity, and leave the planner usable when optional sticker/media initialization fails. `/pop-and-peel/download/` remains the normal recovery path.
- Release gate: install the reviewed Neon migration, pass PR Chromium/WebKit plus Worker/static QA, merge, verify GitHub Actions/Wrangler deployment, then certify real iPhone/iPad refresh and installed-icon reopen. Source is not production evidence.

## 2026-12-11 — Mixed buyer library dispatch (candidate)
- Existing Worker `GET /commerce/mixed-library` uses bearer purchase credentials and official origins. Neon `pp_private_mixed_library_route` classifies only unknown hashes as legacy, denies known unauthorized orders, reuses existing mixed metadata, includes the twelve Quest rewards separately, and retains existing Bonus Vault assignments. Strict sanitized response has no private storage keys or order IDs. Disabled unless mixed-library, game, planner and card delivery flags all enabled. Existing buyer library and checkout unchanged.

## 2026-12-11 — Existing private game player page bridge (candidate)
- Four existing `/play/` pages accept a separate `#purchase=<43-char-token>` fragment (not yet emitted by buyer library). Clear fragment; preserve same-game refresh via parent history state. Modern flow exclusively uses #1090 Worker adapter; no denial/network fallback. Historical `#ticket=` retains original POST and Studio preview. Modern iframe sandbox permits scripts/downloads but not same origin; exact Quest V1/V2 progress and language keys copied to scoped in-memory storage and validated parent messages. Quest library return uses fixed first-party destination in parent only; credentials never enter iframe. Browser fixture QA in Chromium/WebKit pending. Game delivery flag stays off.

## 2026-12-11 — Private game player preparation (candidate)
- Shared `public/play/shared/private-game-client.mjs` prepares all four owned game documents via authenticated Worker GET, preserving the existing premium Christmas presentation and preloading verified scenes and Quest reward PNGs as local data. No purchase token appears in HTML or asset URLs. Quest retains its original storage keys and requests return to library through a parent-frame event. Existing player pages, legacy tickets, game feature flag and library remain unchanged until safe frame integration and browser QA.

## 2026-12-11 — Physical Quest reward audit (candidate)
- Existing authenticated production readiness route adds `scope=quest-rewards&offset=0`, using the same fixed-manifest game auditor for the twelve original PNGs. No keys or image bytes returned; no public access, writes, or new infrastructure. Production release requires all twelve byte counts, MIME, ETag, PNG signature and SHA-256 checks to pass. Game delivery remains disabled.

## 2026-12-11 — Sticker Quest reward delivery (candidate)
- Existing Worker `GET /commerce/game-rewards?list=1` or `?sticker=<allowlisted-reward-id>` uses bearer purchase authorization, official origins and the same disabled game delivery flag. Neon authorizes the original twelve reward IDs only for a paid non-test Sticker Quest purchase; catalogue response excludes R2 keys, PNG downloads verify ETag, bytes, MIME, SHA-256 and signature. Historic links remain unchanged. Player and mixed-library reward integration pending.

## 2026-12-11 — Physical private game audit (candidate, PR #1083)
- Existing authenticated production probe `GET /internal/commercial-r2-readiness?scope=game-files&offset=0` checks all ten fixed Neon inventory receipts in one bounded read-only request. Four HTML and six WebP files, HEAD/GET ETag, MIME, byte count, format and SHA-256. Only indexes and statuses returned, no HTML or keys. Production release workflow requires ten verified results; game player route remains disabled.

## 2026-12-11 — Private buyer game asset route (candidate, PR #1083)
- Existing Worker `GET /commerce/game-asset?slug=<owned-game>&file=<allowlisted-filename>` accepts bearer purchase credentials only from official website origins. Production-only `PP_GAME_ASSET_DELIVERY_ENABLED` defaults off; Preview cannot read R2. Neon `pp_private_game_asset` checks exact paid order and verified asset receipt; Worker checks key, MIME, length, ETag, SHA-256 and HTML/WebP format. HTML is returned as JSON, never executable directly on download origin. Legacy classification is explicit, no fallback on denial. Existing play pages and tickets unchanged pending player/scene/premium/reward migration.

## 2026-12-11 — Buyer planner file buttons (candidate)
- `/pop-and-peel/download/` existing PDF, PNG and Wedding buttons use the same versioned private client. Modern tokens call the certified Worker `/commerce/planner-file`; only explicit `legacy_required` or old signed ticket uses the historical endpoint. Never fall back on denied/503/network errors. Preserve EN/ES, original filenames, feedback and existing library loading. No changes to cards, games, prices or checkout.

## 2026-12-11 — Planner buyer route activation candidate
- `/commerce/planner-file` remains buyer-only; enable production flag after physical audit 18/18 (run 48787545546) and installed classifier RPC. For well-formed 43-character tokens, Neon identifies known orders (including revoked/pending/test) before entitlement checks. Only unknown tokens return explicit `legacy_required`; never fall back for `not_found`/503. Buyer buttons remain unchanged until deployed endpoint checks pass. Older signed ticket compatibility stays unchanged.

## 2026-12-11 — Planner R2 audit single-request correction (candidate)
- Existing authenticated production probe `GET /internal/commercial-r2-readiness?scope=planner-files&offset=0` now checks the fixed 18-file manifest in one bounded read-only request (maximum 36 R2 HEAD/GET operations). No buyer-facing route or entitlement changes. Other offsets, duplicate parameters and extra parameters are rejected. Release workflow requires 18 individually verified results and logs only safe diagnostic codes/indexes.

## 2026-12-11 — Private planner physical R2 audit (candidate)
- Existing authenticated production probe `GET /internal/commercial-r2-readiness?scope=planner-files&offset=0|6|12` checks the 18 current files against the fixed 2026-12-11 Neon manifest; only counts, indexes and integrity statuses are returned. No public asset route, buyer token or new credential. Existing production release workflow runs all three pages; buyer delivery flag remains off.

## 2026-12-11 — Private planner file delivery (candidate, PR #1070)
- Existing Worker `GET /commerce/planner-file?file=<approved filename>` accepts the purchase token in the Authorization bearer header, from the official website only. `PP_PLANNER_FILE_DELIVERY_ENABLED` must be explicitly enabled in production after the Neon RPC is installed and R2/browser QA passes; Preview remains isolated. Returns an attachment with private no-store headers, after size, MIME, ETag, SHA-256 and signature checks. PDF v2, sticker v1 and Wedding v1 names unchanged. Existing buyer buttons and legacy links remain unchanged until separate cutover.

## 2026-12-10 — Card Club gift administration (PR #1040; candidate)
- Owner-only GET library?kind=card_gifts and POST kind=card_gifts_write use Neon RPCs. Selection is exactly ten unique eligible IDs; optimistic expected selection, table lock and eligibility row locks; readback before success. Existing two-gift purchase and claim logic unchanged. Rehearsal replacement and rollback passed; release QA pending.

## 2026-12-10 — Card Club administrative reads (PR #1040; candidate)
- Existing private Worker GET /studio/api/v1/library?kind=card_catalog or card_artwork replaces direct legacy catalog and artwork reads in Studio and global search. Returns metadata only; artwork format is explicit, no private path, Drive ID or hash returned. Creation, uploads, publication, public readiness, gifts and delivery remain on existing routes pending separate migration.

## 2026-12-10 — Pop & Peel marketing summary and subscribers on Neon (PR #1040; candidate)
- Existing owner-only Worker GET /studio/api/v1/library?kind=marketing_summary returns aggregate Freebie counts and up to 100 subscriber records; GET kind=marketing_subscribers&offset=100 returns subsequent bounded pages. Studio Marketing and Email Marketing consume the same private contract. No delivery, consent or public routes changed. Rehearsal functions installed; production installation and browser QA pending.

## 2026-12-10 — Bonus Vault admin migration (PR #1040; candidate)
- Existing private Studio Bonus Vault uses GET /studio/api/v1/library?kind=bonus_resources and POST kind=bonus_resource_write with Neon authorization and optimistic state/version checks. No public claim or checkout changes. Rehearsal RPC installation confirmed; production and browser certification pending.

## 2026-12-10 — Pop & Peel Creative Starter Kit admin on Neon (PR #1040; Worker code NOT live)
- Candidate route in the existing Worker: owner-only `GET /studio/api/v1/library?kind=creative_freebies` and `POST /studio/api/v1/library` with `kind=creative_freebie_write`. The external `creative-freebies.js` no longer reads or writes Supabase; it receives the existing Neon token getter explicitly, uses no credentials/cookies, and performs a separate read after every write before confirming success.
- Production Neon functions `pp_studio_creative_freebies_read(uuid)` and `pp_studio_creative_freebie_write(uuid,text,text,text,jsonb,jsonb)` are installed with `PUBLIC` denied and execution granted only to `pp_worker`. Reads are limited to 50 recent requests; writes require the mapped Neon owner, lock the resource, compare `updated_at`, validate allowed hosts and preserve publish requirements.
- Functional certification: `pp_worker` read 5 resources and 8 requests; an unmapped subject failed closed. A same-content Canva EN write persisted a new timestamp, a separate read confirmed it, and the business fields remained unchanged. An invalid external host was rejected and the timestamp did not change. No email, delivery, checkout or public freebie request was generated.
- Cutover blocker: the RPCs are live but the Worker/UI code exists only in draft PR #1040. Keep the legacy service available until the existing Worker is deployed from an authorized release and the authenticated Studio view passes in Safari. Other Marketing counters/subscribers still use legacy reads and are a separate migration.

## 2026-12-10 — Pop & Peel Worker public preview cutover gate (PR #1040; NOT live)
- Candidate route: `GET|HEAD https://downloads.thelaunchera.com/public/preview/{public_id}` and `?check=1` in the existing `pop-peel-downloads` Worker. It authorizes the current published catalog through Neon, reads only the established watermarked JPEG cache or a checksummed legacy JPEG, and never serves an original PNG. Private, archived and unknown identifiers must return 404.
- Current production evidence: Neon classifies 1,507 verified originals as 1,186 public-authorized and 321 private-blocked. The prior 1,186/320 figure changed only because one additional verified private original exists; the public total is unchanged. `pp_public_preview_source(text)` is installed, executable by `pp_worker`, and not executable by `PUBLIC`.
- Runtime blocker: all 1,186 production requests returned `403 authorization_required`, proving the PR route is not deployed and the request reached the old protected fallback. Cloudflare Worker Preview is intentionally isolated from R2 and cannot certify bytes. Keep the Studio `PREVIEW_BASE` on the existing provider until the Worker route is deployed and passes the new sampled/full certification in the existing production workflow. Do not add R2 to Preview or merge #1040 solely to test this route.

## 2026-12-10 — Private Neon Studio orders/customer desk (PR #1040; NOT live)
- Frontend: `/pop-peel-studio/`, tabs `Pedidos y entregas` and `Clientes` on draft PR #1040 only. Existing Neon OTP session obtains a short-lived admin JWT; no Supabase reads on these tab entrypoints, while other Studio modules still use legacy services.
- Existing Worker `pop-peel-downloads` adds `GET /studio/api/v1/commerce-admin`, `OPTIONS` preflight, with parameters `kind=orders|customers|customer_orders`, `offset`, `limit`, `search`, `status`, `customer`. Allowlisted production storefront Origins only. EdDSA JWT is cryptographically verified and subject must satisfy `pp_studio_neon_admin_allowed`; no anonymous access or write methods. Response is no-store, paginated maximum 100 records, with no private download tokens.
- Neon production: `public.pp_studio_commerce_read(uuid,text,integer,integer,text,text,uuid)`, grant only `pp_worker`, returns orders/free-vs-paid confirmation, product summaries, Resend provider receipt status, customer purchase summaries. Read-only and owner-only.
- Deployment boundary: SQL RPC installed in Neon production and read verified with free 10-sticker order and historical paid order; Worker/frontend only on PR #1040, NOT merged into main or production. Do not claim live Studio UI until QA, merge and browser verification.

## 2026-12-10 — Pop & Peel guarded one-use free sticker checkout
- Canonical store: https://thelaunchera.com/pop-and-peel/; inline cart UI shows email field only for a validated BUILDTEST100 zero-total quote.
- Existing Worker pop-peel-downloads: POST https://downloads.thelaunchera.com/commerce/free-checkout (approved Origin only, gated PP_FREE_CHECKOUT_ENABLED, stickers only, one-to-ten individuals, no packs/cards/planners/games, no Stripe).
- Server-only Neon pp_free_checkout_redeem atomically validates verified originals and one-use promotion, issues private library HMAC authorization; POST returns the original private library URL https://thelaunchera.com/pop-and-peel/download/?lang=en#<private-token> and email delivery state. Token MUST NEVER appear in logs or telemetry.
- Existing GET /commerce/library and GET /commerce/asset use the same private R2 token path with free entitlement checks, paid entitlements unchanged. Resend accepts idempotent free confirmation and pp_finish_verified_live_delivery persists its receipt; pending delivery can be retried for the same checkout_request_id.
- Activation and release gate: require matching schema and Worker code, green commerce/Worker QA, actual Cloudflare version activation and HTTP status free_checkout_enabled=true; no autonomous redemptions, real charges or email testing. Separately validate user-run one-use free order; Worker code deployed with PP_FREE_CHECKOUT_ENABLED=false until activation.

## 2026-12-08 — Replace brittle shared Preview probe secret with GitHub OIDC (PR #1007)
- Root cause: Worker rejects the static bearer probe token with HTTP 403 even though Cloudflare token and Preview metadata are valid; GitHub secret and Preview binding can drift and Preview secret management API is not reliably accessible.
- Durable change: `/internal/stripe-test-readiness` authenticates GitHub Actions OIDC JWT, verifies RS256 signature against GitHub's published JWKS and pins issuer, audience, repository, branch and workflow path. GitHub workflow requests OIDC token with `id-token: write`; no shared `PP_NEON_PROBE_TOKEN` copy or Preview secret update is required for this diagnostic.
- This identity only authorizes the read-only readiness probe; it does not grant payment, email, R2 or database write permissions. Neon query still uses the existing least-privilege `pp_worker` binding. Runtime validation pending.

## 2026-12-08 — Pop & Peel existing-Worker commercial route integration (PR #1008, NOT LIVE)

- Canonical storefront remains `https://thelaunchera.com/pop-and-peel/`. It probes `GET https://downloads.thelaunchera.com/commerce/status` with a 3.5-second timeout and switches **all** commerce/catalog requests to `https://downloads.thelaunchera.com/commerce` only when the Worker returns `catalog_enabled=true`. Otherwise it keeps the prior Supabase path; never mix providers within an active checkout.
- Same existing `pop-peel-downloads` Worker exposes gated `GET /commerce/{status,card-prices,planner-prices,game-prices}`, `GET /commerce/catalog/{shop_catalog,shop_size_prices,shop_categories,shop_packs,shop_pack_members}`, `POST /commerce/{discount-quote,checkout}`, `POST /stripe/webhook` LIVE and paid `GET /commerce/{library,asset}` with bearer access token. Existing `GET /download` HMAC and R2 imports remain unchanged.
- Worker CORS permits only `https://thelaunchera.com` and `https://www.thelaunchera.com`. Commerce POSTs require approved browser Origin; payment sessions are quoted and persisted server-side with Neon `pp_worker`; Stripe webhook signs raw payload, checks LIVE mode, then invokes server-side Neon confirmation before Resend delivery.
- Production checkout requires explicit `PP_NEON_TARGET=production`, `PP_PUBLIC_CATALOG_ENABLED=true`, `PP_COMMERCE_MODE=LIVE`, `PP_LIVE_CHECKOUT_ENABLED=true`, `PP_LIVE_WEBHOOK_ENABLED=true`, `PP_DELIVERY_R2_READY=true`, `PP_LIVE_ORIGIN=https://thelaunchera.com`, and existing private Neon/Stripe LIVE/webhook/Resend/R2 secrets. Defaults are disabled. Preview retains TEST-only webhook and no R2.
- Paid sticker library/asset endpoints use server-only `pp_private_order_sticker_library` and `pp_authorize_paid_r2_asset`. They do not replace or certify the mixed cards/planners/games download library. Do not remove legacy access before full delivery migration.
- **Release status:** code in PR #1008 stacked on #1007/#1005; source QA passed, not yet merged/deployed in production, not certified for Stripe LIVE or delivery. Coordinate #1000 Neon SQL and provider-side webhook before activation.

## 2026-12-08 — Authenticated Stripe TEST readiness (PR #1007)
- Preview-only GET `/internal/stripe-test-readiness` reuses existing bearer-authenticated Neon readiness and returns fixed missing configuration identifiers only after successful Neon identity verification. Production returns 404; no payment, email, R2 or database writes. Configuration readiness is not signed-event certification. Runtime pending.

## 2026-12-08 — Stripe TEST Preview health isolation (PR #1007)
- Preview GET/HEAD `/health` reports process availability without accessing R2; storage remains disabled. Production health and webhook signature gates unchanged. HTTP 200 is not proof of Neon or Stripe readiness. Runtime verification pending.

## 2026-12-08 — Pop & Peel signed Stripe TEST webhook on existing Worker (stacked PR, not production)
- Existing `pop-peel-downloads` Worker Preview only: `POST /stripe/webhook` forwards raw signed Stripe TEST event to `pp_confirm_verified_test_checkout` on Neon preproduction branch `br-steep-morning-bete4vig`. It uses the already-certified Preview `PP_NEON_DATABASE_URL` and existing `pp_worker` least-privilege account; preproduction hostname `ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech`. No new Worker, database branch, credentials or production secrets.
- Route requires all Preview-only flags `PP_NEON_TARGET=preproduction`, `PP_COMMERCE_MODE=TEST`, `PP_DATABASE_IS_STAGING=true`, `PP_STAGING_WEBHOOK=true`, and private `STRIPE_TEST_WEBHOOK_SECRET`. It verifies Stripe signature, TEST mode, order, amount and currency and rejects unsigned/malformed events. TEST receives **no** send-email, fulfillment or R2 callbacks. If the private Stripe TEST signing secret is absent the endpoint remains HTTP 503; do not put the secret in Git.
- Production `downloads.thelaunchera.com` retains `PP_NEON_TARGET=production`, signed R2 downloads and cleanup. Any call to `POST /stripe/webhook` in production is disabled HTTP 503. Cloudflare Worker Preview retains no R2 bindings, route or cron. Stacked integration PR must not merge before parent #1005 and genuine TEST signed runtime validation. No LIVE payment activation or production cutover.

## 2026-12-08 — Pop & Peel Neon environment isolation (PR pending)
- Existing `pop-peel-downloads` Worker `GET /internal/neon-readiness` retains its bearer-authenticated, disabled-by-default probe. No checkout, R2 download, import, cleanup, routing, or production pricing logic changes.
- `PP_NEON_TARGET` defaults to `production` and accepts only Pop & Peel production compute hosts; `PP_NEON_TARGET=preproduction` must be set **only in Cloudflare Previews Base** alongside the preproduction-only private `PP_NEON_DATABASE_URL`. Preview host is strictly pinned to `ep-lucky-haze-be1p3uwe.c-9.us-east-2.aws.neon.tech`; production stays pinned to `ep-mute-hall-be5h4hlz`. Unknown targets and cross-target URLs fail closed.
- Both targets require the login `pp_worker`; readiness verifies `current_database()=neondb` and `current_user=pp_worker`. No database metadata or secrets are returned. Preview token is stored privately. Real Cloudflare preview probe and R2 regression **not yet certified**.
- Do not merge to main or activate checkout solely on passing code QA; Cloudflare main triggers production deployment. Existing production `PP_NEON_DATABASE_URL` and `DOWNLOAD_SIGNING_SECRET` must remain untouched.

## 2026-12-07 — Pop & Peel existing Cloudflare Worker → Neon probe (DRAFT PR #999)
- Existing `pop-peel-downloads` Worker (`downloads.thelaunchera.com`) adds `GET /internal/neon-readiness` on isolated branch `fix/pp-direct-commerce-staging-20261207` only. Disabled by default; bearer-secret authentication required; accepts only the pinned Pop & Peel production Neon compute hostname/database. No Studio or storefront public route changes.
- Needs Cloudflare private secret `PP_NEON_DATABASE_URL`, private `PP_NEON_PROBE_TOKEN`, and explicit temporary `PP_NEON_READINESS_ENABLED=true` after isolated deployment. No credentials in Git; no customer data returned. Live Worker-to-Neon connection **not yet verified**.
- Existing `/health`, `/download`, `/internal/verify-import`, R2 binding and daily incoming cleanup unchanged. GitHub Worker QA passed; Cloudflare deployment and real runtime probe pending.

## 2026-12-07 — Public storefront Back link (PR #989)
- `/pop-and-peel/` adds a bilingual text-only Back link below the header; same-brand previous route when known, otherwise scroll to top. No checkout or backend changes. QA pending.

## 2026-12-07 — Studio Back control (PR #988)
- `/pop-peel-studio/` authenticated header Back button uses in-memory section history and dashboard fallback. No URL or backend changes. Browser QA pending.

## 2026-12-07 — R2-only catalog and hero previews
- Public catalog `pop-peel-preview` v44 and allowlisted `pop-peel-hero-preview` v22 use R2 originals/cache exclusively; no Supabase Storage fallback. Catalog signed redirects retained; hero still returns JPEG through Edge. Existing catalog eligibility and watermark rules preserved.

## 2026-12-07 — Permanent private planner synchronization
- Digital Planners → Almacenamiento privado · R2 → Sincronizar planners con R2 uses authenticated `sync_private_html` on active planner app v37. Keeps the legacy action compatible. Content-addressed keys retain the existing v34 namespace for deduplication; the content hash is calculated from the current deployed HTML, not a fixed edition snapshot. Reports newly uploaded vs reused verified objects. No buyer delivery changes.

## 2026-12-06 — Private planner R2 migration control
- Private Studio `/pop-peel-studio/` → Digital Planners → Almacenamiento privado · R2 → Migrar planners a R2. Authenticated POST to existing `pop-peel-planner-app` v35 with `edition: everyday`, `action: migrate_private_html_v34`. Server validates Studio administrator; UI requires confirmation and verifies all four returned SHA-256 results. No buyer-facing route or delivery behavior changes. Pending CI, deployment and owner execution.

## 2026-12-04 — Gym legacy redirects (PR #912; verification pending)
- Old /self-love-gym/, /self-love-gym/free-app/, /self-love-gym/studio/ and /self-love-gym/thanks.html redirect to identical paths on https://gym.thelaunchera.com, preserving query and fragment. All four destination source files confirmed in dedicated Gym main. Live verification pending.

### Pop & Peel sticker storage routing (2026-12-03)

- Storefront and email fitness downloads use a ten-minute link to `pop-peel-assets/freebie-download`, with the same pack membership and consent checks. The Edge Function streams the private PNG from R2.
- Studio sticker previews and downloads request a verified R2 original through the authenticated `pop-peel-assets` original routes. Drafts can use the existing private Storage route during synchronization. Hero previews use the R2 cache and originals first.

## 2026-12-03 — Free-app six-digit sign-in and confirmation banners (UI FIX IN REVIEW; OTP DELIVERY BACKEND ACTIVE)
- Public app routes remain Workout `https://app.thelaunchera.com/self-love-gym/` (`self-love-gym-free`) and Better Eating `https://thelaunchera.com/eating/` (`better-eating`). Both use the shared `/shared/slg-free-app-auth.js?v=6` asset; Workout HTML is in `thelaunchera/launch-Era-App-/self-love-gym/index.html`, Better Eating HTML is in this repository.
- Current shared UI supports six-digit entry and `auth.verifyOtp`. Added a localized, accessible popup banner for accepted code requests, failed requests/invalid codes, and successful email verification. The code step also offers a resend action after the existing 60-second cooldown; HTTP 429 keeps the 15-minute limit. Existing inline status text remains as a fallback. The code is not exposed in the banner.
- Supabase project `atrkarecooxkzmpkxrdu` currently reports `slg-app-auth-link` ACTIVE v5. Its source generates a six-digit `email_otp` and passes it to the existing Make/Resend email handoff while retaining the secure action-link fallback, app-specific redirect validation, rate limits and per-app identity.
- Make scenario 7278191 `Self Love Gym — Free App Welcome & Follow-ups` is active, has zero incomplete executions and a healthy Resend connection. Its webhook accepts the auth email payload. A successful Make/Resend API handoff is not proof of inbox placement; final delivery must be confirmed with an owner-approved test mailbox.
- No Coach Desk, account records, marketing consent, local workout/meal progress, billing, prices or customer data changed. Pending: update Workout's cache-buster to v6 in its separate repository, run syntax/route QA and CI, publish both website assets, then perform one owner-approved code-email and verification test on iPhone Safari. Do not claim full delivery or browser verification before those checks pass.

## 2026-12-02 — Free-app sign-in code flow (FIX CANDIDATE; BACKEND DEPLOYMENT PENDING)
- Workout remains `https://app.thelaunchera.com/self-love-gym/` (`app_id=self-love-gym-free`); Better Eating remains `https://thelaunchera.com/eating/` (`app_id=better-eating`). Both load `/shared/slg-free-app-auth.js?v=4` from the active website repo. The workout page source is `thelaunchera/launch-Era-App-/self-love-gym/index.html`; its workout engine remains `self-love-gym/app.js` and its local progress keys are unchanged.
- Proposed OTP flow: shared auth UI requests an email code through the existing `slg-app-auth-link` function, then calls Supabase `verifyOtp` with the email and the returned verification type (`signup` or `magiclink`). The Edge Function must include the six-digit `email_otp` in the existing Make/Resend email and return the matching verification type. Keep the existing app URL, allowed origins, per-app rate limit, consent and post-login registration behavior.
- Current source work is isolated on `fix/slg-email-otp-20261202` in both repositories. The shared browser script and version references are changed in draft source only. Production Edge Function v4 still sends magic links; the OTP deployment was blocked before release. Do not merge or publish the frontend until the OTP-aware function is deployed and the full code verification succeeds.

## 2026-12-02 — Free-app sign-in delivery and redirect correction (FIX IN REVIEW)
- Workout remains `https://app.thelaunchera.com/self-love-gym/` (`app_id=self-love-gym-free`); Better Eating remains `https://thelaunchera.com/eating/` (`app_id=better-eating`). Both load `/shared/slg-free-app-auth.js?v=3` (app-specific photo-led login UI is rendered by the shared script).
- Shared sign-in now calls the origin-allowlisted, unauthenticated `slg-app-auth-link` Edge Function rather than Supabase `signInWithOtp`. The function looks up the published product's exact HTTPS `app_url`, creates the secure sign-in action link with that redirect, and sends through the configured Make/Resend delivery route with `hello@thelaunchera.com` as reply-to. Post-login registration/preferences continue through authenticated `slg-app-email`.
- Client guard persists a 60-second cooldown per app, extends to 15 minutes on HTTP 429, and displays localized rate-limit feedback. Server guard limits each app/email pair to three link requests per 15 minutes. No local app-progress keys change.

## 2026-12-02 — Pop & Peel promotion quote and checkout forwarding (LIVE FUNCTION; BROWSER QA PENDING)
- Existing storefront route remains `/pop-and-peel/`; the cart's existing promo-code control posts to `/functions/v1/pop-peel-commerce/discount-quote` on the existing `pop-peel-commerce` Edge Function. The route enforces the exact storefront Origin, validates code/selection/amount bounds, and calls the existing `shop_quote_promotion` database RPC. Invalid codes return the localized client-readable `message` field without reserving a redemption.
- Existing checkout route remains `/functions/v1/pop-peel-commerce/checkout`. When a code is present, the function forwards `p_promo_code` and the `p_games` array (including an empty array for overload resolution) to the existing promotion-aware `shop_prepare_mixed_checkout` RPC. The active Make bridge scenario 7219427 passes `selection_json` directly to that RPC; no Make scenario or Stripe configuration was changed.
- The existing database transaction revalidates the code, locks the promotion, creates a 24-hour reserved redemption, applies the server-calculated discount to the order/checkout-attempt totals, and returns the discounted amount to the existing Stripe bridge. The existing `shop_mark_promotion_used_after_paid` trigger changes the redemption from reserved to used only when the order becomes paid/fulfilled.
- Current `PEEL50PLUS` plan remains 20% for `singles_over_50`: read-only database quote checks confirmed 50 singles are ineligible and 51 are eligible; the 51-item fixture returned a $6.17 discount against $30.88 eligible sticker subtotal. No order, redemption, payment, or customer record was created by these checks.
- Source commit: `bc1148006131e0f585039adb9993b04230c82e49`. Production Edge Function `pop-peel-commerce` deployed as version 116. Existing Make bridge remains active with healthy Supabase/Stripe/Resend connections and zero incomplete executions. Direct HTTP/iPhone Safari checkout QA and the repository's local static route-integrity command remain pending; do not claim full browser end-to-end verification yet.

## 2026-12-02 — Analytics source-event idempotency and bot attribution follow-up
- The Stripe webhook uses `source_event_id` as the PostgREST upsert conflict target. Its unique index is deliberately non-partial so `on_conflict=source_event_id` can infer it; nullable values still allow multiple browser events with no Stripe source ID.
- Checkout-attribution constraints also permit `bot` so automated checkout events can remain separated. Customer purchases in the Studio require `visitor` attribution; internal, test, bot and unclassified paid orders are shown separately.

## 2026-12-02 — Pop & Peel analytics traffic classification and funnel events (FEATURE BRANCH)
- No public or private route changed. Storefront remains `/pop-and-peel/`; owner analytics remain in the private `/pop-peel-studio/` → Estadísticas y ventas panel.
- Analytics events distinguish page views, item selection, confirmed product-detail views, cart views, cart additions/removals, checkout start, checkout session creation, and server-confirmed purchase. A product click is no longer counted as a product view; `view_item` is emitted after the preview/detail reader successfully loads.
- Traffic classes: `visitor`, `internal`, `test`, `bot`, `unclassified`. Existing owner-mode browser flags are retained for compatibility but are recorded as internal rather than silently discarded. `pp_test=1` records test traffic. Browser privacy opt-outs remain respected. Known bot user agents are classified server-side; unknown automation cannot be perfectly identified.
- Visitor IDs are random first-party UUIDs; session IDs remain tab/session scoped. No IP address, email or raw user agent is stored in analytics.
- Checkout attribution is copied to the existing checkout-attempt row. Only the existing signed Stripe webhook can write a purchase event, keyed idempotently by Stripe event ID; test-mode payments are test traffic. Historical rows and the daily archive remain preserved as unclassified legacy data and are excluded from buyer metrics.
- Production schema migrations are applied to Supabase project `ulmjngflopipcradglno`. Code merged to main in commit `4a7a35c1ca2ced1435e8c7b89346e545960b5c85`; all seven required PR QA workflows passed. Edge Functions are active: `pop-peel-analytics` v3 and `pop-peel-commerce` v115. The updated `analytics.js` file is present on the live domain, but a fresh read of the live storefront HTML still shows the previous release and lacks the new product-view and checkout-context hooks. GitHub Pages publication/HTML rollout remains pending; do not treat the complete funnel as active yet.

## 2026-12-02 — Private Drive originals use the authenticated Make connection (LIVE)
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Sin ficha comercial → Crear ficha comercial / selección múltiple. Both forms recognize valid Drive file links and do not require a local PNG when the original exists in Drive.
- Public-link fetching is not used for private Drive files. The authenticated `Pop & Peel — private Drive original import API` Make webhook (scenario 7274396) calls the existing on-demand `Pop & Peel — Import approved Drive PNG to private storage` subscenario (7219165), which uses the owner's existing Google Drive and Supabase connections to copy the PNG into private `pop-peel-originals`.
- The Edge Function reads the webhook URL from Supabase Vault through a service-role-only RPC, validates the returned bucket/path, reads the private PNG, and persists the new `stickers.storage_path` for future reuse. If the Drive connection cannot retrieve a file, manual PNG upload remains the fallback.
- Verified with a true Drive-only sticker: Make downloaded the private Drive PNG (1,127,069 bytes), uploaded it to `pop-peel-originals`, and the sticker record now points to that private original. No public listing was created by this import. Commercial drafts remain separate, unpublished, sale-disabled and pending quality review.

## 2026-12-02 — Commercial sticker drafts reuse Drive originals (FIX IN REVIEW)
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Sin ficha comercial → Crear ficha comercial / selección múltiple. No public route or storefront listing changes.
- The individual and batch forms now treat a valid Google Drive file link as an available original and make manual PNG attachment optional. The authenticated `pop-peel-sticker-commercialize` function reads the sticker's stored Drive link, downloads the PNG from Google Drive through an allowlisted HTTPS redirect chain, validates PNG bytes/dimensions and copies the original into private `pop-peel-originals` storage before creating a private draft.
- If Drive access is restricted, the file is not a PNG, or the download cannot be completed, the operation returns a clear fallback message and the owner may attach the PNG manually. Existing Content Lab/private Storage sources, one-listing-per-sticker behavior, quality review, unpublished state and disabled sales remain unchanged. CI, function deployment and a non-destructive Drive-download verification are required before release sign-off.

## 2026-12-02 — Sticker Library multi-select commercial drafts (LIVE)
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Sin ficha comercial. Each eligible card has an owner-only checkbox; selection persists across pages while the library view remains mounted. The batch action opens one review row per selected sticker with its own editable title, category and optional/required PNG upload.
- Submit creates one independent `shop_catalog` draft per sticker by sequential calls to the existing authenticated `pop-peel-sticker-commercialize` function. No combined pack/product is created. Each successful item is tracked separately; failed items remain selected for correction/retry.
- All new rows retain `published=false`, `sale_enabled=false`, `review_state='pending'`; no automatic quality approval, publication, sale, price, checkout, customer data or original-artwork mutation. Existing single-item action remains available.
- No public route or hosting destination changed. PR #846 merged as `b7f5d8125d22eaf9775c74703eb38499c72f4806`; all five PR workflows passed and production HTML contains the batch-selection implementation. Authenticated iPhone Safari click-through and a real owner-selected batch remain pending.

## 2026-12-02 — Commercial sticker action button contrast (NO ROUTE CHANGE)
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Sin ficha comercial → Crear ficha comercial. No destination, route, permissions, catalog, price or publication state changed.
- Explicitly style `.sticker-actions button.primary` with the Studio dark ink background, white text and matching border so the generic white sticker-action button rule cannot override the primary action's foreground/background contrast. Applies to the commercial-sheet action row and other primary actions in that same row.
- Responsive layout and all commercial draft safeguards remain unchanged. Static route integrity and focused source assertions required; live iPhone/browser confirmation is tracked in the incident log.

## 2026-12-01 — Pop & Peel Studio manual PNG preview sizing (NO ROUTE CHANGE)
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Añadir PNG desde tu dispositivo. No public route or storefront listing changed.
- Individual/multi-select PNG selection previews now use wider cards (150px minimum) and a 176px preview area instead of 112px thumbnails. The image remains contained on the transparency checkerboard; uploads remain byte-for-byte originals and pending review.
- ZIP import, sheet splitter, authenticated import endpoint, category/collection selection, pricing, checkout, and publication state remain unchanged. Browser/iPhone verification pending.

## 2026-12-01 — Pop & Peel Studio transparent sticker-sheet splitter (FEATURE BRANCH)
- Existing private route: `/pop-peel-studio/` → Store → Sticker Library. No new public route or storefront listing.
- Added a browser-local splitter for one or more transparent PNG sheets (up to 10 sheets / 250 detected stickers per run). Alpha-based connected-component detection, adjustable nearby-piece merge distance and crop padding, per-sticker preview/name editing, select/deselect/remove controls, and explicit approval before import.
- Crops are drawn from original-resolution pixels onto transparent PNG canvases without scaling the sticker artwork. Crops receive transparent padding to meet the existing private importer’s 1024px minimum; import still uses the authenticated `pop-peel-sticker-import` endpoint and existing collection/category selectors. Items remain unpublished and pending catalog review.
- Existing ZIP import and individual/multi-PNG import remain unchanged. Source commit is on `feature/pop-peel-sticker-sheet-splitter-20261201`; preview/deployment and iPhone Safari verification pending.

## 2026-12-01 — Pop & Peel SEO title QA alignment (NO ROUTE CHANGE)
- Public storefront destinations remain unchanged: root storefront `/`, collection route `/pop-and-peel/`, and the existing Spanish route `/es/`. Root canonical and sitemap entries are unchanged.
- Static route QA now expects the current Pop & Peel SEO title, “Pop & Peel Studio | Digital Games & Creative Products | The Launch Era”. No URL, CTA, tenant, authentication, cart, or delivery destination changed.
- Verification: pending PR CI for the route-integrity and public-copy checks.

## 2026-12-01 — General interactive-games FAQ and home-screen shortcut guidance
- Replaced the wedding-specific storefront FAQ with general Pop & Peel coverage for all interactive browser games and digital sticker products, in English and Spanish; aligned FAQ structured data and broadened storefront metadata.
- Clarified that buyers may use a browser-provided Add to Home Screen / Install option to create a device icon or shortcut when supported. Explicitly states this remains a browser-based web game, is not an app-store download, and still requires internet. No claim of native app, offline mode, or universal install support.
- Generalized interactive-game license and added a dedicated game-installation policy section; updated refund scope and legal/store descriptions to include games. No game title-specific restrictions, pricing, checkout, private link or game code changes.
- Routes: /pop-and-peel/#faq and /pop-and-peel/legal/#game-installation, /pop-and-peel/legal/#game-license. Static source verification only; production deployment and real-device browser behavior require separate confirmation.

## 2026-12-01 — Wedding Guest Quest storefront FAQ and game terms
- Updated the existing Pop & Peel storefront FAQ in English and Spanish with game-specific details grounded in the playable preview: three rounds (wedding-moment matching, wedding-word scramble, keepsake finding), private post-payment access, browser/device requirements, non-shareable personal license, support and refund-policy routing. Updated FAQ structured data to match.
- Updated /pop-and-peel/legal/ terms, interactive game license, refund context and digital delivery language to cover The Wedding Guest Quest and future interactive games without describing the catalog as sticker-only. No new promises about group play, offline use, unlimited access or automatic refunds.
- Routes remain /pop-and-peel/#faq and /pop-and-peel/legal/; no checkout, pricing, cart, access-token, game-source or customer-data changes. Static route integrity and bilingual browser checks required before release sign-off.

## 2026-12-01 — Wedding Guest Quest playable preview and word-puzzle recovery
- Playable pre-sales QA preview: `/play/wedding-guest-quest-preview/` → `public/play/wedding-guest-quest-preview/index.html`. The existing product shell remains at `/pop-and-peel/wedding-guest-quest/`; the protected game route remains `/play/wedding-guest-quest/`. These are distinct surfaces; do not replace the bundle/product flow with a standalone sale or expose private paid game source.
- Word puzzle uses three ordered answer sets. On initial load, Clear, advancing to the next word, and replay, `placed` must be initialized to an empty array matching the active answer length. Clear must not leave an empty array, which prevents subsequent letter placement.
- Clear recovery fix and four static regression assertions were added. No route, checkout, price, cart, private delivery or customer-data contract changed. GitHub Pages CI verifies the static regression suite; iPhone Safari interaction still requires a physical-device check.

## 2026-12-01 — Pop & Peel Studio game preview route normalization (FIX IN REVIEW)
- Studio button: `Games Manager` → `Jugar y probar` → authenticated `pop-peel-commerce/game-preview` → signed admin preview ticket → canonical `pop-peel-commerce/game-launch` in the same tab. The private game remains served from R2; paid buyer tickets and payment checks are unchanged.
- Production logs at 2026-12-01 09:25 UTC show the iPhone Safari `game-preview` POST returned HTTP 200, while no subsequent `game-launch` request appeared in the same window. The Studio then displayed its own invalid-route message, so navigation was blocked client-side after the successful preview response. The exact rejected response URL is not logged; do not claim its specific formatting was observed.
- Fix candidate: extract the signed ticket (or future `result.ticket`) from the response, validate its base64url payload/signature shape, and rebuild the launch URL using the fixed Supabase origin and exact game-launch path. Cache-bust Games Manager. No public game route, paid access, checkout, catalog, assets or customer data changed. Static/browser and physical iPhone Safari verification remain required.

## 2026-11-30 — Pop & Peel Christmas games storefront (REVIEW)
- /pop-and-peel/ side drawer adds “Christmas games” / “Juegos de Navidad” and scrolls to #games, placed immediately after the Freebies dialog. Cards load bilingual names/descriptions and current USD prices from pop-peel-commerce/game-prices; add/remove uses the existing shared session cart, and checkout sends game SKUs with the server quote into the existing mixed-checkout bridge. Private R2 source files remain unexposed; paid access continues through the buyer library’s private game-launch tickets. Live catalog reports access ready, sales unlocked and checkout enabled; both game assets are verified in the private R2 inventory. Make checkout bridge (7219427) and delivery scenario (7218707) are active. No test charges or emails. Browser, deployment and end-to-end purchase verification remain pending.

## 2026-11-30 — Pop & Peel header and unified favicon (REVIEW)
- Shop header preserves original logo, prevents flex shrink, uses existing menu drawer at widths up to 1150px, and retains language/cart controls. Shop, cards, recipient, planners, buyer library and private Studio share existing studio-favicon.svg with versioned URL. No checkout or auth changes. Static CI, Pages and browser verification pending.

## 2026-11-30 — Worker CORS synchronization (candidate)
- downloads.thelaunchera.com/download: signed GET/HEAD, exact storefront origin allowlist and OPTIONS; private R2 binding ASSETS. Wrangler preserves custom domain and disables invocation logs. Owner dashboard health CORS passed; browser ZIP and CI pending.

## 2026-11-30 — Private sticker downloads (candidate)
- Existing `/pop-and-peel/download/` uses authenticated `pop-peel-assets/download` signed-link mode for individual PNG and ZIP, allowing only the branded download origin/path; falls back to authenticated R2 byte delivery when signed fetch fails. Existing card and planner routes unchanged. Browser CORS and release QA pending.

## 2026-11-30 — Pop & Peel real storefront purchase notices (candidate)
- `/pop-and-peel/` loads `purchase-proof.js` and `purchase-proof.css`; read-only public GET `pop-peel-purchase-proof` in Pop & Peel project, limited to anonymized product category from fulfilled, positive-amount, non-test Stripe orders in preceding seven days. No customer identifiers, timestamps, totals, fabricated events or changes to payment. Notices show for three seconds; unique category per session, minimum minute between notices; suppressed while hidden/cart/dialog open. Verify deployed endpoint and storefront browser before marking live.

## 2026-11-29 — Pop & Peel creative freebie request dialog (UI FIX)
- `/pop-and-peel/` → `public/pop-and-peel/creative-starter-kit.js`. Existing dynamic catalog and `pop-peel-creative-freebie` GET/POST endpoint unchanged; selected resource/language, explicit optional consent, honeypot, privacy link and duplicate/error handling retained. Compact branded dialog sizes to content, hides both language controls for single-language resources, and shows a distinct confirmation only when the provider accepts the request. No changes to checkout or commercial bonuses.
- Production release and mobile interaction QA are pending until this branch passes the existing release gates.

## 2026-11-16 — Pumpkin’s Kitchen menu now visible without JavaScript (REVIEW)
- Root cause of owner's empty menu preview: `#menuList` shipped empty and all 42 dishes were injected only by `render()`; an offline/no-script/iOS file preview showed no dishes. Photos were tiny and 28 unillustrated items showed generic “PK” placeholders.
- In `public/demos/pumpkins-kitchen-menu/index.html`, pre-render 42 source-grounded menu dishes as semantic HTML and 7 anchor categories; JavaScript re-renders only to enhance search, filtering and simulated cart; static content remains readable without JS.
- Add six photographic feature tiles from Pumpkin’s Kitchen’s existing AI concept assets. Larger photo thumbnails for 14 illustrated items; no fake photo substitutions for unpictured dishes; remaining items are clean text-only menu cards. Responsive 360/390/820/1440 with no overflow; JavaScript-enabled tests keep cart, variant pricing and three-stage confirmation working. Preview HTML bundles assets inline for offline viewing.
- Draft-only branch `feature/pumpkins-kitchen-two-site-concept-20261116`; page remains a separate digital-menu route from the website. No actual ordering, payment, storage, email/SMS, verified hours, live location or owner-approved menu prices. Full GitHub Pages/Safari QA pending.

## 2026-11-16 — Pumpkin’s Kitchen refined logo + standalone menu simulated order flow (REVIEW)
- Website stays at `public/demos/pumpkins-kitchen/index.html` and links to the independent menu `../pumpkins-kitchen-menu/`; menu is NOT embedded into website. Header CTA now says “Order Demo”. Both pages remain on review branch, not published.
- Root cause of stretched footer logo in owner's iPhone screenshot: HTML had intrinsic 900×300 image but CSS set only `width:170px`, preserving a 300px layout height. Fix in website CSS: `.footer-logo{width:190px;height:auto;max-height:74px;aspect-ratio:3/1;object-fit:contain}` and mobile width 170px/height auto. Original transparent pink chef-hat concept asset unchanged.
- Typography aligned with TLE Master Prompt editorial hierarchy using Google Fonts DM Serif Display for display headlines and Montserrat for UI/body; original logo script retained. No unlicensed custom font files.
- Standalone menu `public/demos/pumpkins-kitchen-menu/index.html` now has a cart icon with count, plus buttons on all 42 menu entries, a variant chooser for multiple older printed prices, quantity controls, cart subtotal and an in-memory browser-only sample pickup checkout. New `public/demos/pumpkins-kitchen-menu/demo-order.js` is the only order logic.
- Completing checkout shows DEMO-number receipt and on-screen status progression Received → Preparing → Ready for pickup via operator-simulation buttons. No server, storage, payment, order, notification, SMS or email. No true tax/delivery/processing and no external confirmation claim. Old prices, photos and company info remain unverified concepts.
- In-memory Chromium tests at widths 360/390/820/1024/1440: logo aspect ratio 3:1, all 42 menu items, variant selection, cart +/- quantity, sample subtotal $43.00 and status transitions all passed without page errors or horizontal overflow. These tests do not verify GitHub Pages deployment or Safari. Do NOT mark production/live until release gate and business approval.

## 2026-11-16 — Pumpkin’s Kitchen two independent preview routes (REVIEW ONLY)
- Owner: Pumpkin’s Kitchen prospect. Branch: `feature/pumpkins-kitchen-two-site-concept-20261116` in `thelaunchera/the-launch-era-new-website-`; NOT published to main or Pages.
- Website path `public/demos/pumpkins-kitchen/index.html` → proposed `/demos/pumpkins-kitchen/`; hero, dish photo sections, interactive spotlight, location call panel. Main CTA goes to independent sibling menu route, not an embedded menu.
- Digital menu path `public/demos/pumpkins-kitchen-menu/index.html` → proposed `/demos/pumpkins-kitchen-menu/`; standalone category filters, search, item details, view-only (NO ordering/cart/checkout/backend).
- Each site holds its own `assets/` folder with image-optimized, AI-generated brand-concept food photos and concept pink chef-hat wordmark. Never use the screenshot of My Granny’s Kitchen truck as Pumpkin’s.
- Phone displayed `tel:+19542740331` is from the prospect’s photographed menu; hours, specific location and menu prices remain unverified. No social link (UK `@pumpkins_kitchen` screenshot may refer to another account). No data writes, bookings, payments or emails.
- QA: local route references and HTML-embedded JS syntax inspected; browser script tested in-memory at 375/390/768/1024/1440 without overflow and with menu filters/search/dialog interactions. HTTP/file browser navigation blocked by ERR_BLOCKED_BY_ADMINISTRATOR. GitHub Pages and Safari remain PENDING. Do not add to public demo catalogue before approval and release QA.

## 2026-11-16 — Sweet Lisa hero photo shifts left; lower building removed (REVIEW)
- Scope: `/demos/sweet-lisas-cafe/` **home** only; source files `public/demos/sweet-lisas-cafe/index.html` and `styles.css`. Upper standalone SVG Tulsa skyline and copy/CTA, mesh gradient, original cheesecake cutout photo, logo, contact and `digital-menu.html` are preserved.
- Owner’s tablet screenshot: lower outlined storefront drawn behind the woman's hand is undesirable; remove the `<div class="hero-heritage">` element and defensively disable its CSS. This is distinct from the upper `.city-mark.skyline-above-cake`, which stays visible.
- Shift `.hero-stage .hero-visual` (photo alone, not the headline/skyline) left by clamp(18–42px) for ≥701px and 12px on phone; asset untouched. Cache-version homepage stylesheet to v20.
- No changes to navigation, contacts, online orders, menu or other brands. Verify source, CI, Pages and mobile/tablet viewport before declaring fully visually tested.

## 2026-11-16 — Sweet Lisa’s shorter editorial homepage and unframed dessert photo (REVIEW)
- Route: `/demos/sweet-lisas-cafe/`; sources `public/demos/sweet-lisas-cafe/index.html`, `digital-menu.html` and `styles.css`, scoped to the Sweet Lisa demo only. Brand, visual assets, official logo and contact values stay unchanged.
- Replaces overly long home copy with simple one-line location/menu language; removes repeated promo CTA block, editorial chapter numbers, extra tags on photo cards, tilted category cards, dessert wordmark behind photo and paper label.
- Keeps existing `assets/dessert-cups.webp` but displays it as a clean horizontal unframed photo with soft 11-12px corners, no arch border or rotation; mobile height max 305px. The previously approved rounded burgundy chapter overlap with the cream visit chapter remains.
- The separate view-only `digital-menu.html` still lists 12 dishes with searchable `data-description` values and an accessible details dialog; display cards now show names and a "See details" hint instead of repetitive blurbs. Decorative diagonal arrows removed, cash-only and archive messages shortened, all filtering/search/category hashes intact.
- Links: primary hero CTA → `digital-menu.html`; story link → `digital-menu.html`; four category photo links → their menu category hashes; dessert CTA → `digital-menu.html#desserts`; visit Maps search, `tel:+19183405335`, and Instagram unchanged. No ordering/payments/backend touched.
- QA: source assertions pass; CI/Pages and mobile screenshot rendering to be checked before claiming a live visual fix.

## 2026-11-16 — Sweet Lisa’s iPhone oversized cake illustration regression (REVIEW)
- Homepage route `/demos/sweet-lisas-cafe/`, original Sweet Lisa’s tenant only. Review branch `fix/sweet-lisas-slice-icon-size-20261116` updates only `public/demos/sweet-lisas-cafe/index.html` and `styles.css`.
- Replaces three decorative inline SVG cake illustrations (unbounded intrinsic sizing when new CSS is not loaded) with three CSS background icons on empty `<span>` elements capped at 46×36 px desktop and 40×32 px phone; if the stylesheet is stale/unavailable, they disappear instead of rendering huge.
- Adds a versioned stylesheet URL for both preload and stylesheet to avoid reusing previously cached CSS. Adds intrinsic dimensions to original-logo watermark image. Preserves rounded dessert/visit overlap, visit phone/maps/Instagram and separate digital menu.
- Verify CI, GitHub Pages and mobile rendering before calling the published fix complete.

## 2026-11-16 — Sweet Lisa’s overlapping dessert / contact decoration (REVIEW BRANCH)
- Route: `/demos/sweet-lisas-cafe/`; source `public/demos/sweet-lisas-cafe/index.html` and `styles.css`. Brand/tenant is **Sweet Lisa’s Cafe** only; separate `/demos/sweet-lisas-cafe/digital-menu.html` is unchanged.
- The homepage `#sweet-moment` dessert chapter is an inset rounded burgundy card with a negative bottom margin, layered above the `#visit` chapter. The previous decorative circle (`.visit-section::before`) is disabled; three small decorative cake-slice silhouettes and a subtle watermark reuse the existing official `assets/sweet-lisas-logo-hd.png`.
- Existing `#visit` contact, directions, phone, Instagram and `digital-menu.html#desserts` destinations are unchanged. No ordering, booking, emails, addresses, backend or customer data were changed.
- Status: code committed to a review branch; published GitHub Pages and device QA pending verification.

## 2026-11-15 — Delicious Tacos removal of floating mobile CTAs, rounded header/menu actions (LIVE)
- Owner iPhone screenshot showed square top-right `TRY THE DEMO` CTA and fixed red mobile `TRY THE SAMPLE ORDER` overlay obstructing menu product controls on `/demos/delicious-tacos/`.
- Source: `public/demos/delicious-tacos/index.html`. `top-cta` now uses `border-radius:9999px`; add (`.add-btn`) and quantity (`.qty-btn`) buttons rounded. Removed fixed `.mobile-cta` element and its CSS as well as unused 110px mobile footer spacer. Header CTA retains `#pickup-demo` destination.
- `public/demos/delicious-tacos/customer-preview.html`: removed analogous fixed `.mobile-bar` link and associated CSS/padding; ordinary in-page Call and Maps buttons are preserved.
- GitHub Pages deployment run 43751903386 succeeded. Live HTML on both URLs returned HTTP 200 and verified rounded `.top-cta` / `.add-btn`, without floating CTA markup. No changes to menu catalog, simulated cart, Admin Panel state, emails, payments or tenant data.
- Next full QA: device-level iPhone Safari visual testing and cart actions are not claimed here.

## 2026-11-15 — Delicious Tacos CTA styling on the pickup-demo and customer-preview routes
- Existing route `/demos/delicious-tacos/` uses `public/demos/delicious-tacos/index.html`, and linked customer-facing preview `/demos/delicious-tacos/customer-preview.html` uses `customer-preview.html`.
- Both routes keep their current destinations, sample-only pickup behavior, EN/ES language switching and tenant-specific content. No payments, messages, live orders, automation, client data or backend settings were changed.
- Main hero, footer, admin-ticket and cart flow CTA elements `.btn` now use `border-radius:9999px`; mobile fixed CTA `.mobile-cta` is an inset safe-area pill. Cart opener `.cart-icon-btn` is round. Customer preview primary `.solid`/`.contact-link`, secondary `.outline` and mobile `.mobile-bar` are rounded pills.
- Source commit verification passed; GitHub Pages / interactive-browser checks must be inspected separately before declaring the published visual change complete.

## 2026-11-15 — Delicious Tacos editorial photo redesign (draft, NOT live)
- Route remains proposed `/demos/delicious-tacos/` in PR #614 only; NOT merged or publicly published.
- User rejected the vector-art/card-grid concept as AI-looking; deleted all 8 SVG illustrations. Current branch source `public/demos/delicious-tacos/index.html` has photographic hero, editorial text menu (4 tacos + 2 other items) and licensed Pexels stand-in photos, explicitly marked NOT real business products.
- External actions: `tel:+15617816080` from public CRA listing and Google Maps place-name search. No checkout, bookings, messages, admin backend or real order handling. Public data still conflicts for Federal Highway address; display state listing only with call-to-confirm warning.
- Current files are draft approval assets only; owner-approved food photos, logo, current menu, accurate phone/location/hours, Safari iPhone and post-deploy verification all remain mandatory.
- Chromium CI passed 375/390/820/1440 bilingual/filter/photo rendering on run 43720032641. Taste/Vercel/Playwright skills installed separately on main via merged PR #615; their installation is NOT proof of final design quality. Production unaffected.

## 2026-11-15 — Delicious Tacos independent prospect concept (DRAFT, NOT LIVE)
- Proposed future route: `/demos/delicious-tacos/`; source `public/demos/delicious-tacos/index.html`, 8 independently created SVG concept illustrations in `media/`. Branch `feature/delicious-tacos-concept-20261115`, PR #614. Not merged/published; do NOT link to it as a live demo or put it in public catalogue yet.
- Navigation: local `#menu`, `#story`, `#visit`; EN/ES frontend-only switch; 3-category menu filter. These functions never write customer state.
- Real externally directed links: telephone `tel:+15617816080`, publicly listed by Boynton Beach CRA; Google Maps place-name **search** using `maps/search/?api=1&query=...`, not a claimed verified static destination. No backend/order/booking/form/checkout.
- Address conflict: Florida DBPR mobile food license MFD6052364 gives 1950 S Federal Hwy; CRA lists 1954 Federal Hwy; Restaurantji 1950 N. Display S as the state-listing reference with "call to verify" warning. Current hours, items/prices, real photos and official logo are unapproved. UI `noindex,nofollow`, independent-concept disclaimers.
- Before release: owner approves moodboard, individual photos and logo; menu/location facts; run `node scripts/qa-delicious-tacos-concept.mjs` and Chromium QA; verify actual Pages deployment in browser/iPhone; then log canonical URL in private Studio. Never change tenant or email/Make/Stripe logic as part of this demo.

## 2026-11-13 — Knockout Deli Admin Panel interactive concept and official menu sync
- New *demo-only*, noindex route: `/demos/knockout-deli/admin-panel/`, sourced from `demo-source/knockout-deli/landing/admin-panel/index.html` and `app.js` (published only by `scripts/build-knockout-deli-public.mjs`). This is a branded preview, NOT the authenticated owner CRM and NOT the production customer checkout.
- Shared, canonical product catalog: `demo-source/knockout-deli/landing/menu-catalog.json`. `scripts/build-knockout-deli-public.mjs` generates `admin-panel/menu-catalog.json` and the public digital menu from that one source; do not maintain competing product prices in public demo files.
- Admin concept: edit menu names/prices/discounts/availability/photos, current truck location and featured photo, upcoming events with unique photos and visibility, promotion banners, opt-in email previews, request inbox mock, social drafts and a customer-facing website mock. Saves ONLY to localStorage in the current browser. NO live website writes, messages, subscriber data, orders, payments or checkout activations.
- Logo is the brand's existing `assets/logo-knockout-deli-transparent.webp` from the already approved original demo bundle. Colors red/black/ivory; mobile bottom-nav scrolls all sections. The public website must not link to a privileged admin route or imply authentication.
- Commercial scope: both the $120 one-time setup and $200/month plan include client access to the Admin Panel; $120 sends only automatic inquiry receipt, owner replies manually; $200 additionally covers The Launch Era-managed Admin Panel/website/menu, owner-approved email automations and up to 20 Instagram posts/month. Third-party fees are separate.
- QA: `scripts/qa-knockout-admin-panel.mjs` checks exact printed menu prices, uniqueness, logo, syntax and no external sending; `scripts/qa-knockout-admin-browser.mjs` checks phone/tablet/desktop product edits, location, events, promos, email preview and persistence. Publishing/Pages and physical iPhone remain unverified until workflow evidence.

## 2026-11-13 — Knockout Deli brand-word hero motion and rounded primary button press
- Scope: existing standalone homepage `/demos/knockout-deli/` only, source `demo-source/knockout-deli/landing/landing.css`. No destination, label, form, booking or digital menu action changes.
- `#hero-title > em` is precisely `KNOCKOUT DELI.` in both EN and ES: only this red phrase gets 4.8s gentle up-then-down motion (`top:-8px`); other hero lines stay still and the inline text may wrap on small screens.
- Homepage CTA and header menu links (`.btn,.nav-menu-btn`) use 17px rounded corners and immediate `:active` scale 0.94, releasing to 1 in 330ms with a monotonic ease-out curve (no overshoot); all original hrefs, dialog buttons and press targets preserved.
- Reduced-motion user preference disables brand animation and transitions. Browser checks added for 390/768/1024/1440 widths plus static safeguards.
- Verify completed deployment and rendered iPhone/tablet/desktop behavior before claiming live visual success.

## 2026-11-13 — Knockout Deli event truck photo changeability note
- Original homepage `/demos/knockout-deli/index.html` section "01 / THE TRUCK": user asked to indicate that the photo may be changed for each event. Keep the actual self-hosted truck photograph and all existing layout.
- Add bilingual visible inset caption on the image: `EVENT PHOTO · UPDATED FOR EACH EVENT` and `FOTO DEL EVENTO · SE CAMBIA PARA CADA EVENTO`, alongside the original image label; responsive high-contrast white overlay and red rule.
- This is a **presentation of the intended event-photo content workflow**, not a working auto-rotation mechanism. Do not schedule, rotate or post photos, email customers, or modify the Admin Panel or digital-menu ordering flow. Preserve all existing assets, hero, menu, forms and Square demo.
- Static QA checks bilingual wording and CSS; Playwright checks visible caption and bounds at 390, 768, 1024, 1440 px before publication.

## 2026-11-13 — Rounded hero transition and high-contrast sticky BACK (Knockout Deli)
- User showed the original homepage mobile hero ending abruptly where the photo meets ivory content; they requested overlapping rounded top corners, and showed the separate digital-menu BACK label displaced below the dark header and lost against the white page.
- Original homepage: at <=760px, shift ivory .hero-content 22px OVER the hero photo, with 26px rounded upper corners, shadow and readable text. Hero photo, CTA and accessibility remain unchanged.
- Digital menu: at <=600px, the ivory .menu-section visually overlaps the dark photo/title block by 22px with 25px rounded top corners, retaining full 3:2 food photo and compact ordering controls. The back button is no longer nested in .brand: generate a dedicated accessible <a class="km-header-back"> alongside the existing logo in the sticky dark .site-header, with fixed high-contrast styling and EN/ES translations; remains visible on scroll.
- Affected: original landing.css, menu-redesign.css, menu generator, EN/ES JS and static/Playwright tests. Menu remains demo-only; no checkout, Square or DoorDash changes. Verify 390/768/1024/1440 screens and GitHub Pages publishing before declaring live.

## 2026-11-13 — Knockout Deli ORIGINAL website hero replacement (tank-free)
- The user-provided tablet screenshot of the original homepage shows large industrial steel tanks immediately beside customers in the old food-truck event hero. User explicitly asked to replace **that website's original hero**, not the digital menu hero.
- Replace `knockout-truck-event.webp` in `demo-source/knockout-deli/landing/home.html` and its preload with the existing approved, optimized `knockout-live-music.webp` from Knockout's event-photo pack. This alternate shows the red truck, dining guests, concert and palm trees; visually inspected and contains no industrial tank scene. Preserve hero copy, CTA, contrast, responsive CSS and real truck identity.
- Avoid repeated image on homepage: replace the events-section small live-music image with existing Drive-sourced `04-customer-experience.webp` (customer enjoying deli sandwich by truck). Keep the main event/community image unchanged. No new generated imagery, downloads, QR flow or third-party network dependencies.
- Tests: static guard in `scripts/qa-knockout-deli-preview.mjs`, full browser screenshot/readability checks at phone/tablet/desktop in `scripts/qa-knockout-pickup-browser.mjs`. Digital menu, toppings, bag, Square preview and no-send controls untouched.

## 2026-11-13 — Knockout Deli food-first hero and mobile ordering layout
- Scope: only the standalone prospect digital menu `/demos/knockout-deli/menu.html`, not the original demo homepage or unrelated brands. Preserve the existing approved Knockout Deli Drive 07-order-online.png photo as an uncropped 3:2 full-width image on phones.
- Combine the image and a compact dark title strip in one contiguous hero, with "South Florida · Food Truck" micro-label and punchy red/white New York Deli. On Wheels headline; no words overlay the food.
- Place pickup and branded DoorDash controls immediately below that hero (preserving their targets), then search, filters and dishes. Hide the redundant visual OUR MENU heading on phones while keeping the h2 accessible. Replace the separate "BACK TO WEBSITE" strip with a small arrow and BACK/VOLVER label within the existing logo/home link in the sticky topbar.
- Screen-specific QA at 390/768/1024/1440 must preserve full mobile photograph, navigation, visible choice controls, category search and stepwise + -> toppings -> cart workflow. No order, Square charge, email or CRM integration is activated. Bump menu CSS/JS version and deploy via GitHub Pages only after passing CI and visual checks.

## 2026-11-13 — Knockout Deli menu hero from Google Drive (not original homepage photo)
- User explicitly requests replacing menu hero with a better photo already in Knockout Deli's Drive folder, distinct from the original site's hero, plus final visual polish in mobile/tablet. Source grounded in Drive: `Knockout Deli - Website Assets / Website Photos - Individual Files / 07-order-online.png` (Drive file ID `1H0-ixYe28vkTH2GYhDvVlf0c18KHDi-V`), red truck backdrop, pastrami sandwich/side, horizontal photo.
- Add this image once to private source repo `demo-source/knockout-deli/landing/assets/knockout-menu-hero-drive-07.png`, copy to published `/demos/knockout-deli/assets/` via builder. Source image is only used as the menu hero, not homepage hero. Maintain no image download UI; self-host static asset with CSS background.
- Compensate for user screenshot of crowded iPhone presentation: stronger left text gradient, sandwich visible on right, compact banner under 222px, concise two CTA visuals, subtle demo disclosure and clean search. Preserve operational menu DOM, 3-step pickup flow, DoorDash real link, toppings/cart, Square future-payment preview and EN/ES.
- Bump CSS cache version, static+Playwright QA for image load at 390/768/1024/1440, side-by-side buttons and existing checkout. Require successful Pages deployment and live check before success claim.
## 2026-11-13 — Knockout Deli visual pickup / DoorDash CTAs and clean search bar
- User mobile screenshot: two order options are already side by side but the DoorDash external-link arrow resembles a UI glitch and the search field appears double-bordered. Preserve the compact menu, 3-step + -> toppings -> cart, EN/ES, and all order restrictions.
- Use DoorDash's recognizable red brand symbol (simple-icons open source SVG path) in a white inset box within the **DoorDash** black button; remove the ↗ from the EN and ES labels. Add a small pickup bag icon within the red **Pickup at the truck** button, with responsive padding, keyboard focus and reduced motion.
- Move `data-direct-copy` from the button/link to its inner text span so `window-order.js` bilingual translation doesn't wipe the SVG or other markup. Maintain the existing DoorDash URL and pickup scroll functionality.
- Remove doubled borders in the legacy search wrapper/input with scoped `menu-redesign.css` rules. No new network, checkout, payments, real orders, photos, or modifications to other demos.
- Source: `scripts/upgrade-knockout-pickup.mjs`, `demo-source/knockout-deli/landing/menu-redesign.css`, QA scripts. Confirm successful build/Playwright and GitHub Pages deployment + public HTML/CSS before marking complete.

## 2026-11-13 — Knockout Deli two independent CTAs + Square before-order concept
- At /demos/knockout-deli/menu.html, pickup is a red button that scrolls to the menu grid and DoorDash is an independent dark external link to the existing merchant store; bilingual via data-direct-copy. Existing header bag, customization, checkout preview and photos remain intact.
- Checkout currently **cannot charge or send orders**. Future flow represented in English/Spanish: secure Square payment must happen BEFORE placing/sending the pickup order. Removed legacy customer-facing Stripe, pay-at-truck and green success-colored note; replaced with a neutral, explicitly demo-only description. There is no activated Square merchant link, authorization, webhook or order system.
- Scoped to isolated Knockout builder/CSS/JS and QA. No hero photo generation per latest user request, no other brand, checkout, CRM, subscriber or catering integration changes. Requires passing CI, Pages and public review.

## 2026-11-13 — Knockout Deli menu-first responsive cleanup
- Route: `/demos/knockout-deli/menu.html` only. User-supplied iPad photo showed a tall food hero plus three repeating instruction blocks and duplicate bag hint hiding the first menu products below the fold.
- Reduce hero height but retain original brand food imagery/headline; hide extra explainer aside, no-PDF/numbered tutorial, duplicate bag hint, and repeated topbar label visually via menu-only CSS while keeping existing handlers and DOM.
- Keep "Our Menu" immediately followed by one compact pickup/DoorDash strip, search, category filters and food cards. English/Spanish pickup copy shortened in `scripts/upgrade-knockout-pickup.mjs`, with explicit demo/no-send disclosure. Existing bag in header, 1.2s fly animation, customization, DoorDash and no-real-order rules remain unchanged.
- Gate: `scripts/qa-knockout-menu-redesign.mjs` and Pages build, then live visual QA at phone, tablet and desktop. No changes to other brands, newsletter, catering, CRM, prices or payments.

## 2026-11-13 — Knockout Deli catering inquiry dialog (preview only)
- `/demos/knockout-deli/#events`: "Ask About Catering" opens a native bilingual EN/ES modal dialog rather than redirecting to Linktree. Fields: name, email, optional phone, event type, date, guests, venue/city, and notes.
- Submit only performs local form validation, displays an explicit preview-only notice and clears inputs. NO request, client CRM write, email, quote, booking, analytics storage or automation. Close via button, Escape, or backdrop; focus returns to triggering button.
- Source is `demo-source/knockout-deli/landing/{home.html,landing.js,landing.css}`, built by the existing Pages flow. The email-club preview, menu, DoorDash and footer official Linktree remain independent.
- Check `scripts/qa-knockout-deli-preview.mjs` and deployed `#events` before marking live.

## 2026-11-13 — Knockout Deli email-club subscription preview (non-operational)
- Within the independent prospect website /demos/knockout-deli/#find the previous "See official updates" Linktree button is replaced with a clearly labeled subscription mockup: email field, explicit opt-in, independently chosen EN/ES email language and topics (locations, events, offers).
- Client-only proof of concept. Submit prevents navigation and form transport, displays a preview-only notice, and clears input. No subscriber data is saved (not even localStorage), no CRM/Admin Panel connection, no welcome emails, no event or discount campaigns, and no automation is activated.
- All other official Linktree and DoorDash links remain independent; menu and catering actions do not change. Do not use a real merchant recipient without merchant onboarding and permission.
- Validate source and built demo with scripts/qa-knockout-deli-preview.mjs and verify production only after successful Pages deployment and browser checks.

## 2026-11-13 — Knockout Deli QR window ordering / editorial motion update
- Public concept `/demos/knockout-deli/` is the same isolated route; the owner may preview proposed QR entry `/demos/knockout-deli/?window=1#window-order`. This is NOT an existing QR installed on the truck.
- The QR landing adds an "Order at Window" browsing mode, priced-menu add buttons, quantity stepper, estimated demo total, a cashier-facing on-device list, and a sticky mobile access button. It does NOT submit an order, reserve stock, generate an order number, connect a POS/kitchen/payment provider, or send a message to staff. The request must be spoken/shown at the window.
- External DoorDash link continues to work separately. Unsupported categories have ASK THE CREW, not invented prices. Featured prices remain demo figures subject to confirmation.
- Added `window-order.js` and `window-order.css` to existing self-hosted website bundle; cinematic depth/hover/press interaction modeled on food-truck QR menu UI and Motion examples, without the Motion library dependency. Reduced motion and mobile layout are considered.
- No Admin Panel is shipped publicly; its benefits are described only verbally in the owner sales pitch. Keep source materials, events, other client demos, and sales data unchanged.
- QA gate `scripts/qa-knockout-deli-preview.mjs` checks new files, safety disclosures, no network writes, QR mode, and asset syntax. Live browser QR/cart iPhone testing remains separate and must not be claimed without proof.

## 2026-11-13 — Knockout Deli prospect-only preview route
- Public unlisted concept route: `/demos/knockout-deli/`. Source ZIP stored at `demo-source/knockout-deli/Knockout-Deli-website-bundle.zip`; GitHub Pages build extracts its `index.html`, `styles.css`, `app.js`, and nine optimized self-hosted WebP assets to `.output/public/demos/knockout-deli/`.
- This is a DESIGN CONCEPT for a prospect, NOT an official restaurant website; do not add a library card or publish it as an approved client without owner instruction. No Admin Panel, auth, ordering checkout or real event submissions. DoorDash link points externally to the business store; event dates and truck location remain unannounced until verified.
- Source asset kit: Google Drive Knockout Deli - Website Assets; 15 Instagram gift photos and eventual event-photo gifts remain separate. No other routes or tenants are modified. Source maintains EN/ES and mobile-first styling.
- The workflow runs `scripts/qa-knockout-deli-preview.mjs` on the extracted route and stops the deployment if assets, required interactions or security invariants fail. Browser QA, real iPhone testing and prospect permission remain separate gates.

## 2026-11-12 — Fuego y Maíz digital restaurant menu demo
- Public Demo Library card: `/demos/` now includes one `data-brand=fuego-y-maiz` card in Food & Drink, linked to the canonical menu. Nine distinct approved menu photographs are self-hosted individually at `/demos/fuego-y-maiz/assets/*.webp` and the standalone menu references those files rather than embedding duplicate base64 assets. The separate private Studio kit can link each photo directly. No Aula release.
- **2026-11-12 delivery fee UX:** Delivery mode provides a sample two-zone selector (nearby $4.99 or extended $7.99), applies the chosen fee once per non-empty cart, displays item subtotal, delivery fee, and estimated total consistently in the cart, sticky mobile cart, and non-mutating review; dine-in adds no delivery fee. Zone choices and amounts are illustrative, no actual address/distance validation. Responsive product/category transitions and cart-count feedback respect reduced motion. Both ES and EN supported. No checkout or kitchen integration.\n- Public standalone static route: `/demos/fuego-y-maiz/` (source `public/demos/fuego-y-maiz/index.html`). This is the Fuego y Maíz independent Mexican restaurant brand, never another tenant's data.
- Header uses the approved text-only burgundy/cream wordmark (no molcajete or decorative icon). Downloadable transparent text-only SVG source: `public/demos/fuego-y-maiz/logo.svg`. Original brand photographs are embedded in the static HTML to keep this route self-contained.
- Spanish/English toggle, dine-in and delivery choices, menu filters, optional extras and quantities, cart, and non-mutating review/confirmation are interactive in-browser. `?mesa=7` prefills table ID. Delivery address is demo-only.
- **No real payments, restaurant tickets, kitchen notification, delivery dispatch, order submission, or customer data persistence.** Copy says preview and no charges. No admin/production backend touched. CTA destinations remain on the same standalone page.

## 2026-11-12 — Mina landing and Dailin Vault library routes
- The Mina React/Vite landing owns `/guias/` (EN) and `/es/guias/` (ES). Pages builds its assets to `/guias/mina-assets/` from `vault-landing/`. About, Price and Projects lead to in-page sections. Project buttons open the corresponding image gallery.
- The existing educational library continues at `/guias/library.html` and `/es/guias/biblioteca.html`. Footer links reach the library. Contact buttons reach its localized `#contacto` form. Existing guide, freebie confirmation/unsubscribe and library-section links on the former routes preserve their query and fragment via redirect.
- The living portrait renders complete images through the supplied Higgsfield proxy. Reduced motion and unavailable WebGL use the static portrait. The existing Dailin video, library functionality, subscribers and inquiry endpoints remain with the library.

## 2026-11-12 — Dailin Vault public inquiry + organized guides + Motion breakout
- Applies to **/guias/** (EN) and **/es/guias/** (ES) only. Coral Dailin wordmark now in matching asset `/guias/assets/dailin-wordmark-clear.svg`, cache-busted. No changes to other brands, logos or checkout.
- Sequence: founder Motion hero → 10 guides → 7 curated resources → 3 photo prompts with how-to → coming soon/subscription (existing opt-in) → 3 public beginner steps → two product education cards → single embedded consultation inquiry. Removed duplicated mid-page sample.
- Inquiry form `#vault-inquiry-form` sends to existing public `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-contact` with source `vault_inquiry` or `vault_inquiry_es`. Public client never exposes Make webhook or Resend credentials. Server saves to `tle_contact_leads`, routes owner notification via existing Make scenario `6414728` and receipt-only acknowledgment via new Resend module 20 (type `vault_inquiry_received`). No newsletter opt-in by default, no appointment booked. Supabase Edge Function `tle-contact` deployed version 26; no existing sources altered. **Do not test live using real customer data or synthetic fake leads**. Mock POST in browser tests; verify non-mutating function availability separately.
- Original founder MP4 and poster unchanged. Decorative peach/pink card sits lower than portrait; `object-fit:contain` + soft mask reveal full head outside card. `vault-motion-loop.js` fades video into poster near loop seam to hide recording cut, honors reduced-motion. **Does not mean source frames truly seamless or MP4 has alpha transparency**; a new properly transparent alpha export would be needed for perfection.
- Browser tests assert 390px iPhone image object-fit, pop-out layer, guide-first resource order, exact mocked payload and receipt (no emails sent), 10/7/3 content counts, single locale control, real CTA, no overflow.

## 2026-11-12 — Dailin Vault unified editorial visual refresh
- Routes remain `/guias/` (EN) and `/es/guias/` (ES); same 10 guides, 7 resource cards, email subscription, language switch, deep links and CTA destinations. The approved Motion hero MP4, poster, aspect ratio, animation and responsive placement are unchanged.
- **One full-page canvas:** a single solid warm ivory background `#FAF6ED` painted by the document. The last-loaded `public/guias/vault-unified-editorial.css` removes previous blue-grid wallpapers and alternating section fills, including legacy `!important` blue-grid rules. Old asset remains in repository, but is overridden at render time.
- **Typography:** openly served Archivo Black (display), DM Sans (body and buttons), Space Mono (labels), Caveat (script accents), referencing the visual style of MM Rachel/Stara/Monument without embedding unlicensed commercial fonts. Scarlet coral `#ED644B`, pink `#F7A6BB`, peach `#FCE2CF`, dark `#211C1B`. Colors appear only within typographic accents and cards/buttons, not full page section backdrops.
- QA: `scripts/qa-guides-atelier.cjs` now checks computed ivory background, transparent backgrounds and no images for every section at iPhone/tablet/desktop, same Motion source/corner treatment, source links and language behavior. Full `src` guides JS, checkout, demo, CRM untouched.

## 2026-11-12 — Public Dailin Vault Guides hero
- Guides routes stay `/guias/` (EN) and `/es/guias/` (ES); their public name changes to **Dailin Vault**. Header **Vault** still links to `#recursos`.
- New main CTA: **Aprende tú también** / **Learn with me** links to `#guias`; secondary **Explora Vault** / **Explore Vault** links to `#recursos`. Topic links use established `#guias`, `#como`, `#prompts-fotos`, `#recursos` anchors.
- Motion source and poster, autoplay loop, and reduced-motion fallback remain unchanged. `public/guias/vault-hero.css` removes only the photo frame/backplate and feathers the edges of the existing opaque moving footage. It cannot create true alpha in the source MP4.
- Approved blue blurred grid `public/guias/blue-grid.css` remains loaded before the Vault hero styles. No other pages, customer assets, payments or automations changed.
- Browser QA checks headline clearance, the Motion source, two CTA destinations, a single language control, no frame and no horizontal overflow.

## 2026-11-12 — Editorial reference refinement, with untouched Motion hero
- **Requested reference:** editorial scrolling/resource indexing from public Figma design guidance and Behance projects; implementation is original and uses The Launch Era light-blue soft-blurry grid, ivory, navy and yellow.
- **Strictly unchanged:** `<section class="hero wrap" id="inicio">...` HTML, animated poster/video source, timing/autoplay/loop, `editorial.js` animation behavior, and pre-existing hero CSS. The new `atelier.css` stylesheet only styles navigation and content **outside** the hero.
- **Improved below hero:** free guides' sticky numbered editorial index, ragged and variable-size freebie tiles, natural paper/soft-grid background, editorial photo prompt cards, updated how-to timeline, subscription form styling, more legible headings and generous section spacing.
- **Language:** only the EN/ES topbar group remains. Opening any guide adds its id to the topbar language destinations, and closing clears it. The extra 'Read in English / Leer en español' link inside dialogs is removed. Header is usable above the dialog backdrop. No new locale controls in other components.
- **Tests:** `scripts/qa-guides-atelier.cjs` at 360/390/768/1024/1440 for EN/ES, lang navigation within open guide, hero asset preservation, content count/layout, no overflow, plus existing library/DOM/scroll/resources/site-guard checks. Physical iPhone Safari not verified by Chromium.
- **Release:** isolated PR branch `feat/guias-editorial-behance-figma-20261112`; merge and Pages deploy only after checks succeed.

## 2026-11-12 — AI Guides: curated freebies, photo prompts and separate double-opt-in
- **Public routes:** `/guias/` (EN) and `/es/guias/` (ES) remain the sole owners of the new educational resource sections; navigation now adds `#recursos`, `#prompts-fotos`, `#proximamente`, `#suscripcion`. Existing ten guide IDs and slide/modal mechanics are unchanged.
- **Content:** eight editorial resource cards (current gated Matcha composition guide, two original public photo-prompt starters, five future-preview packs), three original copyable photo prompts; future assets are never linked before their canonical release is enabled. Current reference for Matcha access is `https://podcast.thelaunchera.com/content-lab/prompts/`; no private Google Drive URLs publicly exposed.
- **Ownership and boundaries:** `public/guias/resources.js` and `public/guias/resources.css` own the new section only. They are not a second Content Lab or private Studio. No tenant, purchase, cleaning-client, CRM, Stripe, checkout or other public-page code modified.
- **Subscriber API:** isolated Supabase project resources on existing `bowacxhmjvrqixtwaikv`: tables `public.tle_guides_subscribers` and `public.tle_guides_release_alerts` have RLS and no public table grants, and Edge Function `tle-guides-subscribe` is called at `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-guides-subscribe`. Browser POST actions: subscribe, confirm, unsubscribe. Each signup requires explicit consent and email verification; emails have scoped new-freebie preferences, and an unsubscribe link.
- **Release notifications:** backend `notify` action is service-role protected, idempotent per release and subscriber, and must be triggered by an authorized release operation. No automatic scheduler, no contact import or general newsletter cross-enrollment. Do not claim auto-send until an approved trigger and provider-acceptance tests are verified. Existing Resend plan's three segment limit prohibited creating a new segment; using an isolated database table avoids mixing subscribers.
- **QA:** `scripts/qa-guides-resources.cjs` mocks network while testing both languages, original guides, content filtering, photo-copy UI, opt-in and confirmation interactions at 360/390/820/1440. Existing browser, DOM and static route checks still apply. Live production CORS/invalid-post check and explicit safe email-provider test remain required before declaring delivery fully verified.

## 2026-11-12 — Owner-approved animated avatar on Guides only
- **Authorization boundary:** Dailin approved this avatar only for the public bilingual Guides routes, `/guias/` and `/es/guias/`. Do not reuse it on the main landing, portfolio, Content Lab, Studio, demos or any other page without separate approval.
- **Media:** self-hosted `/guias/assets/dailin-avatar-hero-loop.mp4` is an 8-second, muted forward/reverse loop created from the approved Google Flow clip; `dailin-avatar-hero-poster.webp` is the first-frame fallback. Reduced-motion visitors receive the static poster.
- **Scope:** hero media presentation only. Existing Dailin wordmark, guide content, dialogs, search, language switch, products and consultation actions remain unchanged.

## 2026-11-12 — Transparent Dailin personal logo / guides replacement
- **User request:** make the approved Dailin. wordmark transparent and replace it in the website.
- **Public scope:** bilingual `/guias/` and `/es/guias/` only. The header sources `/guias/assets/dailin-wordmark-clear.svg`, a scalable dark navy and warm-yellow original wordmark with a transparent outer canvas. Brand attribution remains accessible live text below the image.
- **Other assets:** no other pages or logo masters edited. The prior low-resolution PNG remains in repo for compatibility but is no longer the active header asset.
- **QA:** two locales, 360/390/820/1440 mobile/desktop browser checks, SVG decoded natural dimensions, no overlap, and static links; verify Pages deploy and both live routes. User preview image is a separate transparent PNG concept.

## 2026-11-12 — Approved "Dailin." brand mark installed in free guides top bar
- **Owner-approved source:** previously generated "Dailin." personal wordmark: dark navy heavy letters on a light-yellow capsule; studio mark remains visibly subordinate: "BY THE LAUNCH ERA". Compact transparent PNG preserves source art; tagline renders as accessible live text.
- **Public pages:** only `public/guias/index.html` (EN, `/guias/`) and `public/es/guias/index.html` (ES, `/es/guias/`) reference `/guias/assets/dailin-wordmark.png`; localized header links still return to `/` and `/es/`.
- **CSS:** `public/guias/editorial.css` scopes desktop and iPhone sizing to `.brand-personal`; no changes to the global TLE brand logo, demo branding, nav destinations or checkout.
- **Validation:** `scripts/qa-guides-library.mjs` verifies actual 230×66 PNG, image reference/brand attribution, plus `scripts/qa-guides-library-browser.cjs` checks it loads, fits at 360/390/820/1440, does not overlap navigation and preserves existing functionality.
- **Release:** isolated PR and existing GitHub Pages deploy; final live routes and image need direct verification after Pages succeeds. No Google Flow animation in the header yet.

## 2026-11-12 — Editorial scroll redesign for public free guides library (TLE original)
- **Scope:** standalone public `/guias/` EN and `/es/guias/` ES owned by `public/guias/` and `public/es/guias/`. The existing guide IDs, search/filter, read dialog, copy buttons, sample prompt and localized external product/contact links remain unchanged. Founder portrait remains the verified asset already used by public `/portfolio/`.
- **New visual assets:** `public/guias/editorial.css` and `public/guias/editorial.js` are additional static assets loaded by both guide pages; scroll progress and in-view reveal are decorative progressive enhancements, responsive and reduced-motion aware, with no analytics or external effects.
- **Scroll behavior:** fixed translucent header; lightweight scroll progress; mobile-first portrait and hero; CSS-only scrolling keyword tape (stops when reduced motion is requested); sticky editorial index and step timeline on desktop; both degrade to natural mobile stacking. No new route, form submit, CRM, auth, booking, checkout, tenant, backend or email behavior.
- **QA:** `scripts/qa-guides-editorial-scroll.cjs` exercises both locales across 360/390/768/820/1024/1440 widths, natural and reduced motion, scroll progress, fixed header, illustration, visible searchable guides and no horizontal overflow. The existing guide browser/DOM and site route checks must also stay green.
- **Release:** branch `feat/guias-editorial-scroll-experience-20261112`; merge only with successful QA and post-merge GitHub Pages deploy. Official links remain `https://thelaunchera.com/guias/` and `https://thelaunchera.com/es/guias/`; verify source assets on the deployed host.

## 2026-11-12 — Founder-led free guides library
- **Pages:** `public/guias/index.html` → `/guias/` (English), `public/es/guias/index.html` → `/es/guias/` (Spanish). The header links to the catalog, products and OFF BRIEF workflow in the same page. Both pages use the owner-approved local Flow avatar loop and static poster fallback.
- **Guide links:** Use `?guide=<id>` for a direct link. Previously shared IDs are preserved. The dialog links to the equivalent guide in the other locale. Guide and sample prompt copy use the browser clipboard with manual text selection as fallback.
- **Products:** Link to the existing localized Content Lab and First Website with AI public landing pages on `podcast.thelaunchera.com`. No purchase, sign-up, lead capture or message is initiated by this library.
- **Verification:** Run the library's static and Playwright checks in the existing PR workflow. Production Pages and physical Safari remain pending until release.

## 2026-11-12 — The Launch Era free AI guides library (branch review, bilingual)
- **Owner:** public The Launch Era education library, not Content Lab, private Studio, client dashboards, CRM or client data.
- **Sources:** `public/guias/index.html` (English) → `/guias/`; `public/es/guias/index.html` (Spanish) → `/es/guias/`; shared `public/guias/styles.css` and `public/guias/app.js`.
- **Behavior:** eight original bilingual guides, local search/category filters, accessible reader, clipboard prompts; no authentication, tracking, leads, backend submission, purchases, emails or automations executed.
- **Navigation:** both pages switch languages through the alternate root; site return points to `/` or `/es/`; consultation CTA opens `mailto:hello@thelaunchera.com` with localized prefilled subject. This link does NOT send or schedule anything.
- **Publishing:** branch `feat/tle-free-ai-guides-library-20261112` targets `main` via review PR. GitHub Pages deploy remains `main` only. The official /guias URLs are not live until merge + successful deploy + live checks.
- **Assets and consent:** reuse official favicon; the owner-supplied and approved Google Flow avatar clip is self-hosted in the Guides hero with a static poster and reduced-motion fallback; no third-party likeness is published.
- **QA:** `node scripts/qa-guides-library.mjs` and `node scripts/qa-route-integrity.mjs --static`; check bilingual navigation, search/filter, modal keyboard and copy on mobile/browser and validate deployed Pages before reporting complete.

## 2026-11-12 — Consultation-first contact on official website (EN/ES)
- **Owner request:** Ask prospective website customers to contact The Launch Era for a consultation before purchasing either website package.
- **Public sources / routes:** `public/website-for-your-business/index.html` → `/website-for-your-business/` and copied `/`; `public/es/website-for-your-business/index.html` → `/es/website-for-your-business/` and copied `/es/`. FAQ anchor remains `#preguntas` and checkout anchors remain unchanged.
- **Consultation CTA:** Visible in pricing note before the two offers and in FAQ item 4; only opens the visitor's email client with the verified business recipient `hello@thelaunchera.com` and localized subject, no automatic submission or promised scheduled appointment. Existing website checkout routes `/website-checkout/?offer=website-basic&lang=en|es` and `/website-checkout/?offer=website-plus&lang=en|es` remain accessible, with no billing change.
- **Validation:** `scripts/qa-offer-editorial-motion.mjs` checks two consultation mailto links and bilingual text. Run route QA/PR checks, Pages deployment and live `#preguntas` plus pricing copy on all four routes.

## 2026-11-12 — Manus original portfolio, branch-only migration
- **Route:** `/portfolio/` on the official host, whose GitHub Pages build serves `public/portfolio/index.html` and its local files when changes are eventually merged and deployed. This branch is NOT live.
- **Change owner:** `feat/manus-portfolio-migration` in `thelaunchera/the-launch-era-new-website-`; original published Manus HTML, CSS, JS, 6 WebP photographs, favicon and 4 WOFF2 fonts are now self-hosted under `public/portfolio/` without the Manus preview runtime. No root homepage, customer tenant, booking, auth, backend, checkout or billing changes.
- **Navigation:** in-page `#top`, `#projects`, `#about`, `#contact`; external CTAs lead to existing The Launch Era services/demos, public GitHub repositories and podcast pages. There are no portfolio form submissions, email sends or bookings.
- **Verification:** `node scripts/qa-manus-portfolio-migration.mjs` (isolated PR gate); preview-only browser tests at 360/390/820/1440 CSS widths, menu, case study and image loading. Production Pages and physical iOS Safari remain unverified until owner approval and a separate deployment.

## 2026-11-12 — Public homepage canonical and search identity
- **Actual Pages root:** Build step in `.github/workflows/pages.yml` copies `/website-for-your-business/index.html` to `/index.html` and Spanish equivalent to `/es/index.html`.
- **SEO build postprocess:** `scripts/prepare-homepage-seo.mjs` changes only the copied root files: canonical URL `https://thelaunchera.com/` or `https://thelaunchera.com/es`, reciprocal hreflang, official The Launch Era site name/structured data and small-business-focused titles. Direct website-offer pages retain their self-canonical product URLs.
- **Navigation and tenant boundary:** no live CTA, checkout, client/booking route, email, login or private resource changes. Source-only TanStack homepage files are not the final Pages homepage.
- **Verification:** script `--check`, Pages release, inspect deployed root HTML head and Search Console after indexing. Google result copy is not controlled directly.


## 2026-11-12 — Branded confirmation receipts in the public demo gallery
- The guided checkout script shows a localized, expandable sample receipt for Golden Grid, Havana 19, WOK SOCIAL, Seasonal Brew, YUMMM, Jaramillo Boutique, and the existing Casa Brownie and CRUMB checkout bridges.
- Native purchase receipts stay in their original cart/dialog on Freska, Sneekiefs, Casa Brownie, CRUMB, La Vie in Pink, Lavanda and VELMORA. The shared confirmation CSS and pinned Motion Mini package are served from the main site's static assets.
- The Nail Room Pages appointment preview opens in the existing demo at `/nail-room/`. Edit appointment closes the receipt and returns focus to the selected time without clearing the date, treatment, or form. Existing preview exits stay within their demos.
- AFTR ticket/guest/VIP, Ivory & Bloom inquiry, Marea consultation, Experience Cleaning handoff, SOLUNA's waitlist and the YUMMM builder preview have matching confirmation presentation. These experiences remain browser-only examples.

## 2026-11-11 — Christmas Game ES/EN bilingual upgrade
- **Source of truth:** `public/games/navidad/index.html` in `thelaunchera/the-launch-era-new-website-`. Official route: `https://thelaunchera.com/games/navidad/` after an actual successful `main` Pages build; independent already-deployed fallback: `https://el-gran-juego-de-navidad-the-launch-era-z1kkj0.v2.appdeploy.ai/` reads the latest HTML from GitHub `main` and renders it as a browser page.
- **Feature:** client-only toggle ES/EN accessible on setup overlay and header. LocalStorage preference `tle-xmas-game-locale` separate from existing saved game key `tle-xmas-board-v2`. Translates instructions, setup controls, board landmarks, rolling/turn labels, surprises, quiz questions and answers, outcome messages and accessible names without resetting the game.
- **Scope:** existing dice, 1–4 players, saved and resumed local turns, random special squares, questions, extra/missed turns, win animations and image remain. No auth, backend, email, payments, booking, shared client data or changes to other demos.
- **QA:** `node scripts/qa-christmas-game-bilingual.mjs` checks 1–4 player selection, ES/EN switching, roll/turns, saved game, English quiz and win; `.github/workflows/qa-christmas-game-bilingual.yml` runs it on PR. Verify production response (HTTP and actually playable), GH Pages run, and iPhone Safari before claiming release.

## 2026-11-11 — Christmas game player-count controls (mobile)
- Official page source remains `public/games/navidad/index.html`; expected public URL is `https://thelaunchera.com/games/navidad/` after the `main` GitHub Pages workflow successfully deploys. Do not redirect to third-party HTML preview wrappers.
- Local-only 1–4 person selector now uses direct button listeners and live selection feedback. The dice, saved game, special squares and victory route remain unchanged; no network endpoints, external links, data collection, checkout or client tenants.
- Production readiness requires a green Pages run and a live Safari interaction check. A GitHub branch/PR alone is not a published URL.

## 2026-11-11 — El Gran Juego de Navidad (branch-only preview)
- **Ownership:** The Launch Era original Christmas board game, no client/tenant, booking, CRM, checkout, emails, analytics or database access.
- **Source:** `public/games/navidad/index.html` on independent branch `navidad-game-2026`. Standalone self-contained HTML/CSS/JavaScript including its board graphic; all gameplay is local to the browser and its own localStorage key `tle-xmas-board-v2`.
- **Branch preview/share:** `https://htmlpreview.github.io/?https://github.com/thelaunchera/the-launch-era-new-website-/blob/navidad-game-2026/public/games/navidad/index.html`.
- **Alternative proxy preview:** `https://raw.githack.com/thelaunchera/the-launch-era-new-website-/navidad-game-2026/public/games/navidad/index.html` (displays third-party confirmation the first time).
- **Production boundary:** Not on `main` and NOT deployed at `https://thelaunchera.com/games/navidad/`; the GitHub Pages release workflow only deploys `main`. Do not claim the production route exists unless main is separately approved, QA'd, deployed and checked.
- **QA:** Browser source/runtime test on local file passed playable turns, surprise/quiz paths and victory; external HTML Preview rendered title, board, setup and controls. Physical iPhone Safari and production GitHub Pages deployment not claimed.

## 2026-11-11 — WOK SOCIAL header bag remains reachable and flies slower
- **Cross-repository demo:** canonical URL `https://thelaunchera.github.io/demo-booking-landing-/wok-social/`; brand HTML/CSS in `thelaunchera/demo-booking-landing-/demos/wok-social/`. This main repo owns the shared `/assets/tle-demo-order-journey-20261108.js` and `tle-demo-cart-flight-20261110.js` served through `https://thelaunchera.com/`.
- **Request:** WOK add-to-bag appears too fast; the header scrolls out of view before the visitor can open the bag.
- **Design:** WOK's external script tag opts into `data-tle-cart-flight-ms="2400"` and uses the existing per-brand duration override in the shared flight helper. Shared guided-order state/counter is immediate when opted in; other demos keep the default speed. The secondary WOK stylesheet makes the red header sticky with a yellow bag and fixes the mobile dropdown below it.
- **Scope:** no destination changes, no additional cart, no checkout/payment, no booking, no email or product changes. Regression checks cover mobile and desktop scrolled header, menu, bag open/close and reduced motion.
- **Release verification:** merge and deploy both source repos; confirm Pages runs and browser interactions before claiming live correction. Physical iPhone Safari not claimed without a device test.

## 2026-11-11 — Sneekiefs sizes and slower brand-only bag flight
- **Route unchanged:** /demos/sneekiefs/ under public/demos/sneekiefs/. Header bag #bagOpen keeps the native session-only cart, price/size options and no-charge preview.
- **Owner visual report:** sizes 12 and neighboring 7 look concatenated on the product grid; compact flex rows exceed card width and touch adjacent product controls. Use a three-column, two-row size grid at <=1150px with 8px gaps, 44px tall targets and no accidental overflow. Original six sizes 7–12 stay unchanged.
- **Motion:** Sneekiefs alone specifies a 2400ms flyDot with a gentler easing; the common helper now permits per-brand duration up to 3200ms while its default 1220ms remains unchanged for other demos. Badge count updates immediately; animation is decorative, respects reduced motion and does not auto-open the bag.
- **QA gate:** Chromium/WebKit width 390/820/1440 size separation, animation still visible after 1400ms and cleaned up after landing, bag count and opening, no JS errors; verify GitHub Pages and real iPhone before final publication claims.

## 2026-11-11 — Demo bags in header, larger/slower add-to-bag flight (PR validation pending)
- **No route or checkout destination changes.** Shared browser-only bag in `public/assets/tle-demo-order-journey-20261108.js` is now mounted inside the brand header actions instead of as a bottom-right floating “Order online · DEMO” pill; display label is Bag/Bolsa with icon and count. The `golden-grid` and `havana-19` existing `/demos/.../` routes use this visible top-bar bag.
- **Native bag owners preserved:** Freska, Sneekiefs, La Vie in Pink, Lavanda, Casa Brownie, and CRUMB already display their own header bag buttons. Hidden shared guided-order bridge in Casa Brownie/CRUMB remains active without showing a second bag; its no-payment demo checkout is untouched.
- **Motion:** `public/assets/tle-demo-cart-flight-20261110.js` now uses approximately 1220ms and a 26px flight dot instead of 720ms/12px, with a longer large-image flight and pulse, a reduced-motion immediate fallback, and unchanged local cart ownership. Freska refreshes actual bag lines when opening the drawer mid-flight.
- **Entry points:** eight existing store demos refresh asset cache keys. No inventory, data, payment, email, customer records, photography, menu, booking, or route changes.
- **Verification gate:** cart/checkout JS syntax, static route QA, Chromium/WebKit at 390 and 1440px, normal/reduced motion, one top-bar bag, no body float, accessible open/close, existing native cart receipts, Pages deployment and real Safari review. Do not claim live publication until evidenced.

## 2026-11-10 — Hero clarity review from owner video
- Existing catalog audited dynamically across the primary website and secondary Pages repository, including Jaramillo's existing source branch. No demo count is encoded in the new responsive check.
- Nine hero treatments clarify the actual offering, improve small copy and primary-action legibility, and demote competing secondary actions: FRESKA, Sneekiefs, La Vie in Pink, Lavanda, AFTR, WOK SOCIAL, Seasonal Brew, VELMORA and Nail Room. Original headlines and approved media remain. English/Spanish dictionaries are updated wherever the native demo provides them.
- Source corrections include FRESKA pink-on-blue headline and white-on-pink button contrast, Sneekiefs small white copy on blue, and 48px primary actions. No photos, logos, prices, carts, forms, auth, real customer records or classroom publication are changed.
- All existing routes and CTA destinations are retained. New QA measures every currently cataloged hero at 360/390/820/1024/1440 in Chromium and WebKit, records screenshots, verifies decoded photographs and native CTA destinations.
- Local route, recovery, tenant guards and decorative-symbol checks are recorded separately from GitHub browser checks. Local browser launch is unavailable (socket operation denied; browser download incomplete); no local/physical iPhone pass is claimed. GitHub QA, Pages and final live verification remain pending until evidence is recorded.

## 2026-11-10 — Casa Brownie: one six-flavor menu and consistent sample prices
- **Route unchanged:** `/demos/casa-brownie/` under `public/demos/casa-brownie/index.html`; existing `#brownies` is the only product-menu section and remains the navigation/CTA destination.
- **Cause and fix:** The shared `public/assets/tle-demo-original-prices-20261108.js` was injecting a separate three-card “Explore the menu” before the native six-flavor gallery. Casa Brownie now registers the shared price data for the guided order but skips the duplicate section. Other demo brands retain their existing injection behavior.
- **Display and totals:** Six original photo cards show sample prices: Clásico $6.00; Chocolate con nuez $6.30 (formerly $7.00); Dulce de leche $7.50; Frambuesa $7.00; Oreo $7.00; Edición especial $8.00. The final three are illustrative demo prices added for the previously unpriced examples. `main.js` sample-cart pricing and the shared educational order catalog use those same six amounts.
- **Unchanged:** Product images, six flavor click targets, bilingual switch, sample-cart confirmation, external shopping/payment prohibition, global menus for other demos, and navigation remain intact. Asset cache keys bumped for the updated Casa Brownie files.
- **Verification gate:** Static source consistency and native browser/deployment checks; the deployed page must contain exactly one `#brownies` six-card menu and no `.tle-demo-price-collection`, at 375px and desktop, with sample totals and EN/ES toggles working.

## 2026-11-10 — Retail demo wishlists (release verification pending)

- **Routes unchanged:** Existing `/demos/lavender-edit/` and `/demos/sneekiefs/` only. No wishlist on café menus, bookings, services, cleaning, or marketing demos.
- **UI:** Product hearts add/remove a session-only wishlist. A brand-themed responsive grid beneath the collection shows a live heading count and accessible remove and move-to-bag actions. Removal shrinks the card, then neighboring cards animate into the closed grid gap; reduced-motion users get immediate removal.
- **Cart ownership:** Lavanda wishlist calls its existing native demo basket without opening the drawer. Sneekiefs uses its native size-aware `addToBag` and rejects move with no size. Both update original bag counters and preserve their existing no-charge simulated receipts, prices and photos.
- **Assets:** `public/assets/tle-demo-wishlist-20261110.js` and `.css`; included only on those two brand HTML entrypoints. All data stays in this browser session. No checkout, email, stock, payment or backend requests.
- **Verification gate:** `scripts/qa-demo-wishlist-20261110.mjs` (Chromium/WebKit at 390/1440px) and associated PR workflow. Merge and Pages/live iPhone verification are separate checks; do not claim published before confirmed.

## 2026-11-10 — Original demo carts: explicit no-charge order confirmations (proposed)

- **Existing routes only:** `/demos/freska/`, `/demos/sneekiefs/`, `/demos/casa-brownie/` and `/demos/crumb/`. No new routes, inventory, email or checkout services.
- **Freska:** its original bag bottom sheet now remains open after simulated completion and shows itemized lines, quantity, total and a no-charge bilingual receipt; the session-only cart counter resets. Previous transient toast alone was insufficient.
- **Sneekiefs:** existing select-size → bag → review sequence now has an explicit complete-demo-order action and a bilingual, itemized sample receipt. Product images, size choices and current prices remain unchanged.
- **Casa Brownie:** the native flavor bag can now complete to a sample receipt for the full selection; the existing separate three-step interactive brownie builder is preserved.
- **CRUMB:** the native gift-box preview can now complete to a sample receipt; existing cookie/quantity/packaging interactions remain in place.
- **Already covered:** La Vie in Pink and Lavanda have their own native simulated confirmation. The shared guided order demo script covers Casa Brownie, CRUMB, Golden Grid and Havana 19; do not duplicate or replace it.
- **Safety:** all completion remains local in the user's current tab; no order, personal data, email, payment, stock reservation or server write. Mobile bottom sheet styles for Freska, Sneekiefs, La Vie in Pink and Lavanda remain brand-scoped.
- **Release gate:** new Chromium/WebKit real-browser QA in `scripts/qa-demo-order-confirmations-20261110.mjs` and PR workflow. Until CI and Pages deployment plus live Safari checks succeed, describe as proposed, not published.

## 2026-11-09 — Website miniature drops beneath founder gravity
- **Route:** Existing public `/portfolio/`, after `#brand-gravity` and before the footer; no new route or client page.
- **New interactive section:** `#website-drops` (`#tleDemoDropGrid`) renders nine small, distinct browser-window images, with each brand name on a matching colored pill below. Images fall with a bounce as they enter view. The same approved `projects` array drives image URL, title and `openProject()` action, avoiding duplicated or invented demo destinations.
- **Playable brand pills:** The gravity pile retains drag/throw on touch and mouse; a short tap or Enter/Space now opens that brand's existing accessible full website preview dialog. `data-project` identifies each destination. Reduced motion uses static thumbnails and conventional click handling.
- **Project coverage:** The original eight gallery demos plus Havana 19 are exposed in both the mini-gallery and the large gallery; the blue gravity area includes Experience Cleaning to match all nine. Matching destination routes are the existing `/demos/.../` and `/experience-cleaning/`.
- **Unchanged:** Founder video/poster, public selling CTAs, checkouts, owner Command Center, demo code and bookings remain untouched. No new tracking, login, payments or backend.
- **QA:** Chromium local fixture (excluding embedded video bytes) passed mini/pill navigation and no JS errors or horizontal overflow at 320/390/1440px; reduced motion checked at 390px. GitHub deployment and real iPhone Safari remain separate verification stages.

## 2026-11-09 — Founder portfolio hero browser drops and brand-tag gravity footer
- **Scope:** Public `/portfolio/` only; `public/portfolio/index.html` is self-contained (inline founder video, poster, gravity CSS and JavaScript). Main website, /demos/, client pages, payments, intake and Command Centers are unchanged.
- **Hero:** Existing cinematic founder hero remains untouched; original two screenshots (La Vie in Pink, SOVA) plus verified Golden Grid poster are grouped in a cloud. Three browser windows drop with staggered scroll progress and bounce. On mobile the cloud is in a separate strip below the founder video, so her portrait and CTAs remain visible.
- **Footer:** Eight real demo brand labels fall with bounded gravity/collisions, can be dragged/thrown by mouse/touch or nudged with keyboard, and reset with “Drop them again”. This is an interactive decorative tag playground, not a fake product checkout or a link.
- **Safety:** `prefers-reduced-motion` leaves static wrapped pills, no physics or scroll drops; stage touch input is isolated to tags so page scroll remains available elsewhere; hero cards remain decorative and gallery demos keep their existing actions.
- **QA:** Targeted Chromium physics harness at 1440, 390 and 320 CSS pixels: no JS errors or horizontal overflow; tag stage bounds, drag/toss/restart verified. Production deployment and real-device Safari remain separate release checks.

## 2026-11-09 — Immersive TLE founder portfolio (isolated public route)
- **Route:** `/portfolio/`; static entry `public/portfolio/index.html` in the active website repository. No modification of root or legacy website, client demos, Command Center, authentication, billing, contact intake or checkout routes.
- **Hero media:** User-supplied 7.93-second cinematic founder MP4 optimized and embedded as base64 within the static HTML, with the actual video's first-frame JPEG embedded for no-flash poster continuity. Video muted, playsinline, loops; respects reduced motion and browser visibility.
- **Presentation:** Ivory `#FAF8F3`, yellow `#F2D85B`, black `#191919`, soft blue; Prompt and DM Sans/Futura fallback. Motion JS via pinned CDN enhances scroll-linked floating elements and reveal transitions; native keyboard/filter/dialog controls remain functional without CDN.
- **Verified repository sources:** Original project imagery and canonical demo source paths for La Vie in Pink, Sneekiefs, Golden Grid, SOVA, Lavanda Boutique, Freska, Casa Brownie and Experience Cleaning. Gallery CTAs point to existing demo routes; preview is iframe with external open fallback. Actual live remote iframe/media availability still requires browser verification.
- **Navigation:** Work, Services, About, and client-facing CTA to existing `/website-for-your-business/`. All portfolio assets and video are self-contained, and no customer data or integrations were added.
- **Release checks:** CI route safety guard passed for commit `b6465869c509235e4f95f5894d52a20e0d6663dc`; Pages deployment and real iPhone/tablet, embedded preview and production URL checks separately required. Do not call the live page verified until those checks pass.

## 2026-11-09 — Sneekiefs website campaign uses original Drive photos and approved color reference
- **Canonical route:** `/demos/sneekiefs/` in the official repo `public/demos/sneekiefs/`. Previous `/demos/offcourt/` route is a lightweight noindex redirect to the canonical site; there is only **one actual product storefront**, not two demos.
- **Original source found:** Google Drive `The Launch Era — Demo Photos / Sneekiefs — Website Campaign` (folder ID `16UZbyKYJKMkOQXWozE2mUsXp2d4FFdOy`); optimized WebP folder ID `1DaAA7c4cWj2-P037BtckoZwd-EXVfkXf`. Eight exact optimized originals are checked into the canonical demo's `assets/` folder and linked locally, not served from private Google Drive links.
- **Owner-selected palette:** Canyon Sky Blue `#168DD2` + Sandstone Orange `#D65A24`, matching provided Instagram screenshot; ivory and midnight neutrals support it.
- **Page:** branded Sneekiefs signature hero using existing editorial poster; three distinct sample shoe listings from the original campaign, size selector, category filtering, bilingual EN/ES text, bag with quantity/remove, and order preview (demonstration only). Additional brand photos in model story and street-style editorial grid. No payments, personal data entry, real inventory, shipping, email or backend calls.
- **Boundaries:** original Drive photos untouched; no new duplicate brand folder; shared demo gallery visibility remains owner-curated, class kits remain private; no customer records, checkout or other demo changes.
- **QA:** exact GitHub asset paths, source syntax and responsive checks on branch `feat/sneekiefs-drive-assets-blue-orange-20261109`; CI, GitHub Pages and iPhone/tablet visual and interaction checks required separately before full completion claims.

## 2026-11-09 — Lavanda Boutique interactive demo bag (no new route)
- **Public route:** `/demos/lavender-edit/` remains unchanged, with the 15 approved photographs, original boutique editorial sections and `#film` muted lower-page video.
- **Shop navigation:** the existing header now links to `#tle-demo-sample-prices`. The existing shared three-item sample-price catalog remains the *single* source for product names and totals. The header **Bag / Bolsa** opens `#lb-cart-drawer` in the same page.
- **Demo actions:** Add to bag -> adjust quantity/remove -> review -> complete DEMO purchase -> educational confirmation. English/Spanish labels, keyboard close/return focus, and responsive panel are confined to `boutique-shop-20261109.js/.css` in the Lavanda demo. No card, address, contact data, delivery, receipt, backend, network order call, actual inventory or checkout processing. Cart exists in page memory only.
- **Boundary:** shared price script for other demos, customer/owner Command Centers, real Stripe/Make payments, site routing, legal links and other demos are unchanged. Demo footer explicitly discloses that this is not a real order.
- **QA:** source JS parse and route guard confirmed; Pages build and live button/image/video/iPhone QA tracked independently. Do not claim provider-backed purchase or payment.

## 2026-11-09 — Cleaning hero media reused in all three demo cover locations (no route changes)

- **Canonical demo:** `/experience-cleaning/` retains its own approved animated hero (`/experience-cleaning/media/cleaning-hero-20261108.mp4` and matching `cleaning-hero-poster-20261108.jpg`).
- **Website demo library:** `/demos/` `data-brand="experience-cleaning"` now uses the original motion as its thumbnail; the previous `/assets/cleaning-demo/hero-cleaner-original.jpg` remains the fallback.
- **Website offer:** `/website-for-your-business/` and `/es/website-for-your-business/` keep their existing `data-demo="experience-cleaning"` links/visibility gating, with video injected by the shared `tle-offer-gallery-hero-media-20261108.js` and portrait-safe styles.
- **Private Studio:** `thelaunchera/todavia-estoy-a-tiempo` `estudio-control/src/FinishedDemos.tsx` reuses the same public video and poster URLs for the `experience-cleaning` cover. No media duplication or separate client site.
- **Visiblity:** no explicit `experience-cleaning` hidden override exists in `tle_website_demo_visibility`; both public galleries remain subject to the owner-controlled Studio selector and fail-closed read access.
- **Release gate:** QA regression + website and Studio Pages workflows + real phone/tablet checks; no booking, mail, payment or login routes changed.

## 2026-11-09 — Existing owner Command Center links website deliveries without another dashboard

- **Canonical owner workspace:** `/command-center/` (authenticated owner only). The existing `Pedidos y websites` focus card scrolls to the SAME `ownerPagesHub` and `ownerOrderControl` purchase overview; no new workspace, customer table, or owner dashboard was created.
- **One new owner-only shortcut:** `#ownerWebsiteDeliveryShortcut` links to the EXISTING `/website-delivery-admin/` route for the $15/$25 website products. The website purchases are explicitly NOT represented as synced into the legacy Booking purchase list.
- **Return:** the existing website delivery page links back to `/command-center/`; both pages now use the existing `tle-crm-auth` session storage key to avoid needless separate sign-ins. The existing server-authorized `tle-website-delivery-activate` endpoint and owner authorization remain unchanged.
- **Data and cost boundaries:** No new Supabase/Stripe/Make calls, tenant provisioning, AI provider, website purchase records, schemas, billing activations or real customer changes. Buyer sidebar and client workspaces remain unchanged.
- **Verification:** source static invariants are in `scripts/qa-owner-internal-incidents.mjs`, already part of Pages CI. A provider-authorized owner login, iPhone Safari and live deployment verification are required before declaring the navigation fully released.

## 2026-11-08 — Jaramillo motion + SOVA approved portrait in bilingual offer (no route changes)

- Scope: original EN/ES `/website-for-your-business/` hero portfolio cards for **Jaramillo Boutique** and **SOVA**. Keep all other brands, owner-controlled portfolio selection, public demo links, bilingual copy, prices and checkout exactly as before.
- Jaramillo: reuse original video already used in the dedicated boutique's story (`https://thelaunchera.github.io/demo-booking-landing-/jaramillo-boutique/media/hero-motion-20261108.mp4`, source branch `demo/jaramillo-boutique`) and that video's original poster `assets/noche.webp`. Add to the existing visibility-aware video loader in both locales; no new video file.
- SOVA: replace stale `/demos/sova/resources/01-hero.png` offer-card photo with the approved demo hero `/demos/sova/media/sova-hero-seamless-cobalt-20261108.png`, without re-enabling the retired SOVA video.
- Framing: `object-fit:contain` for Jaramillo's image and video across iPhone and iPad/desktop with a matching soft photo background; SOVA image is `contain` on the cobalt background. Prevent hover zoom for these two cards. Keep labels and tap targets usable; video has no pointer events and honors muted/inline, reduced-motion, data saver and offscreen pausing.
- Release gate: bilingual DOM/asset assertions on 390px phone, 768/820/1024px iPad, preserved 11-card gallery and owner curation, offer browser QA, route checks, Pages build and actual Safari visual confirmation. The source video poster and final video share the original boutique asset paths.




## 2026-11-08 — Offer portfolio touch-scrolling repair (no route changes)

- Public EN `/website-for-your-business/` and ES `/es/website-for-your-business/` keep existing project links, Studio visibility filtering, media, pricing, forms and checkout destinations.
- Shared `/assets/tle-gallery-hero-20261107.css?v=5` gives iPad/tablet (601–1099px) a left-aligned max-content rail and larger fixed-basis project cards, ensuring the first and last of 4–11 curated demos are reachable by native horizontal swipe; phone covers grow slightly with proximity snapping. Both directions of touch panning remain available for vertical page scroll. Extended desktop rail stays horizontally scrollable.
- Validation: `qa-official-website-landing.mjs` CSS guards and `qa-website-photo-iphone.mjs` local-browser tablet tests for EN/ES, 4/11 demos, reachability and vertical scrolling. Real iPad Safari + production GitHub Pages verification still required before marking visually finished.

## 2026-11-08 — Slower replayable scroll motion (no route changes)

- Public routes, media, carts, checkout and tenant workflows are unchanged. The shared `/assets/tle-demo-scroll-art-20261108.css` reveal durations are now 1.25–1.8s per brand (1.4s default) instead of 0.67–1.02s; `/assets/tle-demo-scroll-art-20261108.js` triggers earlier and retains bidirectional replay. Secondary concept demos use identical mirrored assets in `thelaunchera/demo-booking-landing-`.
- The EN/ES `/website-for-your-business/` offer uses 1.4s section arrivals, 1.5s photo and 1.7s layered-panel entrances, with earlier view detection; both pages refresh CSS/JS query versions. Primary and secondary demo pages refresh their scroll CSS/JS to `?v=5`, and La Vie in Pink now loads the shared scroll art assets.
- Accessibility remains: reduced-motion disables reveal animation, normal touch scroll is never intercepted, and focused controls remain visible. Static and browser CI passed the shared motion; Pages and owner device signoff remain distinct.

## 2026-11-08 — Motion previews on existing demo covers (no route changes)

- Existing routes stay unchanged: `/demos/`, `/website-for-your-business/`, `/es/website-for-your-business/` and all brand demos. The Studio cards remain under `podcast.thelaunchera.com/estudio/`, sourced in `thelaunchera/todavia-estoy-a-tiempo/estudio-control`.
- The public demo library uses matching existing brand MP4 + first-frame WebP posters for 11 verified brand media pairs, with lazy in-viewport muted inline looping playback and an image fallback. The EN/ES offer portfolio reuses 5 brand MP4/poster pairs through its existing shared media loader; the already configured YUMMM video is unchanged.
- CRUMB remains static; SOVA remains on its approved photographic hero; La Vie in Pink and Jaramillo retain still photos rather than adopting unapproved motion. Golden Grid's portfolio gallery and Studio cards remain static at 521–1399 CSS pixels (tablet), retaining the approved moving cover elsewhere.
- Video never receives pointer events; the existing links, iframe close/return flow, Studio visibility selection, pricing, checkout, forms and tenants are untouched. Reduced-motion and save-data suppress downloads; absent media or autoplay rejection retains the original photo.
- Required release gate: Studio build + finished demo kit tests, public route-integrity and gallery QA, browser checks at 390/820/1024/1440, muted poster/frame parity, hidden demos, Pages deployment and physical iPad signoff. PR stage is not production verification.

## 2026-11-08 — Website offer gains four REAL hero demo previews (no route changes)

- The existing EN `/website-for-your-business/` and ES `/es/website-for-your-business/` offer URLs keep both prices, checkout links, language switch, Studio-controlled visibility and the existing seven demo brands. Add **four** additional `data-demo` cards to the offer's hero (11 total): `soluna-yoga`, `experience-cleaning`, `yummm`, `wok-social`. Each opens the already supported `/demos/?demo=<slug>&returnTo=...&lang=es|en` preview, with the existing in-site close/return flow.
- Original sources: SOLUNA hero photo `https://thelaunchera.github.io/demo-booking-landing-/soluna-yoga/images/soluna-hero-editorial.webp`; Experience Cleaning hero photo `/assets/cleaning-demo/hero-cleaner-original.jpg`; YUMMM original hero video `https://thelaunchera.github.io/demo-booking-landing-/yummm/media/hero-motion-20261108.mp4` plus its real matching poster `hero-motion-poster-hq.webp`; WOK SOCIAL original hero storefront `https://thelaunchera.github.io/demo-booking-landing-/wok-social/assets/hero-storefront.webp`. No files duplicated or photos/videos generated for this change.
- `/assets/tle-offer-gallery-hero-media-20261108.js` lazy-plays only visible YUMMM muted/inline media, switches from matching real poster only after first video frame, and keeps the poster on autoplay failure, reduced motion and data saver. Gallery media never intercepts link clicks; existing separate demo video behavior stays unchanged.
- `tle-website-demo-visibility-20261108.js` still hides any cards flagged invisible in Studio, including the new four. When more than seven are visible, desktop gallery uses large accessible horizontal scrolling rather than overflowing the fixed 7-card grid. Tablet and phone retain swipe, and no pricing, backend, tenant data, or demo source was modified.
- QA: EN/ES 11-card static checks, 4-card hidden-selection iPad 768/820/1024 browser checks, 11-card desktop 1440 overflow+navigation, all 11 iPhone photos and matching YUMMM media path, routing + checkout parity, Pages deployment and physical iPad signoff. Production status is pending until CI, Pages and browser checks complete.

## 2026-11-08 — Website offer tablet layout only (no route changes)

- Both existing public URLs remain `/website-for-your-business/` and `/es/website-for-your-business/`; both continue using the same shared stylesheets with refreshed version queries. Navigation, `#paquetes`, and approved demo preview links remain unchanged.
- `/assets/tle-gallery-hero-20261107.css?v=4`: 601–1099px tablets enlarge curated, dynamically visible hero cards and provide horizontal scrolling if more projects are visible. On tablets cards keep equal visual scale; desktop editorial perspective and phone swipe are retained.
- `/assets/tle-website-official.css?v=20261108-tablet`: 741–1099px tablets display the four benefits two per row and stack the two purchase packages with wider copy, retaining prices $15/$25 and existing checkout destinations `/website-checkout/?offer=website-basic|website-ai-crm&lang=en|es`.
- No changes to owner Studio visibility controls, public selection API, client data, pricing terms, email automations, physical image assets, or published demo routes. Owner's device visual signoff remains separate from CI browser QA.


## 2026-11-08 — Golden Grid iPad static-only owner override (portrait and landscape)

- URL unchanged: `/demos/golden-grid/`. At tablet sizes (521–1399 CSS px) and touch-pointer screens above phone width, the hero contains only the original `resources/golden-1.png` without motion, overlays, zoom, crop or video requests.
- Existing phone-only preview/video behavior is preserved. Only genuine fine-pointer desktop widths >=1400 may use a decorative syrup glint. Tablet rotation must not enable motion.
- Scope limited to Golden Grid hero CSS/JS and regression QA; cart, gallery, prices, scripts for other demos, and client data are untouched. Physical iPad signoff remains separate.


## 2026-11-08 — Golden Grid lossless published hero (no route changes)

- `/demos/golden-grid/` loads approved lossless `resources/golden-1.png?v=20261108-master-hq` for the main hero and video poster. Pages optimizer must not rewrite these to WebP, but must continue compressing gallery and demo library thumbnails.
- Local source and published output are different: `scripts/qa_demo_photo_performance.py` now checks the artifact after optimization, with lossless hero and WebP catalog separate. Tablet/desktop lower-resolution video remains masked over a narrow syrup stream; standalone phone playback, reduced motion, embedded preview, menus, prices, cart and route destinations remain as previously approved.

## 2026-11-08 — Brand Board photo controls and explicit save (no route changes)

- **Canonical route:** https://thelaunchera.com/brand-board/ remains published from brand-board-studio/ in the active GitHub Pages repository. No navigation, demo, customer or authentication destinations are changed.
- **Editor actions:** in Identity, Style and Fotos tabs, **Guardar cambios** triggers existing per-browser localStorage persistence and confirmation. In Fotos, image cards expose **Cambiar foto / Eliminar foto**, and uploaded section-gallery images expose labeled replace/delete controls. Image removal is user-confirmed and no longer silently rehydrates the original default image.
- **Data boundary:** this is not account/cloud storage; no Studio↔Content Lab sync. Existing per-browser backups/imports remain the path for preserving edits across domains/devices.

## 2026-11-08 — SOVA 1536×1024 HD hero recovery (no route changes)

- **Canonical URL stays** `/demos/sova/`. Only SOVA's hero video loader and its scoped visual CSS change. Original `resources/01-hero.png` is always visible as the matching first frame; `/assets/tle-hero-cinematic-20261108.js` continues serving all other eligible brands.
- **Pages artifact:** workflow `.github/workflows/pages.yml` creates `/demos/sova/media/hero-motion-hq-20261108.mp4` from the approved 1536×1024 horizontal photograph during the website build, replacing the public presentation of the old portrait clip without changing approved photos. Source videos remain retained for provenance.
- **Scope:** no checkout, cart, bilingual content, pricing, forms, Studio/private pages, or backend modifications. Check route integrity, Pages build, HD dimensions and desktop/mobile video/photo frame alignment before claiming live release.

## 2026-11-08 — Bidirectional scroll animation maintenance (no route changes)

- **Routes unchanged:** primary and secondary concept demos, `/demos/`, `/website-for-your-business/`, `/es/website-for-your-business/`, React marketing pages, and podcast/class landings retain the same canonical destinations and functionality.
- **Presentation-only assets:** `/assets/tle-demo-scroll-art-20261108.{js,css}` is replayable after each viewport re-entry (and mirrored in `thelaunchera/demo-booking-landing-`), while `/assets/tle-offer-editorial-motion-20261108.js`, `/assets/tle-pricing-motion.js`, and brand/page-local existing observers replay without scroll interception. Cached `?v=` values were refreshed; paths and hosting remain GitHub Pages.
- **Safety:** media, original hero designs, hover and scroll-responsive hero depth, forms, owner/client tenant data, auth, checkout, booking, and email integrations were not changed as part of this scroll-only fix.

## 2026-11-08 — Public copy cleanup across landings and concept demos (no route changes)

- **Canonical public landings kept unchanged:** /website-for-your-business/, /es/website-for-your-business/, /booking-bundle/, /whatsapp-ai-agent/, /booking-demo/, /try-booking/, /cleaning-app-demo/ and /experience-cleaning/ retain their existing links, payment destinations, auth behavior and forms. This update edits customer-facing marketing language only.
- **Concept demo URLs kept unchanged:** /demos/, /demos/owner-center/, /demos/aftr/, /demos/casa-brownie/, /demos/crumb/, /demos/havana-19/, /demos/lavender-edit/, /demos/angela-so-fresh-clean-queen/. Existing /assets/tle-demo-locale-20261108.js and order/price helpers remain on their canonical routes; Spanish and English sample messages were coordinated with the visible HTML.
- **Secondary canonical demos kept unchanged:** /wok-social/, /yummm/, /soluna-yoga/ on thelaunchera/demo-booking-landing-. No relative path, asset name or event handler altered.
- **Class and freebie landing URLs unchanged:** /clases/primera-landing.html, /clases/primera-landing-en.html, /freebies/, /freebies/november-website/ in thelaunchera/todavia-estoy-a-tiempo. Marketing copy no longer names the classroom's build platform. The private Aula continues to retain its practical tools.
- **Truthful demos:** sample reservations, local order previews and unavailable checkout continue to state succinctly that they do not submit bookings, orders or payments; internal architecture and private Studio references were removed from public copy. No backend change or live email/customer action in this update.
- **Verification requirement:** CI and Pages source deployment must pass after the final commit. Actual iPhone and end-to-end real tenant flows remain separately unverified unless evidenced by a completed browser/provider test.

## 2026-11-08 — Service prices immediately below the hero (source correction)

- **Original problem:** the shared customer price-parity preview `/assets/tle-demo-original-prices-20261108.js` was appending unmatched service cards just before `footer`, including Marea Wigs. This made the illustrative service list appear disconnected from the brand hero, especially in iPhone demo-browser overlays.
- **Remediation:** version `?v=2` of the same existing shared script inserts original `#tle-demo-sample-prices` cards directly after the matching `section.hero` for service demos (Marea Wigs Miami, The Lavender Edit and SOLUNA Yoga). Where all service prices already match existing items, such as Experience Cleaning, the script keeps three inline price badges on the real service rather than creating a duplicate section. Original menu-price preview cards (Casa Brownie, La Vie in Pink, Seasonal Brew) sit directly next to their existing product/menu section. Golden Grid, Havana 19, Ivory & Bloom and WOK SOCIAL retain their inline product price badges, with unchanged values. React-rendered pages are allowed an initial hero-mount grace period; only the same node is moved.
- **Interaction ordering:** existing footer finale now respects the price panel when placing Havana kitchen, WOK menu and Cleaning booking near the hero. Public demo routes, navigation, product/booking handlers, checkout, legal, consent and owner catalog numbers remain unchanged.
- **Visual mobile:** each unmatched service-price card inherits the original demo brand accent. At 360/390px, services form one compact column rather than a two-up grid with one stranded card. No new price, service or payment flow.
- **Verification:** GitHub Actions main editorial QA `42504383804` SUCCESS tests eight price-bearing main demos with browser rendering, all available inline badges/sections, Marea original $65 / discounted $93.50 / $85, responsive service layout, and WebKit 390px. Secondary five-demo QA `42504400613` SUCCESS tests SOLUNA, Seasonal Brew and WOK in Chromium 360/390px and WebKit 390px. Main Pages `42504383809` SUCCESS; secondary Pages `42504064138` SUCCESS. Real physical iPhone in-app-browser acceptance remains unverified.

## 2026-11-08 — Original demo footers interactive + catalog near hero (16 demos)

- **Routes stay unchanged.** All 11 public main-repository demos, including /experience-cleaning/, load /assets/tle-demo-footer-finale-20261108.css and .js. Secondary four brand demos and Jaramillo load ../assets/tle-demo-footer-finale-20261108.css and .js through the existing GitHub Pages artifact. Jaramillo source is the approved demo/jaramillo-boutique branch. The secondary Pages workflow copies and verifies both shared assets.
- **Public brand finale:** an original, responsive, brand-colored interactive section is inserted immediately *before* the existing footer; it never overwrites, duplicates or changes the legal footer. Each of the 16 brands gets its own invitation text and existing internal catalog link. Back to top is a local scroll action only. Spanish labels follow document language; reduced-motion users see a static treatment.
- **Existing catalog order changes only:** Havana 19 kitchen immediately after story; AFTR offers after Tonight; Lavender Edit gallery after Ritual; Experience Cleaning booking preview immediately after hero; SOLUNA memberships and classes after About; WOK SOCIAL menu after the hero ticker; YUMMM counter after feature links; Jaramillo collections after hero before story banner. Other demos already place the original catalog close to hero, so no relocation was needed. No product data or price numbers added, copied or changed.
- **Original destinations preserved:** all existing menu anchors, public inquiry/booking preview, shopping controls, consent, demo disclaimers, footer terms, privacy links and TLE credit remain as before. New footer internal links resolve to pre-existing section IDs. No new checkout, reservations, email, payments or backend changes.
- **Verified:** main iPhone Chromium 360/390 for all 11, Safari/WebKit smoke for 5, including AFTR's mandatory 21+ gate, at GitHub Actions Editorial Demo Heroes Visual QA 42502103299 (success). Secondary five in Chromium 360/390 and WebKit 390 at Five Brand Scroll Motion Mobile QA 42501882074 (success). Main GitHub Pages 42501803593 (success), secondary Pages 42501655753 (success). Real device in-app browser visual signoff remains separate.

## 2026-11-08 — Form, reservation and visual-cart presentation (all 16 demos)

- **Routes unchanged.** Canonical 11 main-site demo experiences (including `/experience-cleaning/`) load `/assets/tle-demo-tactile-20261108.css` and `.js`. Four standalone brand demos plus Jaramillo on the secondary repository load `../assets/tle-demo-tactile-20261108.css` and `.js`; the secondary Pages deploy copies these files to `_site/assets/` and Jaramillo retains its own `demo/jaramillo-boutique` source branch.
- Havana 19 `/demos/havana-19/`: `/assets/tle-havana-calendar-20261108.{css,js}` replaces iPhone native date UI at runtime, keeping `input#date[name=date]`, existing preview/receipt/return, EN/ES switch and non-confirmation language. Date is selected locally; **no real reservation is made** and no delivery endpoint has been introduced.
- Microinteractions: local input focus and filled state, preview/cart dialog transitions, purchase button press. No new payment endpoints, checkout URLs, recipients, booking availability claims or customer records.

## 2026-11-08 — Editorial motion on public website offer (EN/ES)

- Routes remain **unchanged**: `/website-for-your-business/`, `/es/website-for-your-business/`; `/demos/` still receives the exact project-specific `demo`, `lang` and originating `returnTo` values.
- Scoped visual assets loaded by both offer pages: `/assets/tle-offer-editorial-motion-20261108.css` and `.js`. They only add introductory headline mask, layered owner showcase entrance, feature/step reveals, pricing-card focus depth, tactile CTA and FAQ disclosure transitions, inspired by BrewedOps Motion Library. The existing hero-photo gallery 3-D entry and manual mobile rail are intentionally unchanged.
- **No new products, routes or CTA actions.** Secure checkout stays `/website-checkout/?offer=website-basic&lang=en|es` (approved $15) or `/website-checkout/?offer=website-ai-crm&lang=en|es` (approved $25 setup; existing $8/month disclosure). No payment, catalog data, CRM, booking, demo Owner View or intake logic altered.
- Accessible by design: native FAQ/details and focus keyboard remain; `prefers-reduced-motion:reduce` removes nonessential movement and keeps all text visible; IntersectionObserver one-shot reveals fall back to visible if unsupported.
- New checks: `scripts/qa-offer-editorial-motion.mjs` validates markup, prices and route parity; `scripts/qa-offer-editorial-motion-browser.mjs` validates iPhone-size EN+ES, desktop, keyboard/FAQ, reduced-motion and screenshots under `qa-screenshots/offer-motion/`. GitHub Pages build + public visual confirmation required before declaring live.

## 2026-11-08 — Spanish Digital Menus / Services + Booking showcase

- One shared demo library `/demos/?lang=es` and Owner Center `/demos/owner-center/?demo=<existing-slug>&lang=es`; English defaults when no `lang=es` is provided. New script `public/assets/tle-demo-locale-20261108.js` translates library actions, descriptions, filters, modal, Owner Center, sample products, input labels, simulated requests and confirmation messages. Language switch keeps selected demo and approved `returnTo` route.
- The Spanish marketing page `/es/website-for-your-business/` (published to `/es/` by the GitHub Pages workflow) gains one compact Spanish editorial section and CTA to `/demos/?demo=golden-grid&lang=es&returnTo=%2Fes%2Fwebsite-for-your-business%2F`. Approved Golden Grid photography remains unchanged. Existing Spanish gallery links gain `lang=es`, without changing their original demo destinations.
- Existing 16 library demos and 13 Owner Center brand configurations stay unchanged; the original customer websites are **not** rebuilt or translated by this workstream. Simulated owner edits remain limited to local browser storage, not published websites or live transactions.
- Publishing target remains GitHub Pages. Required QA: Spanish and English switches at mobile widths, edit price/discount/availability/reset, Customer→Owner→Customer→Close, original brand identity, 404 links, and actual live Github Pages verification. Source code or green tests alone are not live-device acceptance.

## 2026-11-07 — Ivory & Bloom fresh-view preview link

- Public library `/demos/` Ivory & Bloom card now uses `https://thelaunchera.com/demos/ivory-and-bloom/?v=iphone-calendar-20261107` for all three of its preview/explore references; URL path and demo identity do not change. Query parameter is a cache-buster, not a new route or external destination.
- 360px/390px WebKit calendar and non-sending preview verified in GitHub Actions run 42390371187; exact Instagram in-app-browser device confirmation still pending.

## 2026-11-07 — Ivory & Bloom native calendar replaced (iPhone Instagram regression)

- Route still `https://thelaunchera.com/demos/ivory-and-bloom/`; unchanged gallery exit/preview and no network/form delivery endpoint. In the wedding inquiry only, the native `input[type=date]` was removed in favor of `#ib-date-trigger` and inline `#ib-date-calendar`; ISO date is held in `#ib-date-value[name=date]` for the existing preview summary.
- Implemented in `public/demos/ivory-and-bloom/index.html`, `compact-calendar-20261107.{js,css}` and shared progress handler `public/assets/tle-demo-inquiry-mobile-20261107.js`. Automated scenario `scripts/qa-demo-inquiry-mobile.mjs` via `three-editorial-demo-heroes-qa.yml` checks 390px calendar fit, day choice, progress and non-sending summary.
- GitHub Actions browser QA 42390143562 passed (iPhone-size emulation in Chromium), live Pages publication and real iPhone Instagram/Safari verification tracked separately.

## 2026-11-07 — Demo inquiry mobile controls (no navigation or delivery-route changes)

- Route URLs remain unchanged: `/demos/havana-19/`, `/demos/ivory-and-bloom/`, `/demos/angela-so-fresh-clean-queen/`, `/demos/claudia/`, `/demos/crumb/`, `/demos/golden-grid/`, and `/experience-cleaning/`.
- These pages reference `/assets/tle-demo-inquiry-mobile-20261107.css`; the Havana, Ivory, CRUMB and Golden Grid forms also reference `/assets/tle-demo-inquiry-mobile-20261107.js` for progress and validation only. No backend endpoint, checkout, CTA destination, business identity, demo exit, data storage or live booking flow is changed.
- Source checks: `scripts/qa-demo-inquiry-mobile.mjs`; automated workflow: `.github/workflows/three-editorial-demo-heroes-qa.yml`. Pending iPhone/Safari published-page check before final acceptance.

## 2026-11-07 — Website Automation and VA protected paid intake routing

- `/service-checkout/?offer=website-automation` ($35 one time) and `/service-checkout/?offer=va` ($25 subscription per month) continue to create real Stripe LIVE Checkout sessions via `create-tle-service-checkout` and Make `6423594`.
- Stripe's `success_url` carries `session_id` to `/intake/automation/` or `/intake/va/` (EN/ES). The four pages **hide the form** until `tle-verified-service-intake` responds with a verified paid session of the same selected product.
- `tle-verified-service-intake`: `POST {action:"verify"|"submit",offer,session_id,language,form?}`. Server calls Make read-only `service-intake-verify` using its existing checkout webhook, validates Stripe LIVE session, completed/paid status, amount, product code, Stripe currency/mode, and matches submitted email to Stripe customer email. Required form data is recorded in `tle_verified_service_intakes` with RLS and de-duplication, then forwarded only from the server to the historical intake Make webhook. For a relay failure, the private record remains pending for safe retry; do not send customers to a second checkout.
- This preserves the existing **paid-setup → human intake → production → delivery** model without copying CB Depot's car-detailing workspace into a cleaner's business.
- Limitations: a real paid relay/receipt delivery is not yet observed; the monthly AI-delivery activation function still requires its own secure Stripe credential and owner-approved production delivery. The Make checkout and verification routes have been preserved; no new billing-write routes remain.

## 2026-11-07 — Legacy VA and Website Automation intake gap

- `/service-checkout/?offer=website-automation` creates a Stripe LIVE $35 payment session, then its historical success URL is `/intake/automation/?type=website&paid=1&session_id=...`; `/service-checkout/?offer=va` creates a Stripe LIVE $25/month subscription session and redirects to `/intake/va/?paid=1&session_id=...`.
- Both destination intake pages exist in GitHub, but their current client code only posts the entered form to a Make intake webhook and does not verify Stripe payment using the returned `session_id` or a private expiring token. They are **not** the verified Booking / CB Depot flow. Fix must verify server-side before accepting new paid order intake; do not infer paid status from `?paid=1` or email string alone.
- Separate website-for-your-business packages `website-basic` and `website-ai-crm` use their dedicated Stripe verification and `tle_studio_website_confirm_payment` project path; do not merge them with the legacy `website-automation` offer.

## 2026-11-07 — Paid post-checkout intake parity audit

- **Reference customer CB Depot:** existing Booking-only purchase has Stripe-confirmed payment, accepted intake, private CRM workspace, activation and recorded delivery notification; its car detailing data/branding are not templates for residential cleaners.
- **Booking-only and combined Booking + AI:** `/booking-flow-payment-success/` calls `tle-booking-flow-stripe-complete`, which uses Make scenario `6423594` `booking-flow-verify` to reject unpaid sessions and prepare the verified private intake. `/booking-flow-intake/` calls Supabase `tle-booking-flow-intake` (v43). The special current AI tiers `bundle-20261029` are $25/$20/$29 upfront, with $12/$8/$16 per month after the included first month from completed delivery. The intake writes `tle_ai_agent_orders` only after live paid proof and matching session metadata; source now reads this proof through Make's live Stripe connection.
- **Standalone AI:** `/ai-booking-assistant/onboarding/` uses Supabase `tle-ai-booking-onboarding` v28 for a paid-only `verify`/intake flow; production no longer requires an additional Stripe secret before processing a request. The existing Make read-only Stripe verification route validates payment proof. Standalone AI prices remain $25/$19/$39 upfront and $14/$7/$19 recurring.
- **On delivery:** owner-authorized `tle-ai-activation-on-delivery` creates deferred recurring Stripe subscriptions from verified paid orders and sends delivery emails. Code/config exists; its success for new combined and standalone contracts has not been exercised with a paid fixture. The monthly fee does not get created at initial setup-only checkout.
- **Preservation:** no automatic client copying between CB Depot (car detailing) and new cleaners; Website and Content Lab keep their own separate payment/onboarding routes. No real payment, customer email or activation was initiated during the audit.

## 2026-11-07 — Checkout gateway reactivation and current cleaning bundle pricing

- **Public cleaning bundle:** `/booking-bundle/` (also reached from `/experience-cleaning/`); `public/assets/tle-booking-bundle.js` sends GET/POST to production Supabase `tle-booking-bundle-checkout` with `price_version=bundle-20261029`.
- **Backend:** `tle-booking-bundle-checkout` version 21 retains GET price verification / promotion gate, but for currently enabled pricing routes POST to active Make scenario `6423594` via the existing checkout webhook, using `booking-ai-bundle-ai-booking`, `booking-ai-bundle-ai-followup`, or `booking-ai-bundle-ai-business`. It validates Stripe LIVE session, checkout hostname, locale and expected amount before returning.
- **Current cleaning bundle checkout totals:** Booking only $15 (no monthly); Booking + AI Booking $25 + $12/mo after first 30 days from delivery; Booking + AI Follow-Up $20 + $8/mo; Booking + AI Business $29 + $16/mo. Make routes 37–42 are active and were checked by no-charge real checkout-session creation.
- **Standalone products:** `/service-checkout/?offer=...` uses Supabase `create-tle-service-checkout` version 38 → existing Make webhook. Enabled offers and due-now: `booking-flow` $15, `website-automation` $35, `va` $25/mo, `ai-booking` $25 then $14/mo, `ai-followup` $19 then $7/mo, `ai-business` $39 then $19/mo. These are *different* from combined-package pricing.
- **Website packages:** `website-basic` $15, `website-ai-crm` $25 (later $8/mo). Make routes 31–34 remain enabled, with locale explicitly en/es; the direct `/website-checkout/` page also calls `fhrvuhikrybobidxpvnh` project `tle-studio-website-start-checkout` → same Make webhook. Do not relabel the $25 Website package as a cleaning bundle.
- **Content Lab:** separate Stripe $10 link/access path, unaffected by these changes.
- **Live tests:** Make private on-demand smoke-QA scenarios `6941875` and `6941892` created Stripe LIVE unpaid sessions: all 3 bundles and all 8 service/Website offer IDs returned HTTP 200 and the expected Stripe total. No payments submitted. Browser/iPhone click-through, post-payment confirmation, automated future billing and email delivery are *not* established by these session tests.

## 2026-11-07 — Public Demo Library shows demos only, no code/source links
- Route remains `/demos/`. Public collection now shows only the original 16 `Visit website` actions and tap-to-preview overlays; 16 individual `View code` repository links and the GitHub footer destination were removed.
- The underlying GitHub repositories and preview/Close/deep-link logic are unchanged. Removing website hyperlinks does not alter repository visibility or GitHub access permissions.
- Browser regression `scripts/qa-demo-gallery-mobile.mjs` asserts exactly 16 public website links, 16 preview overlays and zero `github.com` or source-code links. Publication still needs passed CI and a live Pages check.

## 2026-11-07 — Demo Library entrance: curved photography and native scroll animation
- Existing public route: `https://thelaunchera.com/demos/`; source `public/demos/index.html` in the active website repository. All 16 gallery concepts, original photographs, brand titles, categories, search, preview modal and existing external demo destinations preserved.
- Mobile <=740px presents eyebrow, headline, overlapping rounded SOVA/Golden Grid photography, then description/count, then the 16-card collection. Image corners, filter pills and touch targets become softer without replacing image assets or introducing decorative arrows.
- Scroll: IntersectionObserver one-time reveals for page introduction and original cards, gentle rAF-driven image parallax, no scroll interception; disabled under reduced-motion or when browser support is missing. Close restores the bilingual website origin when a whitelisted `returnTo` is supplied; direct library previews still return to the same gallery card. No arbitrary external redirects.
- Validate `node scripts/qa-route-integrity.mjs --static`, `scripts/qa-demo-gallery-mobile.mjs` in its existing GitHub Actions workflow, URL `/demos/`, 360/390/768/1024/1440 responsive/no overflow and published Pages status. Source-only check is not device acceptance.

## 2026-11-07 — Experience Cleaning public demo: mobile booking ergonomics
- Route unchanged: `/experience-cleaning/` is a simulated public sample; no bookings/emails/client state were sent or changed.
- Styling limited to `body[data-tle-experience="cleaning"]` in the already-loaded `public/assets/tle-mobile-first-375.css`. Narrow-phone hero typography, 2-up service choices, readable labels, focus/touch targets, form fields and reduced-motion fallback; approved hero/photo, service labels, booking transitions and Command Center preview remain intact.
- QA: run existing static route+demo checks, published page and iPhone-size form interaction without sending a live request; source commit alone does not establish device QA.

## 2026-11-07 — Mobile-first editorial UX refinement (existing routes)
- Source `thelaunchera/the-launch-era-new-website-`: existing 10 public demos under `/demos/{sova,golden-grid,la-vie-in-pink,marea-wigs-miami,havana-19,ivory-and-bloom,aftr,crumb,casa-brownie,lavender-edit}/`, bilingual `/website-for-your-business/` + `/es/website-for-your-business/` and React public sales surfaces `.sales-home/.service-sales`.
- No routes, URLs, approved photos, product data, language translations, checkout contracts, auth or tenant state modified. Mobile type/tap targets/overflow and motion reduction updated through scoped existing CSS. Golden Grid yellow ticker gains explicit Pause/Resume control; all other interactions preserved.
- QA: check 320/360/390/430/768/1024/1440, banner play/pause & ES/EN, demo links, safe-area/touch targets, language switch, live Pages deployment and published CSS. Source update is not device acceptance.

## 2026-11-07 — Demo editorial heroes phase 1 (review, not production)
- **Routes unchanged:** /demos/golden-grid/, /demos/ivory-and-bloom/, /demos/havana-19/. No new CTA, payment, navigation, data, tenant or asset file.
- **Golden Grid:** desktop Full-Bleed composition using existing `resources/golden-1.png`, oversized two-line headline, original bilingual copy and CTA `#collection`. Mobile retains its original responsive stack. Entry animation only.
- **Ivory & Bloom:** preserve original artisan cake photos, composition, headline and `#cake-gallery` CTA. Delicate staggered entrance of real photo/heading elements, with no perpetual movement.
- **Havana 19:** preserve the real concept storefront hero and `#reservations` CTA; add one-time cinematic photo and headline entrance while preserving mobile layout.
- **Security/accessibility:** all three motion sequences disabled under prefers-reduced-motion. Original images and locale data untouched.
- **QA:** `scripts/qa-three-editorial-demo-heroes.mjs`, dedicated Playwright PR workflow checks 390/768/1440 images, actions, JS errors, horizontal overflow, and screenshots. Must pass before release.

## 2026-11-07 — Website for Your Business: bilingual Gallery Hero (review branch, not yet live)
- **Source:** `public/website-for-your-business/index.html` (English) and `public/es/website-for-your-business/index.html` (Spanish), with isolated stylesheet `public/assets/tle-gallery-hero-20261107.css`. Pages build copies the exact files to the English and Spanish home routes. No new routes.
- **Hero change requested by owner:** replace the single photo-led hero composition with seven editorial portfolio cards using existing original demo brand assets (Ivory & Bloom, Casa Brownie, CRUMB, La Vie in Pink, Jaramillo, Havana 19, Umbral). The approved Jaramillo asset remains available as one gallery panel. No invented client case studies. Cards are visual only; no extra pretend CTAs.
- **Actions unchanged:** English hero CTA `#paquetes` / "Choose Your Package"; Spanish `#paquetes` / "Elige tu Paquete"; package checkouts `/website-checkout/?offer=website-basic&lang=en|es` and `/website-checkout/?offer=website-ai-crm&lang=en|es`; bilingual nav, FAQ, price/disclosure and legal links unchanged.
- **Motion/accessibility:** one entrance stagger with transform/opacity, CSS perspective only on desktop; iPhone switches to native horizontal scroll-snap without 3D, reduced-motion removes entrance animation. Seven real image asset paths checked in source.
- **QA:** original photo-placement and official website tests updated to guard the new approved hero while protecting independent interior EN/ES images. Workflow now runs the photo guard and static route check on review PRs. Pending actual CI, browser screenshots at 360/390/768/1024/1440 and live deployment verification; do not mark released from commits alone.

## 2026-11-03 — Five Signs audience expanded to residential and commercial (copy only)
- **URLs unchanged:** `/5-signs-cleaning-business` and `/es/5-signs-cleaning-business`; headline label, introduction, and EN/ES search descriptions now include both residential and commercial cleaning businesses. Ad guidance matches.
- **Photo:** the hero remains the original labeled editorial illustration; a real hero photograph is planned later and has NOT been generated or added now.
- **Scope:** no product features, links, demos, prices, checkout, shared components, customer data, or backend changed. Existing QA guard asserts both audiences in copy and metadata.
- **Verification:** source edit on feature branch; automated tests and production publication are separate gates.

## 2026-11-03 — Universal public 404 corrected for marketing visitors
- **Route ownership:** existing `public/404.html` is the GitHub Pages fallback for unknown URLs, not a customer portal. It keeps its existing editorial ivory card design and `noindex,follow`.
- **Actions:** EN home `/`, contact form `/help`; ES visitor paths `/es/` select localized copy, home `/es`, contact `/es#contacto`. No Command Center CTA, private access claims or sales checkout links.
- **Reason:** new unmerged campaign route displayed the universal fallback, whose old misleading Command Center CTA appeared in an unfamiliar visitor's flow. New five-signs routes will publish only after PR merge and a successful Pages deployment. No demos or authenticated pages changed.
- **Verification:** code and regression tests on feature branch; production must be validated after deployment.

## 2026-11-03 — 5 Signs bilingual cold-traffic sales landing (feature branch, not live)
- **Owner/paths:** active marketing website only. New TanStack leaf routes `src/routes/5-signs-cleaning-business.tsx` at `/5-signs-cleaning-business` and `src/routes/es.5-signs-cleaning-business.tsx` at `/es/5-signs-cleaning-business`; shared presentation `src/components/five-signs-cleaning.tsx`; scoped CSS `public/assets/tle-five-signs.css`.
- **Intent:** cold-traffic ad continues the same five signs in the first screen; one primary CTA `/cleaning-web-app` (ES `/es/cleaning-web-app/`). Optional separate Booking Page explainer link `/booking-lead-automation/` (ES `/es/booking-lead-automation/`). Neither page implies Booking Page is included with the Cleaning App.
- **Safety:** no demos, client data, prices, checkout, auth, backend, emails, pricing policy or shared header/footer altered. No real screenshots claimed: the hero visual is labeled an editorial illustration. Existing product/demo routes untouched.
- **QA/release:** branch `feat/five-signs-marketing-20261103` for review. Build, static route integrity, Playwright responsive browser checks and live URL verification are pending; not production-approved merely from commits.

## 2026-11-02 — IVORY & BLOOM two-font editorial typography (route unchanged)
- **Source/route:** `public/demos/ivory-and-bloom/index.html` at `/demos/ivory-and-bloom/`. No image filenames, CTA destinations, cake selection data, form behavior, or pages/routes altered.
- **Brand typography:** Cormorant Garamond for wordmark, all headings, card titles and editorial quote; DM Sans for descriptive text, eyebrow labels, navigation, filters, buttons, inputs, and disclaimer. Replace former Manrope and Georgia styling; both fonts requested together from Google Fonts. Headline casing softened from all-caps to sentence case, without changing content meaning.
- **Responsive:** mobile 360/390, tablet 768/820 and desktop 1024/1440 font sizes and headings guarded by existing Playwright QA. Existing screenshot/text legibility on iPad Safari remains a separate acceptance gate; fallback fonts available if CDN is offline.

## 2026-11-02 — IVORY & BLOOM gallery inquiry buttons (same route)
- **Source/route:** `public/demos/ivory-and-bloom/index.html` at `/demos/ivory-and-bloom/`; all nine cake gallery `a[data-cake]` CTA links still target `#inquiry` and preselect the exact cake's option in `select[name="style"]`.
- **Visual only:** replace underlined inline inquiry links in `.cake-meta` with accessible `.design-inquiry` buttons using taupe/blush fill, fine border, focus indicator and 44+px tappable size; stacked below each cake title. Two-column small-screen cards get full-width buttons and natural text wrapping.
- **No functional change:** pictures, prices (none), CTA destination, simulated inquiry form and no-send disclaimer unchanged. Scoped responsive automated test covers geometry and all nine preselection links at 390px and 1024px.

## 2026-11-02 — IVORY & BLOOM large-screen editorial hero (route unchanged)
- **Owner/route:** active website `public/demos/ivory-and-bloom/index.html` → `https://thelaunchera.com/demos/ivory-and-bloom/`; standalone fictional wedding-cake portfolio. Studio still links to this route. No route, CTA destination, media asset, inquiry simulation, or data behavior changed.
- **Layout change:** only widths >=761px: primary cake-artist photo occupies the large left hero stage (clamped 520–760px height depending on tablet/desktop), with smaller decorative detail photo layered on its lower right. Story/CTA stay in a right column; title follows photos. Small mobile <=760px retains its original photo arrangement; at <=390px the inquiry headline is made slightly smaller to prevent an existing one-word overflow. Reduce overlarge gap to the next section.
- **QA scope:** responsive widths 360,390,768,820,1024,1440; verify no text-photo overlap, original photos, no horizontal scrolling, header/nav/CTA and concept disclaimer. Source check and Chromium viewport tests (360,390,768,820,1024,1440px) passed on PR #400; production and Safari acceptance remain separate.

## 2026-11-01 — Public landing copy trim (no route or checkout changes)
- Active marketing routes remain unchanged: `/website-automation`, `/virtual-assistant`, `/booking-lead-automation`, `/booking-bundle/`, `/ai-booking-assistant/`, and `/whatsapp-ai-agent/` in both languages where applicable.
- Existing CTAs, checkout destinations, service prices, availability gates, and demo interactions are preserved. Text-only cleanup reduces repeated sample warnings and marketing explanations; the WhatsApp preview remains **COMING SOON** with no pending offer/prices/timelines shown, including in source HTML.
- Owner: The Launch Era website. No customer booking records, payment information, messages, AI workflows, or client demo workspaces touched. Live browser checks pending deployment.

## 2026-10-31 — CRUMB interactive cookie counter
- Same `/demos/crumb/` and in-memory builder: six flavors, existing USD prices, 3/6/12 capacities, packaging and gift note preserved. No customer data, orders, payments or messages.
- Existing flavor rows become a blue glass display case; cancellable decorative tongs transfer the selected photo into the live tray. State updates immediately. Full box closes with a branded lid; Open your box reopens it without clearing selections. Removing/changing size or packaging resets motion. Closing the dialog cancels pending closure. Reduced-motion skips transfer.
- Files: `public/demos/crumb/{index.html,main.js,vitrine.css}`, versioned new CSS and JS. Other demos and shared site untouched.
- Verification: existing CRUMB integration and added motion lifecycle/cancellation checks passed; static 673/673 links, auth recovery and 21 client-release checks passed. PR #387 merged as a111f5a6; Pages deployment 41189549525 succeeded. Live versioned HTML/CSS verified. Cloud browser at 1349px confirmed all six photos, decorative tongs transfer, mixed 3-cookie $13.50 total, branded lid closure and reopen preserving selections. Other viewport/device visual checks remain unverified.

## 2026-10-29 — CRUMB cookie-shop demo migrated from AppDeploy
- **Source:** `public/demos/crumb/{index.html,styles.css,main.js,assets/*}` in the active website repository. Route `/demos/crumb/`; AppDeploy `crumb-cookies-animated-demo-w1fcop` retained only as the original prototype.
- **Actions:** Shop Cookies/footer Cookies → `#cookies`; Gifts → `#gifting`; Miami/Local Delivery → `#delivery`; Build a Gift Box/Build Your Gift Box/Bag → local `#box-dialog`; Explore Local Delivery → local `#delivery-dialog`; Explore a Gift Box closes delivery info and opens the same builder.
- **State:** one in-memory bag, 3/6/12 capacities, six flavor quantities, packaging, gift message and photo/text preview. No network writes, auth, customer records, orders, payments or emails. Conceptual Miami and surrounding areas only; no physical address, delivery fees or map.
- **Media/layout:** nine local optimized WebP photographs; static boutique hero immediately under sticky logo/Bag navigation. Six flavor photos use abundant matching plates. Ribbon removed at owner request. Responsive 3/2-column catalog and compact editorial gift/delivery/lifestyle sections. Versioned local assets and noindex.
- **Verification:** source/DOM and route checks recorded with the change. Live deployment and responsive browser acceptance are separate; do not treat the old AppDeploy URL as the new route.

## 2026-10-28 — Casa Brownie: reparación de Safari móvil y banner continuo
- **Observación real del iPhone:** la sección de regalo y nota se veía sin composición: texto pegado al borde izquierdo y largos espacios vacíos, seguidos de bloque de cierre desalineado. No considerar el diseño aprobado sin visual QA.
- **Causa probable con soporte en fuente:** nuevo HTML usa `.cb-gift-box`, `.cb-paper-note`, `.moments-strip`, pero el navegador seguía mostrando reglas antiguas de CSS/JS; los assets referían URLs sin versión (`hero-corrections.css`, `main.js`), por lo que podían permanecer en caché después de actualizar HTML. Además, contenedores flex/grid tenían alturas dependientes de estilos no cargados.
- **Corrección:** añadir archivo nuevo `editorial-center-v2.css` y versionar referencias de todos los CSS/JS del demo; móvil establece orden, altura acotada, anchura 100%, centrado real de empaque y nota, título/texto/CTA, entrega y cierre, sin desbordamiento lateral.
- **Nuevo elemento:** banner horizontal `.cb-marquee` entre hero y catálogo, con dos grupos repetidos, movimiento continuo discreto sin flechas ni emojis, `prefers-reduced-motion` lo convierte en tira estática. No es una segunda promo de ventas, solo dirección editorial.
- **Aislamiento:** `public/demos/casa-brownie/` únicamente; no modifica otros demos, Landing de la clase, backend, usuarios, pagos o envíos.
- **QA:** prueba de existencia/referencias versionadas, alturas/centrado de tarjetas, banner y accesibilidad, además de prueba de ruta y pipeline. La revisión visual de iPhone/desktop sigue siendo una puerta separada antes de aprobación definitiva.

## 2026-10-28 — Casa Brownie: storytelling Cata y enlace oficial en el Studio
- **Enlace del aula/Studio:** `https://thelaunchera.com/demos/casa-brownie/` guardado como `demo_url` en la tarea de Clase 01; el enlace original de AppDeploy se conserva como `demo_source_url`, sin ser la fuente de producción.
- **Ruta:** mismo `/demos/casa-brownie/`. Mantiene el hero con video y foto original de respaldo, seis sabores, simulación educativa sin datos/pagos y entrega ficticia solo Miami.
- **Orden sin saltos:** portada con ocasión real → catálogo → regalo y nota ilustrados → explicación de Miami → CTA de simulación. Se elimina el cambio de orden posterior a la carga que movía la sección de Miami antes del relato.
- **Copy:** conservar nombre Casa Brownie y titular «Brownies hechos en casa»; reemplazar nombres repetitivos de secciones/links por «Sabores», «Un sabor para cada ocasión», «Descubrir sabores», «Elegir mi favorito»; sustituir repetidos «Conocer sabor» por una única instrucción encima de seis tarjetas. El botón de selección abre la simulación real, no un aviso sin acción.
- **Fotografías:** las dos imágenes duplicadas en relato se sustituyen por ilustración de empaque y tarjeta ilustradas con CSS; fotos del catálogo y poster/video de hero no se alteran. No se inventan reseñas ni reseñas verificadas.
- **QA:** prueba de lenguaje, no repetir src de foto, orden DOM, CTA y no pedidos reales; móvil/escritorio visual todavía requieren prueba humana; publicaciones de Pages sujeto a workflow.

## 2026-10-28 — Casa Brownie custom iconography and editorial motion
- **Route unchanged:** `/demos/casa-brownie/`; owns only standalone `public/demos/casa-brownie/` HTML, CSS and JS. The screenshot identified ambiguous font glyphs `▤` and `⌖` in delivery steps and a crosshair-like symbol on the dark Miami panel.
- **Icons:** replace the three delivery symbols and the large Miami marker with consistent, stroked inline SVG (brownie, actual map pin, heart). Six flavor stamps also use independent SVG illustrations. They are aria-hidden decorative graphics paired with visible titles.
- **Effects:** adapt the existing public TLE cinematic scroll-reveal/photography-pop pattern in local `motion.css` and `motion.js`; one-shot IntersectionObserver, short stagger, chocolate scroll progress, subtle hover/tactile changes, small dialog entrance. No shared scripts, service branding or backend.
- **Mobile:** delivery steps become compact readable stacked cards under 560px, preserving semantic order, original text, footer, video, navigation and all click handlers. Reduced-motion and data-saver skip animation; CSS hidden states require observer setup, so a JS failure cannot hide content.
- **Verification:** `node --check public/demos/casa-brownie/{main,motion}.js`, `node --test scripts/qa-casa-brownie-demo.mjs`, `node scripts/qa-route-integrity.mjs --static`. Live route and iOS/desktop visual review should be confirmed after Pages deployment. No customer data/payments/emails or real orders.

## 2026-10-28 — Standalone Casa Brownie demo (masterclass sample)
- **Public route:** `/demos/casa-brownie/`, owner active website repo `public/demos/casa-brownie/`, served as self-contained static HTML/CSS/JS. Source copy from independent AppDeploy `https://casa-brownie-demo-miami-ltg7rb.v2.appdeploy.ai/`.
- **Purpose:** Fictional Spanish-language brownie website for «Tu primera web con IA», local Miami territory illustrative. No real orders, delivery, payment, account, email, lead collection, or access to tenant data.
- **Buttons:** Intro CTA → `#brownies`; six flavor cards → local informational dialogs; bag/closing CTA → *simulated*, no-send sample; delivery CTA → local Miami explanation; footer legal → educational dialog; mobile menu → on-page anchors. No decorative arrow glyphs.
- **Mobile:** hero image/video of stacked brownies precedes heading «Brownies hechos en casa», muted looping video with original photo poster and reduced-motion fallback. Descriptive keyboard close/escape support.
- **Media:** external illustrative photos and generated hero MP4 remain externally hosted pending asset ownership/long-term availability review, not connected to any real payment or delivery.
- **QA:** `node --check public/demos/casa-brownie/main.js`, `node --test scripts/qa-casa-brownie-demo.mjs`, `node scripts/qa-route-integrity.mjs --static`; browser iPhone/desktop and live Pages route remain separate release gates. Does not change CRM booking demos, CB Depot, auth, or public service marketing routes.

## 2026-10-28 — Search Console: public vs private SEO routes
- Indexable public pages /booking-bundle/ and /try-booking/ are included in the sitemap with the same self-canonical URLs used in their HTML. Language query ?lang=es on booking-bundle is an alternate rendering of the canonical URL, not a second search page.
- Private /command-center/, /command-center/access.html and /command-center/lead-insights.html declare noindex,nofollow,noarchive. These SEO tags do NOT replace any authentication.
- Existing booking demo, checkout, client and intake noindex policies and routes remain unchanged; no tenant data, payment or client flow is changed.
- Source: GSC Coverage export created 2026-10-28, data through 2026-10-22. Export offers category counts only (27 indexed, 174 excluded, 64 reported 404), without URL examples; no 404 repair or Search Console validation can be proven from those totals.
- Test: node scripts/qa-route-integrity.mjs --static. Source changes are not live proof; verify Pages and Google inspection separately.

## 2026-10-26 — Video privacy checklist / consent before optional statistics
- Public TLE routes `/cookies.html`, `/refunds.html`, `/privacy-choices.html` plus `/es/` equivalents; footer and standalone checkout/demo links. Data requests use deliberate email to the existing hello@thelaunchera.com support address and require review; no account/client deletion or email sent by QA.
- Public root and public static pages use `public/assets/privacy-controls.js`. The root mounts UI after hydration. GA, categorical Jessie metrics, App visit stats and podcast song metrics require explicit optional consent; rejection/withdrawal and GPC/DNT block future statistics. Essential auth, booking, delivery and business data are preserved.
- Cleaning App uses its separate existing repository with synchronized release `20261026-app-privacy-r92`; podcast policy and controls stay in its own repository. CB Depot and protected owner/tenant demo templates are unchanged.
- Source verification: privacy behavior tests, static routes/recovery/client/newsletter/public-demo checks and website production build. Full Vitest routing suite has an existing Vite public-asset import failure; interactive browser service timed out. Live verification must be recorded after deployment. Remaining documentary items: asset licenses, business postal address and actual outgoing commercial-email footer/suppression audit; see `docs/privacy-checklist-20261026.md`.

## 2026-10-19 — Signed Booking Demo opens without intermediate code card
- Route `/booking-demo-reset.html?rid=...&access=...` retains the protected Supabase `tle-booking-demo-gate` handshake, exchanges signed access for a private session and fetches only authorized booking HTML. The existing one-time-code gate is still shown for legacy invitation requests without a direct signed token/session.
- While verifying a signed link or existing 4-hour session, the static card is hidden to avoid flashing “Email my access code” before the demo loads. Failed access restores the previous neutral invitation/error card. The shared page has exactly one script bootstrap; no client-only gate bypass or exposed HTML.
- Production backend `tle-booking-demo-gate` v31 fixes duplicate `const $` preventing Clara services/gallery/booking JS from rendering, and repairs 11 missing image URL references using existing production website assets. HTML remains server-private; no real booking or email was sent by this change.
- GitHub Pages build/deploy and Private Booking Demo Access QA passed on commit `41cb3da2`; positive iPhone signed-link rendering still needs device confirmation.

## 2026-10-19 — Owner cold-call log and consent note helper
- **Location:** authenticated internal-owner `Leads` → open a prospect → `Notes`. This is not a new route and is hidden for buyer workspaces.
- **Button:** `Add a dated call-log template to Notes` appends a bilingual call record to the existing Notes field; the owner reviews and saves the lead using the existing form. It records call outcome, follow-up, whether a specific demo-link text was authorized, the exact scope, and consent context. It does not make calls, send SMS, change email/SMS consent fields, or create database records outside the existing lead save.
- **Privacy/compliance copy:** a public phone listing alone is not permission to send commercial SMS in Canada; ask for clear opt-in during the call and record its exact scope. The helper is informational and does not itself guarantee compliance.
- **Assets:** `public/command-center/index.html` and `public/command-center/assets/command-center-app.js?v=20261019-cold-call-consent-v1`; static guard `scripts/qa-owner-cold-call-log.mjs` runs in `.github/workflows/qa-owner-cold-call-log.yml`. Live deployment and authenticated visual QA remain pending until separately authorized.

## 2026-10-18 — Official Booking Demo counters + Sonny AI in private EN/ES preview
- Existing private routes unchanged: /booking-demo/?lang=en|es (request), verified /booking-demo-reset.html (prospect invitation), /command-center/?ownerDemo=1 (authenticated Owner). Protected source: PRIVATE CRM repo private-demos/official-cleaning-booking/index.html; Supabase tle-booking-demo-gate v28. No public copy of the HTML.
- Truthful sample counters 3/4/0/1 animate upward over 2.05s when visible; reduced motion sees their final value. Sonny has one discreet floating avatar, bilingual “Chat with AI Assistant” and a live opt-in chat; no real booking, payment, or customer email is created. Chat messages themselves are processed by existing tle-ai-booking-demo.
- Prospect verified page: existing AI endpoint directly from thelaunchera.com origin. Owner sandboxed srcdoc origin=null: the child sends TLE_SONNY_DEMO_REQUEST, checked by parent for its exact iframe source, open owner modal, internal workspace and max prompt/thread; parent fetches only tle-ai-booking-demo without any auth credentials or booking-form details, posts TLE_SONNY_DEMO_RESPONSE to that frame. No allow-same-origin added. Counter and Sonny source lives only in private protected template.
- QA: scripts/qa-booking-demo-funnel-gate.mjs tests host bridge isolation with a mock Sonny response and preserves protected routing. Production negative-access and browser checks remain required; no marketing emails or real bookings tested.

## 2026-10-18 — Official Cleaning Booking Demo: protected uploaded design
- **Official editable sample source:** PRIVATE `thelaunchera/the-launch-era-crm/private-demos/official-cleaning-booking/index.html` (owner-supplied Cleaning Booking Page HTML, sanitized to an interactive no-send sample). Do not publish the original or its derivatives as raw `public/` HTML.
- **Protected production rendering:** Supabase `tle-booking-demo-gate` v25, existing `booking-template.ts` import; unchanged creator-only `owner_preview`, signed consent token `direct`, legacy OTP and session/content checks, no impact on tracker, CB Depot or buyer-keyed booking.
- **Intake:** `/booking-demo/?lang=en|es` -> `tle-personalized-demo` -> signed AppDeploy confirmation -> single private emailed `/booking-demo-reset.html?rid=...&access=...` -> `tle-booking-demo-gate`. Public `/booking-demo-reset.html` remains gate-only. Never email a bare raw demo URL.
- **Demo page behavior:** original hero/services/3-step form/reviews/slider/FAQ, illustrative proofs and quotes clearly labeled; safe example booking with full address, no WhatsApp send, no backend save or payment. CTA to `/booking-lead-automation/`. Approvable site-hosted cleaner photos; before/after pair remains illustrative.
- **Repository QA:** `docs/official-cleaning-booking-demo.md`, `scripts/qa-official-cleaning-booking-release.mjs`. Full Spanish translation and authenticated positive browser/email QA pending; do not claim those verified.

## 2026-10-18 — Homepage first-fold layout and full-stage Starfield (EN/ES)
- Public homepages `/` and `/es/`: remove the decorative `See how it works` / `Descubre cómo funciona` scroll reveal block; the existing `#hero-next` content remains available by normal scrolling. Retain the real personalized Booking Demo CTA: `/booking-demo/?lang=en` or `/booking-demo/?lang=es`, with unchanged consent/auth gates.
- Single StarfieldAccent iframe moves from inside the hero image card to the full `.hero-scroll-stage--starfield` as pointer-events:none screen-blended decoration. It spans the full desktop sticky first screen and the full natural mobile hero, with reduced-motion static fallback. The existing closing CTA starfield remains.
- Mobile (<=767px) photo starts immediately at the stage top and fills 72svh (390-620px clamp); approved cleaner photo, photo reveal, notification examples, scroll, accessibility, and client isolation are untouched. Stylesheet version `20261018-fullscreen-starfield1`. Browser/static guards: `qa-home-scroll-hero.mjs`, `qa-hero-split-word-browser.mjs`, `qa-starfield-browser.mjs`. Code-branch verification before merge; confirm Pages and live URL separately.

## 2026-10-18 — Unified Booking Demo requests via AppDeploy and protected Owner preview
- Public `/booking-demo/` POST now requests a signed, short-lived AppDeploy confirmation URL from `tle-personalized-demo` v16. Form submission alone sends no email. The customer confirms on AppDeploy (`request=1`, `rid`, short-lived signed token) and receives one private demo email with 7-day signed link. Existing outbound prospect emails already confirm through `tle-crm-interest`, using the same final signed-demo route and no second OTP.
- `tle-booking-demo-gate` v12 exposes `owner_preview` only after verifying the existing Supabase Auth session and checking `tle_crm_workspaces.created_by` on the actual internal workspace. No owner access by unauthenticated URL or spoofable client flag.
- Command Center owner-only button `My Booking Demo` opens a sandboxed `iframe.srcdoc` modal with that protected HTML. Does not send leads, emails, demo links, payments or bookings. Buyer views and old OTP entry remain separate and protected.
- Regression guard in `scripts/qa-booking-demo-funnel-gate.mjs`; release requires GitHub Pages workflows and a live signed-in Owner/browser smoke check. No live marketing emails in QA without explicit test-mailbox authorization.

## 2026-10-18 — AppDeploy Booking Automation: one consent click → one private demo email
- Acceptance app: `https://the-launch-era-interest-confirmation-odqbiw.v2.appdeploy.ai/interest.html?lead=<uuid>&service=booking-automation` (AppDeploy). One deliberate button click records consent and triggers `tle-crm-interest` for Booking Automation; direct Resend email contains one expiring HMAC-signed `access=expiry.signature` link to `/booking-demo-reset.html?rid=<uuid>`.
- `public/booking-demo-reset.html` exchanges the `access` token with `tle-booking-demo-gate` using `action:direct` and receives a four-hour booking-only server-side session. It removes `access` from browser address/history. No OTP is needed on this new consent-led route; legacy OTP for already-issued invitations remains as a fallback. Only server-side-protected Booking content is delivered after a valid session; tracker remains protected separately.
- Explicitly no raw protected demo markup committed to `public/`; actual signed email link is not stored in CRM URL field. Consent must come from prior outreach invitation, the same lead and original email; use Resend idempotency, and no email resend after a confirmed accepted delivery. Automated email failure is flagged `needs_review` for manual reconciliation.
- Inbound cleaning request demo is entirely simulated; no customer email, booking or payment is sent. Unsubscribe/bounce/opt-out/reply guardrails and existing tenant isolation must remain. Confirm live QA with an authorized test mailbox before stating real lead email delivery verified.

## 2026-10-17 — Booking Automation private preview: invitation-based verification
- **Public private-preview request form remains accessible** at `/booking-demo/?lang=en|es`; it saves a personalized request and emails the lead from the official TLE address. Jessie first emails now link to `tle-crm-interest` and require the existing Interested + second confirmation process, before `tle-crm-personalized-demo-worker` sends a `rid` link.
- **Protected live routes**: unkeyed `/lead-private-preview.html` redirects to `/booking-demo-reset.html` preserving query parameters. Both `/booking-demo-reset.html?rid=<id>` and `/lead-demo-tracker.html?rid=<id>` now serve ONLY a neutral email-code gate, not the underlying Booking demo HTML. A copied link alone no longer grants access.
- Backend **production Supabase** `tle-booking-demo-gate` (Edge Function, custom verification, JWT flag off deliberately) checks existing `personalized_demo_requests.status=sent` with `sent_at`, checks CRM consent and confirmation + demo events for `crm_interest:` requests, sends a six-digit code to the associated email using Resend, and returns the Booking/tracker HTML only when a valid four-hour server-side session is presented. OTP expires in 10 minutes, max five invalid tries; request limit three codes per hour; backend uses `tle_booking_demo_access` table with RLS and no direct anonymous read/write. Do NOT turn this into a client-only query parameter check.
- **Private content source:** the Booking/Command Center demo templates were deployed to the private Supabase Edge Function and are NOT included in the public GitHub main-tree release. Do not re-add original raw demo page HTML to `public/` or commit backend template content to a public branch.
- **Explicit exemptions:** public `/cleaning-app-demo/` is unchanged. Real customer/keyed booking pages and owner previews in `/lead-private-preview.html` and `/base-booking.html` are not rerouted by this access gate. Do not modify CB Depot.
- **QA and limits:** `scripts/qa-booking-demo-funnel-gate.mjs` asserts shell, EN/ES and no static content. `Private Booking Demo Access QA` performs non-mutating OPTIONS/invalid-ID POST tests against production Supabase. Verify end-to-end OTP with an owner-authorized test mailbox before claiming a verified legitimate-user round trip; no unrequested live emails. Browser/server caching and historical public Git commits mean previously published copies cannot be recalled retroactively; enforce on the current live URL rather than claiming secrecy for all copies.

## 2026-10-17 — Sonny live AI demo, short numerical answers, clear selling points and unified image
- Public unkeyed `/booking-demo-reset.html?lang=en|es` only. Two sample-prompt buttons send the selected words through the SAME `#sonnyForm`/Supabase AI request handler as manual input; no canned answer is displayed. Messages and demo booking draft stay session-local in the browser; no real bookings or email are sent. Optional explicit sales link uses `/ai-booking-assistant/` or `/es/ai-booking-assistant/` based on language.
- Root cause of a user's "5" failure: `tle-ai-booking-demo` previously rejected all messages shorter than 2 characters with HTTP 400. Supabase production function v24 now permits any nonempty answer; a single 1–9 is assigned to bedrooms/bathrooms only if the previous AI question explicitly asked for that field. Existing IP/day rate limiting, CORS, customer privacy, no-write sample, billing boundaries and service validation remain.
- Backend removes the hard 110-character fallback that often replaced useful AI replies with a canned next-question and adds a safe conversational instruction focused on help for cleaning business owners. Real prices/availability still require owner confirmation and public sample never confirms a booking. Source in `supabase/functions/tle-ai-booking-demo/index.ts` synchronized to deployed v24.
- Preview `.booking-portal-preview` and main portal hero `.booking-portal-picture` use the same existing `/assets/demo-cleaning-20261017/hero.webp` woman-cleaning photo; retain scroll/reveal/strike animation, no re-generation. Hero secondary/kicker foreground boosted to white with dark text shadows to remain readable over deep blue; Sonny messages and placeholders use high-contrast colors.
- Static/regression checks `scripts/qa-jessie-sonny-slot-memory.mjs`; CI Pages + browser of live 1-digit step and EN/ES contrast still required before declaring fully verified.

## 2026-10-17 — Demo expectations: sample flow vs buyer’s unique design
- **Public only:** EN/ES Booking product landings `src/routes/booking-lead-automation.tsx` and `src/routes/es.booking-lead-automation.tsx`; bilingual `public/booking-demo/index.html?lang=en|es` request form; unkeyed `public/booking-demo-reset.html?lang=en|es` interactive sample.
- Clear on every stage: the demo is an **illustrative booking experience**, not the actual final page design. After purchase and buyer intake, their Booking Page will be designed around **their own supplied photos, chosen colors and branding**. Request form only asks name, email, company and service area (plus optional goal); do not request final colors/photos at demo stage.
- Preserve existing tenant-specific and keyed buyer demos, intake, Supabase POST, email delivery, payment, authentication, prices, CTA destinations, code/data isolation. EN/ES sample notice is a small paragraph near the existing no-booking-warning, localized through the current internal dictionary, with no extra plugin/animation.
- `scripts/qa-booking-cross-link-mobile.mjs` tests responsive mobile CTA flow, bilingual statement on landing, request form and public interactive sample, without actually submitting or charging. Do not claim live until matching GitHub Pages deploy and QA both pass.

## 2026-10-17 — Public sample demo navigation + calm review-style proof
- Only the unkeyed public /booking-demo-reset.html EN/ES. Keep existing hero, bubble theme, service flip, 3-step booking, Sonny, ten-photo gallery, before/after and footer. Show Back to Home to https://thelaunchera.com/ in header and footer (including phone), plus existing internal Back to top/Explore services. Add compact chapter links to Gallery, Before & after, Experience & reviews and one continuation link after the flow, not an automatic redirect.
- iPhone gallery previously captured vertical finger drags because active photo touch-action was none and pointerdown prevented default. Now preserve native pan-y, only capture an intentionally horizontal drag, and keep arrows, keyboard, reduced-motion and optimized photos working. Three existing proof/review-style cards use calm static black, ivory and blue and describe real sample capabilities with conspicuous explicit disclosure: illustrative, not verified client testimonials. No fake star ratings, names or results.
- Updated gallery touch/browser regression (mobile real CDP finger sweep, anchors, two Home links), proof localization tests, strict stylesheet allowlist. No private/keyed tenant, payment, data or email changes; Pages and Safari verification pending.

## 2026-10-17 — Animated bilingual home headline
- Scope **only** live public homepages `/` and `/es/`: semantic `<h1 className="tle-hero-heading-shine">` in `src/components/editorial-sections.tsx` and `src/routes/es.index.tsx`; both retain the original English and Spanish text. 2026-10-17 follow-up removed the forced `<br/>`: copy now flows as an elongated headline rather than four stacked lines. No duplicate aria-hidden copy, image overlay or JS.
- `public/assets/tle-hero-scroll.css` now has CSS-only text background clip with a soft black / soft-blue / white glint that travels via `background-position` over 3.8s (ends at 70%, rests 30%), plus accessible solid-color fallback and no-animation high-contrast reduced-motion behavior. Heading takes the available hero column width with looser tracking; on phones it gains 12px of usable width without horizontal scrolling. Versioned stylesheet link in `src/routes/__root.tsx` avoids stale iPhone CSS.
- Preserve prior hero photo, one-time clip wipe, sticky scroll, CTA navigation, original screenshot/photo, 4 illustrative floating chips (2 phone), tablet sizing and native split-word link. QA `scripts/qa-home-scroll-hero.mjs` asserts text content, motion, responsive width and reduced-motion style in both languages. Check GitHub CI and Pages deployment before claiming the new heading is live.

## 2026-10-17 — Public sample Booking Demo: scroll-to-start on all stages + refined finish
- Affects only the unkeyed public `/booking-demo-reset.html?lang=en|es` flow in `public/booking-demo-reset.html` and scoped `tle-demo-booking-steps.css`. After service selection, the outer Contact/Review transitions align `#flowTitle` at viewport top, and nested Contact → Space → Date/time/back align `#demoMiniProgress` to viewport top using synchronous + two-animation-frame absolute scroll. Avoid automatically focusing text/select inputs when the pane resizes on iPhone (keyboard/scroll jumps); instead focus the active `.demo-substep-head` (already `tabindex=-1`) and set `overflow-anchor:none` on the flow and both clipped viewports. Previous values remain intact, validation still highlights missing fields, desktop transition and reduced motion remain.
- Complete state (`step=4`) now hides the duplicate outer header, uses one `#doneHeading` and an ivory/powder-blue + Soft Black check seal, three compact status milestones, Start again and original `/lead-demo-tracker.html` Command Center CTA. EN/ES human translations state unequivocally that no booking, email, payment or client record is created; this is NOT proof of a real booking. Preserve pricing, sample warnings, Sonny, bubbles, drive images, gallery, flow destinations and branded buyer/owner/private routes; no network writes.
- Expanded `scripts/qa-demo-booking-steps.mjs` at 360/390/820/1440 + EN/ES + reduced motion: check scroll coordinates, both mini transitions, review/back/finish/restart, single completion title, CTA preserved and zero POST. Not live until CI, Pages and production QA.

## 2026-10-17 — Owner-selected hero photograph EN/ES
- **Owner/source:** Original user-uploaded 1122×1402 JPEG saved **byte-for-byte** at `public/assets/hero-cleaner-lights-20261017.jpg` (SHA-256: `d8f17885281acb7893bfa21270c45e946d22c8b1222b6438afd546fbaf743e6f`). This shows the approved cleaner in a warm neutral living room with ceiling lights and minimal plants. No AI-generated screenshot substituted.
- **Routes:** Public marketing homepages `/` and `/es/` both read `HOME_HERO_PHOTO` from `src/lib/home-hero-photo.ts`. EN `src/components/editorial-sections.tsx`, ES `src/routes/es.index.tsx`; EN preload in `src/routes/index.tsx`. The original `src/assets/cleaner-home.jpg` remains in use by service cards and other routes unchanged. Booking Demo, buyers/CB Depot, email, checkout and CRM remain untouched.
- **Motion:** Existing `useHeroWipe`, `HomeMotion`, full split photo scroll/card shrink, blue ambient gradients and four descriptive floating chips (two on phone) retain their original elements, CSS and responsive layout. The image is a normal `<img>`, not a flattened screenshot.
- **Release evidence:** `scripts/qa-home-scroll-hero.mjs` now checks original JPEG SHA-256, sources/preload, EN/ES real browser image loading at 360,390,820,834,1024,1440 plus reduced-motion and preserved CTA/scroll/chips. GitHub Pages deploy and responsive hero QA passed, production HTML on both language paths was checked to reference the new image. Temporary upload workflow was deleted after storing image; there is no third-party image dependency.

## 2026-10-17 — Spanish version of the approved 40% Smart Welcome pop-up flyer
- **Routes:** Public marketing homepage `/` retains the existing approved JPEG `/assets/promo/tle-smart-welcome-bundle-flyer.jpg`; `/es/` now uses `/assets/promo/tle-smart-welcome-bundle-flyer-es.svg`, a localized image based on the exact original embedded JPEG, preserving both cleaners and original graphic composition.
- **Owner:** `src/components/smart-welcome-bundle.tsx` chooses `ART_ES` only when `lang="es"`; SVG is self-contained so it works as `<img>` without cross-origin subresources. The promo is still server-gated by the existing 40% endpoint and session-only shown-once behavior. Existing real bundled checkout link `/booking-bundle/?lang=es&bundle=ai-booking&source=smart-welcome` and footer terms are unchanged. No tenant Smart Welcome, CB Depot, app, CRM, checkout or email workflow touched.
- **Guard:** `scripts/qa-smart-welcome-home.mjs` keeps byte-for-byte SHA-256 protection of the approved English JPEG, checks the Spanish localized SVG and correct source switch; `scripts/qa-smart-welcome-flyer-fallback.mjs` checks English/Spanish original/fallback images, safe modal close and existing CTA. Verify live Pages and actual Safari screenshot before claiming final visual sign-off.

## 2026-10-17 — Remove public Saturday purchase cutoffs everywhere (EN/ES)
- **Owner instruction:** No Saturday/weekend production restriction on The Launch Era marketing/product copy. Preserve the estimated 48-hour production period as an estimate after the completed intake and confirmed details, not an unconditional delivery guarantee.
- **Changed routes:** `/virtual-assistant`, `/es/virtual-assistant`, `/website-automation`, `/es/website-automation`, `/whatsapp-ai-agent/`, `/es/whatsapp-ai-agent/`, shared legacy BookingSection/FAQ text, and the public buyer-account preview's fictitious fixed availability example. Do not alter actual buyer/client availability calendars, scheduling, pricing, Checkout URLs, CB Depot, private credentials, production records or automation sends.
- **Checks:** `scripts/qa-no-weekend-cutoffs.mjs` audits all public marketing HTML and `src/routes` + `src/components` bilingual copy; asserts 48-hour estimates and service checkout links, and that owner-defined seven-day availability remains functional. Runs on PR and Pages release. Confirm CI, main Pages deployment, and actual public text before claiming live.

## 2026-10-17 — Public sample service cards: black ink photo-first style (reconciled latest main)
- On `/booking-demo-reset.html?lang=en|es` only, six service fronts now show full-bleed service photos, white overlay label/quote/cue, a dark legibility gradient and fine Soft Black (#191919) stroke without a detached pastel banner. Card back retains original 760ms flip, scoped service tasks and continuation to step 2. Accent the booking selection, headings and subtle separators with black; preserve bubbles, journey, new galley, Sonny, form, price/quote and mobile layout. CSS appended last as `tle-demo-ink-service-cards.css`; strict whitelist and visual QA updated. The already-selected owner Drive commercial Office cleaner photograph remains sourced from `scripts/build_demo_photo_assets.py` and compressed to `office.webp` at deploy. Legacy base-booking sections reviewed; no duplicated long sections. No private/tenant writes or payments.

## 2026-10-17 — Website service cards: readable descriptions and compact CTA
- **Surface:** public homepage EN `/`, ES `/es/`, and shared service-choice cards on `/solutions` and `/how-it-works`. Same six services and **unchanged** landing hrefs; the demo booking flow, owner Command Center, Cleaning App, private clients and Stripe remain outside scope.
- **Issue:** at narrow cards, 3-line clamp hid descriptive content while fixed 420–488px shells clipped the price/title/tag; on flip backs the generous full-width CTA and long point list competed for the same height.
- **UI:** `src/components/service-flip-card.css` uses 3 readable columns >1000px, 2 at 701–1000px, and 1 at <=700px; taller but balanced 560/550/570px faces (590px at <360px), smaller photo area, *unclamped* descriptive text and 40–42px compact left-aligned CTA pill. Existing hover/flip, touch hit-testing, routes and accessible controls are preserved.
- **Gate:** `scripts/qa-service-card-readability.mjs` checks six cards EN/ES at 360/390/768/820/1024/1440 for full front/back content, unchanged real links, small CTA, zero horizontal overflow and no writes. Protected service-flip workflow includes this test before existing CTA navigation tests. Do not claim verified in production until the GitHub Pages deployment passes and live cards are reviewed.

## 2026-10-17 — Owner-approved short horizontal-scroll photo effect on mobile
- Public unkeyed `/booking-demo-reset.html?lang=en|es` keeps original vertical-scroll-to-horizontal four-photo journey on iPhone. This **supersedes** the earlier same-day mobile native-swipe-only behavior. `#bookingBubbleStory.is-mobile-scroll-story` uses 210svh height and a 100svh sticky `.booking-story-pin-stage`: 1.1 viewport-heights of vertical movement translates the full photo track and fills the progress bar. At the end, the last photo remains visible, stage releases, and `#bookingPage` follows immediately. The progress overlay is inside the sticky stage, outside the overflow-clipped track. Original desktop GSAP pin/scrub retained. Reduced motion and landscape short-height preserve native swipe, no forced motion. Scoped CSS/JS cache version `20261017-short-cinematic2`.
- Browser QA checks real 360/390 mobile vertical scroll with visible images at 25/50/75/100%, proper stage release and safe form, along with unchanged 820/1440 desktop effects, EN/ES and reduced motion. No customer data, payment, email or tenant changes. Pending CI/Pages/Safari verification.

## 2026-10-17 — Ten-photo bilingual swipe deck in PUBLIC Booking Demo (review branch)
- **Owner/route:** `public/booking-demo-reset.html?lang=en|es`, unkeyed sample only. A standalone blue `#tleWorkGallery` section is placed after the original sample booking flow/bottom price note and before `#bookingBeforeAfter`, leaving the before/after pairs, three sample reviews, Sonny, intro journey and footer unchanged.
- **Assets:** ten DISTINCT existing checked-in local photos from `public/assets/drive-house-gallery/`, `drive-booking-journey/` and `lead-demo/`, with demo-example disclosure. Do **not** call them actual client jobs, proof or testimonials; no client photos, duplicated image files or third-party hotlinks.
- **Behavior:** 4 visible stacked cards, horizontal pointer capture/swipe with 50px/velocity threshold, draggable 0.3 vertical factor + 0.07 degree/px tilt, 520ms exit and spring-rise recycle; accessible left/right keyboard arrows and buttons; motion-reduced static switches. Only 3 near-term photos load initially as build-generated, locally hosted WebP previews (under 390KB each) from the existing `scripts/build_demo_photo_assets.py`. A missing generated WebP falls back to the checked-in original; the public Pages build prepares all 10 before publishing. EN/ES captions/ALT change with original language selector. `tle-demo-work-gallery.css` and `tle-demo-work-gallery.js` are isolated; no writes or analytics.
- **QA/release:** `scripts/qa-booking-work-gallery.mjs` covers images, no-write navigation, drag, arrows, EN/ES, 360/390/820/1440 + reduced-motion. Existing `qa-clean-booking-lead-magnet.mjs` stylesheet allowlist extended from 7 to 8. Public Booking Demo Clean Reset QA workflow includes this check. Production/browser verification and PR merge are pending; no key/owner/customer/Stripe/CRM/CB Depot changes.

## 2026-10-17 — Booking Demo iPhone horizontal journey no longer traps vertical page scroll
- Existing **public unkeyed** `/booking-demo-reset.html?lang=en|es` only, between photo hero and `#bookingPage`; same route, same 4 Drive image sources, Sonny, bubble background and booking form. At widths ≤760px, replace GSAP pinning with a normal-height swipe gallery and scroll-snap cards. The progress fill follows finger swipe; no fake 100% on initial load. EN/ES swipe hint changes with viewport; vertical scrolling proceeds directly to the form instead of an empty pinned screen.
- At ≥761px and ≥611px height, retain desktop GSAP ScrollTrigger pin and card animations. Reduced-motion and short-landscape retain native scroll. `scripts/qa-booking-horizontal-drive-story.mjs` checks mobile 360/390 and desktop 820/1440 with no sends or writes. `public/booking-demo-reset.html` bumps only story CSS/JS cache query keys. No private keyed previews, pricing, tenant, email or CRM changes. **Release pending** until PR CI, Pages and iPhone Safari have been verified.

## 2026-10-16 — Reconciled Drive-photo Booking Demo horizontal story
- Public unkeyed `/booking-demo-reset.html?lang=en|es` only: original 3-card intro story replaced by pinned GSAP 3 / ScrollTrigger 4-photo walkthrough **between the hero and booking form**. Images are copied byte-for-byte from preexisting PR #213's Git blobs (kitchen, bathroom, living room, bedroom), no new images or claims. First panel intro, four cards, localized captions/progress, scroll-linked sideways motion. Reduced-motion / short-landscape or failed scripts preserve native overflow-x auto. No customer writes.
- Crucially based on current `main`: keeps EN/ES 3-step slider, specific flip-service scope, Sonny, bubble theme, sample flow, matched Before/After, example reviews and demo-only curtain footer. CSS for story appended rather than replacing approved styling; changes to localized hero JS restricted to four story labels and accessible names. `qa-booking-horizontal-drive-story.mjs` now runs in the existing Booking Demo Chromium workflow to actually exercise GSAP pin, scrub/progress, images, accessibility and fallback. Do not ship until all gated CI is green.

## 2026-10-16 — Actual service scope on flip backs + accessible 3-step booking slider (public demo)
- Public unkeyed `/booking-demo-reset.html?lang=en|es` only: six photo flip cards now describe **three distinct typical cleaning tasks per service** (Standard, Deep, Move In/Out, Office, Retail, Medical) in EN/ES instead of repeating generic demo instructions. Each explicitly notes final work scope must be agreed with the cleaning business; particularly no clinical disinfecting/sterilization claim. Existing service photos, starting estimates, custom quote, six click-to-select CTAs and sample-only data remain.
- Existing step 1 service selection, step 2 details form, step 3 review display now share `#bookingStepViewport` / `#bookingStepTrack` 300%-width horizontal flex slider. Actual unique labeled fieldsets, existing IDs/forms, validation, name/email/ZIP/date, residential radios/optional checkbox options, commercial space type, sample quote, Sonny, and appointment picker preserved. Progress header 3 dots, connected fill bar (560ms), completed/check/current spring accent ring. JS translates the track -0%, -33.333%, -66.667% and sizes viewport to active panel; inactive panels are visually hidden, `inert`, `aria-hidden`. Step change focus goes to first relevant input or sample summary, and updates EN/ES aria-live text. Step 4 remains untouched completion and restart. Reduced motion removes transitions. Existing popup calendar remains attached to document body, not clipped by slider.
- `tle-demo-booking-steps.css` isolated to #bookingPage, whitelist updated in lead magnet QA; protected `?key`, owner, CB Depot, production CRM and main website stay unchanged. `qa-demo-booking-steps.mjs` validates English/Spanish on 360/390/820/1440 and reduced-motion, field validation, no POST, focus/progress, distinct service descriptions and horizontal overflow. Merge only if Pages build and whole sample/demo checks pass.

## 2026-10-16 — Public Booking Demo ONLY: curtain footer + visible sample review cards
- `/booking-demo-reset.html?lang=en|es`: original page content (hero, booking steps, Sonny, three photo comparisons and sample experience cards) is in a z1 solid-blue `#tleDemoCurtainPage` wrapper with a bottom radius/shadow. A single accessible `#tleDemoCurtainFooter` is the next DOM sibling, fixed underneath at 55svh with matched bottom margin so the page lifts away naturally. Footer has back-to-top, sample booking and original website links, original demo-only disclaimer, localized EN/ES copy, and optional CSS scroll-parallax (+22px). It becomes a normal-flow footer under reduced-motion / short landscape. **No React SiteFooter changes.**
- All three EXISTING illustrative review cards now appear before the explanatory disclosure just below Before & After with substantially tighter spacing; they are NOT unverified customer quotes or star reviews. Existing screenshots, prices, blue bubbles, flip cards, Sonny and private/client routes unchanged.
- Guardrail: `qa-demo-curtain-footer.mjs` checks six EN/ES desktop/tablet/phone/reduced layouts, footer reveal geometry, working internal links and no data writes. Existing lead-magnet stylesheet whitelist allows one additional scoped CSS file. Deploy only via GitHub Pages.

## 2026-10-16 — Home service card CTA: subtle hint + reliable EN/ES landing navigation
- **Owner:** marketing flip cards `src/components/service-flip-card.tsx` + scoped CSS in `src/components/service-flip-card.css`. Routes `/` and `/es/` show six interactive cards. The small "Tap to view ↗" / "Toca para ver ↗" cue is secondary; the entire front card remains tappable.
- **Tap behavior:** tap front → rotate 760ms to the detailed face; tap **Explore service** / **Explorar servicio** → a regular same-tab link to the correct service's own landing, not a generic homepage, demo or checkout. Pointer-down activation prevents a transient mobile focus/blur from closing or disabling the back face before the link's native click. Escape/back arrow continue to restore the front; reduced-motion support and keyboard accessibility unchanged.
- **EN destination order:** `/booking-lead-automation`, `/ai-booking-assistant/`, `/whatsapp-ai-agent/`, `/cleaning-web-app`, `/website-automation`, `/virtual-assistant`.
- **ES destination order:** `/es/booking-lead-automation/`, `/es/ai-booking-assistant/`, `/es/whatsapp-ai-agent/`, `/es/cleaning-web-app/`, `/es/website-automation/`, `/es/virtual-assistant/`.
- **Safety:** no edit to price, checkout, form, sample Booking Demo, tenant routes, product content or Supabase. `scripts/qa-service-flip-cards.mjs` checks actual touch activation of every back CTA for both languages and the lighter front label. GitHub Pages/browser verification required before claiming live.

## 2026-10-16 — Remove duplicate homepage Booking Automation sales panel (EN/ES)
- Home routes `/` and `/es/` no longer render the standalone `booking-section` panel beginning “Bookings in one place. Less chasing messages.” (Spanish: “Reservas organizadas. Menos mensajes pendientes.”), its three-step explainer, animated six-tile hub, promotion and large purchase button.
- The preceding Problems section now flows directly into the existing HomeMotionInterlude, Process/Contact and Final CTA. Keep those adjacent sections and homepage hero, service cards and logo marquee.
- **No change to product route** `/booking-lead-automation` or `/es/booking-lead-automation/`, independent checkout `/booking-bundle/?lang=en|es`, $49.99 regular / $19.99 Fall Refresh pricing through Oct 31, demos, CRM and internal app.
- Test `node scripts/qa-connected-booking-flow.mjs` (formerly the six-tile homepage visualization test, now checks absence + preserved purchase CTA). Browser acceptance still required after GitHub Pages release.

## 2026-10-16 — Booking section: six connected internal features, EN + ES (reconciled)
- Public marketing routes `/` and `/es/` beneath existing **Explore the flow** and purchase CTA. Six stationary booking-workflow tiles (service requests, client details, preferred dates, quotes, follow-up, booked jobs) around one **private Command Center** hub. 160×100 SVG straight paths draw in 700ms; dots move inward for 1100ms; tiles light up at launch, hub ring pulses on arrival, staggered by 450ms. These are internal features, **not external app integrations**, subscriptions or live activity.
- Responsive 360px iPhone / 390px / iPad / desktop without horizontal overflow; accessible selectable buttons and live descriptions; reduced motion shows static final lines with no dots. The existing pricing $49.99 regular / Fall Refresh $19.99 through Oct 31, checkout, booking-demo links, Sonny, footer, screenshots and six newly merged public service flip cards remain untouched.
- QA `scripts/qa-connected-booking-flow.mjs` and existing GitHub release actions must pass; official production via GitHub Pages only, not Cloudflare preview.

## 2026-10-16 — 760ms service flip cards (public website + shared Booking Demo)
- **Marketing EN/ES:** / and /es/ solution cards use `ServiceFlipCard`: original photos, service/offer pricing and destination retained on front. On hover, keyboard focus or tap, 900px perspective rotates 180° over 760ms to contextual benefits and an actual service CTA. Hidden face inert/ARIA, Escape restores front, reduced motion exposes static final back. No CRM, app, owner, payment or checkout edit.
- **Public booking demo:** `/booking-demo-reset.html?lang=en|es` and Jessie's public email redirect show six residential/commercial two-face service cards. Photo/title/estimate on front, service details on back. Front touch only previews; the BACK button explicitly calls preexisting `chooseService` and advances to the original data step. Preserve date wheel, forms, EN/ES, four residential optional checkbox choices, Sonny integration, session-only Command Center sample, original prices and owner isolation. Do not restore photo checkbox overlays.
- **QA:** `scripts/qa-service-flip-cards.mjs` plus adapted `qa-booking-demo-clean-reset.mjs`, `qa-clean-booking-lead-magnet.mjs`, `qa-demo-hero-portal-proof.mjs`, `qa-booking-month-wheel.mjs`. Check GitHub Pages canonical production. Protected buyer key, owner preview, CB Depot, Cleaning App and Stripe unchanged.

## 2026-10-16 — Homepage logo marquee positioned below final CTA
- **Routes:** English `/` and Spanish `/es/` in `src/routes/index.tsx` / `src/routes/es.index.tsx`.
- **Order:** Contact form / process section → final blue Booking CTA → the existing `WorkflowLogoMarquee` (two rows) → services FAQ.
- **Preserved:** the marquee's motion, first-party labels and accessibility, the promo CTA destination and price, the contact form handler, footer/FAQ, the booking demo, private routes and CB Depot. No new links or backend changes.
- **Release QA:** confirm exactly one marquee, below the final CTA and above FAQ at 360/390/820/1024/1440 widths in both languages. GitHub Pages production verify required.

## 2026-10-16 — Service-photo checkboxes removed; optional choices inside booking details
- **Owner/URL:** public unkeyed `public/booking-demo-reset.html` at `https://thelaunchera.com/booking-demo-reset.html`, including the Jessie personalized-email redirect. Paid `?key`/owner pages, real tenant forms, apps, payments, and CB Depot unaffected.
- **Service step:** all six image-card `.service-photo-check` overlays deleted from HTML and scoped bubble CSS; cards remain fully clickable buttons with existing `aria-pressed` + blue selection outline; tapping a service still opens Step 2 directly and Back retains the selected service.
- **Details step:** existing single-select beds/baths/frequency radio chips remain. A residential-only fieldset now offers optional accessible checkboxes: pets, first-time clean, inside oven and inside refrigerator. Text localized EN/ES; default unchecked; no extra charge calculated or price promise. Selected items appear in the preview review screen and the existing demo-only sessionStorage Command Center sample (notes plus stable `extras` values). Commercial/custom previews do not show or persist residential extras; restart resets the checks. Original validation, date/time wheel, Sonny, custom quote and email lead attribution remain.
- **Gate:** targeted QA at 360/390/820/1024/1440 tests no image overlays, checkbox keyboard/visual state, EN/ES optional summary, note persistence, commercial isolation and no production writes. Confirm GitHub Pages deployment before claiming live.

## 2026-10-16 — Final Booking headline strike / home house refinement
- Public EN/ES Booking sample at `/booking-demo-reset.html`: after latest blue/checkbox/mobile redesign, `#bookingPortalOld` now wraps both old text and its 3px strike. Grid cell still takes width of longer blue final word, but only old `decent.` / `aceptables.` gets crossed. Strike 450ms with 400ms hold, fade old AND stroke together, then final replacement stays clean. Updated localized JS writes `.booking-portal-old-word` so the stroke is retained. ARIA and reduced motion preserved. No effect on protected `?key` or owner previews, booking calendar, Sonny or custom quote.
- Homepage EN/ES `HomeMotionInterlude`: use the existing WebGL model and scroll day/night transitions, improve 3D house materials, roof/window contrast and phone camera framing; mirror colors/details in SVG fallback. No new static image or checkout operation. GitHub Pages only.
- Browser regression: `qa-demo-hero-portal-proof.mjs` checks localized old-only line geometry and parent/final opacity; `qa-home-time-of-day.mjs` checks rebalanced 3D lighting and phone composition. Requires production GitHub Pages verification.

## 2026-10-16 — Public booking service choice and mobile check controls
- Only public unkeyed `/booking-demo-reset.html` shared by official demo request emails and The Launch Era landing. Protected `/lead-private-preview.html?key=...`, owner, CB Depot, real Cleaning App and Stripe unchanged.
- Owner iPhone screenshot: selecting service required scrolling past six photo cards and large quote panel to find disabled-at-first bottom `Continue`. The final hero replacement headline sometimes had the old strike still overlaying the new word. The details page used large native iOS dropdowns for bedrooms, bathrooms and frequency with weak label/input contrast.
- Every selectable service photo now has a clearly outlined check square that turns blue upon selection; selecting a service automatically goes to Step 2, with existing `Back` restoring exact `aria-pressed` choice and no unrelated scroll. Original `#chooseNext` remains wired for compatibility but is visually hidden in this public sample, retaining sample pricing note. The custom quote keeps its pre-existing direct-to-Step-2 path.
- Bedrooms, bathrooms and cleaning frequency now show accessible **single-choice checkbox-like radios** (never multi-select) in compact blue rounded rows. The original hidden `#beds`, `#baths`, `#frequency` select elements are synchronized by radio change for existing review, Son(n)y prefill, pricing and session-only tracker. Name, email, ZIP and date remain typed/appropriate fields; no checkboxes for text data. UpdateWords already handles `data-i18n` on frequency label spans.
- Hero replacement word stroke now fades out entirely before final word stays in view, improved dark blue contrast and reduced-motion compatibility; no image or transition changes.
- UI CSS is appended to existing last-loaded `tle-booking-bubbles-continuity.css`; hero contrast is appended to `tle-demo-hero-portal.css`; both cache-busted to avoid stale mobile Safari. Browser regression covers 360,390,820,1024,1440, English/Spanish, checked radio-to-select syncing and direct service step, hero strike cleanup and no live writes.


## 2026-10-16 — Slower window zoom on the shared public Booking Demo
- **Scope:** The unkeyed public/email demo at `/booking-demo-reset.html` only. Paid `?key`, owner previews, homepage, hero photo, blue bubbles, sample booking, calendar, quote controls and Sonny are unchanged.
- **Source:** `tle-demo-hero-portal.js` uses scroll progress over a 205svh sticky hero instead of 146svh phone / 156svh desktop. Zoom waits through first 4% of scroll and the photograph fades later. Window click animates to 90% of sticky travel over **2800ms**, instead of browser-dependent near-instant smooth scrolling. Wheel, touch and keyboard cancel scripted motion. Reduced-motion remains immediate.
- **QA:** HTML cache-busts both changed assets; `qa-demo-hero-portal-proof.mjs` checks the first 550ms, and `qa-booking-demo-clean-reset.mjs` checks scroll travel. Jessie email lead magnet stays sample-only. Canonical GitHub Pages route: `https://thelaunchera.com/booking-demo-reset.html?lang=en`.

## 2026-10-16 — Public homepage cleaner photo moved up on phones
- Public `/` and `/es/` homepages <=767px only. Original `#hero-next` link and animation remain; fewer vertical gaps place existing photo ~37px closer to “See how it works”. Original image, notifications, CTA, desktop/tablet and private routes unchanged.
- Sources `public/assets/tle-hero-scroll.css` and global stylesheet cache in `src/routes/__root.tsx`. Full PR #185 browser QA passed prior to promoting these two identical source changes directly to main; did not merge competing incident-log edits from ongoing work. Production-domain Pages deployment verification required.

## 2026-10-16 — Personalized business in booking photo hero / window before-and-after
- **Only** public `/booking-demo-reset.html`, also reached via emailed `/lead-private-preview.html?business=...&area=...&lang=en|es`; paid buyer `?key=`, owner `owner_preview=1`, tenant and CB Depot templates untouched.
- `tle-demo-reset-lead-magnet.js` safely (textContent, no HTML injection) populates `#bookingPortalCompany` and `#bookingPortalCompanyFinal` from the EXISTING resolved business query/lead mapping, falling back to the explicitly fictional `Sunshine Cleaning Demo` when no business is provided. The original lead context IDs remain in DOM for existing QA/session handoff but `#leadContext` stays hidden visually; no duplicate brand panel in the booking form. Area, source, rid and customer personalization remain unchanged in existing state and tracker.
- The main booking form intro now displays **only** `A simpler way to book a clean.` (ES `Una forma más sencilla de reservar una limpieza.`) as the heading, then the existing important simulation disclaimer and service chooser; removes the redundant eyebrow and extra paragraph. Photo hero, blue bubbles, buttons and Sonny stay.
- The third illustrative comparison card replaces the subdued vanity/bathroom example with the **existing matched window-track source pair** `/assets/demo-transformations/track-before.webp` + `track-after.webp`, already generated by `scripts/build_demo_photo_assets.py` from the owner's paired library. Keep the accessible comparison range, disclosures (illustrative, not verified client work), EN/ES title/aria-label and three cards.
- Page cache-bust for the modified hero CSS/JS; `qa-demo-hero-portal-proof.mjs` validates both hero scenes, no duplicate client panel, default fictional brand, third paired images/EN-ES labels, and booking flow; `qa-clean-booking-lead-magnet.mjs` validates official email business/area and the new asset link. Deploy and verify official site before success claim.

## 2026-10-16 — Continuous blue bubbles across public and emailed booking demo
- **Owner:** `public/booking-demo-reset.html` only; public website and Jessie’s personalized email leads share this route. Keyed and owner-preview client pages on `lead-private-preview.html` stay isolated.
- **UI:** `public/assets/tle-booking-bubbles-continuity.css` layers a sky-blue backdrop throughout the demo, restores the previous seven softly floating translucent bubble design in a three-step chapter directly after the approved photographic portal hero, and carries matching circles into the **single** working custom quote card. Reviews and illustrative before/after remain with blue-tinted surfaces; Sonny retains the single functional robot-head bubble. EN/ES strings live in the existing hero portal controller.
- **Actions:** Story link `#bookingPage` navigates to the existing booking wizard; real `#customQuote` continues its existing sample-only action. No live emails, purchases, appointments or client data writes. Browser QA checks mobile/tablet/desktop, reduced motion, language and contrast.
- **Target:** Only public unkeyed `/lead-private-preview.html` → `/booking-demo-reset.html` used by the official website and personalized email links. Keyed buyer/owner previews bypass this CSS entirely.
- **Cause:** `tle-demo-hero-portal.css` had a higher-specificity fixed Sonny override that hid the approved robot and rendered a wide "Try Sonny" pill. The initial portal lasted ~195svh/170svh with heavy haze and late reveal; white proof/service cards felt unrelated and too inset on phones.
- **Fix:** Add one last-loaded `public/assets/tle-booking-premium-refresh.css`, scoped to public demo only, leaving original chat logic and only ONE `.sonny` element. Closed: circular 61–66px blue robot from `/assets/lead-demo/ai-demo-robot.webp`, click and keyboard open the native `#sonnyToggle`; open: same functional chat with close control. Accessible EN/ES title/aria-label in `tle-demo-reset-lead-magnet.js`. Never create duplicate chat, automatic pop-up or actual booking.
- **Cards:** Same light powder-blue background and blue outlines, ~22–29px corner radius, subtle shadow, same look across `.service`, `.flow`, `.booking-review`, `.booking-compare-card`, `.custom`; reduce shell margins to ~12px on phone while retaining form width/CTA visibility. No fake testimonies, prices or operations altered.
- **Hero:** Keep original approved photo, window click/scroll, matched backing photo and headline, while shorten sticky portal to ~146–156svh, cap scale at 4.35 and reveal the second scene by ~70% rather than ~82%; lighten blue mist for photo clarity, still respect reduced motion. Retain original hero CTA to the booking form and its real Sonny helper.
- **QA:** Expanded `qa-booking-demo-clean-reset.mjs` checks bubble geometry, live click, original robot load, blue card radius/outline, phone margins and hero height at EN/ES 360/390/820/1440. Also run route safety and `qa-demo-hero-portal-proof.mjs`. No email, checkout, Supabase or tenant writes.

## 2026-10-16 — Public Booking Demo calendar responsive width fix
- **Problem verified:** Owner's Chrome desktop photos showed a 430px appointment card floating inside a much wider Booking Demo flow, with tiny full-month dates and hour wheels plus large empty gutters. The root selector `#tleBookingAppointment` was capped at `max-width:430px` on **all** devices. Other client tenant calendars are unrelated.
- **Scoped fix:** Only `public/booking-demo-reset.html` unkeyed sample (and canonical emailed `/lead-private-preview.html` redirect) loads the new desktop calendar CSS/JS cache `responsive2`. `tle-booking-month-wheel.js` wraps the **existing** date controls and existing time wheels in `.appt-date-pane` and `.appt-time-pane`; no handlers, availability, states, form fields or booking APIs changed. Same full-month/7-day keyboard calendar, same minute increments and same no-live-booking sheet.
- **Design:** `#tleBookingAppointment` fills its booking form up to 1060px (instead of 430px). At >=800px, month and time wheels are displayed as separate balanced columns inside a pale-blue outlined card with larger date targets, a visible confirmation CTA and no empty exterior gutters. Under 800px, date/time stack; on phones the card uses nearly all available width without horizontal scroll. Sheet grows to 640px desktop; remains bottom sheet on phone.
- **Guard:** Updated `qa-booking-month-wheel.mjs` asserts actual bounding boxes at 360/390/820/1024/1440, side-by-side columns desktop, mobile stacking, calendar targets, no overflow; exercises date, iOS-style wheel, keyboard, confirmation, sample Command Center and buyer exclusion. `qa-clean-booking-lead-magnet.mjs` tracks the new versioned CSS link. Check visual QA, route safety and Pages deploy before user verification.

## 2026-10-16 — Shared Booking Demo visual continuity (Sonny head-only / blue cards / clearer portal)
- **Target:** Only public unkeyed `/lead-private-preview.html` → `/booking-demo-reset.html` used by the official website and personalized email links. Keyed buyer/owner previews bypass this CSS entirely.
- **Cause:** `tle-demo-hero-portal.css` had a higher-specificity fixed Sonny override that hid the approved robot and rendered a wide "Try Sonny" pill. The initial portal lasted ~195svh/170svh with heavy haze and late reveal; white proof/service cards felt unrelated and too inset on phones.
- **Fix:** Add one last-loaded `public/assets/tle-booking-premium-refresh.css`, scoped to public demo only, leaving original chat logic and only ONE `.sonny` element. Closed: circular 61–66px blue robot from `/assets/lead-demo/ai-demo-robot.webp`, click and keyboard open the native `#sonnyToggle`; open: same functional chat with close control. Accessible EN/ES title/aria-label in `tle-demo-reset-lead-magnet.js`. Never create duplicate chat, automatic pop-up or actual booking.
- **Cards:** Same light powder-blue background and blue outlines, ~22–29px corner radius, subtle shadow, same look across `.service`, `.flow`, `.booking-review`, `.booking-compare-card`, `.custom`; reduce shell margins to ~12px on phone while retaining form width/CTA visibility. No fake testimonies, prices or operations altered.
- **Hero:** Keep original approved photo, window click/scroll, matched backing photo and headline, while shorten sticky portal to ~146–156svh, cap scale at 4.35 and reveal the second scene by ~70% rather than ~82%; lighten blue mist for photo clarity, still respect reduced motion. Retain original hero CTA to the booking form and its real Sonny helper.
- **QA:** Expanded `qa-booking-demo-clean-reset.mjs` checks bubble geometry, live click, original robot load, blue card radius/outline, phone margins and hero height at EN/ES 360/390/820/1440. Also run route safety and `qa-demo-hero-portal-proof.mjs`. No email, checkout, Supabase or tenant writes.

## Sonny avatar restored in clean Booking Demo (2026-10-16)
- **One in-page Sonny, original avatar:** `/lead-private-preview.html` (without `key` or `owner_preview=1`) redirects to `/booking-demo-reset.html`, shared by the website and personalized email links. `public/booking-demo-reset.html` restores the owner-approved blue robot from `/assets/lead-demo/ai-demo-robot.webp` beside the existing Sonny title and `#sonnyToggle` button.
- **No duplicate bubble:** Existing `public/assets/tle-demo-reset-lead-magnet.js` retains complete ownership of Sonny's current chat, EN/ES words, simulated booking and no-send behavior. The clean reset already presents the Sonny card near the viewport bottom; do not add a second floating robot, welcome overlay or old v12/v49 scripts.
- **QA:** `scripts/qa-booking-demo-clean-reset.mjs` verifies the icon loads and the existing Sonny button opens/closes its single chat across phone/tablet/desktop in EN/ES. No effect on paid buyer `?key` or private `owner_preview=1` routes.

## Public Booking lead magnet: full-month calendar + wheel (2026-10-16)
- **Owner/route:** `/lead-private-preview.html?business=...&area=...&lang=...` redirects only unkeyed leads to `/booking-demo-reset.html`; same demo sent by Jessie. `?key=` and `?owner_preview=1` remain on original private buyer template.
- **Step:** `#detailsPanel` keeps its existing `#preferredDate` native field, form validation and `#reviewNext`; `tle-booking-month-wheel.js/css` adds a seven-column full-month calendar, 1–12 hour / minutes in five-minute increments / AM-PM scroll-snap wheels (touch, desktop drag, keyboard), a compact sticky time CTA and a small confirmation sheet. The sheet validates through original form review, and `#tlePreferredTime` goes to example session tracker only. No *real* slot availability, booking, payment or email submissions.
- **Visual isolation:** only `.service-media img` gets a 1.065x hover zoom; no gallery, hero, or page-wide zoom. Blue/ink theme, Sonny, proof photo pairs and bilingual hero are preserved.
- **QA:** `scripts/qa-booking-month-wheel.mjs`, `.github/workflows/booking-month-wheel-qa.yml` test EN/ES 360/390/820/1440 plus keyboard, day reset, dialog focus, optional sample time, customer isolation and no writes. Current public booking and lead-magnet browser suites remain mandatory.

## Homepage connected workflow illustration (2026-10-16)
- Scope: public EN / and ES /es/ homepages only. No changes to booking demo, checkout, public Luna Bloom sample, private Command Centers or customer records.
- Hero: HeroConnectionBackdrop stays under the existing scaled hero photo, with small blue dashed lines, two labels, pointer-events:none; hidden on phone and reduced-motion. Original sticky reveal and personalized-demo link remain.
- Homepage Booking section: a bilingual five-step diagram replaces only the oversized ProductExplorer *presentation*: customer request, private Command Center, owner quote review, up to two eligible follow-ups, then owner confirms final booking. No invented live CRM state or collaborative users. ProductExplorer component remains in source and can be used elsewhere.
- QA: src/components/connected-booking-flow.tsx/css; scripts/qa-connected-booking-flow.mjs; .github/workflows/connected-booking-flow-qa.yml; responsive EN/ES 360/390/820/1024/1440 and reduced motion. CI, deploy and iPad confirmation before claiming complete.

## Public Luna Bloom demo v47 — corrected HERO-only motion and empty-space fix (2026-10-16)
- **Source:** `public/lead-private-preview.html` imports `tle-demo-drive-flip-v46.js/css` for 5 locally hosted Drive home photographs and swaps the actual images with GSAP 3 Flip. Only in unkeyed sample route (`?lang=en/es`); `?key` and `?owner_preview=1` are excluded.
- **Correction to v46 interpretation:** user wanted short rotating words ON THE CURRENT HERO PHOTO for each of the five houses, **not** additional text on seven service photo buttons. `tle-demo-photo-words-v46.js/css` are no longer imported. `tle-demo-hero-copy-v47.js/css` append one phrase to the hero's existing live caption; it updates on thumbnail swapping, with three 6s words offset 0/2/4s and first-word-only reduced-motion / screen-reader fallback.
- **Hero readability:** update actual **visible** `h1.demo-headline` (not hidden `.demo-hero-tagline`) to two short lines (ES "Vuelve a casa. Disfruta más."; EN "Come home. Feel good."); shorten subcopy/CTA and ensure H1, subcopy, and button stay in hero bounds on iPhone. Raise gallery stacking above booking section to avoid intercepting thumb/CTA clicks, but keep overflow visible for GSAP Flip.
- **Blank gap root cause:** commercial `Post-Construction` button is intentionally hidden and aria-hidden, but photo layout `display:block !important` was overriding [hidden], leaving a full 400-545px blank card in the CSS grid. New high-specificity selector hides only these hidden buttons. All visible business services and quote paths remain intact; no original form/price/booking changes.
- **QA:** `scripts/qa-demo-drive-flip-v46.mjs` (updated to expect human headline after Flip), `scripts/qa-demo-hero-v47.mjs` (bounds, caption, click, hidden blank, private isolation, EN/ES widths 360/390/820/1440, reduced/normal motion), `scripts/qa-demo-natural-v45.mjs` (current natural service flow), relevant workflow and safety guard. Never claim full production verified until latest Actions Pages deploy and browser results complete.
- **Supersedes:** prior v46 route-map recommendation of rotating copy in every individual service card. Those files remain in history only and are not loaded.

## Mobile homepage centering fix (2026-10-16)
- **Scope**: only The Launch Era EN/ES public homepages, not customer sites, Command Centers, demo, or checkout.
- **Cause verified**: EN 390px browser viewport previously produced 415px root scrollWidth; 360px EN produced 398px and 360px ES produced 373px. Final marketing CTA ripple scaled to 134% and projected outside the mobile gutters, moving the whole page sideways.
- **Fix**: `public/assets/tle-marketing-cta-motion.css` scopes the ripple to `tle-final-mobile-safe-pulse` on `.sales-home .final-section` below 768px. Keeps the live CTA, spinning border, links, and original design; root stylesheet cache key `20261016-3`.
- **QA**: `scripts/qa-homepage-horizontal-centering.mjs` via the Homepage Booking Tone QA CI job checks EN/ES at 360/390/414/768, mobile/touch and desktop simulation, all 4 vertical phases. Prior branch passed 64/64 at 0px overflow; final deployment requires the same gate. Do not substitute global `overflow-x:hidden` for a real layout fix.

## Fictional cleaning demo v46 — rotating human lines on photographs (2026-10-16)
- **Scope:** only unkeyed EN/ES `/lead-private-preview.html`; guard against `?key=` and `?owner_preview=1`. No changes to CB Depot, customer previews, billing, Cleaning App or private Command Center.
- **Files:** `public/assets/tle-demo-photo-words-v46.js/css` loaded last in the public demo; adds microcopy **inside seven existing real photo service buttons** (3 residential and 4 commercial). Original button onclick, service labels, photos/source Drive ids, price estimates, quote and calendar untouched. Never use fake annual savings or a hero booking calendar.
- **Copy:** three distinct EN/ES rotating words per photo with short contextual prefix (e.g. Home feels fresh/calm/yours, Tu hogar más fresco/cómodo/tranquilo). On the image upper-left only, no pills/cards or reintroduced outer borders. Each word shares a 6-second rotation with 0s/2s/4s offsets, `perspective:520px`, 3D transform and opacity. The first word remains accessible; other choices are `aria-hidden`. Under `prefers-reduced-motion` stop animation and display the first word.
- **Regression:** `scripts/qa-demo-natural-v45.mjs` now checks all seven photos, language, original buttons, 3 words per photo, screen-reader annotations, reduced/normal motion and no client copy. `.github/workflows/demo-editorial-v44-qa.yml` watches v46 assets. The inherited custom quote option is a borderless inline row rather than the old v34 floating tile.
- **Deploy:** GitHub Pages from main; check current Actions job and site before claiming latest revision published.

## Public demo v44 — Welcome single-photo hero and open services (2026-10-16)
- **Only surface:** `https://thelaunchera.com/lead-private-preview.html?lang=en|es` in unkeyed public sample mode. Never render on `?key=`, `?owner_preview=1`, personalized client demos, real client bookings, Command Center, app or CB Depot.
- **Assets:** `public/assets/tle-demo-editorial-v44.css/js` loaded after the v43 booking ink guard inside `public/lead-private-preview.html`. Preserve the existing v42 zoom and native stacked navigation; neither public service onclick nor quote/card price nor date/calendar handler is replaced.
- **Hero:** the original `#leadHero .demo-cb-hero-media img` is the only visible resting photo. The `.tle-v42-window` is a translucent button labeled `Welcome ↗` / `Bienvenidos ↗` over that same photo (no separate background image) and sits away from the heading/subheading. `.tle-v42-second-scene` uses the **same** `/assets/cleaning-demo/hero-cleaner-original.jpg` during zoom. Clicking the portal invokes the existing `.demo-hero-cta` after motion; reduced-motion skips the zoom. Keep original hero CTA working.
- **Open services:** no outer square bordered card or thick frame. `#main .tle-v44-intro` provides one `Choose your cleaning` / `Elige tu limpieza` headline + short subtitle; hide legacy duplicate question/disclaimers/progress only while `#main.on`. Keep step/progress and accessibility once a specific service is chosen. The two headings become `For your home` / `Para tu hogar` and `For your business` / `Para tu negocio` without extraneous eyebrow/hint or crossing divider.
- **Service gallery:** same original seven photo buttons/estimates with 0px borders, larger card heights, bottom-gradient white copy and rounded photo corners, one-column mobile and two-column desktop. No fake annual-saving plan or hero calendar. Service-specific date controls stay **inside** residential/quote/commercial request.
- **QA:** `scripts/qa-demo-editorial-v44.mjs` + `.github/workflows/demo-editorial-v44-qa.yml` verify image identity, no text overlap, large frameless cards, EN/ES, 360/390/820/1440, unchanged onclick request, no writes, buyer isolation, reduced and normal motion. Also run existing route guard and v42 booking/calendar QA.

## Public demo booking contrast v43 — first-frame ink guard (2026-10-16)
- **Scope**: `/lead-private-preview.html` public unkeyed EN/ES demo. Never mount in `?key=` buyer/private previews, `?owner_preview=1`, client preview, Command Center or Cleaning App.
- **Files**: `public/assets/tle-demo-booking-ink-v43.js/css`; stylesheet loaded after v38 on the demo page, and defer script only affects `html.demo-editorial.tle-demo-v42.tle-demo-booking-active`.
- **Purpose**: prevent a legacy dark-theme color transition from displaying white `#title` and `.tle-client-progress-step` over light booking surfaces during the initial frame. Force accessible dark ink `#194761` and disable only their color transition while the user is inside Booking Studio. Restore prior inline color/transition on exit so image-overlay hero remains unaffected.
- **Release validation**: `scripts/qa-demo-redesign-v42.mjs` asserts immediate text ink, service routes, calendar placement, no POST, and customer isolation at 360/390/820/1440 EN/ES; runs 38917304421 and 38917304385 passed. `scripts/qa-demo-editorial-v7.mjs` now checks v42 approved layout rather than removed category tabs. Review general legacy responsive regressions separately.

## Verified marketing form confirmations and contact CRM guard (2026-10-16)
- Public contact forms EN homepage `/#contacto`, `/help/`, ES `/es/#contacto` (including 1:1 guidance request) and EN/ES Free Cleaning Lead Tracker render the shared, accessible `SuccessConfirmation` component only after HTTP 2xx + `ok:true`. Contact uses compact 480px max card with 58px check emblem; freebie uses wider variant. Ring/check/row animations respect reduced motion. Contact receipt lists entered name/business/service/reply address and accurately promises team follow-up, **not** a booking or automatically delivered email; freebie distinguishes `email_sent:true` from unconfirmed email delivery. Existing primary marketing CTA and original `MorphSubmit` loading/error feedback remain. Failed POST shows visible error and allows manual retry, no automatic resubmit.
- Production database `public.tle_crm_capture_tle_inquiry()` had non-short-circuit-safe `tg_table_name='personalized_demo_requests' AND new.goal` expression; trigger on `tle_contact_leads` threw SQLSTATE 42703, rolling back contact writes (verified 500 logs). Fixed by nesting `new.goal` access strictly inside demo-table branch without changing CRM source links or client boundaries. Current DDL mirrored at `supabase/migrations/20261016143000_fix_tle_crm_capture_goal_guard.sql`. No failed real submissions were replayed, and no test emails were sent.
- Regression: `scripts/qa-verified-success.mjs`, `scripts/qa-marketing-cta-motion.mjs` plus intercepted success/500 browser tests, production build, route integrity and responsive screenshots at 360/390/820/1024/1440. Do not claim a real new contact reached the team until end-to-end provider verification.


## Public marketing footer theme + compact verified purchase proof (2026-10-16)
- **Scope:** `SiteFooter` on The Launch Era's public English and Spanish marketing pages. Real footer links (Solutions/How It Works/Contact/Privacy/Terms), newsletter form and footer logo remain single-instance; no duplicate interactive DOM, emails, routes, checkout, private Command Center or tenant content.
- **Files:** `src/components/site-shell.tsx`, `public/assets/tle-footer-theme-sweep.css?v=20261016-4` explicitly loaded after global/newsletter styles. A native `role="switch"`, `aria-checked` control in the footer-bottom toggles light ivory vs Soft Black. Initial choice honors `prefers-color-scheme`, with `localStorage` override (`tle_footer_theme_v1`). Switch saves preference across routes; sun/moon thumb slides ~20px with gentle 590ms spring. An opaque 900ms expanding/contracting circular view transition originates at the actual toggle center. Browsers without View Transitions use a dark clipped background layer; reduced-motion uses crossfade/no spring. The underlying navigation and newsletter remain fully interactive in one tree.
- **Purchase-proof overlap:** `public/assets/tle-purchase-proof.css/js` uses narrower 221px mobile width, 244px desktop, original verified-only Supabase signal and 4s dismissal. Notice will not appear while the footer is visible and dismisses on scrolling into it, to protect newsletter, links and Jessie. Cache-busted `v=20261016-mini3` in `__root.tsx`; does not invent purchases.
- **QA:** `scripts/qa-footer-theme-sweep.mjs` in Pages pipeline and isolated `Footer Theme QA` GitHub workflow (`scripts/qa-footer-theme-browser.mjs --browser`) check EN/ES at 390/1440, persistence, accessibility, link contrast, all real routes and one newsletter form, without sending forms. Broad Website Responsive QA is a separate suite with known unrelated failures. Final on-device iPhone Safari QA still required.

## Public Contact Form 500 root-cause repair verification (2026-10-16)
- Source paths unchanged: EN `/#contacto`, `/help/`; ES `/es/#contacto`; POST `tle-contact` with existing name/business/email/service/message/source/language payload. These are real database backed forms, not checkout.
- Production `tle-contact` returned HTTP 500 on failed attempts around 14:05-14:10 UTC; Supabase function logs show Postgres 42703 `record "new" has no field "goal"` during `tle_contact_leads` insert. The downstream trigger `tle_crm_capture_tle_inquiry()` had incorrectly accessed demo-only `new.goal` for contact submissions, aborting the primary contact insert.
- Current deployed trigger definition gates `new.goal` access by `tg_table_name='personalized_demo_requests'` (migration recorded in live logs). A production SQL isolated fixture activated real INSERT triggers then deliberately rolled back via exception; insertion completed, no exception besides expected rollback, and verified **zero** retained fixture records. No real inquiry, outbound email, booking or purchase was created. This confirms trigger-chain repair, not external provider delivery; an independently verified genuine user-submit success is still pending.
- Never loosen consent, leak server errors or mark failed requests as sent. Backend trigger errors must not silently create duplicate customer emails. Do not reintroduce unsafeguarded demo goal access for other trigger table kinds.

## Public Contact Form three-step progress and sideways transitions (2026-10-16)
- **Only public marketing contact:** EN homepage `/#contacto`, `/help/` and ES homepage `/es/#contacto`. Existing service intakes, newsletter, booking/demo forms, Cleaning App, private Command Center and CB Depot are excluded.
- **Implementation:** Shared React `src/components/contact-stepper.tsx` and scoped `contact-stepper.css`. Steps Contact → Business → Message (Contacto → Negocio → Mensaje), top 3-column dot progress and 2px blue line with 560ms transform fill, horizontally sliding 300%-width track with `translateX(-step * 100% / 3)`. Current dot accent ring/scale; completed dots fill. Mobile stacked field layout, reduced-motion removes transitions. Every inactive fieldset is `inert` and `aria-hidden`; status announces `Step X of 3` and new step focuses first field. Each step validates before Next and Back retains entered values.
- **Existing send preserved:** Parent EN `ContactForm` and ES `SpanishContact` continue to POST the same field names and JSON contract to `tle-contact`, with unchanged `source`, `language`, `help_needed`, and optional post-purchase setup-guidance request handling. Only on final step does the existing `MorphSubmit` perform real send; its success/error state and `Send another inquiry` remain unchanged. No fake success, no new submissions, emails or payments.
- **Regression:** `scripts/qa-marketing-cta-motion.mjs --browser` now advances the new steps, tests validation/Back retention and uses intercepted mock delivery; run `node scripts/qa-route-integrity.mjs --static`, build and EN/ES browser QA before declaring live. Production rollout must be independently verified.

## Public demo v42 — original service chooser & hero calendar removed (2026-10-16)
- **Scope:** `/lead-private-preview.html` public unkeyed sample only, EN/ES. No `?key` buyer, `?owner_preview=1`, Command Center, checkout, app or tenant changes.
- **Source:** `public/assets/tle-demo-redesign-v42.js/css` loaded by scoped sample loader `tle-demo-magical-clean-v27.js` and imported by `tle-demo-stack-nav-v38.css`. Removed JS injection and CSS imports for rejected v41 hero calendar, v41 savings plan selector and v40 Residential/Business segmented control.
- **Hero:** existing photo/copy/CTA preserved; new visible, keyboard-accessible photographic framed window shows a preview of the next scene. Clicking zooms the front photo toward the window and fades to the matching photo/headline for ~1.47s, then invokes existing services CTA. Reduced-motion goes straight to CTA. No 3D library, no extra booking write.
- **Services:** deleted old category switch in the public sample; *both* existing original residential and commercial service lists remain accessible under elegant editorial heading sections, with their original service buttons/intakes and estimate/quote actions. Condensed photo cards in a 2-column desktop/1-column mobile grid. `setCategory` still updates existing state for assistant and template compatibility; list hidden state is made visible in public sample only. Do not remove real client category handlers.
- **Calendar:** only in actual request step, next to `#date` (residential), `#qdate` (home quote), `#cdate` (commercial). Opens on explicit date-trigger click, disables past days, optionally chooses existing valid time, updates original hidden sample date/time form fields; the request is not completed or booked. Original forms retain review/submit semantics.
- **QA:** `scripts/qa-demo-redesign-v42.mjs` in `.github/workflows/demo-inline-v41-qa.yml` (workflow renamed to Demo Services and Date Picker QA), plus v38 stack navigation, route integrity and existing editorial regression. Browser EN/ES 360/390/820/1440 and no network POST.

## Shared public FAQ topic tabs (2026-10-16)
- **Public EN/ES only:** shared marketing FAQ in homepage `/#faq`, website automation and virtual assistant pages, plus Booking Automation + Command Center sales FAQ. The current Cleaning App public landing renders its own FAQ using `CleaningAppEditorial` (not the older unused `ServiceSales` app path).
- **Source:** `src/components/faq-topic-tabs.tsx` and scoped `faq-topic-tabs.css`, consumed by existing `service-faq.tsx`, `home-sales.tsx`, `service-sales.tsx`. Existing question/answer text, accordions, checkout and demos are preserved; general privacy questions link to the existing public EN/ES Privacy Policy. No new routes or backend actions.
- **UX:** three Billing/Account/Privacy tabs (Pagos/Cuenta/Privacidad in ES), visible 2.5px moving blue underline, horizontal fade/slide of absolutely stacked panels, measured active height, native `details/summary` accordions. Tabs use roving tabindex, Left/Right/Home/End, paired `aria-controls`/`aria-labelledby`, `inert` inactive panels, focus-visible rings and reduced-motion instant state.
- **Release checks:** `node scripts/qa-faq-topic-tabs.mjs` in Pages build plus `node scripts/qa-route-integrity.mjs --static`; browser review of EN/ES 360/390/820/1024/1440 px and real keyboard/reduced-motion navigation. No private Command Center or client tenant changes.

# ROUTE_MAP.md — The Launch Era route & button registry

## Homepage 3-step shared-element details (2026-10-16)
- **Public EN `/` and ES `/es/` only:** `ProcessSection` and the Spanish home process area now mount the same `ProcessSteps` component (`src/components/process-view-transitions.tsx`) and locally scoped CSS. Each existing step becomes a native button with a blue thumbnail that expands into an informational dialog hero through the View Transitions API; measured FLIP animates where unsupported, and reduced-motion uses an instant state swap. The original three step messages and `#contacto` real forms remain, no new path or backend.
- **Accessibility:** dialog, Escape and close, backdrop click, focus trap/return, unique view-transition-name for the active pair, visible focus rings, EN/ES detail text. No checkout, demo, email, client data or Command Center behavior is changed.
- **QA gate:** `node scripts/qa-process-view-transitions.mjs`, Vitest interactive tests, `bun run build`, `node scripts/qa-route-integrity.mjs --static`, and Playwright at 390/820/1440 in EN/ES plus reduced-motion and normal-motion. New dedicated CI runs on the feature PR/main. Browser/live publication must be verified separately.


## Public fictional booking demo: inline calendar + cleaning frequency selector (2026-10-16)
- **Surface:** `/lead-private-preview.html?lang=en|es` only without a buyer `key` or `owner_preview=1`; code: `public/assets/tle-demo-inline-booking-v41.js/css`, `tle-demo-frequency-v41.js/css` and `tle-demo-readability-v41.css`. CSS is imported by the existing v38 sample style. JavaScript is loaded from the existing sample-only v27 loader after the page load.
- **Hero:** a responsive photo-led headline alongside a white calendar card on wide screens; on phone and tablet the card sits below the untouched photo. Real month dates; elapsed dates disabled; keyboard and touch day/time selection. Confirm switches to "Booked in demo", explicitly says nothing was booked or sent and only pre-fills local date and time fields. The real service selection and form still require deliberate visitor action; no network writes.
- **Frequency comparison:** three radio-semantic options One time / Weekly / Biweekly with arrow-key roving tabindex, sample starting price for Standard Cleaning ($120 per one-time visit), existing example discounts of 15% weekly and 10% biweekly, and illustrative annual savings of $936 (52 visits) and $312 (26 visits). Does not promise an actual contracted subscription/price, no new payment, invoice, lead or order. Hides in Business/Commercial category. "Customize" opens the existing residential flow and selects the chosen frequency.
- **Screenshot repair:** the white active Home/Residential pill must show dark-blue text; the booking studio background is powder blue rather than black. Existing service-card photo legibility is unchanged. Scoped CSS never themes client previews or CB Depot.
- **QA:** `scripts/qa-demo-inline-widgets-v41.mjs`, dedicated workflow `demo-inline-v41-qa.yml`, plus existing native navigation and route integrity checks. Verify EN/ES on phone/tablet/desktop and production only after deployment. No live booking/email/checkout test.



## Public pricing and true savings motion (2026-10-16)
- EN `/ai-booking-assistant/` and ES `/es/ai-booking-assistant/`: three published offers, `ai-booking` $49 setup + $19/mo, `ai-business` $69 setup + $25/mo, `ai-followup` $29 setup + $12/mo. Middle featured card is **AI Business** ("Best value/Mejor valor"), not an unsupported popularity ranking. Existing Stripe checkout URLs preserved; demo unchanged.
- The combined plan saves $6 per billed month vs the $19+$12 individual monthly plans; only that selected plan shows `Save $72/yr` as the annualized difference over 12 monthly charges. Explicit on-page note says it is **not** an annual subscription discount; there is no annual billing option or unapproved plan. Other selections display no savings badge.
- Assets: `public/assets/tle-pricing-motion.css` and `public/assets/tle-pricing-motion.js`. Animated 1.5px gradient border, 600ms featured spring, verified feature bullets, 590ms white sliding segmented control, 760ms badge pop; exact DOM prices, real radio semantics, arrow/Home/End keyboard, focus and `aria-live`; reduced motion fully supported. Mobile scale reduced to avoid clipping.
- Original genuine conditional homepage/EN/ES sales discount badges (including 30% and independently server-verified 40% joint setup promotion) receive scoped entrance reveal; never show or create a discount if upstream eligibility or component does not render it. Existing non-sale prices, sale dates, cart endpoints and popup logic are untouched. JS runs after root React hydration, not inside demos, Command Center or checkout; no new payment, customer or analytics calls.
- QA guard: `scripts/qa-public-pricing-motion.mjs` + `.github/workflows/public-pricing-motion-qa.yml` static/build/Playwright on EN/ES five widths, keyboard, actual checkout URLs, reduced motion, no overflow, no test purchases. Production rollout is separately confirmed only after Pages deploy and live assets/HTML are verified.

## Homepage time-of-day diorama + kinetic headline (2026-10-16)
- **Scope:** public EN homepage / and Spanish homepage /es/ only. New reusable component src/components/home-motion-interlude.tsx is inserted directly after the existing Booking Page / Command Center / Follow-ups ProductExplorer and before ProcessSection. No booking demo, live booking action, checkout, protected Command Center, client tenant, auth or backend route is altered.
- **Assets:** scoped src/components/home-motion-interlude.css and lazy-loaded public/assets/tle-home-time-of-day.js; the latter imports Three.js and its RoundedBoxGeometry/RoomEnvironment add-ons on demand. The React section always renders bilingual accessible copy plus static inline SVG fallback, so a blocked CDN or unavailable WebGL does not hide essential content.
- **Motion:** four daypart chapters scroll through day/dusk/night, with island/house/trees, sun/moon/halo, 160 stars, directional light, emissive windows, environment dimming and soft orbit. Only dedicated .tle-day-night gets the changing gradient, not the body. The two-row kinetic band scrolls in opposing 25s/29s seamless loops, pauses on hover, and is static for reduced motion.
- **Safety:** renderer uses conservative mobile pixel ratio, intersection-based pause, resize observer and full GPU asset disposal on unmount. Reduced motion displays an evening scene without continuous rendering; no user data, booking, API, email, payment, third-party tracking, or actual customer activity is generated.
- **QA:** node scripts/qa-home-time-of-day.mjs, node scripts/qa-route-integrity.mjs --static, build and visual inspection of EN/ES at 360/390/820/1024/1440 with iPhone Safari, reduced motion, CDN-blocked fallback and unchanged product tabs/CTAs. Code publication and live QA must be independently confirmed.



## Homepage booking scrollytelling (2026-10-16)
- Public EN `/` and ES `/es/` only, at `#hero-next` immediately after the existing scroll-photo hero and **before** the already-eligible `SmartWelcomeBundle` promotion. No route, navigation, checkout, price, provider, or tenant change.
- Shared `BookingWalkthrough` is in `src/components/home-sales.tsx` with scoped `src/components/booking-scrollytelling.css`. Three semantic `article` sections contain real EN/ES headings and paragraphs. A 100svh sticky scene is covered by 3 × 100svh reading steps with `margin-top:-100svh`; `data-step=0|1|2` drives decorative blue shape transform and icon fades via CSS. IntersectionObserver uses `rootMargin:-45% 0px -45% 0px`; disconnects on teardown.
- Original Request/Organized/Follow-up selectors remain native buttons with accessible `aria-pressed` and now scroll to the corresponding story heading. Keyboard focus outlines and `prefers-reduced-motion:reduce` (instant state changes, no smooth scroll) are required. Scene `aria-hidden=true`, copy remains reachable in reading order. iPhone story cards use a separate lower region and should never cover the controls. No fabricated customer data or background network calls.
- Unchanged offer CTA: `/booking-bundle/?lang=en|es&bundle=ai-booking&source=smart-welcome` exists only if read-only 40% pricing eligibility is verified; optional AI remains separately priced. Do not move the offer into the pinned scene.
- CI static guard: `node scripts/qa-booking-scrollytelling.mjs` in `pages.yml`. Verify production after Pages deploy, EN/ES at 360/390/820/1024/1440px, real scroll 0→1→2, button navigation, `prefers-reduced-motion`, no horizontal overflow and bundle after story.



## Public fictional booking demo: inline calendar + cleaning frequency selector (2026-10-16)
- **Surface:** `/lead-private-preview.html?lang=en|es` only without a buyer `key` or `owner_preview=1`; code: `public/assets/tle-demo-inline-booking-v41.js/css`, `tle-demo-frequency-v41.js/css` and `tle-demo-readability-v41.css`. CSS is imported by the existing v38 sample style. JavaScript is loaded from the existing sample-only v27 loader after the page load.
- **Hero:** a responsive photo-led headline alongside a white calendar card on wide screens; on phone and tablet the card sits below the untouched photo. Real month dates; elapsed dates disabled; keyboard and touch day/time selection. Confirm switches to "Booked in demo", explicitly says nothing was booked or sent and only pre-fills local date and time fields. The real service selection and form still require deliberate visitor action; no network writes.
- **Frequency comparison:** three radio-semantic options One time / Weekly / Biweekly with arrow-key roving tabindex, sample starting price for Standard Cleaning ($120 per one-time visit), existing example discounts of 15% weekly and 10% biweekly, and illustrative annual savings of $936 (52 visits) and $312 (26 visits). Does not promise an actual contracted subscription/price, no new payment, invoice, lead or order. Hides in Business/Commercial category. "Customize" opens the existing residential flow and selects the chosen frequency.
- **Screenshot repair:** the white active Home/Residential pill must show dark-blue text; the booking studio background is powder blue rather than black. Existing service-card photo legibility is unchanged. Scoped CSS never themes client previews or CB Depot.
- **QA:** `scripts/qa-demo-inline-widgets-v41.mjs`, dedicated workflow `demo-inline-v41-qa.yml`, plus existing native navigation and route integrity checks. Verify EN/ES on phone/tablet/desktop and production only after deployment. No live booking/email/checkout test.


## Homepage time-of-day diorama + kinetic headline (2026-10-16)
- **Scope:** public EN homepage / and Spanish homepage /es/ only. New reusable component src/components/home-motion-interlude.tsx is inserted directly after the existing Booking Page / Command Center / Follow-ups ProductExplorer and before ProcessSection. No booking demo, live booking action, checkout, protected Command Center, client tenant, auth or backend route is altered.
- **Assets:** scoped src/components/home-motion-interlude.css and lazy-loaded public/assets/tle-home-time-of-day.js; the latter imports Three.js and its RoundedBoxGeometry/RoomEnvironment add-ons on demand. The React section always renders bilingual accessible copy plus static inline SVG fallback, so a blocked CDN or unavailable WebGL does not hide essential content.
- **Motion:** four daypart chapters scroll through day/dusk/night, with island/house/trees, sun/moon/halo, 160 stars, directional light, emissive windows, environment dimming and soft orbit. Only dedicated .tle-day-night gets the changing gradient, not the body. The two-row kinetic band scrolls in opposing 25s/29s seamless loops, pauses on hover, and is static for reduced motion.
- **Safety:** renderer uses conservative mobile pixel ratio, intersection-based pause, resize observer and full GPU asset disposal on unmount. Reduced motion displays an evening scene without continuous rendering; no user data, booking, API, email, payment, third-party tracking, or actual customer activity is generated.
- **QA:** node scripts/qa-home-time-of-day.mjs, node scripts/qa-route-integrity.mjs --static, build and visual inspection of EN/ES at 360/390/820/1024/1440 with iPhone Safari, reduced motion, CDN-blocked fallback and unchanged product tabs/CTAs. Code publication and live QA must be independently confirmed.



## Homepage booking scrollytelling (2026-10-16)
- Public EN `/` and ES `/es/` only, at `#hero-next` immediately after the existing scroll-photo hero and **before** the already-eligible `SmartWelcomeBundle` promotion. No route, navigation, checkout, price, provider, or tenant change.
- Shared `BookingWalkthrough` is in `src/components/home-sales.tsx` with scoped `src/components/booking-scrollytelling.css`. Three semantic `article` sections contain real EN/ES headings and paragraphs. A 100svh sticky scene is covered by 3 × 100svh reading steps with `margin-top:-100svh`; `data-step=0|1|2` drives decorative blue shape transform and icon fades via CSS. IntersectionObserver uses `rootMargin:-45% 0px -45% 0px`; disconnects on teardown.
- Original Request/Organized/Follow-up selectors remain native buttons with accessible `aria-pressed` and now scroll to the corresponding story heading. Keyboard focus outlines and `prefers-reduced-motion:reduce` (instant state changes, no smooth scroll) are required. Scene `aria-hidden=true`, copy remains reachable in reading order. iPhone story cards use a separate lower region and should never cover the controls. No fabricated customer data or background network calls.
- Unchanged offer CTA: `/booking-bundle/?lang=en|es&bundle=ai-booking&source=smart-welcome` exists only if read-only 40% pricing eligibility is verified; optional AI remains separately priced. Do not move the offer into the pinned scene.
- CI static guard: `node scripts/qa-booking-scrollytelling.mjs` in `pages.yml`. Verify production after Pages deploy, EN/ES at 360/390/820/1024/1440px, real scroll 0→1→2, button navigation, `prefers-reduced-motion`, no horizontal overflow and bundle after story.


## Public CTA visibility / cached asset fix (2026-10-16)
- Public EN/ES marketing CTA implementation existed but did not visibly communicate the promised animation: original `#D7EFFF` pulse matched the blue final chapter exactly; purchase CTA links had pulse only, not the requested moving border; CSS asset remained under `?v=20261016-1`, permitting old cached style to persist.
- Corrected shared primary CTA shell with accent `#568FB3` pulse, inner text above a 2px clipped conic border on purchase/signup CTA buttons, respecting `prefers-reduced-motion`. Preserved native links/destinations, and excluded /demo, /preview and Command Center.
- Cache-bust `/assets/tle-marketing-cta-motion.css?v=20261016-2` in `src/routes/__root.tsx` and EN/ES AI Assistants pages. Secondary demo-free gradient links and server-confirmed contact/freebie state machines unchanged.
- Added source and browser regressions for actual endcap contrast, computed pseudo-element animation, label visibility, 5 responsive widths, reduced motion and synthetic form sends without contacting production endpoints. Production live rollout must be separately verified.


## Booking Automation floating illustrative chips (2026-10-16)
- **Affected public routes only**: EN `/booking-lead-automation` and ES `/es/booking-lead-automation/`. Both render `src/components/booking-floating-chips.tsx` beside the existing heading, with its scoped `booking-floating-chips.css`.
- Four visually decorative sample activity chips (new signup, example revenue metric, example payment, message count) float on desktops; under 640px only signup + messages remain in their own layout row below the heading so neither title nor CTAs are obscured. Example disclaimer is visible in each chip; `aria-hidden=true` prevents duplicate assistive announcements. No real customer data, purchases, provider calls or analytics/events.
- Hover and click behavior of existing CTA `/booking-bundle/?lang=en|es` and personalized demo `/booking-demo/?lang=en|es` is unchanged; pricing, sale date and production copy unchanged. Motion uses CSS bobbing with staggered entry and fully disables under `prefers-reduced-motion`.
- QA: `node scripts/qa-booking-hero-floating-chips.mjs` (source guard), normal route integrity and production build; check EN/ES 360,390,820,1024,1440, reduced motion and no overflow. Live GitHub Pages verification required before marking publication complete.


## Public marketing CTA microinteractions (2026-10-16)
- Scope: active `thelaunchera/the-launch-era-new-website-` home, EN/ES service sales routes, approved AI Assistants marketing standalones, Cleaning App marketing landing, and real Contact/Lead Tracker forms only. CSS `public/assets/tle-marketing-cta-motion.css`; reusable native-anchor wrapper `src/components/marketing-cta.tsx`; real form button `src/components/morph-submit.tsx`. No changes to demos (including sample/booking demo), Command Center, owner preview, client-specific pages, checkout code or the external Cleaning App runtime.
- Purchase/signup CTAs: preserve original `href`, accessible link/keyboard behavior, icons and copy. Subtle 2.8s dual blue flat-fill ripple behind dark pill, delayed 450ms; no box-shadow animation or neon. Motion pauses on hover/focus and is omitted for reduced motion.
- Secondary non-demo `a.service-demo-link` and opt-in `.tle-cta-gradient` links receive a slow 3s soft-blue conic border with inner 2px inset cover, not applied when `href` contains demo/preview. A `#plans` AI sales anchor receives this border; its `#demo` link remains unmodified.
- Form submissions: `ContactForm` (EN help/home), `SpanishContact` and `FreebiePage` use three state `data-state=idle/loading/done` buttons with clip-path morph to circle, three staggered dots, SVG check and `aria-busy`/`aria-live` announcements. Green success is visible **only after** the existing `tle-contact`/`tle-freebie` endpoint returns successful `ok`; failure resets to idle and shows existing error text. After 1.45s of confirmation, original success panel takes over. No new send, customer data or automatic confirmation is introduced.
- Source-level assets: root stylesheet loaded after theme. Standalone `public/ai-booking-assistant/index.html` and `public/es/ai-booking-assistant/index.html` explicitly include the same CSS. No other standalone/public tenant pages include it.
- No new endpoints/destinations. Browser QA uses intercepted network responses only; never send real form submissions or create checkout sessions. Test 360,390,820,1024,1440 px, keyboard/reduced-motion and unchanged demos.

## Footer newsletter signup (2026-10-16)
- **Scope:** shared TanStack public SiteFooter for EN/ES marketing pages, source `src/components/site-shell.tsx`; no checkout, booking demo, Cleaning App, protected CRM or client-specific pages changed.
- **Assets:** `public/assets/tle-footer-newsletter.css` and `public/assets/tle-footer-newsletter.js`, both loaded by `src/routes/__root.tsx`. Native form submit handler, no widget dependencies. The form's 42px pill has inline validation/errors; its success mask animates from button to input after a real `ok:true` POST, keeps its done state, and uses reduced-motion opacity fallback.
- **Public POST/OPTIONS:** `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-newsletter-subscribe` (`supabase/functions/tle-newsletter-subscribe/index.ts`); browser input `email`, `language=en|es`, `source=site_footer`, `consent=true`, `started_at`, honeypot `company_web`. Failure leaves form editable and displays an error. CORS is limited to approved TLE hosts; no secret key is exposed in client JS.
- **Subscriber store:** `public.tle_newsletter_subscribers` in production (source migration `supabase/migrations/20261016_tle_website_footer_newsletter_subscribers.sql`), unique normalized email, consent timestamp/status/language, RLS enabled and anonymous direct access revoked. Newsletter **subscription storage only**: there is no automatic email campaign or welcome message from this form; every future mailing must check `status` and include a working unsubscribe method.
- **Privacy:** public footer includes a clear occasional-emails consent line and link to EN/ES privacy policies. No new routes. Static source checks and database RLS verified 2026-10-16; live browser submit and GitHub Pages post-deploy smoke tests must be completed before claiming production delivery.


## Homepage services GSAP five-phase palette (2026-10-16)
- **Scope**: existing six sales cards remain in place on EN `/#solutions`, ES `/es/#soluciones` and the shared EN `/solutions` presentation. Background/text colors shift only inside `.solutions-section[data-services-color-shift]`; does not theme the site header, demo, buyer previews, checkout, Cleaning App or Command Centers.
- **Entry navigation**: compact, five-phase progress wordmark with three decorative bars and a functioning internal Explore anchor, EN `#service-rail-en` / ES `#service-rail-es`. Existing per-card link destinations, photographs, offers, Stripe checkout flow, and the iPhone horizontal scroll-snap remain unchanged.
- **Motion (source of truth)**: `public/assets/tle-services-color-shift.js` loaded by `src/routes/__root.tsx`, independent of homepage JSX. It mounts on `#solutions` and `#soluciones`, observes client route changes, and reattaches to the horizontal rail after React updates. GSAP 3/ScrollTrigger uses `gsap.context` when CDN available; a native requestAnimationFrame+CSS fallback keeps the color shift working when unavailable. Scrolling advances five phases; phone swipes immediately paint the color from rail progress. Reduced motion has no animated transitions. The older `src/components/services-color-motion.tsx` is no longer the active controller.
- **CSS**: `public/assets/tle-services-color-shift.css` loaded in `src/routes/__root.tsx` after base SaaS styles. Card surfaces retain fixed dark typography to remain readable on blue/dark chapter backgrounds. Contrast tested above 4.5:1 for each section background/text pair. QA: EN/ES Chromium at 360/390/820/1440 for vertical scroll, swipe, CDN unavailable, reduced motion, unchanged destinations and visible nav; existing unrelated page overflow is tracked separately.


## Footer newsletter signup (2026-10-16)
- **Scope:** shared TanStack public SiteFooter for EN/ES marketing pages, source `src/components/site-shell.tsx`; no checkout, booking demo, Cleaning App, protected CRM or client-specific pages changed.
- **Assets:** `public/assets/tle-footer-newsletter.css` and `public/assets/tle-footer-newsletter.js`, both loaded by `src/routes/__root.tsx`. Native form submit handler, no widget dependencies. The form's 42px pill has inline validation/errors; its success mask animates from button to input after a real `ok:true` POST, keeps its done state, and uses reduced-motion opacity fallback.
- **Public POST/OPTIONS:** `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-newsletter-subscribe` (`supabase/functions/tle-newsletter-subscribe/index.ts`); browser input `email`, `language=en|es`, `source=site_footer`, `consent=true`, `started_at`, honeypot `company_web`. Failure leaves form editable and displays an error. CORS is limited to approved TLE hosts; no secret key is exposed in client JS.
- **Subscriber store:** `public.tle_newsletter_subscribers` in production (source migration `supabase/migrations/20261016_tle_website_footer_newsletter_subscribers.sql`), unique normalized email, consent timestamp/status/language, RLS enabled and anonymous direct access revoked. Newsletter **subscription storage only**: there is no automatic email campaign or welcome message from this form; every future mailing must check `status` and include a working unsubscribe method.
- **Privacy:** public footer includes a clear occasional-emails consent line and link to EN/ES privacy policies. No new routes. Static source checks and database RLS verified 2026-10-16; live browser submit and GitHub Pages post-deploy smoke tests must be completed before claiming production delivery.


## Homepage sticky photo-card hero (2026-10-16)
- **Scope**: public EN `/` and ES `/es/` only, using the existing `HomeHero` and SpanishHome markup. No demo, checkout, customer tenant or Command Center pages are modified.
- **Hero stage**: `public/assets/tle-hero-scroll.css` loaded after `tle-saas-ui-v1.css` by `src/routes/__root.tsx`. `.hero-scroll` is approximately 180svh; `.hero-scroll-stage` sticks at top at 100svh; the existing full-photo wrapper smoothly scales from 1 to .7, rounds from 0 to 24px, and fades headline/CTA by half progress.
- **Scroll controller**: `src/components/home-motion.tsx`, passive scroll + one requestAnimationFrame with progress clamped against section travel; clears listeners, inline progress, reveal class and temporary inert state on unmount or reduced motion. Card is static and readable when reduced motion is enabled.
- **CTA**: EN `Get my personalized demo` stays linked to `/booking-demo/?lang=en`; ES `Quiero mi demo personalizada` stays linked to `/booking-demo/?lang=es`. Each remains in the first visible hero screen, not hidden beneath the sticky stage. No payment, email or demo endpoint changes.
- **Next section anchor**: `/#hero-next` and `/es/#hero-next` scroll to the existing `BookingWalkthrough`; the hint link emerges behind the photo only near the end of its shrinking animation. Solutions and subsequent sections retain their original order.
- **QA**: `node scripts/qa-home-scroll-hero.mjs` for source guards, `node scripts/qa-home-scroll-hero.mjs --browser` with a local build for EN/ES visual behavior and reduced motion (360/390/820/1024/1440).

## Verified purchase social proof (2026-10-16)
- **Server-only public read route**: `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-public-purchase-proof` (`GET`/OPTIONS only), source `supabase/functions/tle-public-purchase-proof/index.ts`. Service-role reads are server-side; RLS tables must not be exposed directly to site visitors.
- **Source of truth**: `tle_booking_flow_accounts` rows written by the verified **live** Stripe checkout completion path; require `payment_status=paid`, `payment_provider=stripe`, non-null paid timestamp within seven days, `product_code=booking_flow_setup`, and `cs_live_` session format. Don't infer sales from leads, demo simulations, payment links, visits, intents, card clicks, Stripe test sessions or Cleaning App payments. AI add-on labels are drawn only from the same verified combined checkout row.
- **Contract**: `{show:boolean,kind?:"booking"|"booking_bundle"}`. No purchaser name, business name, email, amount, place, exact timestamp, raw purchase count or Stripe IDs returned. False/no data/errors hide silently. No follow-on purchases, email, checkout, lead or database writes.
- **Front-end**: `public/assets/tle-purchase-proof.js/css` mounted in `src/routes/__root.tsx`, only on public marketing route allowlist, EN/ES copy, once per session, ~7.5 seconds after data arrives, closes automatically after 4 seconds or via X. Never on checkout, demo, Command Center, activation, buyer, Cleaning App or CB Depot pages. Suppress while Jessie's chat or modal is open, support reduced motion and mobile safe area.
- **QA**: `scripts/qa-verified-purchase-proof.mjs` and `verified-purchase-proof-qa.yml`; verify live function GET/OPTIONS, non-mutating invalid method, and browser display at 360, 390, 820, 1024, 1440 EN/ES after release. Public deployment and Supabase function must be separately verified.


Verified against production page loads and repository sources on **2026-10-12**. This is a living contract; check code after every release. A page rendering does NOT prove a sensitive form action works.

## Sources of truth
- Main website: \`thelaunchera/the-launch-era-new-website-\`, \`src/routes/*\` + \`public/*\`, served from \`https://thelaunchera.com\`.
- Private Command Center: website \`public/command-center/*\` and \`thelaunchera/the-launch-era-crm\`; don't switch it back to previous infrastructure.
- Cleaning App: \`thelaunchera/launch-Era-App-\`, \`https://app.thelaunchera.com\`.
- Legacy site \`thelaunchera/The-launch-era-Website-\` is NOT the source for new deployments.
- Interest confirmation UI: AppDeploy \`the-launch-era-interest-confirmation-odqbiw\`, \`public/interest.html\`.
- Backend: Supabase Edge Functions in production project \`bowacxhmjvrqixtwaikv\`; test project is separate.

## Public routes (verified that they load)
| Route (on thelaunchera.com) | Source location in active repository | Purpose / expected result |
|---|---|---|
| \`/\` | \`src/routes/index.tsx\` | EN marketing home, TLE branding |
| \`/es/\` | \`src/routes/es.index.tsx\` | Spanish home |
| \`/solutions/\` | \`src/routes/solutions.tsx\` | Product navigation |
| \`/how-it-works/\` | \`src/routes/how-it-works.tsx\` | Explains process |
| \`/help/\` | \`src/routes/help.tsx\` | Contact/help |
| \`/booking-lead-automation/\` | \`src/routes/booking-lead-automation.tsx\` | Booking Automation offer |
| \`/cleaning-web-app/\` | \`src/routes/cleaning-web-app.tsx\` | Cleaning App offer |
| \`/booking-demo/\` | \`public/booking-demo/index.html\` | Personalized demo request |
| \`/booking-bundle/\` | \`public/booking-bundle/index.html\` | Booking + optional AI plan |
| \`/ai-booking-assistant/\` | \`public/ai-booking-assistant/index.html\` | AI Assistant offer |
| \`/es/ai-booking-assistant/\` | \`public/es/ai-booking-assistant/index.html\` | Spanish AI offer |
| \`/whatsapp-ai-agent/\` | \`public/whatsapp-ai-agent/index.html\` | Coming soon, do not imply active WhatsApp integration |
| \`/es/whatsapp-ai-agent/\` | \`public/es/whatsapp-ai-agent/index.html\` | Coming soon ES |
| \`/service-checkout/\` | \`public/service-checkout/index.html\` | Checkout transition; payment integration requires separate test |
| \`/booking-flow-intake/\` | \`public/booking-flow-intake/index.html\` | English booking setup form |
| \`/es/booking-flow-intake/\` | \`public/es/booking-flow-intake/index.html\` | Spanish setup |
| \`/booking-flow-payment-success/\` | \`public/booking-flow-payment-success/index.html\` | Payment status verification, never trust static URL alone |
| \`/lead-private-preview.html\` | \`public/lead-private-preview.html\` | **Shared personalized prospect demo** for the first outreach's confirmed-interest link, params \`rid/business/area/lang\`. New black/pink/light-blue cleaning hero and editorial cards load **only in sample mode**. Real buyer keys and owner-preview booking pages retain existing live designs and behavior; no real booking or email occurs from a sample. |
| \`/lead-demo-tracker.html\` | \`public/lead-demo-tracker.html\` | Demo Command Center preview |
| \`/demos/claudia/\` | \`public/demos/claudia/index.html\` | Named sample, NOT reusable across tenants |
| \`/demos/angela-so-fresh-clean-queen/\` | \`public/demos/angela-so-fresh-clean-queen/index.html\` | Named sample; isolation required |
| \`/client-review/\` | \`public/client-review/index.html\` | Tokenized private review/approve/request changes; valid token required |
| \`/client-legal/\` | \`public/client-legal/index.html\` | Client's own policies by identity/token, never TLE generic for CB Depot |
| \`/cb-depot/privacy/\` | \`public/cb-depot/privacy/index.html\` | CB Depot privacy ONLY |
| \`/cb-depot/terms/\` | \`public/cb-depot/terms/index.html\` | CB Depot terms ONLY |
| \`/privacy.html\` | \`public/privacy.html\` | The Launch Era privacy |
| \`/terms.html\` | \`public/terms.html\` | The Launch Era terms |
| \`/command-center/\` | \`public/command-center/index.html\` | Owner/tenant login and protected workspace |
| \`/command-center/access\`, \`/command-center/access.html\` | \`public/command-center/access.html\` | Private access/recovery request; BOTH forms loaded on Oct 12 |
| \`/command-center/lead-insights.html\` | \`public/command-center/lead-insights.html\` | Authenticated lead insight view; tenant scoped |
| \`/command-center/buyer-account-preview.html\` | \`public/command-center/buyer-account-preview.html\` | DEMO ONLY; no live customer data |
| \`/auth-recovery\`, \`/auth-recovery.html\` | \`public/auth-recovery.html\`; alias in \`public/auth-recovery/index.html\` | Reset password with recovery token -> Command Center, NOT site hero |
| \`/cleaning-app/\` | \`public/cleaning-app/index.html\` | Legacy marketing redirect to \`/cleaning-web-app/\` (observed) |
| \`https://app.thelaunchera.com/\` | \`thelaunchera/launch-Era-App-\` | Operational Cleaning App, separate from marketing site |

| \\`/command-center/ai-team.html\\` | \\`public/command-center/ai-team.html\\` + AI Team assets | Private The Launch Era internal owner role only; tasks, AI plans, approvals, evidence, audit. No buyer access or automatic external action. |\n
Other routes exist under \`src/routes/\`, \`public/es/\`, \`public/intake/\` and \`public/ai-booking-assistant/\`; \`scripts/qa-route-integrity.mjs\` scans the filesystem for static references. All routes must be added here when they become a production CTA.

## v38 service screen stack (2026-10-16)
- **Scope:** public **unkeyed** `/lead-private-preview.html` only (`lang=en/es`), existing `#bookingStarter` service chooser / residential details / review / residential quote / commercial quote / sample confirmation. Never run on `?key` or `?owner_preview=1`; no client records or real submissions.
- **Owner/files:** `public/lead-private-preview.html` delegates its existing `show(id,title,count)` to `public/assets/tle-demo-stack-nav-v38.js`, with `tle-demo-stack-nav-v38.css`. If JS is missing, legacy `show` still works. Buttons, payment paths, quote calculations, and backend are unchanged.
- **Interaction:** forward 450ms right-to-left push; outgoing step shifts left 28% and dims up to 0.16; back reverses. A left-edge touch gesture drags and velocity-snaps to the previous step. Covered pages are inert and hidden from accessibility; focus moves to the active `#title` heading. Reduced motion uses a 130ms opacity fade. Original top navigation's `Change service` and `Back to Demo Home` remain functional.
- **QA:** `scripts/qa-demo-stack-nav-v38.mjs` exercises EN/ES responsive forward/back/edge-swipe, focus, state retention and keyed isolation without sending demo requests. Run via `.github/workflows/demo-editorial-v6-qa.yml` alongside static route QA.

## v28 animated preview identity / sample nameplate (2026-10-15)
- **URL/scope**: public unkeyed `/lead-private-preview.html` (including `lang=en/es`, fictional business query); never runs when `?key` is present or `?owner_preview=1`. Existing buyer/owner headers, demos and all client booking data stay untouched.
- **Demo status line**: `.top .demo-top-label` presents two *always-visible* groups: localized `INTERACTIVE DEMO` / `DEMO INTERACTIVO` with an aria-hidden twinkling blue star, and `SAMPLE WEBSITE · NO LIVE BOOKINGS` / `SITIO DE EJEMPLO · SIN RESERVAS REALES`. Preserve truthful disclaimers; no animated auto-hiding of critical wording.
- **Business name**: current dynamic `#demoBrandName.tle-sample-wordmark` retains the exact supplied cleaning-business text, flower mark, descriptor and original `href="#leadHero"` (the v22 booking-mode back handler still works). v28 uses an elevated pill with a low-contrast light sweep and bloom glow; all decorations have pointer-safe/keyboard-visible controls and reduced-motion fallback.
- **Responsive**: centered max-width logo on phone; two compact lines for notice at ≤430px, one wrap-friendly line on larger screens. No layout shifting animation or new forms; old logos/links/hero unchanged. Assets: `public/assets/tle-demo-identity-v28.js/css` loaded last.
- **QA**: `scripts/qa-demo-v12.mjs` asserts localized disclaimers, correct business name, semantic brand anchor, radius, mobile bounds, reduced-motion, and no overflow on 360, 390, 820, 1024, 1440 in EN/ES. Confirm GitHub Pages + Actions before declaring published.

## v25 ambient bubbles in both blue chapters (2026-10-15)
- **Scope**: `/lead-private-preview.html` public unkeyed sample only; `?key` buyer/tenant and `?owner_preview=1` excluded. `tle-demo-floating-bubbles-v25.js/css` load after v24 scripts/styles.
- **Targets**: only `.tle-client-quicksteps` ("Cleaning made simpler", powder blue) and `#tleDemoBlueRibbon` (rotating copy banner). Each receives seven `aria-hidden` decorative bubbles behind copy, not hero, service photos, buttons, Sonny or gallery. The layer is `pointer-events:none`, zero impact on booking form/navigation.
- **Behavior**: CSS keyframes move translucent rings/soft highlights slowly (14–23s), starting in staggered positions. A single `IntersectionObserver` pauses animation offscreen. CSS `prefers-reduced-motion:reduce` switches to static faint bubbles; no JS scroll listeners or timers.
- **Routing**: unchanged. Existing blue-banner rotating messages, dots and animations continue to work. Underlying Steps CTA and Booking Studio unaffected. Existing section contrast remains; no new overlays on `#tleDemoAreas` or `#tleDemoFaq`.
- **QA**: `scripts/qa-demo-v12.mjs` checks existence of both groups (7 each), no pointer interception, screen-reader hiding, reduced-motion policy, no horizontal overflow at 360/390/820/1024/1440 EN/ES; one non-reduced-motion viewport checks bubbles run on both chapters only while visible. Live publication/CI must be verified separately.

## Public demo v29 — dark shadow gradient without business-name capsule (2026-10-15)
- **Where**: public **unkeyed** `/lead-private-preview.html` Luna Bloom/fictional sample, desktop/tablet/iPhone EN/ES. Never owner-preview or keyed customer links.
- **Why**: user rejected the pill behind `Luna Bloom Home Cleaning` in the sticky demo header. The v28 identity overlay explicitly drew a rounded border/gradient capsule around `#demoBrandName.tle-dynamic-brand-v28` (see `tle-demo-identity-v28.css`).
- **Change**: `tle-demo-shadow-wordmark-v29.css` loads after v28 and renders the nav as a dark-black-to-transparent shadow gradient instead of a solid strip, sets logo anchor border/background/radius/shadow to **none**, and gives `.tle-bloom-name` editorial Georgia serif with high-contrast white, text-only shadow, refined lighter small descriptor. Bloom emblem becomes a small unframed flourish. At 800px/380px breakpoints the name can wrap rather than clip. Focus-mode nav stays solid and its link continues routing back to the hero via existing v22 behavior.
- **Invariants**: original `#demoBrandName` href, brand text, subtitle, localization, responsive layout, Sonny, service card links and booking state unchanged. Existing QA updated to assert no capsule, Georgia font, dark gradient and bounded logo across viewports.

## Public demo — bottom Return home button (2026-10-15)
- **Path**: `/lead-private-preview.html` with no `key`/owner preview (Luna Bloom fictional sample); button `#bookingStarter #main .tle-return-home-link` at bottom of residential/quote service menu.
- **Reported failure**: tap appeared inert on iPhone because `href="#leadHero"` only updated the hash while `html.tle-demo-booking-active` CSS hides the hero. Initial category-button click enters focused booking mode in v22, making a bare anchor insufficient.
- **Fix**: `tle-demo-booking-focus-v22.js` attaches click to bottom link, prevents default and calls the existing `exit()` shared with the working upper Back to Demo Home button. `exit()` removes booking-active classes, `showMain()` resets to picker, updates hash and scrolls to visible `#leadHero`. Native `href` remains a progressive fallback. EN/ES label is available to accessibility tech; no customer data or backend actions.
- **Regression test**: `scripts/qa-demo-v12.mjs` clicks bottom Return home from a focused service picker and again from an unfocused state on EN/ES mobile/tablet/desktop, checks URL hash, visible hero, reset picker and mode class removed. Never publish as verified without the actual browser workflow result.

## v26 blue section, final CTA and reload stabilization (2026-10-15)
- **Scope**: unkeyed public `/lead-private-preview.html` only; keyed buyers, owner preview, CRM, Cleaning App, and forms unchanged. `tle-demo-finish-v26.css/js` loaded after v25.
- **Areas → FAQ**: neighboring dark chapters now intentionally contrast: `#tleDemoAreas > div` dark #102b3d→#0b2030 and FAQ #21485f→#173448, with a narrow sky-blue boundary. FAQ topic controls slightly rounder (~19px), not a boxy card grid.
- **Final sample action**: `.tle-demo-v12-end` now a powder-blue full-width chapter with readable dark Georgia title, shorter-rounded corners (~23px desktop/18px mobile), dark blue working `a[href="#bookingStarter"]`. Seven decorative, aria-hidden, pointer-events:none floating bubble elements inserted behind copy; original click destination preserved and booking v22 still hides marketing in focused mode.
- **Old yellow point**: deleted `#bookingStarter:before` and `.demo-service-showcase:after` yellow pseudo-element rules in HTML, plus stripe `.demo-booking-kicker:before`; v26 CSS prevents reintroduction. No unrelated accents removed.
- **Refresh jump**: source recording `ScreenRecording_10-15-2026 09-30-29_1.mp4` shows mobile hero/booking headline jumping vertically during page refresh. Fixed the public mobile hero to a consistent 660px CSS size instead of swapping `vh` / `svh` / clamp heights after scripts start; on a fresh reload with no hash, set `history.scrollRestoration=manual` and restore to top once. Hash deep links still work and booking navigation retained.
- **Visual effects**: v25 bubbles are more visible (contrast + border) in process and rotating banner; v26 adds the same view-gated effect to the final light-blue CTA. Honors reduced-motion.
- **QA**: responsive EN/ES browser tests for CTA, darker/lighter chapter backgrounds, no yellow pseudoelements, real bubble layer/animation and no horizontal overflow. No messages, bookings or payments are triggered by tests.

## v24 section contrast and unified photographic typography (2026-10-15)
- **Scope**: only the unkeyed public `/lead-private-preview.html` EN/ES with `html.tle-editorial-v23` class; loaded `tle-demo-chapter-contrast-v24.css/js` last. No changes to any owner preview, keyed prospect booking, client tenant, backend, payment, email or business assets.
- **Reason**: `.tle-client-quicksteps` ("Cleaning made simpler") matched the near-black cleaning service picker, making chapter boundaries indistinct on iPhone; photo/editorial headlines still used Prompt while v23's approved feature chapter used italic Georgia.
- **Fix**: powder-blue process chapter `#eef8fd → #d4ebf7 → #e6f4fb` with navy readable text, blue step circles and existing responsive 3-stage timeline; sample reviews alternate to storm blue, FAQ to slate blue, and photo/coverage boundary gains a fine stroke; no heavy tiles or new images.
- **Editorial titles**: apply consistent Georgia serif to process, `#demoCinematicStory h2`, `#demoHow h2`, `#tleDemoAreas h2`, reviews and FAQ titles; retain exact EN/ES copy but add italic focus to existing end clauses of 3 headings. Hero title and service card typography remain unchanged. Keep v23 scroll-pop targets and iOS-friendly reduced-motion behavior.
- **QA**: `scripts/qa-demo-v12.mjs` checks chapter gradient, text contrast, matching font, accents, neighboring background distinction and overflow across EN/ES and five viewport widths. Do not claim deployment or browser check success before Actions result.

## v23 photographed editorial guide + scroll pop (2026-10-15)
- **Scope**: public, unkeyed `/lead-private-preview.html` EN/ES only; when `?key` or `?owner_preview=1` exists, none of `tle-demo-editorial-pop-v23.js/css` is initialized. No effects on tenant/client websites or Cleaning App.
- **Content/appearance**: `.tle-demo-v12-why` becomes an ivory chapter (original big kitchen picture retained first; prominent serif headline with italic second line; subtle soft-blue curved washes). Three pill-like service actions replace static checkmarks, with house/sparkle/box icons and short secondary copy. Links have `href="#bookingStarter"` and activate their matching **existing residential service buttons** in order (regular/deep/move) without changing prices, click handlers or steps.
- **Large photo gallery**: `#tleDemoEditorialGallery` inserted immediately after why section, before the real-review placeholder carousel; two large original local images `/assets/lead-demo/sunroom.png` and `/assets/lead-demo/poolside-living.png` presented in rounded, elevated full-photo panels, editorial titles and working links to `#bookingStarter`.
- **Scroll pop**: `.tle-pop-on-scroll` is added only to large editorial image sections: the two gallery figures, `#demoCinematicStory .demo-cinematic-photo`, `#demoHow .demo-bottom-photo`, `#demoServices .demo-showcase-photo`, `#tleDemoAreas>img`, and `.tle-demo-v12-why>img`. `IntersectionObserver` reveals each one once with scale+elevation; reduced motion shows all immediately. **Never** style `#leadHero` or `.tle-service-photo-v21` thumbnail images.
- **Routing**: tapping any guide pill activates the existing booking workflow and `tle-demo-booking-active`; the photo gallery remains hidden inside booking-only mode; `Back to Demo Home` reveals it again. `scripts/qa-demo-v12.mjs` adds markup/ARIA/responsive checks, service pill functional test, and actual non-reduced-motion scroll-pop check.

## v22 reliable photo pipeline and focused booking (2026-10-15)
- **Scope**: only unkeyed public `/lead-private-preview.html` EN/ES. A `?key` or `?owner_preview=1` does NOT activate the marketing/booking focus scripts; live tenants retain their own booking flow.
- **Image root cause**: v21 cards hotlinked `drive.google.com/thumbnail` in the customer's browser, causing broken thumbnail placeholders or wrong fallback photos. `scripts/build_demo_photo_assets.py` now resolves seven user-owned, anyone-viewable Drive IDs at build time, converts them to local WebP (max 1080×760, under 400KB each) and writes `public/assets/demo-services/{regular,deep,move,office,retail,medical,floor}.webp`. Both `pages.yml` and `demo-editorial-v6-qa.yml` generate assets BEFORE bundling/testing. All seven original Drive photos imported without fallback in the first successful build. The browser fetches **only** `/assets/demo-services/*.webp`; an existing local source image is the build fallback when Google is temporarily unavailable.
- **Booking focus**: `tle-demo-booking-focus-v22.js/css` keep `#bookingStarter` as the single workspace. Clicking service categories, cards, showcase booking CTAs or progressing form steps sets `html.tle-demo-booking-active`. This hides `main.wrap`'s other tour sections *visually* but does not unmount forms or change handlers. An accessible **Back to Demo Home** button restores the cover `#leadHero`, the marketing tour and the original category-picker via `showMain()`; a **Change service** button returns to the picker while staying inside the focused booking studio. The demo logo also routes home. Sonny's small avatar remains available, but its initial popup stays hidden during the booking flow.
- **Invariants**: Eleven service cards retain their original click handlers and estimate/quote behaviors; no backend writes, payment, real booking, email, tenant branding or client data changes. `scripts/qa-demo-v12.mjs` tests all seven image decodes as local assets, mobile/tablet/desktop no-overflow, flow-only visibility and back-to-home restoration in EN/ES.
- **Design**: follows focused multi-step checkout patterns (literal progress, fewer distractions, backward navigation, one clear next action). Other marketing experiences are available explicitly through Home rather than under the active form.

## Drive photo service gallery (2026-10-15)
- Scope: public sample `/lead-private-preview.html` only (no `key`/owner preview); new `tle-demo-photo-services-v21.js/css` loaded after existing base layout.
- Sources: existing *user-owned*, already anyone-viewable Drive PNGs, rendered with resized `drive.google.com/thumbnail?id=...&sz=w960` and fallback to existing same-sector local demo photos. Individual source IDs in the JS map; files are cleaner at kitchen (regular), shower (deep), clean entry (move in/out), office, commercial glass, specialized entrance and commercial floor worker. No seasonal/Halloween imagery forced across services; 7 unique photos chosen in context.
- The first three residential and first four commercial `button.service` preserve their original `onclick`, quote/estimate types and pricing. Remaining two request buttons per category remain image-free, full-width editorial actions. No added services.
- New service selector pill is purely visual and keeps `setCategory` click handlers. No customer data or provider email/payment changes.
- QA: `scripts/qa-demo-v12.mjs` checks all eleven original service actions, seven unique image sources, responsive 360/390/820/1024/1440 and two languages, no horizontal overflow. Verify browser image decoding (Drive external assets with fallbacks) and GitHub Pages deployment before claiming verified.

## Interactive sample locality and FAQ redesign (2026-10-15)
- Public sample `/lead-private-preview.html` (no `?key` or `?owner_preview=1`) loads `tle-demo-purpose-v20.js/css` after existing demo scripts. Buyer/owner live routes are excluded; no backend or payment changes.
- `#tleDemoAreas`: visual photo retained but shortened on mobile, buttons in `#tleDemoAreaTags` select a **preview locality** (no ZIP-check or actual availability promises). When `?area=...` exists, ONLY that named supplied area is displayed; generic fictional Luna Bloom shows visibly marked illustration zones (Miami, Miami Beach, Coral Gables, Doral, Kendall); personalized leads without area see pending-coverage text, not fabricated cities. `.tle-area-v20-cta` goes to existing `#bookingStarter` sample flow. Buttons stay keyboard accessible, `aria-pressed` and explanatory feedback.
- `#tleDemoFaq`: four existing real sample FAQ details remain; `.tle-faq-v20-tab` selects exactly one visible expanded response. Topic actions go to `#bookingStarter` (estimates/scheduling/bookings) or explicitly open the existing Sonny assistant on click. No AI auto-open, no new bot.
- EN/ES supported; CSS animations skip reduced-motion. Regression checks in `scripts/qa-demo-v12.mjs` for 360/390/820/1024/1440 and live/owner isolation. Do not confuse illustrative locations with a real business operating footprint.

## Public sample review carousel / Sonny delayed hint / blue ribbon (2026-10-15)
- **Scope:** `/lead-private-preview.html` public sample only, not `?key` buyer pages or `?owner_preview=1`; unrelated TLE website, Command Center, and client booking routes untouched.
- **Sonny:** `public/assets/tle-demo-enhancements-v12.js` creates exactly one avatar and one **initially hidden** `#tleSonnyGreetingPopup`. After visitors scroll past ~300–460px, a short hint may appear once for 3.7 seconds, then disappear; manual click opens the existing chat. No automatic chat, extra bubble, or form submission.
- **Reviews:** `#tleDemoReviews` `.tle-demo-v12-reviewgrid` becomes horizontal scroll-snap with swipe, Previous/Next and 3 dot buttons. All three slides stay plainly marked as **sample layouts, not actual testimonials**. Auto-advances only when in view and motion is allowed, stops once manual carousel buttons are used.
- **Ribbon:** `#tleDemoBlueRibbon` appears immediately **after** `.tle-demo-v12-why` (finished-kitchen photo chapter) and **before** reviews. Three EN/ES human-centered short messages rotate in a soft-blue stars/bubbles banner, manual dot buttons, paused offscreen/on reduced-motion/hidden tab.
- **Files:** `public/assets/tle-demo-motion-v19.css`, `public/assets/tle-demo-motion-v19.js`, loader in `public/lead-private-preview.html`, regression assertions in `scripts/qa-demo-v12.mjs` run across EN/ES and 360/390/820/1024/1440.
- **Action destinations:** Carousel controls and banner dots are local UI-only. All original `#bookingStarter`, service, quote, contact, privacy and Sonny chat actions keep their existing destinations. No fabricated reviews, prices, real bookings or emails.

## Public sample contact and legal navigation (2026-10-15)
- **Scope:** `/lead-private-preview.html` without `key` and without `owner_preview=1`, using `public/assets/tle-demo-luna-bloom-v17.js` and `.css`. Generic default brand is **Luna Bloom Home Cleaning**; a `business=` query parameter still personalizes the prospect's demo.
- **Brand:** `#demoBrandName` → `#leadHero`. Single aligned wordmark + decorative blossom icon, EN/ES. No old TLE "ERA" second wordmark or stray "DEMO" next to it.
- **Footer/contact v18:** public demo no longer has a giant standalone Contact section. `#demoContact` is a closed-by-default `<details>` inside the same compact footer. On tap it expands fictional Miami location, reserved **(305) 555-0148** and `.example` mailbox (no clickable calls/emails). Nav Contact scrolls to and opens this panel. Original booking requests at `#bookingStarter` are unchanged (no email, call, payment or real booking).
- **Footer v18:** Minimal business name, Miami line, `Contact` expandable details, `Privacy` and `Terms` visible. `More` contains `Cookie Policy` and `Accessibility`. Their existing localized modal links still open `#tleDemoLegalDialog` with close/Escape. Original large contact section, 4-column footer, extra repeated demo warnings and CTA are removed. Only one subtle sample disclosure remains. These are sample policies, **not** TLE's or any tenant's legal policies.
- **Tenant isolation:** no rendering of Luna contact or policies when `key`/owner preview is present. No modifications to booking submission handlers, real-client branding, Supabase, Resend or public TLE legal documents.
- **QA:** `scripts/qa-demo-v12.mjs` tests phone/tablet/desktop, EN/ES mock identity, `.example` mailbox, reserved phone, legal open/close, no overflow and buyer isolation; browser/live verification required before resolved status.

## Button/link contract (source → destination → condition)
| Source / button | Expected destination or action | Must verify |
|---|---|---|
| Header The Launch Era wordmark | \`/\` or \`/es/\` | Correct language and TLE logo |
| Header Solutions / How it works / Help | \`/solutions/\`, \`/how-it-works/\`, \`/help/\`; ES may jump to anchors under \`/es/\` | No dead anchors |
| Booking CTA / See demo | \`/booking-demo/\` or approved service demo route | Do not send to blank landing |
| AI Assistant plans Get Started | \`/service-checkout/?offer=ai-booking\`, \`ai-followup\`, or \`ai-business\` | Correct offer; real activation only after successful payment |
| Booking intake / ES intake | \`/booking-flow-intake/\` / \`/es/booking-flow-intake/\` | User-token and form validation, no cross-business records |
| Command Center access "Back to main" | \`/command-center/?from=private-access\` | Tenant identity preserved after login |
| "Reset your password" email/action | \`/auth-recovery.html\` with valid auth session/recovery token, then \`/command-center/\` | Real reset fixture, no marketing page, no 404 |
| "I'm Interested" in first outreach email | GET \`https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-crm-interest?lead=<UUID>\` → 302 AppDeploy \`/interest.html?lead=<UUID>\` | GET never grants consent; correct lead; no query parameter loss |
| "Yes, I'm Interested" on confirmation UI | POST \`tle-crm-interest?lead=<UUID>\` | Browser CORS on EVERY response and two-step authorization; no false error after DB update |
| After explicit consent | Resend acknowledgment → \`personalized_demo_requests\` → \`tle-crm-personalized-demo-worker\` → personal preview email | No duplicates, at least 60 seconds after acknowledgment, isolate tenant |
| Shared prospect demo "Choose your service" (sample-only hero) | `/lead-private-preview.html?...#demoServices` | One clear starting CTA to selectable services, then same-page `#bookingStarter` functional request; no duplicated sales CTAs. Keep dynamic `rid/business/area/lang`. |
| "TRY YOUR PERSONALIZED DEMO" email | \`/lead-private-preview.html?rid=...&business=...&area=...\` | Correct business name/area; NOT old client demo |
| "Open Demo Command Center" | \`/lead-demo-tracker.html\` with appropriate demo context | Demo only, no production client data |
| Client review "Approve" / "Request Changes" | Tokenized \`tle-client-review\` Edge Function | Correct client/revisions; no submit without valid token |
| Client policies/Unsubscribe | Correct tenant's legal routes and authenticated tokenized unsubscribe | No generic TLE policy for CB Depot |
| Customer booking submit/cancel/change | Business-scoped booking handler → customer acknowledgment → OWNER Command Center alert | No automatic irreversible cancel or charge |
| All "Refresh", Back, profile/settings & sidebar controls | Remain within current authenticated tenant and route | Mobile/tablet/desktop navigation, no lost sidebar |

## Redirect guardrails
- No stale \`pages.dev\`, Netlify, abandoned Cloudflare portal or obsolete GitHub Pages URLs in **new** onboarding emails. A **grandfathered client-specific** URL may remain where explicitly retained.
- Never redirect a password-reset link to the marketing home. Never redirect \`/command-center/\` to a client-specific landing without authorization.
- Never route CB Depot inquiries to TLE general CRM or cleaning services; branding/legal/assets are per-tenant.
- Do not treat a 200 response as proof of correct content: verify headline, tenant brand, empty/error placeholder, relevant module and resulting navigation.
- Routes requiring a token (review, approval, recovery, unsubscribe, payment) must show a helpful non-empty error if missing and never mutate state.
- Keep a real Next Step on errors: return to the correct private login/contact channel, not unrelated home.

## Test matrix
Repeat after ANY route/button/domain change: 360px phone, 390px phone, 820px tablet, 1024px tablet/laptop and 1440px desktop; test EN/ES, owner/client/worker access, current + future tenant fixture, expired token, missing token, duplicate click, browser refresh/back, popup and multi-tab. Never use a real customer's data to exercise destructive actions.

## Missing-route fallback (2026-10-12)
- Source: `public/404.html`; the Pages build `.github/workflows/pages.yml` now preserves it rather than replacing with `index.html`.
- Unknown URLs must return HTTP 404 with a branded, readable message and safe links to `/`, `/command-center/`, `/help/`.
- The CI live check uses a nonexistent path to catch an unexpectedly empty, redirected or unhelpful 404.


## Owner-only Jessy push alerts (2026-10-12)
- **Source/UI:** `public/command-center/index.html` loads `assets/jessy-push.js`; the private owner bridge `assets/command-center-app.js` provides JWT-scoped `TLEOwnerJessyGateway.pushAlerts()`. No owner push controls must render in buyer workspaces (including CB Depot).
- **App route:** `https://thelaunchera.com/command-center/` and local service worker `/command-center/sw.js`. Owner taps the small bell shortcut, then **Activate alerts / Activar avisos** within Notifications. On iOS 16.4+, requires Safari **Add to Home Screen** first and owner permission inside the installed PWA.
- **Backend:** `https://bowacxhmjvrqixtwaikv.supabase.co/functions/v1/tle-jessy-push` accepts only authenticated verified platform owner requests for `config|subscribe|unsubscribe|test`, with a server-token-only `dispatch` action; `public.tle_crm_push_subscriptions` stores tenant-scoped device subscriptions. VAPID signing keys remain server side in `owner_push_runtime`.
- **New private owner event:** AFTER INSERT of `tle_crm_notifications` limited to internally owned workspace and allow-listed `lead/demo/quote_request/won/system_ready` kinds. Server sends via Web Push only to that owner, using `tle_crm_push_dispatches` for dispatch dedupe. No client or end-customer notifications, changes or messages.
- **Notification click:** opens `/command-center/?from=jessy-alert`, never a customer's booking page, a generic marketing landing or a 404. Lock-screen copy excludes customer details.
- **Release tests:** ensure owner-only UI, service-worker scope, existing TLE brand icon, valid/invalid JWT responses, unsupported browser and iOS Safari non-standalone guidance, duplicate and expired subscriptions, token-protected dispatch, tenant scoping and user-initiated device test. Provider-accepted is NOT verified displayed. **Real iPhone/iPad acceptance is pending the owner's Home Screen opt-in and test tap.**


## Owner & buyer notification preferences (2026-10-12)
- Official route: `https://thelaunchera.com/command-center/`; authenticated owner or buyer → bell → **Alert settings**. Entry in `public/command-center/index.html`, client `assets/command-center-notification-settings.js`, gateway in `assets/command-center-app.js`, push handler `public/command-center/sw.js`.
- Original CRM mirror: `thelaunchera/the-launch-era-crm/index.html` and `notification-settings.js`; legacy Worker link is grandfathered, not the default for new deliveries.
- Back end: `tle-crm-alert-dispatch` Supabase Edge Function; `tle_crm_notification_preferences` (per workspace/user, default channels OFF); `tle_crm_push_subscriptions` (per-user device); `tle_crm_alert_delivery_attempts` (unique event+channel+user) and `tle_crm_alert_enqueue_insert` (AFTER notification insert). Exact allowed origins include official TLE and legacy CRM Worker.
- Email is **only the authenticated, verified user's account email**, sent from TLE transactional domain, with business name and no customer PII. Push needs explicit phone/device consent, iOS Safari **Add to Home Screen**, and is not SMS/WhatsApp.
- Event filters: `lead`, `quote_request`, `booking_received`, `appointment_change`, `customer_message`, `ai_message`, `followup_due`, `demo`, `won`, `system_ready`. Source mapper marks new confirmed Booking Page jobs `booking_received`, booking-change/customer-change source keys `appointment_change`. All existing notifications untouched.
- AI activity requires an actually active/delivered AI entitlement plus a genuine `ai_message` event after provider-verified handling; **choosing an alert does not purchase or activate AI nor authorize outgoing customer messages**.
- QA before claiming live: user from private owner and paid buyer logins, iPhone installed PWA notification authorization, a test push and explicit opt-in email test, provider event logs, CB Depot brand/isolation, preference ON/OFF for each channel, no duplicate send, no 404, live GitHub Pages release. Never use a real customer's details as QA fixture.

## Cleaning App public landing contract (2026-10-13)
- `/cleaning-web-app/` and `/es/cleaning-web-app/` render `src/components/cleaning-app-editorial.tsx` using `public/assets/tle-app-landing.css`. This is an English/Spanish public sales presentation only, not an authenticated app or tenant data source.
- Primary **Start free trial / Comenzar prueba gratis** and **Create my account / Crear mi cuenta** point to `https://app.thelaunchera.com/?entry=signup` (external Cleaning App signup). Secondary **Explore demo / Ver demo** and **See it in action / Ver cómo funciona** point to `/cleaning-app-demo/?lang=en|es` (public fictional demo; no real records).
- UI dashboard names, activity counts, statuses, times and pricing illustration are explicitly fictional sample data. No API, CRM, Supabase, customer data, email or booking mutation in the marketing visual.
- No FAQ or separate ServiceSales journey inside this landing. Trial terms appear in hero and closing price panel; Jessy launcher is compact on phone and its nudge hidden only on these two routes (chat panel remains available). Shared website footer and client pages remain unchanged.

## Public brand and demo update — 2026-10-13
- Shared sample prospect demo (/lead-private-preview.html without buyer key or owner preview) adds /assets/tle-demo-blue-v5.css, scoped only to html.demo-editorial. Keep rid/business/area/lang parameters, and original confirmed-interest demo path.
- Authenticated buyer and owner preview paths (?key=... and ?owner_preview=1) remain unchanged; blue sample CSS does not apply.
- Website EN/ES public marketing pages load /assets/tle-saas-ui-v1.css after existing brand CSS. Header Support/Ayuda and footer Contact/Contacto continue pointing to /help or /es#contacto, respectively; remove duplicate Get in Touch footer action.
- Homepage in-page contact form #contacto remains accessible. Final CTA still points to the existing booking checkout; the extra after-contact invitation was redundant and removed.

## Owner-reviewed production kickoff + Jessy intake readiness (2026-10-13)
- **Backend owner approval:** `tle-project-production-start` (version-controlled at `supabase/functions/tle-project-production-start/index.ts`) accepts authenticated internal platform owner action `status` or `approve` with `subject_type=booking|ai` and an existing paid/intake-complete order ID. Every production approval requires an explicit confirmation from the owner. Idempotent `tle_project_kickoffs` records keep one approval and one provider email request per project.
- **Owner UI:** `/command-center/` → Clients & Purchases / Booking setup or AI Assistants / Delivery → **Approve production start**, then second click **Confirm start and email buyer**. Never use this button from tenant accounts, public previews or demo data.
- **AI companion:** Owner Jessy asks “What is missing for each client?” / “¿Qué le falta a cada cliente?” and calls `tle-jessy-owner` read-only readiness. Shows only Booking Automation and AI Assistant orders presently stored in the connected backend. Missing optional photos/logos are not mandatory blockers; no approval or customer email is initiated by a Jessy checklist.
- **Email separation:** automatic intake receipt says the project is under review and production has not begun; the separate kickoff email follows the owner action. Email provider ambiguous/error status is `needs_review`; verify Resend before any manual resend; never auto-repeat.
- **Scope:** TLE sells its own services via Stripe. Cleaning App records clients’ payment methods as Cash, Zelle and Check without Stripe processing.
- **Verification:** release workflow static checks plus owner-authenticated UI, test recipient fixture and provider events are needed to sign off actual delivery; avoid sending to real clients for QA.

## Reference-approved sample Cleaning demo composition — 2026-10-13
- Public `/lead-private-preview.html?business=...&area=...&lang=en|es` `html.demo-editorial`: hero → `#bookingStarter` interactive `.panel` → `#demoCinematicStory` restored feature. Heading/circle CTA and populated service cards styled by `/assets/tle-demo-booking-v7.css`; client-specific buyer/owner preview modes unaffected.
- `#residentialServiceList` retains five interactive buttons (three priced cleaners, estimate, quote). `#commercialServiceList` retains six interactive buttons (estimates/quotes). Buttons and selected state must continue calling the original booking handlers.
- Spanish story title must be kept consistent in both `lead-private-preview.html` and the deferred sample-only script `tle-demo-cinematic-v1.js`, or the latter will overwrite it.
- Browser QA: `scripts/qa-demo-editorial-v7.mjs` tests phone 360/390, tablet 768/1024, desktop 1440, EN/ES, photo below booking, circular CTA, tabs and safe client preview isolation.
## Public sample midnight design — 2026-10-13
- Production public prospect preview `/lead-private-preview.html?business=...&area=...&lang=en|es` loads `/assets/tle-demo-midnight-v11.css` last, only when `html.demo-editorial` is present. Public sample hero image source: `/assets/cleaning-demo/tle-midnight-hero.avif` (self-hosted optimized AVIF).
- Hero `Choose your service` goes to the visible `#bookingStarter` service panel. `Begin` goes to `#categoryTabs`. `#residentialServiceList`, `#commercialServiceList` and quote/confirmation handlers remain identical. The lower photo feature stays `#demoCinematicStory` after the booking panel. Test EN/ES at widths 360/390/768/820/1024/1440.
- Black / ice-blue sample overrides MUST NOT reach `?key=` buyer views, `?owner_preview=1` or CB Depot pages. `scripts/qa-demo-editorial-v7.mjs` asserts sample-only styles, dark backgrounds and image readability.

## Website favicon (2026-10-13)
Main website root EN/ES declares /favicon.png (512x512), /favicon.ico and /apple-touch-icon.png (180x180). /favicon.svg is the same square TLE-on-light-blue mark. Client tenant favicon links and Command Center icons are separate and preserved. Google may refresh only after recrawl.

## Private AI Team v1 (2026-10-13)
- Owner sidebar `My AI Team` / `Mi equipo de IA` opens `https://thelaunchera.com/command-center/ai-team.html`. `public/command-center/assets/ai-team-entry.js` injects navigation only while `TLEOwnerJessyGateway.ready()` verifies the internal owner; it is never a buyer/client navigation item.
- Backend `tle-ai-team` validates the JWT, membership of `platform_admins`, and that the user created the internal workspace. Task and event tables have RLS with no direct anonymous/authenticated grants. No real customer record is mutated by the task board.
- Actions: `list`, `scan` (read-only aggregate counts), `create`, `assign`, `status`, `approve`, `complete` with evidence, `plan` (LLM suggestion only). AI planning does NOT execute a task. Email, payment, deployment and buyer data modifications are not AI Team actions.
- Standalone Jessie mounts only after owner checks and stays on `/command-center/ai-team.html`; back action returns to `/command-center/`.
- QA: unauthorized/buyer JWT denied; duplicate task submit rejected; XSS-safe rendered content; mobile 360/390, tablet 820/1024, desktop 1440, iOS Safari and desktop browser; navigation, refresh, logout and approvals checked before production release.


## Owner-only AI Team execution, source reviews (2026-10-13)
- Entry route remains `/command-center/ai-team.html`; no new public links or buyer routes.
- New authenticated `POST /functions/v1/tle-ai-team` action `run_agent`: only named, allow-listed `agent_key` values. Never accept untrusted URLs, SQL, client IDs, recipients or GitHub write operations from browser input.
- `jessie` = owner operations aggregates; `sales` = due lead and consent-flag aggregates only (not send authorization); `projects` = purchase/intake/delivery count audit; `developer` = public GitHub HEAD/CI read check; `qa` = read-only GET allowlist; `creative` = public route/page-title audit (NOT Metricool); `care` = support status aggregates. Every result identifies a source and partial coverage.
- `tle_ai_team_runs` stores real result metadata and safe aggregates, scoped to platform owner workspace. Deny direct anonymous/authenticated table access via RLS + revoked grants. Browser `AI Team` renders reports via text nodes, not HTML injection.
- Jessie on the private AI Team screen recognizes explicit Spanish/English check commands and calls the same authenticated gateway. Other Jessie screens continue existing action scope; no arbitrary execution through a chat prompt.
- Nothing in this feature sends email, messages, invoices, customer updates, checkout requests or GitHub commits. Do not call a report a completed client task. Existing owner approval and completion with evidence are separate actions.
- Before marking released: `node scripts/qa-ai-team.mjs`, GitHub `Private AI Team QA`, Pages deploy + route guard, owner session / buyer session browser acceptance, mobile/tablet/desktop check. Keep live authentication end-to-end pending if not exercised.


## 2026-10-13 — Owner AI Team unattended monitoring and work products
- Independent Supabase pg_cron job: `tle-owner-ai-team-morning-review` runs hourly but its procedure only executes at **08:00 America/New_York** (DST-safe), producing idempotent internal daily reports in `tle_ai_team_runs`; manual forced checks used only for QA.
- Three owner-task triggers are installed only on `tle_crm_support_requests`, `tle_booking_flow_accounts` and `tle_ai_agent_orders`. Their SECURITY DEFINER handler creates owner-scoped `tle_ai_team_tasks` only, never modifies buyer/client rows, sends mail or launches production. Deduplication keys: `support:<uuid>`, `paid-intake:<uuid>`, `intake-review:<uuid>`, `assistant-order:<uuid>`. Daily keys include Eastern date.
- `tle_ai_team_outputs` holds generated owner-reviewed drafts. Backend `compose_output` uses limited task context and available aggregate source facts; `review_output` changes internal review status only. Explicit no-send, no-publish, no-merge restriction. Do not treat an approved draft as deployed or sent.
- Board displays draft contents using textContent; approval/rejection and copy in private owner view. Keep manual owner verification for external communications, code releases, Metricool changes and customer operations.
- Run `node scripts/qa-ai-team.mjs` and `node scripts/qa-jessy-owner.mjs`, plus browser mobile/tablet/desktop checks. Confirm no unapproved outbound sends, no cross-tenant access and no duplicate trigger tasks.


## AI Team private Jessie delegation and audit — 2026-10-13
- Only on the owner-authenticated `/command-center/ai-team.html`, Jessie handles **explicit** `create task` / `crea tarea` commands and `draft` / `prepara borrador` requests by calling the same owner JWT gateway. A new task and work product remain draft state; no automatic recipient, email send, calendar change, payment, publication, deployment or buyer workspace modification is authorized.
- Supabase Edge Function `tle-ai-team` v5 lists `task_origin` and `run_origin`, distinguishing platform-triggered tasks and scheduled reports from human-initiated reviews. All content rendered as text, no HTML injection.
- `review_output` updates an output only if status remains `draft`, then inserts a private `output_approved` / `output_rejected` audit entry against the owning task. Work product creation inserts `output_created` audit event. Unrelated tenants cannot call these actions.
- Regression guards: `scripts/qa-ai-team.mjs`, `scripts/qa-jessy-owner.mjs` and `scripts/qa-safari-ai-team.mjs` (anonymous iPhone/tablet/desktop WebKit lock). Full owner-authenticated acceptance still requires the actual owner's session.


## AI Team automated internal notifications (2026-10-13)
- When the owner-only `tle_ai_team_record_automatic` creates a NEW internal review task, it also writes exactly one `tle_crm_notifications` record with `kind='ai_team'`, `workspace_id` equal to the authenticated platform owner's internal workspace, and unique `source_key='ai-team:<task uuid>'`. Deduplicated source events cannot create duplicate notices.
- Notification text contains no client identity or customer contact details; it is never a customer email and does not start a payment, publication or delivery workflow.
- Alerts remain subject to the existing owner Command Center notification/push preferences. Without push permission, the event remains an internal Command Center notice.
- The migration is tracked in `supabase/migrations/20261013_tle_ai_team_owner_notifications.sql`. Verify a genuine next event end-to-end; do not insert fake customer events on production for QA.


## Private AI drafting status, 2026-10-13
- Route: `/command-center/ai-team.html` → owner-only `ai-provider-check` button → Supabase `tle-ai-team` action `provider_check` (platform-admin JWT, internal workspace required). Tests a tiny OpenAI response with an Edge Function secret; never returns its value.
- Backend reports `configured`, `verified`, `reason` and public model name only. Reasons (e.g. `invalid_key`, `rate_or_billing_limit`) are sanitized; never log authorization headers.
- A generated work product has `generation_mode=ai` only after actual nonempty OpenAI content. A static fallback is saved with `generation_mode=template` and clearly labeled **Plantilla · Sin IA**. Jessie also distinguishes these. Both remain unsent and owner-reviewed.
- Schema `public.tle_ai_team_outputs.generation_mode` applied in Supabase and versioned in `supabase/migrations/20261013_tle_ai_team_generation_mode.sql`. In owner UI the test status is NOT a proof of client acceptance until run with the owner session.
- Regression: `scripts/qa-ai-team-ai-provider.mjs`, existing task/Jessie/route security and Safari tests.

## Smart Welcome — planned, not deployed (2026-10-14)
- No new public page route. Existing `/booking/?key=<UUID>` → `/base-booking.html?key=<UUID>` remains the only live buyer entry.
- The client-side `/assets/booking-smart-welcome.js` calls proposed `/functions/v1/tle-booking-smart-welcome` using a public booking key **only after** the verified released buyer model loads. Missing/disabled/expired welcome → original page unchanged.
- The Command Center buyer's verified share panel mounts `booking-smart-welcome-editor.js` only after delivery. `get` and `save` operations require a verified JWT and ownership; direct `anon/authenticated` table grants are revoked.
- Welcome CTA closes the overlay and scrolls to **the existing** `#booking`; dismiss/skip returns to the page without writes. No pricing modification, no automatic discounts, no new external checkout/lead route.
- Feature branch: `feature/smart-welcome-booking-20261014`. **Backend schema and Edge Function deployed to production default-off 2026-10-14; frontend release pending. CB Depot draft disabled; no client promotion enabled.** See `docs/SMART_WELCOME_BOOKING.md`.

## Smart Welcome returning-visitor alert — 2026-10-14
- **Entry stays unchanged:** `/booking/?key=<tenant-key>` redirects to `/base-booking.html?key=<tenant-key>`, where the released tenant's `tle-booking-smart-welcome` public configuration is fetched read-only after pricing/model loads. No routing, data, consent, booking form or calculation changes.
- **First visit:** full Smart Welcome modal; dismiss closes; primary CTA scrolls to existing `#booking` without new page navigation. **Returning visit:** keep the small inline offer card, and show a non-modal bottom welcome-back toast for 16 seconds with business-specific EN/ES copy, dismiss control and CTA to the same `#booking`. Clicking CTA closes toast then scrolls to booking. Direct `#booking` deep links do not trigger the toast.
- **CB Depot:** detail-specific text ('Welcome back to CB Depot!' / 'Ready for your next detail?'); dark `#07111C`, electric blue `#087DFF`; no duplicated panda logo, no invented promo or discount; real main-page logo stays intact.
- **Isolation:** per tenant's unique booking key in browser localStorage; no tracking, cookie or cross-tenant identity. Missing, expired or disabled configuration yields no overlay/toast.
- **QA:** `scripts/qa-smart-welcome-browser.mjs` checks arrival/repeat mobile and desktop, CTA/close and preserved booking forms; live origin still needs post-deployment smoke.

## The Launch Era marketing Smart Welcome Bundle — 2026-10-14
- **Only The Launch Era homepage:** React component `src/components/smart-welcome-bundle.tsx` is explicitly mounted by `src/routes/index.tsx` and `src/routes/es.index.tsx`; never on buyer/customer Booking Pages, Command Centers or CB Depot.
- **Visual:** the exact approved flyer is self-hosted at `/assets/promo/tle-smart-welcome-bundle-flyer.jpg`. The origin asset was matched to SHA-256 `4b81811c533c735b755bfcb960c71d470f060265289b5bce19ad186873a97ce3` and imported unchanged to Git. No duplicated non-working 'Get it now' image button; the whole flyer and separate accessible CTA are navigable.
- **New visitor:** modal after 1.1 seconds only once per browser session, optional dismiss, Escape and focus restoration. **In-page:** smaller flyer with CTA below homepage hero for later review. Existing hero/solutions/other links stay intact.
- **Live promotion check:** public GET to `tle-booking-bundle-checkout` must return `percent_off=40` and `plans.ai-booking`; otherwise the modal and inline 40%-off claim are both hidden. No writes, no payment collection, no offer price invention.
- **CTA:** `/booking-bundle/?lang=en|es&bundle=ai-booking&source=smart-welcome` renders the **existing** combined-checkout choice with AI Booking preselected; other AI plans and booking-only remain available. Last checkout price, discount and monthly cost are validated by the existing Supabase bundle checkout backend. No direct payment link.
- **Rate terms:** 40% off eligible combined activation only, not ongoing AI subscription. AI standard monthly price starts after the first 30 days from delivery. No impact on current/future customers, their invoices or client-specific offers.
- **QA:** `scripts/qa-smart-welcome-home.mjs` verifies exact poster, routes, scope, safe discount and CTA; Playwright `scripts/qa-smart-welcome-home-browser.mjs` checks first/repeat session, responsive EN/ES, accessibility and selection, without submitting checkout.

## Booking bundle storytelling landing — 2026-10-14
- The homepage Smart Welcome **Get the bundle** goes to the existing public `/booking-bundle/?lang=en&bundle=ai-booking&source=smart-welcome`. Its landing now presents an educational hero, mini interactive examples for Booking/Command Center/AI, and a full details area BEFORE the unchanged purchase selector.
- Image assets from the approved human-cleaners images are self-hosted at `public/assets/bundle-landing/bundle-{hero,booking,command,ai}.png` with original SHA-256 verified by `scripts/qa-bundle-sales-landing.mjs`. Images are marketing photography; actual interactive demo illustrations use safe fabricated local data.
- Locale `?lang=en|es` switches authored copy. `#experience` leads to sample demos; `#included` summarizes; `#choose-plan` scrolls to the existing checkout component. Header and logo return to The Launch Era main site. Booking demo link to `/booking-demo/` and public AI detail link to `/ai-booking-assistant/#demo`; NO private CRM preview or actual client credentials exposed.
- Offer badge reads the existing `tle-booking-bundle-checkout` **GET** and appears only when `percent_off=40` with a valid AI plan. All final prices and payment checks remain within existing `public/assets/tle-booking-bundle.js` using Supabase and Stripe; **no checkout POST from landing demos**. AI is optional, separately priced monthly, and 40% applies only to eligible combined activation.
- Nothing changes in CB Depot booking, other tenants' pages, app dashboard, customer messages, or source of truth for pricing. Browser test: `scripts/qa-bundle-sales-browser.mjs` tests widths 360/390/820/1440 and Spanish/localized examples, fake-GET only and checkout choice preservation.

## Marketing Smart Welcome homepage sizing fix — 2026-10-14
- User identified the **in-page** flyer block below the home hero as overlarge and visually repetitive, especially on iPhone. The full approved flyer still appears only in the original **first-session popup**, not twice on the page.
- `src/components/smart-welcome-bundle.tsx` now renders a compact horizontal promotion strip on desktop, small stacked strip on phones: 40%-off combined-activation label, short benefit, caveat about AI monthly fees, **one** `Explore the bundle` / `Ver paquete` CTA.
- The strip stays behind the real pricing GET gate; it links to the same public `/booking-bundle/?lang=...&bundle=ai-booking&source=smart-welcome` landing, not a payment redirect. All tenant booking pages, CB Depot, quotes, Command Center and public demos remain unchanged.
- Regression: browser QA at 360/390/820/1440 enforces inline height <=225px mobile or <=165px desktop, no repeated flyer image, and one functioning CTA.


## 2026-10-15 — Prospect demo and sales demo editorial extensions (v12)

- **Sample preview only:** `/lead-private-preview.html` without `key` or `owner_preview=1`. The enhancement script `public/assets/tle-demo-enhancements-v12.js` and CSS `public/assets/tle-demo-enhancements-v12.css` add `#tleDemoReviews`, `#tleDemoAreas`, `#tleDemoFaq` and a `#bookingStarter` closing CTA. Review slots are clearly labeled demo placeholders, never invented customer quotes; areas come only from the `area` query parameter, otherwise show explicitly unconfirmed placeholders. Background photographs use existing `/assets/lead-demo/` assets. No operational booking data, service keys, or forms are modified.
- **Robot AI icon:** `/assets/lead-demo/ai-demo-robot.webp`, derived from the user's supplied glowing robot avatar. Existing live AI booking assistant `public/assets/tle-ai-booking-chat.js` remains the same endpoint/prefill workflow. Enhancement updates only its sample-mode avatar, intro, guide actions, welcome nudge and clearly labels AI a separate optional service. It must never submit a real booking.
- **Sales demo:** `/booking-demo/` keeps its existing consent/payment-free personalized-demo form and existing Jessy backend, with the new icon and a form-guide panel. 'Help with form' focuses the `business` field only; 'Explore services' opens the existing Jessy assistant; 'AI is a separate add-on' explains service separation. Photos/review-layout/service-area previews on this sales page contain no false customer endorsements. Language toggle must not erase entered inputs.
- **No new route:** all added links remain on `/lead-private-preview.html` (`#demoServices`, `#tleDemoReviews`, `#tleDemoAreas`, `#tleDemoFaq`, `#bookingStarter`) or `/booking-demo/` (`#demoForm`); AI pricing links to existing `/ai-booking-assistant/`. Neither route should redirect to the Command Center or a client tenant.
- **Release verification:** validate `/assets/lead-demo/ai-demo-robot.webp`, `/assets/tle-demo-enhancements-v12.css` and `.js` load correctly on GitHub Pages; run deployed sample screens at 360/390/820/1024/1440 and EN/ES, check guide actions and assistant, and confirm owner-preview keys retain original behavior. Do not assert browser QA passed before it's observed.

## Sonny demo greeting and chat (2026-10-15)
- **Public SAMPLE only:** `/lead-private-preview.html?business=...&lang=en|es&sonny=1` uses `public/lead-private-preview.html`, `public/assets/tle-ai-booking-chat.js` and `public/assets/tle-demo-enhancements-v12.js`.
- The **in-page hero greeting** (`#tleSonnyInlineGreeting`) is a non-submitting introduction. “Let's chat” / “Chatear” explicitly opens Sonny; `sonny=1` does **not** auto-open a fullscreen chat or lock scrolling.
- The hero greeting and the small floating avatar alternate when the hero enters/exits view; the avatar is not a second assistant. Sonny chat field must keep dark text, placeholder and caret on white in mobile Safari, and remain separate from buyer/owner previews.
- Owner and buyer URLs with `key` or `owner_preview=1` bypass Sonny sample scripts. Closing the chat returns focus to the visible launcher/greeting. No booking, email or payment is sent by the greeting.

### Sonny single-bubble design — 2026-10-15
On `/lead-private-preview.html` sample only, `tle-demo-enhancements-v12.js` owns one `#tleSonnyGreetingPopup` anchored above the right-hand `.tle-ai-launch`. It is a compact dark-blue greeting that closes after approximately five seconds, on scroll, or when chat is opened. It is **not** a second assistant. Neither `#tleSonnyInlineHello` (the old wide bar) nor `#tleSonnyInlineGreeting` (the old white hero card) may render. `tle-demo-client-experience-v14.js` must not independently add another greeting. Opening Sonny requires a deliberate click, never the `?sonny=1` URL alone. The typing field retains black text and caret on white. Booking samples do not send orders or emails.

## 2026-10-15 — Jessie portrait and bundle preparation
- Public website `/assets/jessy-site.js` uses owner-approved `/assets/jessie-avatar.webp` and Jessie display name.
- Dedicated Command Center `Dashboard → Prepare bundles` opens authenticated Clients & Purchases and selects Booking + AI Bundle. Existing tenant-scoped controls manage Booking and AI separately; AI setup links use `https://thelaunchera.com/ai-booking-assistant/owner-delivery/`.

## 2026-10-15 — Round public assistant launcher
- Owner requested photo-only circular button at entry and after scroll. External invitation/accessible label: Chat with the assistant / Habla con la asistente. Jessie name retained only in the open chat. Existing scroll hides invitation; no chat, form, customer data or endpoint changes. Coverage fixture updated for initial round state and generic invitation; publication/browser evidence tracked by Actions.

## Jessie public website chat — broad help questions (2026-10-15)
- **Surface:** Public Jessie chat bubble at https://thelaunchera.com/ and supported service pages; widget route unchanged.
- **Source:** `supabase/functions/tle-jessy-chat/index.ts`, `knowledge.ts`, production Supabase Edge Function `tle-jessy-chat` in project `bowacxhmjvrqixtwaikv`.
- **Question:** `Que puedes ayudarme hoy` / `¿En qué me puedes ayudar?` / `What can you help me with today?` responds with bilingual verified TLE service overview, prices/demo guidance and one problem-discovery question.
- **No external action:** mode `capabilities`, cleared `selected_offer`, `next_action: none`; no checkout, contact submission, payment or booking.
- **Specific questions:** invoices, booking, pricing or policy continue through topical facts and current catalog, without leaking private information.
- **QA:** `node scripts/qa-jessie-capabilities.mjs` checks 13 intents, languages and reply scope.

## v30 compact cleaning demo / checkbox quote path (2026-10-15)
- **Route / scope:** `/lead-private-preview.html` ONLY when there is no `?key` and no `?owner_preview=1`. Production buyer booking pages, existing private owners, CB Depot tenant assets, lead IDs and live submission adapters are not edited.
- **Hero:** #leadHero background photo `/assets/cleaning-demo/hero-cleaner-original.jpg` remains the user's existing hosted asset; #leadHero .heroText displays on top of a dark-blue legibility gradient. Shorter height on desktop/tablet/mobile, no fake claims, no changes to customer name or demo disclaimer.
- **Flow:** marketing content is shortened via `tle-demo-compact-v30.css`: hide duplicate story, FAQ, why section and final promotional band; retain service cards, selectable demo bookings, sample-only reviews and service coverage. Existing #bookingStarter / #leadHero anchors and v22 focused booking controls are untouched.
- **New sample UI:** `tle-demo-compact-v30.js` adds actual checkbox checklists (multiple items) after frequency for residential, after size for quote, after size for commercial. Checking Other reveals an accessible textarea; incomplete Other description stops the sample save. Selected areas and custom request are added only to **sample** sessionStorage data/notes and to the residential review summary. Existing home details, date, time, estimated price, consent, routing and button semantics remain. Buttons appended to #residentialServiceList and #commercialServiceList route Other to existing `startQuote` and `startCommercial` functions; no new network submission.
- **Exclusions:** private/real buyer pages, owner's preview, personalized-demo-request `/booking-demo/`, payment and email logic. Check responsive widths 360/390/768/820/1024/1440 and tests before marking live.

## v31 Drive service photography + comparison gallery (2026-10-15)
- **Scoped URL:** `/lead-private-preview.html` public unkeyed sample only (EN/ES). Do not modify real buyer `?key`, owner `?owner_preview=1`, customer data or existing submission/email flows.
- **Source:** user-owned, anyone-readable Drive photo packs under `Luxury Residential Cleaning Photo Pack` and `Before & After`. No new Drive permissions or changes to originals. `scripts/build_demo_photo_assets.py` downloads 7 service source IDs, crops the clean right half of the retail before/after source, and generates 7 responsive local WebP files in `/assets/demo-services/`; the floor image depicts a clean floor edge and not a worker. The script also generates 6 matched sample before/after WebP files in `/assets/demo-transformations/`; files are published with the site, not hotlinked from Drive. CI requires all 7 service images; any incomplete comparison pair is dropped rather than faked.
- **Service cards:** `public/assets/tle-demo-photo-services-v21.js` uses new Drive IDs and person-free local fallbacks; `tle-demo-compact-v30.css` swaps marketing showcase backgrounds to cleaned rooms. The full-cover hero and its established photo stay unchanged.
- **Before/after UI:** `tle-demo-compact-v30.js/css` add `#tleV31Transformations` directly after `#demoServices`, 3 matched pairs (shower grout / bedroom / pantry), horizontal swipe and prev/next controls, Spanish localization and an explicit `illustrative images — not verified client results` disclaimer. Limit height, preserve unobstructed booking section. Hide incomplete photos if missing; never imply sample stock photos are real customer results.
- **Verification:** inspect 360/390/768/820/1024/1440, check image load in EN/ES, no worker in seven sample service images, no overflow, comparison pairs aligned, no unexpected external or customer submit, and private mode isolation.

## Homepage Booking story: compact copy and midpoint tone transition (2026-10-16)
- **Only marketing homepages:** EN `/#booking-lead-automation`, ES `/es/#booking-lead-automation` (existing BookingSection or in-page booking block). No new routes or CTA destinations.
- **Files:** `src/components/booking-tone-shift.tsx`, `public/assets/tle-booking-tones.css` loaded in root, `src/components/editorial-sections.tsx`, `src/routes/es.index.tsx`, `src/components/home-sales.tsx`, `src/components/home-motion.tsx`.
- **Motion:** native IntersectionObserver at mid-viewport plus requestAnimationFrame scroll fallback; on stacked phone layouts `.booking-copy` transitions to `.home-booking-explorer`; desktop shared story shifts midway. Two accessible high-contrast warm-ivory/ice-blue stops, decorative dots only while section visible. No pinned overlay or blocking input. `prefers-reduced-motion` removes transitions.
- **Business rules preserved:** both checkout links remain `/booking-bundle/?lang=en|es`, offer $19.99 / $99 crossed out and Oct 31 cutoff unchanged, estimated 48-hour production after intake review/kickoff and Saturday after noon ET unchanged, two automatic follow-ups and optional owner final action, no real data in previews. ProductExplorer tabs remain clickable. Never paint this on a private Command Center, checkout or client site.
- **QA:** `node scripts/qa-home-booking-tones.mjs` runs as part of the Pages static release gate; browser and post-deploy phone/tablet/desktop checks remain required before claiming full visual verification.

## Public demo v44 — Welcome single-photo hero and open services (2026-10-16)
- **Only surface:** `https://thelaunchera.com/lead-private-preview.html?lang=en|es` in unkeyed public sample mode. Never render on `?key=`, `?owner_preview=1`, personalized client demos, real client bookings, Command Center, app or CB Depot.
- **Assets:** `public/assets/tle-demo-editorial-v44.css/js` loaded after the v43 booking ink guard inside `public/lead-private-preview.html`. Preserve the existing v42 zoom and native stacked navigation; neither public service onclick nor quote/card price nor date/calendar handler is replaced.
- **Hero:** the original `#leadHero .demo-cb-hero-media img` is the only visible resting photo. The `.tle-v42-window` is a translucent button labeled `Welcome ↗` / `Bienvenidos ↗` over that same photo (no separate background image) and sits away from the heading/subheading. `.tle-v42-second-scene` uses the **same** `/assets/cleaning-demo/hero-cleaner-original.jpg` during zoom. Clicking the portal invokes the existing `.demo-hero-cta` after motion; reduced-motion skips the zoom. Keep original hero CTA working.
- **Open services:** no outer square bordered card or thick frame. `#main .tle-v44-intro` provides one `Choose your cleaning` / `Elige tu limpieza` headline + short subtitle; hide legacy duplicate question/disclaimers/progress only while `#main.on`. Keep step/progress and accessibility once a specific service is chosen. The two headings become `For your home` / `Para tu hogar` and `For your business` / `Para tu negocio` without extraneous eyebrow/hint or crossing divider.
- **Service gallery:** same original seven photo buttons/estimates with 0px borders, larger card heights, bottom-gradient white copy and rounded photo corners, one-column mobile and two-column desktop. No fake annual-saving plan or hero calendar. Service-specific date controls stay **inside** residential/quote/commercial request.
- **QA:** `scripts/qa-demo-editorial-v44.mjs` + `.github/workflows/demo-editorial-v44-qa.yml` verify image identity, no text overlap, large frameless cards, EN/ES, 360/390/820/1440, unchanged onclick request, no writes, buyer isolation, reduced and normal motion. Also run existing route guard and v42 booking/calendar QA.

## Booking regular pricing 2026-10-16
- Booking Automation + Command Center: Stripe LIVE regular price $49.99, Fall Refresh promo $19.99 through Oct 31, 2026 (cutoff 2026-11-01T04:00:00Z).
- Stripe product prod_VNAT6mBpDR1gPL; default regular price price_1URDvECnlGzKRSIMvQETbjqg; regular link https://buy.stripe.com/8x2bJ032Ld1Lb0t4UY93y0S; promo link https://buy.stripe.com/4gM5kC6eXf9TgkN73693y0R. Old $99 price/link disabled.
- Website EN/ES routes/homepages, public/service-checkout/index.html, public/assets/tle-booking-bundle.js switch displayed price after cutoff; no route changes.
- Supabase live: tle-booking-flow-checkout-intent switches fixed URL, create-tle-service-checkout uses Make promo session before cutoff and $49.99 Stripe fixed link after, tle-booking-bundle-checkout switches booking base while preserving 40% joint activation promotion, tle-booking-flow-stripe-complete accepts verified $19.99 or $49.99 booking amounts. Make scenario 6423594 session verification forwards original setup metadata.
- GitHub Pages, Route Safety Guard and Bundle Sales Landing QA succeeded on price change commit a7b22782b. No paid live order used for testing; post-cutoff E2E verification remains pending; parallel commits may require recheck.


## Desktop homepage hero ambient gradient (2026-10-16)
- Routes: public EN `/` and ES `/es/`, same approved headline/photo and existing personalized-demo CTA destination.
- Four `aria-hidden` soft-blue `radial-gradient` circles are rendered within `.hero-scroll-frame.hero-split` below the real photo, notifications and text. The card itself has a pale-blue gradient visible immediately behind its headline; on desktops over 1180px, heading/photo move up 72px and photo height is capped with viewport-aware space for the site header, so the photo remains fully visible on short desktop screens. The exterior dotted Request/Follow-up stage stays intact. Implemented in `public/assets/tle-hero-scroll.css`, >=1024px only, 8.6–11.7s transform-only motion and static reduced-motion fallback.
- Keep the established scroll-to-card transform, photo wipe, booking-flow connection backdrop and working CTA. Regression suite: `scripts/qa-home-scroll-hero.mjs` (EN/ES phone/tablet/desktop, pointer-events:none, stacking, reduction of motion, and screenshots). No new routes, client changes or checkout modifications. Production verification pending CI and browser.


## 2026-10-18 — Official bilingual Booking Demo in Owner Command Center
- Owner entry is `https://thelaunchera.com/command-center/?ownerDemo=1` (requires the signed-in, server-verified internal workspace creator); owner nav and quick shortcut show **Official Booking Demo** / **Booking Demo · EN / ES**. The modal remains a sandboxed `srcdoc` from `tle-booking-demo-gate` `action=owner_preview`. CRM source component: `public/command-center/assets/command-center-app.js`, with owner-only auth guard and updated content signature (Standard + Commercial Cleaning, bilingual picker, simulated completion). The owner language preference selects initial English or Spanish, with an in-demo selector for either language.
- Prospects: `/booking-demo/?lang=en|es` remains the request form, followed by AppDeploy confirmation and a signed, expiring `/booking-demo-reset.html?rid=...&access=...&lang=en|es` invitation; the private HTML is returned only by the verified Supabase gate. Do not expose the underlying demo HTML under public web routes. Existing OTP fallback, owner checks, and customer isolation remain unchanged.
- Private source of canonical sample markup: private `thelaunchera/the-launch-era-crm/private-demos/official-cleaning-booking/index.html`. Its backend copy is `tle-booking-demo-gate` `booking-template.ts` (v26). Bilingual selector, Blue/Ivory branding, step-by-step sample residential/commercial booking, address validation and no actual sends/bookings/payment. Demonstration reviews and statistics are explicitly illustrative; photos use established main website assets; Before/After visual is placeholder until a verified paired image is available.
- Existing production flow must remain protected. Command Center HTML/nav edit and app JS are released together. Do not use `/booking-demo-reset.html` as an unauthenticated demo. Release checks: JS parse, live 401/403 negative access, owner signed-in modal + English/Spanish, client signed link, responsive 360/390/768/1024/1440, no outbound booking, Pages workflow. Positive signed-in/lead email tests need authorized credentials and are separate from static checks.


## 2026-10-19 — Public no-signup Booking sample for buyer evaluation
- New **public** `/try-booking/?lang=en|es` is a 3-step illustrative **client-side** sample with a fake owner dashboard, no Supabase booking writes, email, SMS, payment, personalized data or private Command Center access. English and Spanish language switch retains parameters and no data is persisted.
- Public homepage hero `/` and `/es/`, Booking landing `/booking-lead-automation/` and `/es/booking-lead-automation/`, and bundle `/booking-bundle/` now lead to `/try-booking/` for immediate product evaluation. Its CTA leads to the existing `/booking-bundle/?lang=...&source=public-sample` checkout, with unchanged approved $15 price and optional separately billed AI.
- The **protected** `/booking-demo/?lang=en|es` request process and `/booking-demo-reset.html` remain the private/personalized route; only deliberate private-demo links use it, and no key/auth bypass was added. Marketing CTAs preserve URL language and source tracking; float labels are now clearly illustrative workflow details, not fake revenue or paid orders.
- Release: `scripts/qa-public-booking-conversion.mjs` and PR `Public Booking Sales Funnel QA` workflow; must verify static+browser and deployment before declaring production fixed. No email recipients, lead consent, or existing client data modified.


## 2026-10-19 — Owner-selected public Sample Cleaning / private Clara
- Public homepage main CTA EN See Demos / ES Ver demos points to /sample-cleaning/?lang=en|es&source=homepage. Below it, Request a More Personalized Demo points to /booking-demo/?lang=en|es&source=homepage-clara.
- Public Sample Cleaning is fictional no-send copy of existing lead preview, without backend submissions, buyer keys, client leads, AI chat or storage writes; strict CSP blocks requests and form posts.
- Private Clara remains through /booking-demo/ request, confirmation and signed /booking-demo-reset.html invitation served by tle-booking-demo-gate. Original /lead-private-preview.html and keyed client routes unchanged.
- /try-booking/ remains available as optional independent mini-demo, not homepage primary.
- Static guard scripts/qa-sample-cleaning-public.mjs, all marketing QA and browser QA. Pending final CI and live verification.


## 2026-10-20 — Owner sales tools, evidence and bounded page monitoring
- **Owner scope:** `/command-center/sales-tools.html`; header-only shortcut via `sales-tools-entry.js`, plus owner AI Team link. Existing owner JWT → `tle-owner-growth` → verified platform admin and unique internal workspace on every request. No buyer navigation/data access; sign-out clears loaded state and concept iframe. Dedicated `command.thelaunchera.com` deployment needs the separate pinned overlay.
- **Actions:** list next actions/history; transactional follow-up date + evidence; read-only public-page research/basic HTML SEO; original private no-send demo concept; owner-added daily page watches; JSON/editable PPTX export and downloadable Windows local document kit. No new marketing sends, bookings, payments, public demo publishing or AI Team external-action switch.
- **Data:** service-only RLS evidence/watch tables; expected-date updates and SKIP LOCKED watch leases; worker only handles due watches with existing Vault token. First check is a baseline; changed text creates only a private bell notice. CORS responses cover failures/preflight. Public fetch pins a verified public IP, honors robots, rejects redirects/tokens and never executes source text.
- **QA:** `scripts/qa-owner-growth.mjs`, `scripts/qa-owner-growth-browser.mjs`, `supabase/testing/owner-growth-qa.sql` and `Owner sales tools QA`. Source and Testing transaction checks passed; synthetic PDF/Scrapling/PPTX passed. Local browser download and PaddleOCR model download blocked by network. Responsive CI, live function/cron/Pages and authenticated owner-device acceptance require separate recorded evidence.
- **Reference/rollback:** `docs/owner-growth/README.md`. Unschedule only `tle-owner-growth-page-watch`, remove new header/link, disable new function; preserve evidence and existing client systems.

## Production release verification — 2026-10-20, 16:15 UTC

- Website PR #305 merged as `d99564d10e44c8b362b629feb3c76a5da1b91866`; dedicated Command Center PR #20 merged as `f6db095d7a92156d1005fafa2f3777305c9a3daa`. Both Pages build/deploy jobs completed successfully (website run 39455202901; portal run 39455215866).
- Source `b6d1284d578fba3e1b78eb9136a3d7f0de95fb02` passed 20 responsive EN/ES Chromium/WebKit cases at 360/390/820/1024/1440: next action, public-source check, full concept/reset, tabs/overflow, real editable Office archive download, sign-out clearing and unauthorized lock. The isolated portal overlay also passed Chromium/WebKit CI (run 39454534329).
- Live `https://command.thelaunchera.com/sales-tools.html` and all seven companion assets match their reviewed source bytes by SHA-256. Deployment metadata confirms the sales-tools pin and preserves the original portal/AI Team pins. Exactly one header loader is served.
- Production `tle-owner-growth` v2 ACTIVE; both new tables have RLS with no anon/authenticated SELECT. Required lead/event fields and one internal workspace verified. Live OPTIONS returns 204 with Command Center CORS; unauthenticated list returns 401, foreign origin 403. Browser displays the owner sign-in requirement without exposing records.
- Prior synthetic public-page checks stored a baseline followed by unchanged evidence. The example.com synthetic watch is now paused; its audit remains labeled as QA. Native cron job `tle-owner-growth-page-watch` is active every 30 minutes, with daily per-page leases; dispatch with no due active target correctly returns null. No real page is monitored until the owner adds it. Private worker credential remains in Vault.
- Remaining acceptance: signed-in owner interaction on the owner's real account/device, a future natural cron due run, real PaddleOCR inference and Windows GUI/hardware. Browser fixture screenshots are synthetic QA, not evidence of an authenticated production-owner session. No real customer email, booking or payment was generated.

## 2026-10-20 — Replace basic sales concept with protected Clara preview
- Owner requested the same Clara demo in Sales tools. The Demos tab now opens Clara in a full-screen dialog through the existing authenticated `tle-booking-demo-gate` `owner_preview` action. It does not require a prospect selection or a successful website scan; it preserves Clara's original branding/content and passes only the owner-selected EN/ES language.
- No private template is copied to GitHub, downloaded, renamed after a prospect or made public. Existing invitation links, public demo, customer bookings, email and payment routes are unchanged.
- Opaque sandbox retains allow-scripts/allow-forms, with no same-origin permission. Sonny's relay verifies exact frame, opaque origin, open dialog, owner-page verification and attempt/generation; it never forwards owner credentials or booking fields. Close, sign-out and stale requests clear/abort protected content. Network errors and denial expose retry.
- Regression: `scripts/qa-owner-growth-browser.mjs` exercises 360/390/820/1024/1440 EN/ES Chromium/WebKit with synthetic protected HTML, not Clara's raw source. Checks full-screen display, gate auth/action, language, denial/retry, close/late response, Sonny auth isolation, sign-out, and existing follow-up/research/reports.
- Release status: code prepared; CI and updated dedicated portal source pin/deployment must complete before production success is claimed. The private gate and Sonny also require the narrow first-party CORS correction recorded below; no customer communication is required.

### Clara integration correction — production verified
- Production private gate v37 and Sonny v25 omitted the dedicated Command Center origin; a real unauthenticated request from that origin returned a generic 403 before reaching auth. Added only `https://command.thelaunchera.com` to their existing exact-origin allowlists, deploying gate v38 and Sonny v26. Custom owner verification, JWT settings, all private templates, AI handling and other origin entries remain byte-for-byte unchanged.
- Readback of all deployed files matched the intended originals plus that one allowlist entry. Live Command Center-origin gate now returns the expected owner-auth 401 with correct CORS, and invalid Sonny input returns 400 with correct CORS. No owner credentials, private HTML, model call, booking or email was used in this check.
- `scripts/qa-owner-growth-clara-origin.mjs` adds no-send production OPTIONS/auth/input/foreign-origin checks to the existing QA workflow. This supplements the 20 Chromium/WebKit EN/ES preview lifecycle cases; real signed-in owner acceptance remains separate.

### Clara release completed — 2026-10-20
- Website PR #306 merged at `adce8e5b2ffcfe3c2d10fd031c213b2deee1d05d`; dedicated portal PR #21 merged at `dbd92c18b8859964ededf047300e23aa70e6aa1a`. Website Pages run 39520529983 and dedicated portal run 39520534036 completed successfully.
- Live dedicated portal metadata now pins source `e803ceccad23bd501c557d46e630187e829f4a46`. Published `sales-tools.html`, `assets/sales-tools.js` and `assets/sales-tools.css` match that approved source by SHA-256. The Demos tab now reads Clara demo and opens the protected original preview full-screen.
- Exact-source responsive CI passed in website run 39458064326 and isolated portal run 39458079983. Live gate/Sonny OPTIONS both return 204 with the dedicated Command Center origin; no-session gate POST returns 401 and invalid Sonny POST returns 400 with correct CORS. These checks send no emails or bookings and expose no protected HTML.
- Positive owner-session acceptance remains distinct from CI's synthetic protected document. No signed-in production-owner browser interaction was claimed during this release.


## 2026-10-21 — Owner sidebar access to Sales tools and Clara
- The authenticated TLE owner sidebar now shows a top-level **Sales tools** link immediately before **More tools**. It is injected only when the existing owner gateway is verified; buyer navigation is unchanged and the link is removed on owner/session loss.
- Destination: `./sales-tools.html#demos`. The hash selects the **Clara demo** tab after the normal owner API verification succeeds. The protected `owner_preview` still opens only from the explicit **Open Clara demo** button; the private Clara HTML remains server-only and the iframe sandbox is unchanged.
- The existing header shortcut remains. EN/ES labels follow `tle_crm_owner_language`; regression QA covers owner-only visibility, sidebar placement, direct Clara routing, both browser engines and existing protected-demo lifecycle checks.
- Release status: source prepared; CI, dedicated overlay pin and live owner-device verification must complete before this is marked published.


### Owner sidebar release completed — 2026-10-21
- Website PR #307 merged at `6c18612d4e35714eb6f7971599c9984be0bbb685`; reviewed source `7f5584ae5187b294c448a4bfff368bd735765492` passed Owner sales tools QA run 39582988605 plus the related build/copy checks.
- Dedicated portal PR #22 merged at `0c96541bde4f325b4570071308992c3441dc5f2b`; isolated overlay QA run 39583392290 and Pages deployment run 39583670560 completed successfully.
- Live `deployment-source.json` reports the new Sales tools source pin while preserving the original portal and AI Team pins. The live root loads `sales-tools-entry.js?v=20261021-sidebar1`; `/sales-tools.html#demos` resolves with the correct Sales Tools title and owner sign-in gate.
- Signed-in owner-device visual acceptance remains separate because the verification browser had no owner session. No customer data, emails, bookings or payments were created.

## 2026-10-28 — CB Depot reminder email identity
- Production Supabase `bowacxhmjvrqixtwaikv` → `tle-service-care-worker` → `makeShell` owns service reminder/aftercare email headers. CB Depot keeps its approved `panda-original-mark.svg`, now displayed larger on its own dark navy tile to protect contrast if Gmail lightens the surrounding header.
- The original client branding row, sender, recipients, legal links, schedule, tokens and idempotency remain unchanged. No website route or booking destination changed. Gmail/iPhone visual verification remains pending; no live test email was authorized or sent.

## 2026-10-31 — CRUMB realistic inline gift builder
- Existing `/demos/crumb/` adds `#build-box` directly after the cookie catalog. One `#builder-content` is physically moved between `#builder-home` and `#box-dialog`; Bag and all old builder CTAs retain the same in-memory selection. Closing restores the page builder. No duplicate IDs/state, customer records, network writes, payments or orders.
- Six separate imagegen background extractions preserve the original flavor reference photos; new `assets/*-cutout-v1.webp` retain alpha, 480px, 66–84 KB each. Catalog photos remain original. Tongs, tray and preview consume the cutouts.
- Box uses textured tissue, depth/shadows and wrapper-specific lid. Gift note renders via textContent on a live card; phone positions card next to the note field. Completion shows wrapper-specific packaging, flavors and sample total. Reduced motion remains supported.
- Validation: existing CRUMB/route/recovery/client guards and added inline/modal state, literal note, asset and mobile-note checks pass. PR #390 merged as 1d954c6e. Live browser confirms six cutouts, inline selection (classic/double/raspberry = $14), live gift note, completion preview, Espresso variant and Bag round trip preserving all values. Browser review found the long preview scrolled the close button away; follow-up restores the sticky modal header and gives the inline section side margins. Follow-up PR #392 merged as 69f0e73b, included in successful Pages run 41191234775 (291796b4). Live CSS v3 verified: inline width 1200px at 1363px viewport; after modal scrollTop=1051 the close button remains visible and header computed sticky. Preview and close return to inline builder with all 3 cookies/$14 preserved. Physical phone/Safari visual acceptance remains separate.

## 2026-10-31 — CRUMB iPhone sections overlap after inline migration
- Owner screenshots verified the inline tray, cookie rows, card and summary painting over Gifts and Inside CRUMB. Root cause confirmed in CSS: the shared `:is(.box-dialog,.builder-surface)` mobile rule imposed `max-height:95dvh` on the normal page surface with visible overflow. A phone sticky tray amplified the overlap. Earlier desktop-only browser acceptance missed this mobile layout defect.
- Fix: reserve viewport height constraints for the actual dialog; make the builder surface auto-height and flow-root at all widths. Phone tray scrolls normally inside the builder. Catalog, builder, Gifts and gallery remain sequential, with existing shared bag state and all six transparent cutouts preserved.
- Regression: new CI browser test asserts surface/body bounds, Gifts/gallery ordering and hit-testing at 360/390/820/1024/1440 in Chromium and WebKit, with 3/6/12 full boxes, long gift note, summary, scrolling and Bag round trip. Screenshots saved as CI artifacts. Passed DOM, 681/681 static links, recovery and 21 client-release guards. Browser CI 41192186396 passed all 10 Chromium/WebKit cases at 360/390/820/1024/1440, including 3/6/12 full boxes, long note, preview, Gifts/gallery hit-testing and Bag round trip. Inspected WebKit 390px Gifts/gallery screenshots: no selector, note or counter overlays. PR #393 merged as 2971da19; Pages 41192376859 succeeded. Live v4 stylesheet verified; Gifts starts exactly at the builder section bottom and hit-testing confirms its own section. Physical iPhone acceptance remains separate.

## 2026-10-31 — CRUMB gift builder opens only on click
- Owner requests the builder belong to the Gifts call to action, rather than an always-open section. Remove the standalone inline builder; keep the photograph, gift copy and Build Your Gift Box button. One permanent dialog contains the selector and opens from that button, Bag, existing final CTA and delivery shortcut.
- Simplify lifecycle: no moving content or placeholder heights; close/Escape cancels decorative motion but preserves quantities, packaging and gift note. All six cutouts and tongs, box/packaging and preview remain. Legacy #build-box points to gift copy rather than a missing page section.
- Update responsive regression to verify initial closed state, CTA opening, 3/6/12 capacities, note/summary, Escape/close/reopen and clean Gifts/gallery in Chromium/WebKit at all five widths. PR #395 merged as 9201d857; Pages 41193102634 succeeded. CI 41192923796 passed all 10 Chromium/WebKit cases across 360/390/820/1024/1440. Inspected WebKit 390px dialog screenshot. Live v5 verifies zero inline builder nodes, initial closed dialog, Gifts CTA opening and Bag reopening with 1 Classic cookie and gift note preserved. No real orders/payments/messages.

## 2026-11-01 — Public Contact links use the real form
- **English TLE visitor contact:** `https://thelaunchera.com/help`, renders `HelpContent/ContactForm`; actual inquiry submission remains owned by the existing TLE handler.
- **Spanish TLE visitor contact:** `https://thelaunchera.com/es#contacto`, renders `SpanishContact` on the Spanish homepage.
- **Shared site footer:** the contact CTA now goes to those localized forms rather than launching the mail client.
- **Stand-alone bundle/support pages:** existing `/help` and `/help?topic=setup-call` routes remain unchanged. No changes to booking, payment, inquiries or customer accounts.
- **Related properties:** the podcast and Content Lab use their existing on-page help form at `https://podcast.thelaunchera.com/#ayuda` (managed in a separate repo); its linked form opens automatically on anchor navigation.
- **Check:** static source and CI still need to verify all public href destinations, the live deploy and phone browser behavior. Do not infer a successful submission solely from a link change.


## 2026-11-04 — SOVA, Golden Grid and La Vie in Pink published demo routes
- Source: `demo-source/{sova,golden-grid,la-vie-in-pink}`; static output and exact original PNGs: `public/demos/<slug>/`. URLs: `https://thelaunchera.com/demos/sova/`, `https://thelaunchera.com/demos/golden-grid/`, `https://thelaunchera.com/demos/la-vie-in-pink/`.
- SOVA had source but no deployed website. Owner explicitly authorized publishing her photo on November 4, 2026. Ten original PNGs are preserved byte for byte; no live checkout or customer data. Initial AppDeploy publication is ready; canonical GitHub publication and live verification are tracked separately.
- Golden Grid (9 original PNGs) and La Vie in Pink (10) migrate from existing AppDeploy demos, preserving their existing bilingual interfaces and simulated interactions. Each uses relative assets for its subdirectory.
- Brand Board Studio in `demo-booking-landing-` branch `brand-board-studio` receives twelve unique brands, a scrollable desktop sidebar and phone drawer, with existing local edits retained. Studio finished-demo cards link to canonical URLs, with photos/prompts/steps/Drive together; SOVA supersedes the old pending kit without deleting it.
- Validation: all three demo builds, Brand Board build and catalog hydration tests. Static route/recovery/client guards and deployed browser checks must pass before completion.


## 2026-11-04 — SOVA detail campaign photo framing (routes unchanged)
- Owner/source: SOVA demo only, `demo-source/sova/src/styles.css`; rebuilt `public/demos/sova/`. Canonical URL remains `https://thelaunchera.com/demos/sova/`; existing AppDeploy URL `https://sova-headphones-9lsmj0.v2.appdeploy.ai/` receives the same fix.
- Detail photo `resources/06-campaign.png` now uses 100% width and its natural portrait height. Remove forced landscape frames, 175% scaling and translated positioning; the complete SOVA / CLOSER TO THE MUSIC. artwork stays visible on mobile and desktop.
- All ten original PNGs, navigation, dialogs, downloads, demo bag and language behavior remain unchanged. Existing photo-viewer and mobile workflow checks now cover the complete detail image.
- Verification: SOVA production build, 757/757 static links, auth recovery and all 21 client-release checks pass. AppDeploy reports ready without frontend/network errors; live browser confirms the full image at its intrinsic 1122:1402 ratio, contain sizing and no overflow. Canonical publication verification follows the GitHub Pages deployment.


## 2026-11-04 — Marea Wigs Miami: nuevo demo editorial
- Owner/source: standalone fictional wig brand, `demo-source/marea-wigs-miami/`; committed static output and exactly 14 original PNGs in `public/demos/marea-wigs-miami/`. Canonical route: `https://thelaunchera.com/demos/marea-wigs-miami/`; original AppDeploy prototype remains `https://marea-wigs-miami-a54ksv.v2.appdeploy.ai/`.
- Actions: collection/ritual/moodboard anchors, four-style filter/detail, local favorites, three-step deterministic look finder, eight-image lightbox, ES/EN and a locally stored sample consultation. No backend, auth, client data, payment, booking, address, inventory, product-specification or message-delivery claims. No real messages sent.
- All 14 photos have their exact original generation prompt, title, placement and canonical file URL in PROMPTS.json/md and the private Studio kit. Six reconstruction steps distinguish preserved photo prompts from newly written educational rebuild instructions. Drive folder 18fNKBKlyXDVZd4VSsc4hmgGV5Br1OSdM keeps the same brand assets.
- Studio registration is one card in the private finished-demo library, with the existing optional ClassroomDemoPublication control; no automatic classroom publication or Content Lab changes.
- Pre-publication evidence: original AppDeploy reports ready with no frontend/network errors; reviewed mobile/desktop hero screenshots, TypeScript and production build. Canonical static/auth/client guards, GitHub Pages completion and public browser verification are separate gates to record after release.

### Marea release verification — 2026-11-04
- Canonical source/static commit `4f508f615c6bb83b6a36150194e3bc9fcf87cf60`; GitHub Pages run `41889281565` completed successfully. The public URL opened as Marea Wigs · Miami in the browser, with its actual collection, ritual, moodboard, FAQ and local consultation.
- All fourteen live PNG responses match the approved originals by SHA-256. Five finished-demo kit tests, fifteen class regressions, TypeScript/demo production build, Studio production build, 759/759 static links, recovery guard and 21 client-release checks passed.
- Browser verified canonical Bob filtering and complete English interface. Prototype browser verified three-step warm-wave recommendation to Caramel Hours, matching detail, save/reload persistence, required-question rejection and a preview summary explicitly stating no send or appointment. Mobile/desktop hero screenshots reviewed from AppDeploy QA; physical iPhone/Safari remains distinct.
- No customer data, real bookings, emails, purchases or classroom publication were created. The private Studio kit is a separate source commit `d267e79b38c31c0563c29b4680a2abf69d4fa67e`; its own Pages release is verified separately.

## 2026-11-07 — Individual branded demo hero motion (review branch)
- Twelve existing demos gain one scoped `hero-art-direction-20261107.css` stylesheet each; no URLs, link destinations or button logic change.
- Directions: Wordmark AFTR/SOVA, Orbit Marea, Split Golden Grid/Lavender/Claudia, Full-Bleed others. Umbral keeps redirect to Havana 19.
- Production pending PR review, automated checks and live browser verification. See `docs/demo-hero-art-direction-20261107.md`.

## 2026-11-07 — English website package 1 displays original Jaramillo hero photograph
- **Source/route:** `public/website-for-your-business/index.html` → `/website-for-your-business/` and the published English home presentation if used by Pages. Same approved local `hero-jaramillo.svg` (1536x1024 JPEG-backed SVG) that already appears in the hero gallery is now displayed as the Package 1 image instead of the La Vie in Pink laptop mockup.
- **Unchanged:** Spanish `/es/website-for-your-business/`, package 2, four process photos, hero gallery, $15/$25/$8 pricing, terms, customer actions and secure checkout routes. Existing contain-based CSS prevents photo crop.
- **QA:** update photo-placement and phone/official landing assertions for the owner's explicit English-only image change. PR source checks, Pages release and public phone rendering must be separately verified.

## 2026-11-07 — Removed visual emoji/arrow ornaments from public demos
- Owner screenshot of `/demos/la-vie-in-pink/` shows the unwanted bright-green asterisk emoji `✳` in the hero note and ticker. Existing published bundle and authored React source both contained it. Replaced with neutral typographic separators, removed the hero emoji and down arrow in source, hid the corresponding legacy static-bundle ornaments via the scoped stylesheet.
- Removed the same `✳` emoji from Lavender Edit; Marea already had a normal middle dot but its old giant colored separator styles are reduced to a small neutral dot. Removed nonessential arrow glyphs from Lavender Edit, Havana 19, Ivory & Bloom and dormant Umbral text. Navigation, functional back/product controls, CTA destinations, forms, prices, data and assets unchanged.
- Regression: `scripts/qa-demo-decorative-icons.mjs` + `.github/workflows/demo-decorative-icons-qa.yml`. PR CI and Pages publication/live checks are separate.

## 2026-11-07 · Future demo creative gate + visual prohibition
- Before any new public demo build, moodboard, individual photos and a real brand logo must be approved in that order, then the functioning GitHub demo can be built. Do not publish unapproved assets or mix brands. See `docs/DEMO-PRODUCTION-PIPELINE.md` and `AGENTS.md`.
- All existing/future public demos and source scanned by `scripts/qa-demo-decorative-icons.mjs` to block green emoji-like starbursts, decorative emojis and typographic arrows. La Vie in Pink removes even the substitute middot marks and arrow-only product UI; product navigation becomes bilingual labeled Ver/View with 44px min target. No route/checkout/customer changes.


## 2026-11-08 — Private selection of Website of Websites demos (routes unchanged)

- **Owner control:** The private Studio's Finished Demos cards independently offer `Mostrar en Websites` / `Ocultar de Websites`. Aula controls remain separate; real client sites are not selectable.
- **Public selection source:** Supabase podcast project `fhrvuhikrybobidxpvnh`, table `public.tle_website_demo_visibility`. Public RLS permits only reading `demo_id, visible`; owner-role RLS restricts inserts/updates to signed-in `podcast_studio_admins` with `role='owner'`. An absent row means visible, retaining existing default coverage.
- **Public routes:** `/demos/` applies selection to cards, filters, total count, index labels and deep-link preview. `/website-for-your-business/` and `/es/website-for-your-business/` hide unselected hero gallery images, retaining the other cards and the main package/pricing CTAs. The separate Golden Grid illustrative owner section is hidden if Golden Grid is unselected so it cannot remain as an inconsistent featured demo.
- **Shared read-only source:** `/assets/tle-website-demo-visibility-20261108.js`. No admin controls or secrets in public HTML. Canonical individual demo URLs are **not disabled** by portfolio visibility: this is editorial display control, not access restriction.
- **Canonical aliases:** Studio `casa-brownie-static` and `casa-brownie` both use the single public `casa-brownie` ID; `ivory-bloom` maps to `ivory-and-bloom`. A live client such as CB Depot remains excluded.
- **Release gate:** Run `node scripts/qa-route-integrity.mjs --static`, `node scripts/qa-website-demo-visibility.mjs`, private Studio build and tests, verify admin-only RLS and live GitHub Pages, and test iPhone 390px / tablet 820px. No prices, checkout, public demo contents or real customer records change.


## 2026-11-08 — Retirement of standalone Cleaning App commercial offer (EN/ES)

- Retire standalone Cleaning App from the EN/ES homepage service grid, secondary hero promotion, and locale navigation mapping. Keep the Cleaning BUSINESS service demos and the distinct Booking Page / Command Center offering unchanged.
- Legacy `/cleaning-web-app` and `/es/cleaning-web-app` now send visitors to `/website-for-your-business/` and `/es/website-for-your-business/` with no-index metadata. Old `/cleaning-app/` and `/cleaning-app-demo/` standalone HTML pages redirect to the current website packages, with the recovery callback on `/cleaning-app/` still honored.
- Existing `/service-checkout/?offer=...` allowlist already excludes Cleaning App. Website, AI, VA and Booking purchase flows remain unchanged. No Stripe or historic customer subscription deleted.
- Make scenario 6391773 (standalone Cleaning App trial/subscription lifecycle) was separately deactivated and rechecked. Independent Make scenarios for website purchases, Booking and Content Lab remain active. Shared production Supabase project is NOT removed because CRM and booking depend on it.
- Route/static QA and production deployment required before claiming public retirement complete.

- Stripe LIVE via the existing Make API shell: standalone product `The Launch Era Cleaning Web App` (`prod_VFTHStIvnqyMmn`) archived; default price cleared; all three associated prices are inactive as verified by GET. Historic canceled subscription records left intact; other products untouched. Retired `/cleaning-web-app` sitemap URL pairs removed. No general website checkout keys changed.

## 2026-11-10 — Brand discovery directly beneath existing demo heroes
- Scope: 19 owner-curated public demos from `/demos/`, including the five secondary-main brands and Jaramillo's existing branch. New shared enhancement `/assets/tle-demo-discovery-20261110.js` adds one compact, branded discovery rail immediately after each original hero. Three shortcuts use existing section anchors and native category handlers; no new catalog, cart, checkout or route.
- Primary brands: SOVA, Golden Grid, La Vie in Pink, Marea, Havana 19, Ivory & Bloom, AFTR, CRUMB, Casa Brownie, Lavanda Boutique, Sneekiefs, Freska and `/experience-cleaning/`. Secondary: WOK SOCIAL, Seasonal Brew, YUMMM, SOLUNA, Nail Room and Jaramillo Boutique.
- Food uses menu/flavor navigation; retail uses collections; services use current service/booking sections. Original photos, full menus, story/gallery, totals, tenant records and no-charge demo semantics remain authoritative. No QR, new backend, messages or real transactions. Language follows each existing page's EN/ES state. Browser Back retains in-page anchor history.
- Release verification: DOM tests for all 19 destinations, language changes, repeat injection and original image inventory passed; static routes 1450/1450, recovery, client release 21/21 and decorative-icon checks passed. `Brand Discovery — 19 Demo QA` tests Chromium and WebKit at 375/1440px. CI/Pages/live verification remain required before calling the deployment visually verified.


## 2026-11-10 — Verified 19-brand discovery release and publication tracking
- Source feature merged in PR #531 (merge 6a9c8159d45bb57865ff16b43f5525d4915644a7). All 76 Chromium/WebKit cases passed for 19 brands at 375px and 1440px in workflow run 42878362684, using feature source 19359c8a88eabc71859dcd10a1c3c0b0b6b63406. Mobile/desktop screenshots reviewed. DOM language/rerender, 1450/1450 static links, recovery, 21 client guards, CRUMB builder and decorative-symbol checks passed.
- Final phone treatments: native swipe for food/drinks and most retail; compact stacked service/wellness cards; Jaramillo uses one wide category plus two smaller categories. Native filters remain authoritative. Reduced-motion section navigation is explicitly instant: inheriting root CSS smooth scrolling had interrupted rapid WebKit interactions.
- Publication is a separate pending gate: Pages run 42878971628 built successfully, then attempt 1 timed out in syncing_files. Only deployment was retried. Package size is 357064417 bytes versus 357059319 bytes for the prior successful release (run 42859668438); no large new media were added. This record-only commit creates a fresh publication revision without changing tested website behavior.
- Secondary five-brand includes are in demo-booking-landing PR #34 and are held until the primary shared asset is publicly available. Jaramillo branch PR #35 is merged for the next existing Pages assembly. No real customer records, payments, messages, auth or classroom publication changed. Do not claim live completion until both hosts and all 19 includes are verified. Physical iPhone review remains separate.


## 2026-11-10 — Cooperating catalog/discovery ordering and independent secondary publication
- Verified source cause: the legacy footer's requestAnimationFrame observer kept moving the original cleaning/Jaramillo catalog directly after the hero while the new discovery observer restored its own first position. Coordinate the legacy anchor with #tle-brand-discovery and allow the WOK ticker after the new discovery. This preserves each original catalog and stops repeated section relocation.
- Local DOM regression executes both controllers: Jaramillo settles after three direct-main mutations, cleaning after six including delayed price insertion, then no further mutations over 150ms. Native clothing/shoes/essentials filters pass. Browser discovery regression now asserts a stable first position and zero direct-main relocations after actions; existing price/menu guards still verify original amounts, counts and adjacency around the one discovery entry.
- Secondary source b3118c921fc3e273a6e96d46b43c94d08655de31 passed original Chromium/WebKit scroll, hero, footer/menu and price checks plus YUMMM bottom sheet, Seasonal typography, Nail Room motion and media QA. It self-hosts the byte-identical tested discovery module, copied by the existing Pages assembly; Jaramillo's branch uses that local asset too. PR #34 is merged independently of primary synchronization.
- Original primary Pages deployment 42878971628 timed out twice while syncing_files; fresh documentation revision ae0f8656e0496affa6fde2176cd67ac0903652d3 published successfully in 42882082846. The tested module code and existing heroes/carts remain unchanged in this coordination fix. Full host/live verification remains the final gate; no customer data, backend or real orders changed.
## 2026-11-20 — Self Love Gym Coach Desk public preview
- Route: `/demos/self-love-gym-coach-desk/` → `public/demos/self-love-gym-coach-desk/index.html`, compiled from `demos-source/self-love-gym-coach-desk/`.
- Owner: Self Love Gym / The Launch Era. Bilingual EN / Latin American ES; phone and desktop responsive.
- Fictional client, membership, check-in and reminder data remain in the visitor's browser. No live payment collection, bank connection, SMS/email sending, private client records or background reminders on this static route.
- The `Open private app` action points to the separate authenticated AppDeploy app. Any actual Stripe subscription checkout there uses the coach's own Stripe Payment Link; cash/check are manual records; reminder composition requires manual sending.
- Legal links and install manifest resolve inside this route. Keep the demo out of sales sitemap unless the owner chooses to promote it.

## 2026-11-22 — The Missing Christmas Star interactive game
- Source: `public/games/missing-christmas-star/index.html` in the active `thelaunchera/the-launch-era-new-website-` repository. Target URL after successful GitHub Pages deployment: `https://thelaunchera.com/games/missing-christmas-star/`.
- This is a separate original family mystery. The existing `/games/navidad/` board game is unchanged. No checkout, account, backend, email, client or Studio data is connected.
- Route is a self-contained, bilingual browser game: start form → mailroom → toy memory pattern → cookie trays → sky sequence → four-digit star door → printable certificate. The local browser key is `tle-missing-star-v1`; name and progress stay on the player's device. Header language and sound buttons are local controls. Hints and restart do not transmit data.
- The full URL is public on GitHub Pages; it is a playable online game, not purchase-gated access. Etsy's PDF/ZIP downloads remain separate. Verify Pages deployment and direct mobile browser interaction before marking live.
- Visual assets for this route only live in `public/games/missing-christmas-star/assets/`: original illustrated cover and one scene for each of five game rooms. The start screen previews the first four rooms; room banners load the matching art. These are game story illustrations, with no client or Studio assets.

## 2026-11-27 — Pop & Peel interactive digital sticker library (RELEASE REVIEW)
- **Owner/brand:** Pop & Peel Studio; footer credit remains plain text `Powered by The Launch Era`. Existing repository only: `thelaunchera/the-launch-era-new-website-`.
- **Homepage source and destination:** `public/pop-and-peel/index.html` is the Pop & Peel source assembled at public EN `/` and ES `/es/`. Its Digital section CTA links to the real leaf route `/digital-stickers/`; it must not redirect to another The Launch Era property.
- **Library route:** `public/digital-stickers/index.html` → `https://thelaunchera.com/digital-stickers/`. Supporting files are `public/digital-stickers/manifest.json` and preview-only JavaScript chunks under `public/digital-stickers/assets/data/`.
- **Content:** bilingual mobile-first interactive reader with 182 watermarked protected previews in six categories: Cuban, Cleaning, Wellness, Seasonal, Creator and Avatars. Category filters, search, page navigation, swipe/keyboard controls and URL hashes are client-side only.
- **Delivery boundary:** no customer ZIP, original-resolution asset, checkout, unlock token, account, storage write or automated email is exposed in this release. Purchase/unlock delivery remains pending a separately reviewed private-access and payment flow.
- **Verification state:** manifest/data resolution, JavaScript parsing, unique IDs, bilingual keys and homepage CTA passed source validation. Cloudflare PR preview served an unrelated legacy booking placeholder and is not accepted as route evidence. GitHub Pages production browser verification remains pending until merge/deploy; do not claim the route live before that check.


## 2026-11-28 — Pop & Peel planner access and PDF v2 handoff
- Planner-owned routes `/pop-and-peel/planners/{everyday,wellness,creative,money}/` share `public/pop-and-peel/planners/planner-access.js`. Studio session uses the same public Supabase SDK config and storage key as Studio; refresh on HTTP 401; inline sign-in fallback; purchase access accepts the existing private order token in the URL fragment and sends it only in the POST body to `pop-peel-planner-app`. Admin authorization and paid entitlements remain checked server-side.
- Studio's existing Digital Planners section is owned by the integration agent: preserve its current product links, prices and gift editor. Do not edit shared storefront/cart/checkout or Studio integration files concurrently.
- PDF v2 handoff: eight redesigned EN/ES PDFs are in the private Drive folder `Pop & Peel — Planner delivery originals (private)/Redesigned PDFs v2`. All 496 pages and 10,096 original link rectangles/destinations preserved; authentic Drive stickers and edition colors in covers and interior headers. The v1 storage objects remain untouched. V2 not connected to paid delivery yet. Import helper source mismatch prevented v2 storage transfer; temporary v2 gate expired. Integration owner should verify v2 delivery assets before activation. No live payment change or email send by this task.
- Source access commit `250ee6e3b968f17eeaa06a98075542005c64a075`; five simulated access cases passed. Production HTTP check returned old wellness HTML (200) and new access JS 404; unauthenticated edge POST returned 401 and expected CORS. Pages/Safari and complete static route/browser gate pending; no live-success claim.


## 2026-11-28 — Pop & Peel purchased planners and approved marketing email identity
- Owner clarified: paid planners must never require customer registration, account or password. `/pop-and-peel/download/` already constructs the four individual planner URLs with the order token in the fragment. The planner gate sends it only to `pop-peel-planner-app` for server-side paid entitlement verification; buyer errors direct to the original email, not Studio authentication. Studio authentication remains admin-only. Buyer can save a standalone HTML copy without order token or Studio credentials; existing personal data backup is separate. HTML requires a JavaScript-capable browser; offline artwork and Safari file handling not verified.
- Approved marketing design: current `pop-peel-email` shared HTML template, as in owner's welcome-email screenshot: Pop & Peel centered logo, ivory/pink background, large heading, rounded pink featured sticker block, protected artwork, readable message, plum pill CTA, address and unsubscribe. Reuse this design for all future marketing campaigns in each customer's selected language; do not reuse a single sticker on every message. Existing welcome sequence uses distinct welcome/yoga, fitness/lunge, mix/torch ginger, planning/completed-task woman and discover/bird-of-paradise assets via `pop-peel-email-art/feature-hd-*.jpg`. Do not fall back to older generic templates. Preserve consent, opt-out, sender and campaign status; no test/live email sent in this change. New campaign types require their own approved content and eligibility rules.


## 2026-11-28 — Pop & Peel Studio product directory
- Studio `/pop-peel-studio/` now links to Card Club, free Mini Planner, planner storefront, Email Marketing, and each planner's private Drive review files (PDF v2 EN/ES and sticker PNG EN/ES). Drive listing confirmed all 16 files not shared. Existing pricing controls, gifts, cart and checkout untouched. Marketing navigation restored under Crecimiento. Source commit `5245bc721f8499fc4a73f6b63f4087fa3e8ffa59`.
- Commerce status endpoint returned HTTP 200, checkout enabled, payment_mode live, configuration_ready true. Make 7219427 active, Stripe/Supabase/Resend connections ok, mixed checkout RPC and dynamic total mapping verified. No planner/card orders currently recorded. Delivery still signs v1 PDF/PNG storage files; v2 PDFs exist privately in Drive, not in delivery bucket. Do not claim upgraded files delivered. No real charge or email sent.

## 2026-11-28 — Pop & Peel Card Club vintage envelope release candidate
- /pop-and-peel/cards/ editor, /pop-and-peel/cards/receive/ recipient, /pop-and-peel/download/ paid library share renderer.js and recipient.css version 20261128vintage7. Decorative envelope layers from owner-approved prototype stored as seven color JSON bundles and two seal images under cards/envelopes/. Animated HTML embeds selected layers and requires no internet for artwork. Existing approved card art, preview watermark and order access gates unchanged.
- Existing card background_id text stores either legacy background or background~envelope-color~seal-color. shop_quote_cards validates the bounded enum pattern; mixed checkout persists the same field. 35 combinations and legacy quote verified, no real order/payment created. Shared shop cart validator updated. Price settings unchanged; Card Club reads checkout_enabled and server pricing. FAQ accordions on shop and cards; existing planner FAQ preserved.
- Source syntax, JSON asset readback, mocked open/reveal/45-piece burst/reset, offline HTML generation and read-only quote tests passed. Actual browser, full route-integrity/Playwright and live Pages publication remain separate checks.

## 2026-11-28 — Card Club printable format expansion
- `/pop-and-peel/cards/` shows a bilingual flat/folded layout guide only when print is selected. `/pop-and-peel/download/` retains original paid PNG and 5x7 PDF downloads and adds Letter/A4 flat and folded print templates through `cards/print-layouts.js`. Both use the existing paid card artwork and message; sticker sheet uses only the existing paid bonus claim and signed originals, and prompts selection if unclaimed. Cut marks, fold marks, duplex/100% printing instructions; no price, checkout, storage or payment changes. Sticker sheet is separate for physical placement, not persisted digital placement. New source test `scripts/qa-pop-peel-print-layouts.mjs`; production and real printer/browser QA pending.

## 2026-11-28 — Card Club mobile editor sequence
- Reordered the existing DOM (not cloned controls): horizontally scrollable design gallery first, live preview, paper/texture and envelope controls, message and extras, draft/gifts, formats/prices, full-width add-to-cart last. Desktop keeps preview sticky; paper changes no longer auto-scroll to top. Existing bilingual IDs, protected art, shared cart, prices, bonus, print layouts and delivery logic preserved. Source order and unique IDs checked; integrated CI and physical Safari verification pending.
## 2026-11-29 — Card Club private personal back and ornate reveal
- `/pop-and-peel/cards/`, `/pop-and-peel/cards/receive/`, and `/pop-and-peel/download/` now share delivery version `20261129delivery24`. Animated cards stage the normalized personal photo/message box with the existing extras reference; the JPEG is stored separately in the private `pop-peel-card-delivery/photo/` path and reconstructed only by paid delivery functions. Recipient and library pages load `back-customizer.js` before the renderer so the saved back is visible after payment. Video rendering includes the saved photo, frame, placement, zoom/pan, message box, stickers, font, color and audio.
- Velvet Reveal now has seven selectable textured fabrics: rose, burgundy, champagne, midnight, emerald, gold and lavender. The editor preview and recipient scene add a gold-trimmed valance, central ornament, falling floral/petal particles and sparkles while preserving the clean center for the buyer-selected envelope. Reduced-motion fallback remains static.
- Edge functions: `pop-peel-card-extras` v5, `pop-peel-commerce` v26, `pop-peel-card-gift` v9. Prices, Stripe/Make integration, domain and checkout readiness flags unchanged. Private-photo stage/load round trip passed with a real JPEG; exact test draft removed.


## 2026-11-29 — Card Club full preview at purchase actions (candidate)
- `/pop-and-peel/cards/` adds bilingual `#ppFullPreview` above the purchase actions. It opens the existing protected `#recipientDialog` with current editor data; animated format starts at the envelope, other formats at the card. Closing returns to the existing editor; no checkout or new route.
- Temporarily exclude Sweet Coquette from new envelope selection while layered artwork is repaired; preserve existing draft selection, original art and paid delivery. No changes to shared commerce.


## 2026-11-29 — Pop & Peel sticker headline treatment
- `/pop-and-peel/` and `/pop-and-peel/cards/` load `/pop-and-peel/assets/sticker-headlines.css?v=20261129-1` for selected main marketing and editor headings. Black letter fill, official pink/yellow/green outlines, adaptive stroke widths, normal text fallback. Existing hero treatment, navigation, checkout, previews and delivery unchanged. No recipient artwork modified.

## 2026-11-29 — Card Club recipient replay (candidate)
- Existing `/pop-and-peel/cards/receive/` stage adds a bilingual close/replay control. Animated cards reset the envelope; PNG/print cards return to the existing surprise intro without inventing an envelope. Recipient token, paid delivery, download routes and language unchanged. Shared renderer/CSS cache version `20261129replayflip1` on editor, recipient and paid library. Digital display corners rounded; original downloads unchanged. Browser and deployment QA pending.

## 2026-11-29 — Card Club Love Collection (candidate)
- `/pop-and-peel/cards/?collection=love` opens the dedicated bilingual Love Collection tab, shows all existing love-category artwork without pagination, prioritizes 14 new designs, and labels language-specific artwork. Selecting artwork of the other language switches the editor to its actual supported language, preserving server quote and delivery contracts. No new artwork, route file, checkout or price changes. Live deployment pending.

## 2026-11-29 — Card Club editable cover (candidate)
- Existing `/pop-and-peel/cards/` adds bilingual cover controls and live touch/keyboard positioning, separate from the back message. Existing recipient and download routes share the updated renderer; saved text is composited into PNG/PDF/video and embedded in offline HTML. Front-only extras for digital/print require the reviewed backend and SQL candidates in `docs/pop-peel/front-text-release/`; animated extras remain gated. Original images and prices unchanged. No production deployment yet.

## 2026-11-29 — Private personal covers (candidate frontend)
- Existing editor saves a compressed private JPEG and associates it with staged card extras; cart stores only the reference. Dedicated custom SKU cannot substitute catalog artwork. Download and recipient delivery reuse authenticated paid readers (backend deployed); SQL quote candidate and server readiness flag remain gated pending end-to-end QA. Existing public routes, prices and ordinary card checkout unchanged.


## 2026-11-29 — Original envelope-only selector (candidate)
- Card Club editor `/pop-and-peel/cards/` retains the original complete-envelope selector. Removed independent paper/wax selectors, independent wax artwork and legacy tint restoration. Classic uses fixed existing rose/rose settings; atelier previews use the original closed artwork and existing animation. Recipient/download routes and prior paid records unchanged. Original atelier paid delivery still gated. Supersedes prior editor wax/color selector proposals; keep new owner decision when reconciling PRs.

## 2026-11-30 — Original envelope dynamic catalog (candidate)
- Pages generates `/pop-and-peel/cards/envelopes/atelier/catalog.json` and derived closed-envelope preview files under `thumbs/` from complete original layered bundles. Card Club and authenticated Studio share this catalog. Future upload: use a stable unique lowercase slug, bilingual labels, color, original closed/back/pocket/flap/seal WebP layers and original seal geometry. Never overwrite or remove a sold bundle; append a new ID for revisions. No customer artwork, raw commercial source files, or personal data in the catalog. Existing gift and purchase routes unchanged.


## 2026-11-30 — Pop & Peel verified purchase notice visual refinement (candidate)
- The storefront verified purchase toast now uses a compact ivory card, soft pink bag tile, small Pop & Peel Studio wordmark, stronger title hierarchy and a discreet verified indicator. English/Spanish copy remains localized; only categories from the existing read-only, anonymized fulfilled-order feed are displayed. Three-second duration, one notice per verified category per tab, one-minute cooldown, hidden/cart/dialog suppression and dismiss control retained. Cache references bumped for CSS and JS. No checkout, pricing, catalog, payment or fulfillment changes. Static and browser tests plus GitHub Pages production verification pending.


## 2026-12-01 — Pop & Peel private free game replaced with The Sticker Quest (REVIEW)
- Canonical free-game route remains `/play/sticker-studio-challenge/`; the existing Studio Games Manager card now labels it **The Sticker Quest** and links to that same route. This replaces the former Sticker Studio Challenge editor in place; no second game route or repository was created.
- Game loop: roll to unlock the next of 12 sequential stops across Sticker Garden, Confetti Town and Dreamland; solve a Find, Match, Pattern or Place mini-puzzle; collect one keepsake, a star and dice-based bonus tokens. Sticker book and progress are stored locally in the player's browser. Optional sound, how-to-play and reset confirmation are included.
- First-party `pp-game-opened` and `pp-game-completed` events retain the existing `sticker-studio-challenge` analytics entity ID so Studio reporting remains connected. No paid game SKU, checkout, pricing, R2 assets, buyer access or customer data changed.
- Branch `feat/pop-peel-the-sticker-quest-20261201`; pending automated CI, static route QA, private-game regression, mobile browser checks and production deployment verification. Do not claim published until those gates and the live Studio launch are confirmed.


## 2026-12-01 — The Sticker Quest production release verified
- Published in place at `https://thelaunchera.com/play/sticker-studio-challenge/`; the canonical path is unchanged. GitHub Pages workflow run `46622566148` completed successfully, including isolated artifact build, private-game regression checks, Pages upload and deployment. The follow-up cache-version deployment run `46622662814` also completed successfully, including build, route checks and deployment.
- Production page fetch confirms the title/description and H1 now identify **The Sticker Quest**. The public Games Manager script fetch confirms the free-game card is titled **The Sticker Quest** and links to the same canonical route. The Studio shell remains private and requires authorized admin login.
- `qa-private-christmas-games.mjs`: 38/38 passed. Game inline JavaScript syntax and 10 source-level checks passed. Interactive iPhone/browser click-through remains unverified; no customer data, checkout, email or payment actions were used.
- Separate global TLE route-integrity workflow still reports five existing missing Self Love Gym photo assets; no changes were made to that separate brand or its files.

## 2026-12-01 — Sticker Quest tactile controls and transparent sticker presentation (REVIEW)
- Owner-approved visual-only change in `public/play/sticker-studio-challenge/index.html`: make primary/secondary actions, puzzle choices and memory cards read as tactile controls with stronger fills, borders, pressed/hover/focus states and 48px+ touch targets. Remove opaque white card fills behind sticker artwork in path tiles, revealed/matched cards and sticker-book chips; keep sticker SVG artwork itself unchanged and transparent, including its intentional die-cut white outlines.
- No game rules, rewards, saved progress, navigation, analytics, assets, checkout or Supabase data changed. Pending static route QA, browser responsive checks and iPhone Safari verification before merge/publication.


## 2026-12-01 — The Sticker Quest illustration and board art direction (CANDIDATE)
- Owner rejected the earlier visual treatment: original stickers felt too plain and layered pastel gradients/blobs made the board background unattractive. New candidate at the existing `/play/sticker-studio-challenge/` route replaces the simple icon set with richer original inline vector sticker illustrations (gradient shading, dimensional folds/details, expressive accents and die-cut outlines) and removes the decorative gradient blobs/dot texture from the board. Board becomes a restrained warm neutral surface; sticker artwork remains transparent outside its silhouette and visually leads.
- Keeps the 12-stop game, four puzzle types, rewards, local progress, analytics entity, route, navigation, checkout and all Pop & Peel commerce unchanged. Review branch: `design/sticker-quest-artwork-and-clean-board-20261201`. Browser/mobile visual QA and production verification pending; do not call published until verified.

## 2026-12-01 — Private Card Club gift sticker manager
- Added a Studio-only `Card Club · Stickers de regalo` tab under Store. It reads the existing published catalog, previews eligible sticker artwork, and lets the owner choose exactly 10 gift designs. The recipient flow still permits each buyer to choose exactly 2.
- Saving uses the `studio_set_card_bonus_catalog` authenticated RPC, which checks the signed-in user against `studio_admins`, validates all 10 designs as published, sale-enabled, original-verified, preview-passed and qualified, then replaces the catalog atomically. No checkout, prices, existing orders or buyer gift claims are modified.
- Studio route remains `/pop-peel-studio/`; no new public route. Production RPC migration applied; UI branch `feature/pop-peel-card-gift-manager-20261201` pending PR CI, Pages deployment and authenticated iPhone verification.

## 2026-12-01 — Private Card Club artwork manager
- Added a Studio-only `Card Club · Manage Cards` tab under `/pop-peel-studio/`. It lists pre-approved new-card artwork slots from the existing bilingual card catalog, allows JPG/PNG upload or deliberate replacement, and shows readiness returned by the existing `pop-peel-commerce/card-prices` endpoint.
- New `pop-peel-card-artwork-admin` Edge Function requires a valid Supabase user JWT and `studio_admins` membership, validates the pre-approved design/language slot and file type/size, writes to the existing private `pop-peel-card-delivery` bucket, reads the bytes back and records the verified SHA-256. Approved verified designs are surfaced by the existing `shop_card_club_new_ready` function; checkout/prices are unchanged.
- No public route changed. Production function v1 is deployed with JWT verification enabled. Studio UI, browser upload flow and iPhone verification pending PR CI and Pages release.

- Added dynamic bilingual card creation via the private `card-catalog` Studio tab; both language originals and previews are required before publish.


## 2026-12-02 — Pop & Peel commercial listing from the private Sticker Library
- Private route remains `/pop-peel-studio/` → Store → Sticker Library → Sin ficha comercial → Crear ficha comercial. The action creates a private `shop_catalog` draft for the existing library sticker; it does not publish or enable sale.
- The authenticated `pop-peel-sticker-commercialize` Edge Function verifies the user session and `studio_admins` membership, validates an existing shop category and PNG bytes, and stores remote Content Lab PNGs or owner-supplied PNGs in the private `pop-peel-originals` bucket. Existing private PNG originals are reused. Drive/SVG/other sources require a PNG upload from the device.
- New catalog rows start `published=false`, `sale_enabled=false`, `review_state='pending'`, `preview_qa='pending'`; the original is byte-validated and marked `original_verified=true`. Owner must approve in Control de calidad before public listing or sale. The current single-sticker price remains the existing $0.89 storefront price; this change does not alter pricing, checkout, orders, Card Club gifts or customer data.
- Source changes are on `feature/pop-peel-commercial-sticker-sheets-20261202`; backend function deployed to Pop & Peel production. Private Studio browser/iPhone click-through and public storefront verification remain pending until the UI branch is merged and deployed.


## 2026-12-02 — Studio save refresh preserves the current screen (MERGED; DEPLOYMENT CHECK PENDING)
- No routes or destinations changed. Shared private Studio route remains `/pop-peel-studio/`.
- Shared refresh keeps the current rendered view mounted while data reloads, then restores the previous page/window, main-content and sidebar scroll positions when the same tab finishes rendering. Generic edit/create saves and other areas using the shared `load()` refresh inherit the behavior.
- No database, catalog, prices, checkout, permissions, original assets or customer records are changed by this UI-only fix. Intentional game-launch navigation remains unchanged.
- PR #848 merged to `main` as `c4eb8fdfeb49e09a4e774b5f710c5cf5bb9c4fa1`. All five PR workflows and static route-integrity QA passed. Main source contains the scroll-preservation fix. GitHub Pages publication and authenticated iPhone Safari acceptance still need confirmation.

## 2026-12-02 — Free app email authentication and consent-based follow-ups (BACKEND ACTIVE; FRONTENDS IN REVIEW)
- Free app routes: Better Eating `https://thelaunchera.com/eating/` (`app_id=better-eating`) and Self Love Gym Free Workout App `https://app.thelaunchera.com/self-love-gym/` (`app_id=self-love-gym-free`). Both use the shared reusable auth script `/shared/slg-free-app-auth.js`, Supabase Auth magic links and the existing Self Love Gym project `atrkarecooxkzmpkxrdu`. Each app's local meal/workout progress remains local to the device; authentication currently governs access and email preferences, not cross-device data sync.
- A confirmed login creates one account welcome event per user/app (unique user_id + app_id + event_type). Marketing follow-ups are optional and require a separate unchecked-by-default opt-in. Repeated sign-ins do not resend welcome emails. Users can change their opt-in in the Account panel or unsubscribe from the email footer at `/email-preferences/?token=...`.
- Free app email queue uses `slg_app_email_events` and `slg_app_email_preferences`; only service-role functions can write queue events. `slg-app-email` v2 requires a confirmed Supabase user JWT; `slg-app-email-worker` v1 is protected by a separate Vault token; `slg-app-email-unsubscribe` v1 validates a per-app random token. Make scenario 7278191 `Self Love Gym — Free App Welcome & Follow-ups` uses the existing verified Resend connection and is active. Supabase cron `slg-app-email-automation-every-2-minutes` processes due events.
- Sequence: immediate transactional account welcome; Day 2 and Day 7 follow-ups only when the matching app's explicit consent is active. Worker checks consent before delivery, uses stable idempotency keys, bounded retries and an unsubscribe URL. The verified sender is `Self Love Gym <hello@thelaunchera.com>`.
- Coach Desk remains a separate private coach login/approval flow; free-app user authentication does not grant Coach Desk access. Coach Desk release is tracked in PR #865; the workout app OAuth/password recovery bridge remains in PR #282.
- Release checks still required: confirm Supabase Auth redirect allowlist includes each app's exact URL, complete a controlled magic-link login for each app, verify consent persistence/opt-out and one-time welcome, test worker delivery using a non-deliverable QA address, inspect unsubscribe, run static route integrity, Cloudflare Pages preview/build and iPhone Safari/desktop click-through. No real app users or real email recipients were created during setup.


## 2026-12-02 — Pop & Peel R2 sync progress in private Studio (FIX IN REVIEW)
- No route or destination changed. Owner-only route remains `https://thelaunchera.com/pop-peel-studio/` → Integraciones → Cloudflare R2.
- The manual sync action now reports progress after each worker batch, shows bucket/batch, cumulative verified/error counts and processed requests, and preserves the final or partial result in the panel. A status-poll response is prevented from overwriting an active or completed sync result. Duplicate clicks are guarded while a run is active.
- Worker calls remain sequential, capped at 80 batches per bucket with batch size 12. A bucket ends when the worker reports fewer than 12 requested items. Supabase originals/previews are retained; no object, catalog, price, publication, sale or customer data is deleted or modified by the UI change.
- Pending PR CI, mandatory static route-integrity QA, production Pages deployment and authenticated owner iPhone Safari test. This UI progress is not itself proof that every asset is physically present in R2; verify the R2 object ledger and delivery source separately.


- `/pop-and-peel/bonus/` — planned public Bonus Vault email-recovery page. The visitor enters the email used at checkout; the same address receives the assigned gift only when the backend finds a non-test paid/fulfilled order with confirmed payment and non-revoked access. The endpoint returns a generic response to prevent purchase/email enumeration, stores only keyed fingerprints for rate limiting, and sends the bonus resource link through Resend. No buyer account, order ID or private download token is exposed. Published to GitHub Pages on 2026-12-03 after the deployment workflow and static route-integrity QA passed. The live page is bilingual and posts to the private `pop-peel-bonus-claim` Edge Function. End-to-end form submission was not browser-verified because the external browser-automation wallet was below zero; do not claim that a positive claim email was tested.


## 2026-12-03 — Workout email-code button did not respond (SOURCE FIX IN REVIEW)
- Symptom reported on iPhone: the email-only sign-in screen remained unchanged after tapping “Send my sign-in code”; the six-digit input never appeared.
- Verified source cause: the six-digit input was hidden inside the same form but remained `required`. Native browser constraint validation can block the form's submit event because that hidden required field is empty, so `sendLink` never runs and the screen appears inert. A second robustness issue was an unguarded `sessionStorage` cooldown write before the handler's `try` block, which could also abort without feedback.
- Correction on branch `fix/slg-submit-storage-safety-20261203`: bind a direct click handler to the submit control (while preserving Enter/form submission), make browser storage reads/writes/removals exception-safe, and keep the existing OTP request/verification endpoint, cooldown policy, bilingual UI and optional consent behavior unchanged. Workout HTML cache-buster is bumped to shared auth v7 in the app repository.
- No account, consent, billing, workout history, customer record, or email was changed or created. No email was sent during implementation.
- Pending: JavaScript/static route QA, PR workflows, production deployment, and an owner-controlled iPhone Safari tap-through plus OTP delivery/verification. Do not call the issue fixed until the visible code step is confirmed in browser.


## 2026-12-03 — Pop & Peel canonical and language alternates (IN REVIEW)
- The standalone store route is `/pop-and-peel/`. The Pages build retains `/` as a legacy English storefront alias and generates `/es/` as the Spanish storefront route; the root alias is not the canonical store URL.
- The storefront reads `?lang=en|es`, and the generated `/es/` route initializes Spanish from its pathname. Canonical is `https://thelaunchera.com/pop-and-peel/`; hreflang EN points to `/pop-and-peel/`, ES to `/es/`, and x-default to `/pop-and-peel/`.
- The head-only metadata edit was checked against open PRs #740, #741 and #897. Their `public/pop-and-peel/index.html` hunks change body scripts/confirmation behavior, not canonical or hreflang. Those pending body changes remain untouched.
- Pending: PR CI, GitHub Pages deployment and production HTML head readback. Do not claim SEO is live before deployment verification.


## 2026-12-03 — Self Love Gym independent-repository migration (legacy paths retained)

- Canonical Self Love Gym repository is now `thelaunchera/Self-Love-Gym-` on `main`; intended public host is `https://gym.thelaunchera.com`.
- Canonical routes in the standalone repository: `/self-love-gym/` (landing), `/workout/` (Workout PWA), `/eating/` (Better Eating), `/apps/self-love-gym/` (Coach Desk), `/demos/self-love-gym-coach-desk/` (demo), and `/self-love-gym/studio/` (private Studio).
- Legacy TLE copies still exist at `/self-love-gym/`, `/self-love-gym/studio/`, and `/eating/`. Do not delete or redirect them until the standalone public routes, auth callbacks, payments, Make/Resend workflows and Pop & Peel isolation have passed end-to-end verification. Preserve safe query parameters and never forward auth tokens through a generic redirect.
- Workout's previous app path was `https://app.thelaunchera.com/self-love-gym/`; standalone destination is `https://gym.thelaunchera.com/workout/`. The legacy `launch-Era-App-` copy remains in place pending verified redirect and dependency cleanup.
- Supabase project `atrkarecooxkzmpkxrdu` has 45 applied migrations; only 13 migration SQL files are present in the standalone repo. Thirty-two applied migration sources remain unavailable in the inspected source repos. Do not reset the live database or fabricate migration SQL.
- Make free-app scenario 7278191 and Coach Desk scenarios 7277339, 7277404, 7277371, 7277368 are active with zero incomplete executions and healthy Resend connection at audit time. The mixed Gym + Pop & Peel inquiry scenario 7258537 remains inactive and untouched.
- Resend sender domain `thelaunchera.com` reports sending enabled but `partially_verified`; do not claim full verification. Published Coach Desk templates link to the new Gym host. Free-app OTP email is generated by `slg-app-auth-link`, now deployed v12 with Self Love Gym logo and app-specific imagery.
- CI and Pages deployment succeeded for source commit `646b909b9b6d40aa2a8a5584ba07a64103f14fcc`. Direct public-route/browser verification was unavailable in this audit, so release cleanup remains blocked.


- 2026-12-03 follow-up: production `slg_product_settings.app_url` values are now `https://gym.thelaunchera.com/workout/` for `self-love-gym-free` and `https://gym.thelaunchera.com/eating/` for `better-eating`. Both remain published, free and email-authenticated. This updates Supabase Auth return destinations from the previous `app.thelaunchera.com/self-love-gym/` and `thelaunchera.com/eating/` routes.
- 2026-12-03 follow-up: `coach-stripe-connect` now returns onboarding to `https://gym.thelaunchera.com/apps/self-love-gym/`; Gym origin added to its CORS allowlist. Legacy origins remain temporarily allowed pending redirects.
- 2026-12-03 follow-up: Workout canonical/Open Graph/structured URL metadata now points to `https://gym.thelaunchera.com/workout/`; regression assertion added.

## 2026-12-04 — Permanent Pop & Peel email brand assets

- Public horizontal email logo: `/pop-and-peel/assets/checkout-logo.png` (original PNG; email and Stripe Checkout branding).
- Public square brand icon: `/pop-and-peel/assets/pop-peel-icon.png` (approved original converted from the supplied JPEG to PNG).
- Private Studio icon: `/pop-and-peel/assets/studio-icon.png` (approved original converted from the supplied JPEG to PNG).
- Email generators and automation templates must use `https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png?v=20261204`.
- This release changes only brand images and email HTML. Storefront routes, freebie delivery, consent, unsubscribe, paid delivery and security contracts are unchanged.


### Pop & Peel storefront catalog previews — direct R2 image delivery (2026-12-07)
- Public sticker previews continue to use the existing image URL `/functions/v1/pop-peel-preview/{public_id}?size=thumb&v=5` from `/pop-and-peel/`.
- The Edge Function preserves the published/review/QA/archive checks and preview generation, but for normal public requests now returns a short-lived signed Cloudflare R2 redirect (302) to the verified JPEG preview object. The browser fetches the image bytes from R2 instead of receiving the full image body through the Supabase Edge Function.
- The `?check=1` readiness probe still returns JSON; admin review and temporary fallback behavior remain available. Signed image URLs expire after five minutes; the redirect is cacheable privately for four minutes.
- If R2 cache read/signing is unavailable, the existing verified preview fallback remains in place; do not remove the fallback without separate QA.

## 2026-12-07 — Interior storefront Back navigation
- Main storefront and generated language aliases have no Back control. Cards and planners have a neutral Back link to `/pop-and-peel/?lang=en|es`; private Studio navigation is unchanged. Browser QA pending.


## 2026-12-09 — Pop & Peel production commerce integration
Mounted existing commerce router and signed LIVE webhook on pop-peel-downloads, preserving /surprise/claim and /download. LIVE release gates remain unchanged; deployment and provider QA pending.


## 2026-12-09 — Pop & Peel production Neon recovery and PR #1008 reconciliation
- Run 48371531451 established a mismatch between the stored GitHub URL password and the current Neon API credential; both native PostgreSQL and Neon HTTP authenticated successfully with the API credential. No password rotation was performed.
- Production run 48372725219 certified both authentication methods, catalog identity, guarded synchronization to existing pop-peel-downloads and authenticated readiness HTTP 200. Workflow uses existing PP_NEON_API_KEY and production-specific probe token. The legacy GitHub database URL was not rewritten.
- PR #1008 preserves direct-host production Neon policy, Business Surprise dependencies, private R2 authorization and purchase library compatibility; checkout activation, final integration QA and live delivery remain unverified. No new infrastructure or charges.

## 2026-12-09 — Commercial R2 namespace reconciliation
Production Neon read-only audit: 1186 eligible stickers; 963 catalog and 223 recovered-lab originals; all have verified ledger records, positive size and SHA-256. SQL and Worker previously rejected recovered-lab. Candidate allows exact recovered-lab SHA-256 PNG paths while preserving paid order, token, revocation, verified ledger and unique asset checks. No object copies, no production writes. Physical R2 checks and release flags remain pending.


## 2026-12-10 — Card Club automatic bilingual draft previews (QA pending)
- Private Studio route `/pop-peel-studio/` → Card Club · Crear tarjetas: select original EN and ES only. The browser derives two bounded JPEG previews before posting the same four-file multipart contract to the existing authenticated Worker `/studio/api/v1/card-draft-upload`. The publish endpoint, private R2 keys, receipt/hash checks and Neon readback are unchanged. No new public route.

## 2026-12-10 — Private Natalia planner audio (candidate)
- Existing `pop-peel-downloads` Worker: `POST /planner-audio` from the official Pop & Peel website. Existing purchase token in JSON body, full purchased edition, language and track; Neon validates payment and revocation. Returns verified MP3 bytes, not an R2 URL; no token in URL. Existing purchased-planner runtime remains unchanged until endpoint deployment is verified and client playback is migrated separately.

## 2026-12-10 — Natalia audio in purchased planners

The four full planner entry pages load the versioned planner-access.js. For buyers, audio uses POST https://downloads.thelaunchera.com/planner-audio with the existing purchase token in JSON and plays a local Blob URL. The administrative preview and planner HTML load still use the existing planner-app flow.

## 2026-12-11 — Studio illustrated planner originals (candidate)
- `/pop-peel-studio/` → Planners y juegos → Stickers ilustrados 2027 opens the existing `/pop-and-peel/planners/engine/illustrated-import/?embedded=1` admin panel before legacy secondary connection. Existing verified Neon session and admin-only Worker `/studio/api/v1/sticker-upload` remain mandatory for writes. Exact 127-PNG ZIP required, `commercial=false`. No buyer/shop publication or prior version changes. Live deployment and actual authorized transfer pending.

## 2026-12-12 — Mini Planner email access and private Card Club test guard (candidate)
- Both brands continue to use the same canonical https://thelaunchera.com/pop-and-peel/planners/mini/ landing. New access via POST https://downloads.thelaunchera.com/freebies/mini-planner: request, explicit confirmation of one-time email link, and persisted access validation (no repeated OTP). Existing local notes, media and backup keys preserved. Only official storefront Origins; no new service.
- Private CARDTEST100 coupon remains owner-bound, one-use, single animated card. Paid /commerce/checkout explicitly refuses the private code; stale or unapplied card-test code never falls through to Stripe. Existing checkout, prices, and gift delivery unchanged.
- Candidate SQL in docs/pop-peel/commerce-r2/20261212-mini-planner-email-access.sql. Rehearsal worker-role rollback test passed. CI, production migration/deploy and real authorized email/checkout proof pending.

## 2026-12-12 — Card Club automatic gift and pocket video candidate
- GET https://downloads.thelaunchera.com/commerce/auto-gift-status replaces the editor legacy capability lookup. Private free checkout carries explicit card-key/recipient confirmation; paid checkout retains staged gift intent and the existing Worker schedule processes authorized paid gift jobs. Recipient email includes only the recipient card share link.
- Shared renderer version 20261212pocketextract1: card fits pocket, flap opens first, fixed-scale extraction clears mouth before enlargement, then front/back reveal. No new asset storage or service.
- SQL: docs/pop-peel/commerce-r2/20261212-card-gift-worker.sql. Production install and real recipient proof are required before declaring complete.

## 2026-12-12 — Pop & Peel email visuals (candidate)
- Existing downloads Worker: public GET/HEAD /email-visuals/{template}/{logo|hero} returns verified image bytes, with packaged approved logo and generic envelope fallback; /email-visuals/file/{sha256}.png serves exclusively uploaded public email assets under dedicated R2 prefix. No private library objects are reachable.
- Owner-only Neon Auth GET /email-visuals/admin and POST /email-visuals/admin/{template}/{logo|hero} accept decoded PNG files and independent settings; reset restores fallback. Settings stay in existing Neon studio_settings, no new bucket or worker.
- Studio Marketing > Logos y fotos uses existing Neon admin session before legacy auth gate. Worker sends for purchase, Card Club gift, Mini Planner, Business Surprise and post-purchase followups are connected. Nine existing published Pop & Peel Resend templates require controlled provider URL reconciliation after endpoint deploy; legacy inline campaign source is prepared, not redeployed. SLG remains out of scope.

## 2026-12-12 — Neon marketing cutover (dormant candidate)
- Existing downloads Worker two-minute schedule includes marketing processor only with explicit PP_MARKETING_CAMPAIGNS_ENABLED=true and Neon pp_marketing_cutover enabled/legacy_stopped/consent_routes_verified gates. No new Worker or cron. Welcome, promotions and sticker drops reuse existing queue, approved template copy, R2 logo/hero controls and prior Resend idempotency keys.
- New POST https://downloads.thelaunchera.com/marketing/unsubscribe supports existing signed token format and one-click body. No GET unsubscribe side effect. Gate remains off pending compatibility for old one-click links, public starter pack/creative signups and Studio campaign settings.
- Legacy Supabase checkout /status still reports enabled/live; source can bridge via Make. Do not disable legacy purchase followup and card gift crons merely because current queues are empty. Confirm writer migration and late payment/webhook paths first.

## 2026-12-12 — Starter pack consent migration candidate
- Existing Worker GET /freebies/starter-pack/status validates five exact R2 originals and reports cutover gate; POST /freebies/starter-pack preserves optional consent and issues 10-minute signed URLs via existing /download. No new storage or service. Existing access token compatibility uses the matching Neon signing key and only verified starter subscriber scope.
- Keep legacy browser writers unchanged until final single-writer cutover. Existing unsubscribed users retain verified downloads without re-enrolling. Old confirmation links and one-click unsubscribe compatibility must be verified before legacy scheduler retirement.

## 2026-12-12 — Legacy unsubscribe mirror (candidate)
Existing Supabase pop-peel-email URL remains compatible. Local unsubscribe occurs before authenticated POST to existing Worker /marketing/unsubscribe, using existing server-only scheduler credential and existing signed token. Neon mirrors opt-out even with campaigns disabled. Legacy-only records remain opted out locally and must be reconciled at cutover. No new infrastructure. Deploy Worker first, then legacy function; do not retire crons before all writers are reconciled.

## 2026-12-13 — Owner marketing email preview (candidate)
- Studio email sequence and promotion preview buttons use authenticated POST https://downloads.thelaunchera.com/marketing/owner-preview. Reads Neon templates and visual settings; recipient comes exclusively from Worker secret PP_MARKETING_PREVIEW_EMAIL. No subscriber token, queue processing or campaign activation. Existing template editing remains legacy pending separate cutover. Production and Gmail proof pending.

## 2026-12-13 — Creative Starter Kit and marketing settings cutover (release candidate)
- Public Creative Starter Kit catalog and requests move from the legacy Supabase function to existing Worker `pop-peel-downloads`: `GET|POST /freebies/creative-starter-kit`; safe readiness is `GET /freebies/creative-starter-kit/status`. Only official storefront origins may post. Existing Canva/Notion links, covers, five published Resend templates and EN/ES variants remain in Neon.
- Neon functions `pp_creative_starter_catalog`, `pp_creative_starter_claim` and `pp_creative_starter_mark` are executable only by `pp_worker`. Duplicate accepted requests return `received` without another email; later explicit consent can enroll marketing without repeating freebie delivery. Fingerprint/email/global limits and provider idempotency are enforced.
- Authenticated Studio email settings and existing-template image synchronization move to `GET|POST /studio/api/v1/marketing-settings`, backed by owner-authorized Neon functions and optimistic writes. No campaign is activated by editing or publishing a template.
- Mini Planner remains `POST /freebies/mini-planner`. Marketing processing remains dual-gated by Worker variable and Neon cutover state. The three legacy Supabase crons must remain active until the Worker release, live routes, provider delivery and replacement queues are certified.

## 2026-12-13 — Purchased planner Motion Book tablet presentation (candidate)
- Existing planner entries `/pop-and-peel/planners/engine/{everyday,wellness,creative,money}-review/` keep their current private buyer runtime and storage isolation. No route, entitlement, price, order or database contract changes.
- On tablet landscape, the Motion Book uses equal-width facing pages, centered edition binding, a bounded viewport height and twelve full-height month tabs. The left Notes page has direct sticker and drawing actions that reuse the edition's existing private annotation controller and date-scoped page ID.
- On tablet portrait, the existing flat single-page view remains available and shows a bilingual prompt to rotate for the full 3D binding. Portrait calendar height is content-bounded; the twelve month tabs stretch only to the sheet bottom.
- Page-turn animation is 920 ms and respects reduced-motion. Cover sizing uses the available tablet viewport without changing the 3:4 artwork or cover persistence.


## 2026-12-16 — Everyday single-buyer dashboard (candidate; QA and production verification pending)
- Existing authorized `/pop-and-peel/planners/everyday/` purchase entry uses server `/commerce/planner-engine/route` selection. Only `engine` version `2027.1` selects `/pop-and-peel/planners/engine/everyday-review/?buyer=2027.1&layout=dashboard#purchase=<private proof>`; legacy and other editions retain existing routes. No proof in query or persistent browser storage.
- Existing device-session exchange and cookie remain required; no new OTP, account, auth service, price, release flag or entitlement change. Installed Everyday PWA opens the same authenticated dashboard without proof in its start URL. Meals and Workouts use the existing Everyday buyer state adapter, not Gym customer accounts. Settings name is optional; classic notebook switch flushes private state and media before navigation. Existing classic route remains available. No migration or cross-brand data sharing.
- New fixture checks actual authorized dashboard, private cloud save, same device session, layout switching and existing notes; no real customer writes or mail. Pending full existing CI and live authorized verification.


## 2026-12-16 — Everyday native grocery list and guided workout (candidate)
- Existing Everyday dashboard Meals section derives the selected week's grocery quantities from native scheduled recipe IDs and portions (exact bilingual legacy-title matching supported). Manual/unmatched meals are excluded with a visible explanation. Checked items and manual extras use the same private planner commands; no separate Gym login or storage service.
- Existing Workout and Home schedule rows offer Start workout for supported uncompleted native routines. Native dialog provides timer/pause/previous/next and explicit Finish workout, updates the original scheduled item and uses existing confirmed-save victory feedback. Close leaves it unfinished. No checkout, entitlement, account, provider or public URL changes. Draft QA pending.


## 2026-12-16 — Everyday sole paid planner
- Owner directed that only My Everyday V3 be sold. Neon production new checkout permits only `everyday-full`; other editions, PDF-only offers, four-planner collection and Wedding & Party bundle are retired. Standalone games, stickers, cards, free Mini Planner and historical purchased entitlements remain intact. No price changes. Existing `planner_prices` adds authoritative `available_skus`; legacy price records retained for compatibility. Public planners landing uses Worker `/commerce/planner-prices`, one bilingual product CTA and same session bag; stale cart SKU filtering and Worker 409 guard. SQL applied and negative tests passed; website/Worker deployment pending PR QA.

## 2026-12-26 — Card Club visual refresh (branch QA passed; production pending)
- `/pop-and-peel/cards/` loads an additive presentation layer: `cards/look.css`, `cards/look.js` and `cards/look/` images. The first screen shows a working sample envelope through the existing `PopPeelCards.show` preview renderer; the existing `#tabs [data-filter]` buttons become picture tiles; editor view and tool buttons gain pictures and icons.
- No change to designs, prices, cart, checkout, drafts, gifts, recipient links or `receive/`. Rollback: remove the two `look.*` references from `cards/index.html`.

## 2026-12-26 — Card Club editor in steps (branch QA passed; production pending)
- The card editor shows one step at a time: 2 Format, 3 Message, 4 Decorate, 5 Send (step 1 is choosing the design). `cards/look.js` only hides or shows the existing sections; field values, prices, cart, checkout and drafts keep their existing code. Checkout buttons appear only in step 5.
- Card Club CI opens the matching step before using its controls and also checks that checkout stays in the final step.
- The earlier 2026-12-26 visual refresh is live: published files matched the repository and the sample envelope opened on the production page. Live prices and payment were not checked.
