Warning: truncated output (original token count: 111405)
Total output lines: 2231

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
- **Verification:** `node scripts/qa-manus-portfolio-migration.mjs` (isolated PR gate); preview-only browser tests at 360/390/820/1440 CSS widths, menu, case study and image loading. Production Pages and physical iOS S…61405 tokens truncated….webp`, derived from the user's supplied glowing robot avatar. Existing live AI booking assistant `public/assets/tle-ai-booking-chat.js` remains the same endpoint/prefill workflow. Enhancement updates only its sample-mode avatar, intro, guide actions, welcome nudge and clearly labels AI a separate optional service. It must never submit a real booking.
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
