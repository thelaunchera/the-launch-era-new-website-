Warning: truncated output (original token count: 133117)
Total output lines: 2533

## 2026-12-11 — Mixed library backend candidate
- #1092 deployed and postmerge workflows all passed, including isolated Chromium/WebKit game QA. Verified existing mixed, reward and sticker SQL prerequisites in both Neon branches. New mixed dispatch RPC passed rehearsal rollback fixture covering sticker, card, planner, two games, twelve rewards, existing bonus and denied/unknown classification. Added gated Worker route and regression tests. Production RPC installation, CI, browser integration, card fallback hardening and real authorized mixed-library delivery remain pending. No customer/order/payment changes or feature activation.

## 2026-12-11 — Private game page bridge candidate
- #1090 passed four workflows and five focused tests; postmerge Pages deploy completed. Found overlapping premium-only PR #1089; reused merged adapter without duplicating it or modifying its files. Added distinct purchase fragment route to all four existing players, isolated iframe and narrowly allowlisted Quest local progress bridge, history refresh and fixed library navigation. Added unit and isolated Chromium/WebKit fixture QA using actual Quest repository source. No real buyer browser flow or private original Christmas/Wedding gameplay certification yet; no activation, library cutover, asset or customer mutation.

## 2026-12-11 — Private game assets fully certified; player preparation candidate
- Production run 48818825900 completed successfully: 18 planners, 10 game files, 12 Quest rewards verified physically. Ported existing premium CSS/interactions, prepared authenticated shared player document adapter with private scene/reward data and Quest progress keys preserved, and added fixture tests using actual repository Quest source. Still pending: CI, isolated frame/parent library navigation, real browser QA and buyer library integration. No change to current player pages, production flags, originals or customer data.

## 2026-12-11 — Quest reward physical verification gate (candidate)
- PR #1087 production deployment run 48805886801 completed successfully, including prior planner and game audits. Reward entitlement SQL installed and worker-only readback passed. Reconciled exact twelve original PNG receipts in Neon Production and extended the existing fixed-file physical auditor; added negative tests and a production release gate. Actual twelve-object physical readback, premium player integration and buyer library cutover remain pending. No customer, payment, asset, or feature flag mutations.

## 2026-12-11 — Sticker Quest reward parity (candidate)
- Physical game files certified 10/10 and planner files 18/18 in run 48803155923. `pp_private_game_asset` installed in Neon Production and worker-only readback confirmed. Reconciled twelve original Quest reward catalogue entries in both branches; all qualified, ready, verified. Added reward SQL and passed rehearsal rollback tests for all twelve and unauthorized/revoked/test/pending paths. Added gated Worker route and mock QA; no production reward SQL, physical reward readback, player cutover, or feature activation yet. Existing premium games and Quest functionality remain on legacy routes until player QA.

## 2026-12-11 — Game physical integrity release gate (candidate, PR #1083)
- Previous Worker candidate passed six GitHub workflows at 01fe3ae. Extended same PR with ten-file immutable production Neon inventory baseline, authenticated single-request R2 audit, isolated negative tests and existing release workflow gate. Actual physical readback and new CI pending. No R2 mutations, production SQL install, activation, or player changes.

## 2026-12-11 — Private game delivery migration candidate (PR #1083)
- Four existing play pages still call legacy game-launch; Sticker Quest also depends on reward catalog and private sticker endpoints. Ten verified inventory records exist in both Neon branches; physical readback pending. Rehearsal SQL rollback tests passed four game entitlements and invalid/revoked/test/pending/legacy cases. Added gated existing Worker game asset handler and mocked regression suite; no production SQL install or feature activation, no browser cutover. Full premium enhancements, scenes, Sticker Quest rewards and authenticated player QA remain necessary before removing legacy calls.

## 2026-12-11 — Planner buyer file button cutover (candidate)
- Independent live diagnostic run 48795935124: all four public endpoint security probes passed; previous failure not reproduced, root cause unknown. Merged diagnostic #1078, then prepared buyer PDF/PNG/Wedding button changes, retaining historical tickets and explicit legacy classification only. Added mock tests covering all 18 filenames, failed authorization, transport, MIME, untrusted legacy URL and button wiring. Actual customer entitlement/browser download and full mixed-library migration still pending; no customer orders, payment or storage mutations.

## 2026-12-11 — Planner physical readback passed; historical-token routing
- Run 48787545546 passed all 18 actual files, production deploy, authenticated Neon readiness and provider checks. Legacy Supabase also uses 43-character purchase tokens, so syntax alone cannot distinguish authority. Added worker-only read-only `pp_private_planner_file_route` in rehearsal and production, exact body matched; rollback fixtures passed known paid/full, unowned, revoked, test, pending, unknown and malformed cases; production pp_worker readback confirmed unknown classification and invalid denial. Proposed Worker flag and live non-mutating endpoint checks; UI, actual entitled browser download and full mixed-order migration remain pending. No customer or R2 changes.

## 2026-12-11 — Planner audit HTTP 400 after successful first page (candidate)
- Production run 48784912361 deployed Worker version 39e19c31-055d-4fe4-bc2d-0298ec23669b; Neon readiness succeeded, first six planner files passed, offset 6 returned HTTP 400. Root cause of HTTP rejection not established: deployed source explicitly allows 0,6,12 and the old workflow did not capture the response error. Replace paging with a bounded single request using the already successful offset 0, preserving all 18 byte/hash checks and authentication. Add safe diagnostic output and full-manifest mock regression; live certification still required. No changes to assets, orders, secrets or buyer delivery flag.

## 2026-12-11 — Planner physical readback gap (candidate)
- Production deployment of #1070 confirmed by run 48782599938; existing commercial audit only covers original stickers. Added a fixed 18-file planner manifest from production Neon and an authenticated, bounded R2 HEAD/GET/ETag/MIME/size/SHA-256/signature audit to the existing probe and release workflow. Tests cover missing/corrupt objects, paging and authorization. Actual 18-file readback pending deployment; no buyer cutover, orders or R2 changes.

## 2026-12-11 — Paid planner file downloads still use legacy commerce (candidate, PR #1070)
- Verified source: `/pop-and-peel/download/` PDF, sticker sheet and Wedding buttons call the legacy commerce endpoint; existing Worker HTML/audio routes are separate. Neon inventory has 18 current verified file receipts and 8 historical PDFs. The candidate Worker route calls `pp_private_planner_file` and verifies R2 bytes before returning an attachment; no public URLs, no changes to checkout, orders or R2 objects. SQL authorization fixture passed in rehearsal; Worker regression tests added to the existing suite, CI and physical R2/browser QA pending. Feature gate defaults off; do not remove legacy route yet.

## 2026-12-10 — Card Club gift legacy administration (PR #1040; candidate)
- Confirmed ten selected eligible stickers and 1,186 eligible catalog entries. Replaced Studio direct Supabase reads/writes with existing Worker and Neon functions. Rehearsal replacement, stale write rejection, invalid count, authorization and rollback passed. No production gift selection or claims changed.

## 2026-12-10 — Card Club legacy catalog and artwork reads (PR #1040; candidate)
- Neon and Supabase counts match: 0 dynamic designs, 74 artwork rows, 70 verified. Candidate reads through owner-only Neon RPCs, preserves UI, removes private artwork identifiers from response and rejects oversized lists. Rehearsal authorization and inventory QA passed. Production installation, CI and browser cutover pending; no business writes.

## 2026-12-10 — Marketing summary legacy reads (PR #1040; candidate)
- Verified direct Supabase counts and subscriber reads in Marketing and Email Marketing. Candidate uses Neon admin-only summary and subscriber pagination, preserves consent, unsubscribe and verification fields plus subscriber ID for history linkage. No fake zero on API failure; no writes or sends. CI and production release pending.

## 2026-12-10 — Bonus Vault direct legacy access (PR #1040; candidate)
- Verified six bilingual rows in production Neon; the Studio still used direct Supabase select/update. Candidate replaces both operations through existing Worker and owner-only RPCs; only enabled and updated_at may change. Activation requires all rights/access checks and Canva HTTPS link. No orders, claims or delivery modifications. Rehearsal installation confirmed; release QA pending.

## 2026-12-10 — Creative Freebies admin still used direct Supabase reads/writes (PR #1040)
- Root cause **verified**: the external `public/pop-peel-studio/creative-freebies.js` still performed direct Supabase reads of resource/request records plus direct insert/update operations, despite the same five resources and eight requests already being present in Neon.
- Correction in PR: route the module through the existing authenticated Worker and two Worker-only Neon RPCs. Server-side controls now enforce mapped Neon admin authorization, bounded PII reads, row locking, optimistic `updated_at`, URL host allowlists, publish prerequisites and read-after-write confirmation. No Supabase fallback remains inside this external module.
- Production database certification passed without changing business content: 5/5 resources and 8/8 requests readable by `pp_worker`; owner isolation rejected an unknown subject; a same-value update persisted and was read back; an invalid host rolled back without changing the timestamp. No freebie delivery, Resend call, checkout, payment or test customer was created.
- Remaining block: the current production Worker does not yet contain the PR route. Do not remove the legacy provider globally or claim browser certification until #1040 is released through the existing Worker workflow and authenticated Safari QA passes. Marketing summary counters and subscribers remain outside this module.

## 2026-12-10 — Public preview Worker route absent from effective production deployment (PR #1040)
- Root cause **verified**: `/public/preview/{public_id}` exists only in the PR Worker source. The effective production Worker still comes from `main`; Cloudflare marked the PR Worker build `Skipped / Not deployed`. All 1,186 current public-authorized IDs, private samples and an unknown ID returned HTTP 403 `authorization_required`, which is the legacy protected fallback rather than the new public handler.
- Neon read-only reconciliation found 1,507 verified originals: 1,186 public-authorized and 321 private-blocked. This supersedes the historical 1,186/320 snapshot by one new private original; the public set did not shrink. The source RPC is installed with `pp_worker` execution and `PUBLIC` denied.
- Safe correction in PR: add a reusable live auditor and connect it to the existing production Worker workflow. A normal `main` deployment checks 12 deterministic public IDs plus private isolation; manual dispatch checks all authorized public IDs, JPEG 640×640 metadata, cache source, delivery bytes and private/unknown 404 behavior. No new workflow, Worker, bucket, database, credential, payment or email.
- Cutover remains blocked: do not replace the Studio Supabase preview base until the route is actually deployed and the full live audit passes. Preview keeps R2 unbound; no temporary production-bucket exposure was added.

## 2026-12-10 — Pop & Peel Studio misses Neon free-order records (PR #1040)
- Root cause **verified**: existing `orders`/`customers` Studio tabs query historical Supabase via `read('orders')`, `orderRead(...)`, while new paid/free checkout is recorded in Neon. A user-verified 10-sticker $0.00 order is fulfilled and Resend accepted in Neon but not assured to be visible in old Studio UI.
- Implemented in PR #1040 only: owner-only paginated Neon RPC `pp_studio_commerce_read` (production installation succeeded) and Worker endpoint `/studio/api/v1/commerce-admin` with existing Neon JWT verifier, server-side role check and no writes. Frontend Pedidos/Clientes route early to Neon before legacy Supabase login; filters, customer purchase totals, items and Resend receipt status. No new payment, email, original upload or price changes.
- Production database evidence: free order 10 distinct assets, total 0, `fulfilled`, `sent`; one existing paid $0.89 order matches a live Stripe Checkout Session whose `payment_status=paid`, amount 89 cents, order metadata/reference and is fulfilled and Resend accepted in Neon. No charge was made in the investigation.
- QA issues on PR: `qa-pop-peel-sticker-sheet-splitter.mjs` expected obsolete uploader cache-busting query despite correct load order; updated to assert script order independently of cache-bust version. `qa-pp-studio-workspace.mjs` expected legacy `select('read_at').single()`; updated to enforce authenticated Neon notification ack, unread count and refresh. Must pass CI before merge. Do NOT weaken access control.
- Outstanding: PR diverged from production main, branch status not merge-ready. Worker/frontend not live. Authenticated browser/Safari check pending. Dashboard/global search and other modules still contain Supabase paths, with legacy records retained. Mixed cards/planners/games delivery not certified. No live customer data, backups or services deleted.

## 2026-12-10 — BUILDTEST100 single-use free checkout integration (code-first, production release gated)
- Verified pre-existing production blockers: promotion quote caps discount at total minus $0.89, pp_prepare_live_checkout enforces $0.89 minimum, shop_checkout_attempts required expected_total_cents>0, and private delivery checked only payment_confirmed_at; direct discount could not produce a real free order.
- Implemented separately scoped Neon SQL migration in docs/pop-peel/commerce-r2/20261210-buildtest100-free-checkout.sql (14 statements applied transactionally to production); strict one-use voucher, zero total only with free_confirmed_at and no Stripe references, exclusive owner token grants and verified-original entitlements. Existing paid checkout RPCs and public prices unchanged.
- Existing pop-peel-downloads Worker and storefront code now support a gated zero-dollar POST, email collection, token-based private R2 library and Resend idempotent receipt tracking. No voucher use, live transaction, or email generated by agent.
- Verified GitHub commit and source/production Worker QA; initial Cloudflare version metadata GET was temporarily unavailable; added bounded metadata retry retaining binding checks. Subsequent existing production workflow successfully deployed the Worker with feature flag OFF. Run links and final activation are in GitHub Actions. Keep code inactive until green QA, verified Cloudflare live status and positive read-only promotion quote.
- Static checkout QA first failed from a malformed QA regex, not shop JS; corrected and green on workflow 48553131885. Production real browser receipt and Resend event remain untested until the owner's one-use order.

## 2026-12-08 — Replace brittle shared Preview probe secret with GitHub OIDC (PR #1007)
- Root cause: Worker rejects the static bearer probe token with HTTP 403 even though Cloudflare token and Preview metadata are valid; GitHub secret and Preview binding can drift and Preview secret management API is not reliably accessible.
- Durable change: `/internal/stripe-test-readiness` authenticates GitHub Actions OIDC JWT, verifies RS256 signature against GitHub's published JWKS and pins issuer, audience, repository, branch and workflow path. GitHub workflow requests OIDC token with `id-token: write`; no shared `PP_NEON_PROBE_TOKEN` copy or Preview secret update is required for this diagnostic.
- This identity only authorizes the read-only readiness probe; it does not grant payment, email, R2 or database write permissions. Neon query still uses the existing least-privilege `pp_worker` binding. Runtime validation pending.

## 2026-12-08 — Pop & Peel: actual production Neon delivery RPC and pgcrypto restoration (PR #1008)
- **Executed on production:** Neon project `polished-heart-23570698`, branch `br-bitter-union-be2i11jv`, database `neondb`; created `extensions` schema and installed `pgcrypto` because existing signed receipt/payment functions require `extensions.hmac` and `extensions.digest`.
- Installed `public.pp_private_order_sticker_library(text)` and `public.pp_authorize_paid_r2_asset(text,text)` in one production transaction from existing reviewed candidate SQL in #1000. Revoked PUBLIC EXECUTE and granted only `pp_worker`; verified ACLs and registered digest/hmac. No customer data, orders, payments or tokens modified or disclosed.
- Verified ledger includes 1506 verified private original records; this count does not independently certify the actual R2 bytes or permissions.
- **Remaining:** Validate existing Worker production secret/bindings and live webhook configuration; keep LIVE flags off. SQL applies directly to production but source PR #1000 must remain part of coordinated release history.

## 2026-12-08 — Pop & Peel public checkout depends on legacy Supabase/Make (PR #1008 implementation, release pending)

- **Observed:** Public `/pop-and-peel/` still points to the old Supabase commerce function and PostgREST catalog; prior standalone Stripe/Neon adapters (#1000) and TEST webhook (#1007) were not wired into the actual storefront/Worker runtime.
- **Implementation:** PR #1008 integrates existing LIVE-capable Stripe/Neon adapters into the already deployed `pop-peel-downloads` Worker, adds browser-facing catalogue/checkout/payment routes, validates Stripe's signed LIVE webhook before Neon confirmation, enables private purchased-sticker R2 authorization, and hands paid-delivery email payload to Resend with per-order idempotency. The old storefront switches to Worker only after verified status and retains all prices, UI and existing fallback until ready. No new Worker, Stripe account, Supabase/Make deletion, live charge, or customer email.
- **Safety:** Strict production-only flags for commerce, R2 entitlement and delivery; Preview-only TEST webhook remains isolated. All code changes stay in stacked draft PR #1008, preserving #1007/#1005 and the shared store file.
- **Verification:** Six PR workflows passed, including Worker compile, CORS/gating tests, static route QA and Pages build. Code QA is **not** real Stripe Checkout, Webhook delivery, database migration, R2 read, Resend acceptance or public Safari purchase.
- **Blocking before merging/enabling LIVE:** Integrate and verify production Neon RPC migrations from #1000 with the verified `pp_worker` role; verify existing Cloudflare Worker production secrets and R2 binding; register Stripe LIVE webhook to the existing Worker with correct signing secret; certify Resend and all mixed-product entitlements; verify deployed HTTP and purchase without unauthorized customer charges. Legacy Supabase/Make must remain until commercial replacement is verified.

## 2026-12-08 — Authenticated Stripe TEST readiness (PR #1007)
- Preview-only GET `/internal/stripe-test-readiness` reuses existing bearer-authenticated Neon readiness and returns fixed missing configuration identifiers only after successful Neon identity verification. Production returns 404; no payment, email, R2 or database writes. Configuration readiness is not signed-event certification. Runtime pending.

## 2026-12-08 — Stripe TEST Preview health isolation (PR #1007)
- Preview GET/HEAD `/health` reports process availability without accessing R2; storage remains disabled. Production health and webhook signature gates unchanged. HTTP 200 is not proof of Neon or Stripe readiness. Runtime verification pending.

## 2026-12-08 — Commerce webhook isolated on existing Worker instead of second contingency Worker (stacked PR)
- **Observed:** Commerce candidate PR #1000 contains `pop-peel-contingency` config and a TEST host for migration rehearsal (`ep-mute-frost`). The certified existing Worker Preview (#1003/#1005) uses preproduction (`ep-lucky-haze`), where `pp_confirm_verified_test_checkout` exists. Deploying contingency as a separate Worker would unnecessarily duplicate infrastructure and target the wrong test branch.
- **Controlled change:** Stacked branch based on #1005 uses the original signature verifier from #1000 at the same repository path and plugs only TEST confirmation into the existing `pop-peel-downloads` Worker. Adds explicit Preview-only TEST flags and independent `whsec_` secret gate; no production changes, separate Worker or new Neon functions. Private Stripe signing secret is not stored in repository.
- **Checks:** Static/signature tests, CI and isolated Cloudflare Worker Preview runtime are required before declaring deployment. A successful build alone is not real Stripe TEST callback delivery. Verify valid signed webhook, rejection of unsigned/LIVE events, repeated event idempotence, Neon TEST order status and zero mail/delivery jobs. If Stripe TEST secret is missing, fail closed. No live emails, R2 paid entitlement, payments, or production merge.

## 2026-12-08 — Preview Neon host rejected by production-only Worker URL guard (PR pending)
- **Observed:** GitHub `workers/pop-peel-downloads/neon.mjs` accepted only production Neon hosts. The owner configured Cloudflare Previews Base with `PP_NEON_DATABASE_URL`, `PP_NEON_PROBE_TOKEN`, `PP_NEON_READINESS_ENABLED=true` pointing to an existing Neon preproduction branch; worker URL guard would reject this correct isolated target.
- **Scope:** Isolated branch updates only Neon URL validation, authentication identity check and unit tests. Production host remains permitted by default; preview host requires explicit `PP_NEON_TARGET=preproduction` preview-only variable and login `pp_worker`. Rejected wrong target/host, owner role, wrong database, invalid token. No R2 worker routes, bucket, signing, cron, storefront or Stripe code changes.
- **Verification required:** Worker CI including `node --test workers/pop-peel-downloads/{test,neon.test}.mjs`, static route QA, Cloudflare preview deployment and authenticated Neon response, production R2 download regression. A successful GitHub build is **not** a live Neon connection test.
- **Safety:** Do not alter production secrets or deploy experimental checkout. Existing PR #996 owns R2 import changes; PR #1000 owns Stripe session binding.

## 2026-12-07 — Pop & Peel Cloudflare Worker lacks Neon runtime binding (PR #999 — CODE QA PASSED; RUNTIME UNVERIFIED)
- **Observed:** Existing `pop-peel-downloads` Cloudflare Worker configuration contains its private R2 bucket binding and daily cleanup cron, but no Neon database secret or query adapter. Neon Pop & Peel production exists in project `polished-heart-23570698`, branch `br-bitter-union-be2i11jv`, database `neondb`. No live Worker-to-Neon connection was demonstrated.
- **Isolated patch:** Added a parameterized Neon HTTP query adapter and optional authenticated `GET /internal/neon-readiness` to the existing Worker; probe is disabled by default and pinned to Pop & Peel's Neon compute host to prevent cross-brand misrouting. The endpoint returns no customer records or credentials. Existing download, import and cleanup routes are unchanged.
- **Verification:** GitHub PR #999 Worker CI, new mock-based Neon security tests and static route QA passed. These tests do **not** demonstrate Cloudflare runtime connectivity, any Stripe payment, customer fulfillment, email delivery, or public iPhone behavior.
- **Blockers:** A least-privilege Neon connection URL and token must be installed as private Cloudflare Worker secrets; deploy the existing Worker in a controlled environment; enable and exercise the authenticated probe; retest R2 and checkout/delivery before production cutover. Do not disconnect Supabase or reactivate Make on the basis of this code-only change.

## 2026-12-07 — Public storefront navigation (PR #989)
- Added neutral, square, transparent 44px Back link; no new data requests. Browser verification pending.

## 2026-12-07 — Studio missing Back control (PR #988)
- Added accessible 44px internal Back control below header; clears history on logout and avoids navigating while the editor is open. History is not persisted across reloads; native browser history integration is not included. Static and browser QA pending.

## 2026-12-07 — Checkout availability request deduplication (PR #987)
- Audit observed 124 public status requests in 24 hours. Existing five-minute price caches remain unchanged.
- Reuse enabled status for 60 seconds and coalesce concurrent calls; disabled/error responses remain uncached. Checkout POST and server validation unchanged.
- Initial head passed six workflows. Global static route QA and live verification remain pending.

## 2026-12-07 — Reduce routine internal analytics (PR #985)
- Database audit: 116 of 118 events in the sampled 24 hours were classified internal. Browser track() previously posted internal events even in owner mode.
- Candidate: skip internal telemetry in shared analytics.js while retaining checkout attribution and explicit pp_test=1 diagnostics. No historical records, payment logic or backend changes.
- Initial PR head passed Commerce QA, protected game QA and Pages build. Global static route check and live browser verification remain pending. Do not claim production savings before deployment and measurement.

## 2026-12-07 — Cloudflare Worker preview deployment configuration (PR #983)
- Owner-provided Cloudflare Workers Builds log (2026-12-07 11:30 UTC): Bun install, Vite/Nitro build, static route checks all succeeded. Deploy command `npx wrangler preview` failed with `Your Wrangler configuration is missing a previews block` (Wrangler 4.171.1). This is independent of R2/Supabase Storage migration and was present before PR #983.
- Added repository root `wrangler.jsonc` with explicit Nitro Cloudflare module entry `.output/server/index.mjs`, static public directory `.output/public`, compatibility date and empty `previews` block, no production data bindings. No Cloudflare dashboard configuration, customer data, R2, Supabase, or checkout modified.
- Provider preview deployment and full browser QA remain pending until Cloudflare reports the new commit status. Do not claim production verification or merge before required CI and preview pass.

## 2026-12-07 — Preview Storage fallback removal (PR #983)
- Verified zero Storage objects, 1186/1186 published catalog originals and 7/7 hero originals in verified R2 ledger. Deployed v44/v22; removed obsolete Storage reads/writes, fixed hero encodePath helper and catalog audit source mapping. No files deleted. Cloudflare Workers Builds failure also present on main before this PR; provider logs unavailable via current connection, root cause unverified. Cloudflare Pages passed. Static route QA and live image smoke verification pending.

## 2026-12-07 — Retain private planner synchronization (candidate)
- Owner wants to keep the migration control as permanent admin tooling. Active planner function v37 supports current-content synchronization, immutable content-addressed keys and readback SHA-256. Reuse verified identical objects and retain older versions; no buyer changes, no public HTML. UI reports new/reused counts. PR CI and authenticated owner test pending.

## 2026-12-06 — Private planner HTML R2 migration (owner execution pending)
- Production planner app v35 preserves v34 HTML and adds an administrator-only idempotent migration action with content-addressed private object keys and readback size/hash verification. Studio control invokes existing action, reports success only on four verified distinct editions. No private HTML or credentials committed. Actual R2 write and browser test pending owner click; no delivery switch yet.

## 2026-12-06 — Pop & Peel packs ordered alphabetically instead of by live publication (BLOCK 1; PR QA pending)
- Symptom: the public `/pop-and-peel/#books` pack shelf used `shop_packs` ordered by `slug.asc`, so a newly launched pack might appear on a later page. The private Studio `/pop-peel-studio/` → Packs also sorted alphabetically.
- Verified root cause: `shop_packs` originally had no date columns, and the public catalog replaced its pack order with `Object.keys(PACKS)` rather than the fetched row order.
- Fix: additive migrations `20261206225245` and `20261206225523` introduce `published_at` and stamp it only when a pack becomes both published and sale-enabled; editing names/prices/content does not move it. Existing packs retain NULL dates and a stable alphabetical order; no historical dates were invented.
- Public pack API now sorts `published_at.desc.nullslast,slug.asc`, and the rendered pack shelf follows that exact row order. Studio packs list recent live publications first, while private drafts remain visible for management.
- Scope: no pack membership, price, checkout, customer data, email, branding or other routes changed. No real purchase or promotional email sent.
- Verification: Supabase migration result succeeded; publication trigger enabled; read-only date-order sample passed; code regression assertions passed. Full static route integrity, PR CI, deployment and iPhone Safari browsing are still required. Do not claim the store is live until verified.


## 2026-12-06 — Pop & Peel Studio pack status and operational cards (candidate)
- Happy Mornings was private despite 12 approved, sellable members. Owner-requested activation verified in database at $4.99. The UI reused cached catalog state; candidate clears it after QA and validates fresh pack rows at publication, confirming persisted flags.
- Reconcile calendar with the Notion approval queue, live campaign flags and saved analytics status. Do not equate webhook queued with an actual Notion write or publishing. No changes to customer data, campaign activation, payment or existing assets. See `docs/pp-studio-reconciliation-20261206.md`. Browser QA and production deployment pending.

## 2026-12-04 — Mini Planner signup image (fix in review)
- Owner screenshot shows broken signup artwork. Current signup HTML references a dynamic mascot endpoint; HTTP failure reason not independently verified. Replaced only signup artwork with existing Pop & Peel Mini Planner product preview already present in dedicated Gym repository (JPEG blob verified). No auth, consent, email or checkout changes. CI and live browser verification pending.

## 2026-12-04 — Retired Golden Grid media remained in bilingual business landing (PR #914)
- Symptom: the static route-integrity gate found four missing local references (image and video in EN/ES) after the public demo gallery and local assets were intentionally retired.
- Verified root cause: both `public/website-for-your-business/index.html` and `public/es/website-for-your-business/index.html` still embedded Golden Grid campaign media and branded sample dashboard copy; the retirement commit removed `public/demos/golden-grid/` while retaining the landing section.
- Resolution in PR #914: remove the stale Golden Grid media panel and replace the brand-specific sample with a neutral, bilingual illustrative business admin preview. Keep the existing landing route and interactive customer journey unchanged. No archived demo assets were restored and no QA exclusions were added.
- Regression: align checkout/landing, bilingual owner-preview, 404 and legal-footer QA with the owner-approved retired-demo state; tests now assert that deleted public demo routes and Golden Grid/Havana/SOVA references stay absent rather than requiring archived assets. Rerun `node scripts/qa-route-integrity.mjs --static`, Pop & Peel commerce QA, protected Christmas game QA and GitHub Pages build. Live/browser verification remains pending until the checks finish and the public route is checked.

## 2026-12-04 — Legacy Gym static references (PR #912)
- Static QA reported 16 missing assets/links across four old Gym pages. Replaced these pages with cross-domain redirects preserving query and fragment; destination files verified in dedicated repository. No QA exclusions added. CI and live browser verification pending.

## 2026-12-04 — Cloudflare build after Gym separation (QA pending)
- Cloudflare log confirms ENOENT copying retired public/apps/self-love-gym-coaching after successful Vite/Nitro compilation. Remove mandatory Coach Desk build and copy checks; retain shared compatibility assets and Sticker Quest checks, including Nitro .output/public. No public route or payment changes. Full CI and provider deployment verification pending.

### Pop & Peel — duplicate storage and R2 delivery (2026-12-03)

- Verified direct Supabase reads in fitness downloads, Studio original tools, and the hero preview renderer. The existing paid sticker delivery reads R2.
- Updated the affected routes to use R2 while preserving download expiry, access checks and transitional access for unsynchronized originals. The change does not remove stored originals or change listing state.

## 2026-12-03 — Free-app six-digit code confirmation lacked a popup (UI FIX IN REVIEW; DELIVERY CHECK PENDING)
- Symptom: owner reports the two free Self Love Gym apps do not visibly confirm the email-code request and the code email is not reliably apparent to the user.
- Verified current source/backend: the shared browser script already renders a six-digit field and calls `verifyOtp`; Supabase `slg-app-auth-link` is ACTIVE v5 and its deployed source obtains a six-digit `email_otp`, includes it in the HTML/text message and hands it to Make. Make scenario 7278191 is active with a healthy Resend connection and zero incomplete executions. Recent scenario history includes successful runs, but Make/Resend acceptance alone does not prove final inbox placement.
- UI correction on branch `fix/slg-free-app-confirmation-banners-20261203`: add a localized accessible popup banner after code-request acceptance, on request/verification errors, and after email verification; add a cooldown-aware resend-code action. Preserve the inline status text, six-digit OTP flow, secure-link fallback, per-app rate limits, optional marketing consent, account preferences and local app progress. Better Eating's shared asset reference is bumped to v6 in this branch.
- No real email was sent, no user/auth account was created or modified, and no customer or consent data was touched during this investigation. No Coach Desk or billing code changed.
- Remaining release steps: bump Workout's separate HTML reference to shared asset v6; run JavaScript syntax, focused free-app auth regression, mandatory static route-integrity and relevant CI; merge/publish both repos; verify actual code receipt and successful verification using an owner-approved mailbox on iPhone Safari. Until then, popup code is in review and end-to-end delivery remains pending.

## 2026-12-02 — Free-app login still displayed magic-link form (OTP fix candidate; backend deployment blocked)
- Symptom: owner iPhone screenshot of `https://app.thelaunchera.com/self-love-gym/` still showed “Enter your email and we'll send you a secure sign-in link” and a “Send my sign-in link” button, with no six-digit code field. Email delivery had been confirmed previously, but successful sign-in had not.
- Verified source root cause: the Workout app is in `thelaunchera/launch-Era-App-/self-love-gym/`; its `index.html` loads the shared `https://thelaunchera.com/shared/slg-free-app-auth.js?v=3`. The shared script in `thelaunchera/the-launch-era-new-website-/public/shared/slg-free-app-auth.js` still submits to the existing `slg-app-auth-link` function and only renders a magic-link email form. The active Supabase function v4 uses Admin `generate_link` with `signup` or `magiclink`, then sends `action_link` through Make/Resend. This is why the screen has no OTP entry and the email contains a link, not a code.
- Candidate source changes: add six-digit OTP entry and `auth.verifyOtp` handling to the shared browser script; change both Workout and Better Eating cache-busting references to v4; update the existing Edge Function to include `email_otp` in the same Make/Resend email and return its `verificationType`. Preserve the existing secure action link as an email fallback, app allowlist, rate limits, consent, post-login preferences and local workout progress. No auth account, billing, payment, customer or user preference data was modified; no new email was sent.
- Draft source commits: shared script `eadcbe749b002d06204e64346b340b2e05d03540`; Better Eating script reference `9541ee63e26d57dc9de9f5b7a6ddc9c76310a450`; Workout script reference `f31528240f159bb60aace74d30167002fcfa78ca`. Branch `fix/slg-email-otp-20261202` in both repositories. These are not production changes.
- Supabase Edge Function `slg-app-auth-link` is still active at v4. An attempted deployment of the OTP-aware function was blocked by the execution safety gate; no deployment success is claimed. Do not merge/publish the frontend until the backend is safely deployed, function response and email body are verified, and a real owner-controlled iPhone Safari OTP sign-in passes. Static syntax, CI, route-integrity and browser/provider/database verification remain pending.

## 2026-12-02 — Free-app login visual refresh (IN REVIEW)
- Scope: shared sign-in overlay used by Workout (app.thelaunchera.com/self-love-gym/, app ID self-love-gym-free) and Better Eating (thelaunchera.com/eating/, app ID better-eating). No Coach Desk changes.
- Added separate lifestyle photography and localized captions for each app, a more spacious photo-led card, clearer form hierarchy, larger touch-friendly submit button, and distinct app accents. Workout uses a soft plum/lavender treatment; Better Eating keeps its warm rose/neutral palette. Existing auth endpoint, redirect handling, app IDs, cooldowns, consent behavior, account panel, billing and local data behavior remain unchanged.
- Images reuse the existing Better Eating hero photo and a separate fitness photo source; no account, email, customer or billing data was read or changed. No email was sent.
- Source branch: design/free-app-login-photo-refresh-20261202; source commit: 590401c4607b57a7d33db566df7d26b9d9cc874a.
- Visual, responsive and browser QA plus deployment are pending. Do not claim the refreshed screens are live until checks pass and the production URLs are verified.

## 2026-12-02 — Free-app email rate limit and localhost/blank return (FIX PUBLISHED; CLICK-THROUGH PENDING)
- Symptom: Workout/Better Eating sign-in emails arrived, but the callback returned to `localhost:3000`; repeated attempts later showed `email rate limit exceeded`.
- Verified root cause in the production shared browser script: `main` called `supabase.auth.signInWithOtp`, bypassing the already-deployed `slg-app-auth-link` service and deriving the redirect from `location.origin + location.pathname`. Production product settings were checked read-only: Workout `self-love-gym-free` and Better Eating `better-eating` both have published HTTPS `app_url` values.
- Published fix: website PR #875 merged as `89cd37cf04fa6e75741d9077c727d15ad03806e6`; Pages build/deploy run 46974558829 passed, including the new free-app auth QA. Workout PR #284 merged as `70f4369b51f84862a87c213d5f47b2770b588767`; its Pages build/deploy run 46974712407 passed and the deployed page now references shared auth v2 with app ID `self-love-gym-free`. Better Eating loads the same v2 asset with app ID `better-eating`.
- Shared form now calls the origin-allowlisted `slg-app-auth-link` Edge Function; it uses the product's configured HTTPS `app_url`, then sends through Make scenario 7278191. Make reports the scenario active and its Resend connection healthy; sender is `Self Love Gym <hello@thelaunchera.com>`. Server limit is three requests per app/email per 15 minutes; browser cooldown is 60 seconds, extended to 15 minutes on HTTP 429 and restored safely after reload.
- Syntax and static auth QA passed. The broader post-merge Workout cross-browser CI run 46974714164 was still running at this update. No real email was sent, no user account/preferences were changed, and no production Edge Function or auth settings were modified.
- Final verification still requires one owner-controlled sign-in email opened on iPhone Safari. Do not claim end-to-end email/callback verified until that click-through succeeds. The separate Cloudflare Workers Build check failed on this commit but had also failed on the previous baseline commit `a7097c6274d63c6d959540dc433f5279227fc3e5`; the Cloudflare Pages and GitHub Pages deploys for this change both succeeded.

## 2026-12-02 — Pop & Peel Studio analytics referenced paidIds outside its scope (FIX IN REVIEW)
- Symptom: opening Estadísticas y ventas could raise the JavaScript ReferenceError “Can't find variable: paidIds” when rendering the “Diseños más vendidos” section.
- Verified root cause: `renderStudioAnalytics` used `paidIds.has(item.order_id)` but never declared `paidIds` in that function. A separate variable with the same name existed only inside `renderEmailMarketing`, so it was not visible to analytics.
- Safe correction: define `paidIds` locally from the already verified, non-test, Stripe-confirmed `paid` order rows in `renderStudioAnalytics`. This preserves the existing payment verification filters and counts all confirmed paid orders for the product-sales ranking; no checkout, prices, payment records, customer data, RLS, or database schema changed.
- Source fix commit: `34175364b1b56c4981ca752b7e0484efacd64951`. Branch: `fix/pop-peel-paid-ids-analytics-20261202`.
- Verification status: source assertion confirms the variable is declared before use. CI, static route-integrity, deployment, and iPhone Safari browser verification remain pending; do not claim the live Studio is fixed until those pass.

## 2026-12-02 — Pop & Peel promo-code endpoint missing and checkout omitted promotion args (FIX DEPLOYED; BROWSER QA PENDING)
- Symptoms: the storefront cart called `POST /functions/v1/pop-peel-commerce/discount-quote`, but the deployed `pop-peel-commerce` router had no matching route and returned its generic 404. The existing checkout payload already carried `promo_code`, but the Edge Function built a new Supabase/Make RPC argument object without `p_promo_code`, so the database promotion-aware checkout overload was never selected.
- Verified existing infrastructure before editing: production project `ulmjngflopipcradglno` already had `shop_quote_promotion`, the promotion-aware 8-argument `shop_prepare_mixed_checkout` overload, `shop_promotion_redemptions`, and the paid-order trigger `shop_mark_promotion_used_after_paid`. Active Make scenario 7219427 already passes the complete selection JSON to the Supabase RPC; its Supabase, Stripe LIVE and Resend connections were healthy and it had zero incomplete executions.
- Fix: added the missing origin-checked, bounded-input `discount-quote` route, which calls the existing `shop_quote_promotion` RPC. Checkout now validates the code format and forwards `p_promo_code` plus `p_games` (empty when needed) to the existing database function. No new database table, RPC, Make scenario, Stripe product, or checkout automation was created; prices and promotion settings were not changed.
- Source commit: `bc1148006131e0f585039adb9993b04230c82e49`. Deployed existing `pop-peel-commerce` Edge Function as version 116 with its existing companion files and `verify_jwt=false` preserved.
- Database-only regression check: `PEEL50PLUS` returned invalid for exactly 50 singles and valid for 51 singles at 20%; the 51-single fixture returned 617 cents discount from 3,088 cents eligible sticker subtotal. The check called the read-only quote RPC only; no redemption/order/payment was created. Confirmed the existing paid-order trigger is installed.
- Remaining QA: direct POST/OPTIONS checks against the deployed Edge Function, browser/iPhone Safari application of a promo, and a no-charge test through the existing checkout bridge remain pending because this session could not reach the public endpoint from its execution environment. Do not claim end-to-end checkout is fully verified until these pass.

## 2026-12-02 — Analytics idempotency index and paid-order class correction
- Follow-up schema review found that a partial unique index on nullable `source_event_id` is not a safe conflict target for PostgREST `on_conflict=source_event_id`. Replaced it with a full unique index; PostgreSQL still permits multiple NULL values.
- Expanded checkout-attribution traffic class validation to include `bot`. Studio separates paid visitor, internal, test, bot and unclassified orders; only visitor-attributed orders count as customer conversions.

## 2026-12-02 — Pop & Peel analytics overcounted clicks and owner activity (MERGED; LIVE SITE QA PENDING)
- Symptom: raw page views/sessions and some `view_item` events included owner verification activity; product-card clicks were treated as product views. Historical pending/test order rows had previously polluted the commercial interpretation.
- Verified source cause: `public/pop-and-peel/analytics.js` emitted `view_item` on `[data-open]` click and owner mode returned before recording any event. The Studio analytics panel counted every event row without a traffic-class filter and displayed pre-filter daily archives as if comparable.
- Database correction: applied additive schema migration to `pp_analytics_events` for `visitor_id`, `traffic_class`, `order_id`, `event_value_cents`, and idempotent `source_event_id`; added checkout-attribution fields to `shop_checkout_attempts` and supporting indexes/check constraints. Existing rows default to `unclassified`; no historical event or order was deleted or relabelled as a visitor.
- Code correction merged to main: separate `select_item` from a real `view_item` emitted only after the reader loads; track cart and checkout steps; classify owner/test/bot/visitor traffic; persist first-party anonymous visitor/session and UTM context on checkout attempts; create purchase events only from the signed Stripe webhook and deduplicate by Stripe event ID. Test-mode Stripe payments are test traffic.
- Studio analytics panel merged to main counts only `visitor` events for buyer funnel metrics, displays internal/test/bot/unclassified counts separately, separates paid customer purchases from internal/test/bot/unclassified paid orders, and labels the prior daily archive as unclassified legacy history.
- Privacy: no IP, email or raw user-agent is added to analytics. Existing DNT/GPC opt-outs remain respected. Bot detection is heuristic; unknown automation may still pass.
- Verification completed: all seven required PR QA workflows passed (commerce, protected games/delivery, route safety, sticker listing, sticker splitter, automatic gifts and verified purchase notice). Merged to main as `4a7a35c1ca2ced1435e8c7b89346e545960b5c85`. Supabase Edge Functions are active at analytics v3 and commerce v115. A read-only SQL EXPLAIN confirms Postgres resolves `ON CONFLICT(source_event_id)` through the full unique index. The last 30 days currently contain 154 historical events, all `unclassified`; none was relabelled as a visitor.
- Live rollout blocker: the deployed `analytics.js` file contains the new visitor/internal/test/bot logic, but a fresh read of the live storefront HTML still shows the previous release and lacks the new `pp-product-view` and `analytics_context` hooks; the Studio HTML is also still the previous release. The new tracker is therefore not yet wired into the live storefront or Studio panel.
- Remaining verification after GitHub Pages publishes the merged main branch: live iPhone Safari event flow, owner/test/bot classification from real browser requests, checkout-attribution persistence on a new attempt, and a Stripe test webhook producing exactly one test-class purchase event. Do not claim the full funnel is active until those checks pass.

## 2026-12-02 — Commercial sticker forms asked for local PNG despite private Drive originals (FIXED)
- Root cause: the Studio recognized private Storage and Content Lab originals but not `drive_file_url`. Direct anonymous Google Drive downloads are not reliable because some source files require the owner's Google sign-in.
- Fix: the individual and batch forms recognize Drive links. A private Make webhook calls the existing authenticated Drive-to-Supabase subscenario, copies the source PNG to `pop-peel-originals`, and returns the exact private storage key. The Edge Function retrieves the webhook URL from Supabase Vault through a service-role-only RPC, validates the expected bucket/path and PNG, then updates `stickers.storage_path` so later drafts reuse the private original.
- Verified: a true Drive-only sticker was imported through the connected Google Drive account and the private PNG object was confirmed in Supabase Storage; the sticker row was updated. Public-link access is not required. No commercial listing was created during the import test.
- Protections retained: admin authentication, duplicate-listing check, one draft per sticker, private original storage, `original_verified=true`, `published=false`, `sale_enabled=false`, `review_state='pending'`; no automatic QA approval, price change, checkout or customer-data mutation. If Make cannot access a Drive file, the manual PNG fallback remains available.

## 2026-12-02 — Sticker commercial form incorrectly requires local PNG when source is in Drive (FIX IN REVIEW)
- Symptom: the individual and multi-select commercial-draft forms asked for a PNG upload even when the sticker record had a `drive_file_url`. Verified root cause: the Studio only treated recovered private Storage and Content Lab PNG paths as supported sources; the Edge Function likewise selected no `drive_file_url` field and rejected every other source when no upload was attached.
- Safe correction: recognize validated Google Drive file links in both forms, make manual file selection optional, and extend the authenticated Edge Function to retrieve only the Drive file ID from the sticker record, follow HTTPS redirects only to Google Drive / Google user-content hosts, validate PNG signature/dimensions/50 MB limit, and copy the original bytes to private Storage before inserting the draft. No client-provided arbitrary URL is accepted.
- Preserve existing protections: admin authentication, duplicate-listing check, one draft per sticker, private original storage, `original_verified=true`, `published=false`, `sale_enabled=false`, `review_state='pending'`; no automatic QA approval, price change, checkout or customer-data mutation.
- Verification status: code changes in review; function deployment, CI, route-integrity QA, and a non-destructive test of Drive download accessibility remain pending. A Drive link that is not shared/accessibly downloadable must still use the manual PNG fallback; do not claim all Drive files are readable until tested.

## 2026-12-02 — Pop & Peel commercial sticker button text invisible (FIX CANDIDATE)
- Symptom: the `Crear ficha comercial` button in Sticker Library appeared without readable lettering. Verified source cause: `.sticker-actions button` was declared after the global `button.primary` rule and reset the background to white, while the primary button retained white text.
- Safe correction: add a more specific `.sticker-actions button.primary` rule setting the dark Studio ink background, white text and matching border. No route, authentication, catalog records, price, publication flags, storage, checkout or customer data changed.
- Verification: source-level selector assertion and `node scripts/qa-route-integrity.mjs --static` are required in CI. Production deployment and real iPhone Safari/browser visual confirmation remain pending; do not claim the live button is fixed until the Pages deployment and rendered page are checked.

## 2026-12-01 — Pop & Peel Studio manual PNG preview sizing
- Updated only the local preview cards shown after selecting individual or multiple PNG files in the private Sticker Library importer. The preview grid now uses a 150px minimum card width and 176px image area (up from 112px), allowing a clearer two-column layout on iPhone.
- Preserved `object-fit: contain`, checkerboard transparency background, original file bytes, authenticated import endpoint, collection/category selectors, ZIP importer, and the public catalog. No image is resized, recompressed, flattened, published, or otherwise changed during upload.
- No route or destination changed. Static source assertions and route QA are required; deployed browser and physical iPhone Safari verification remain pending.

## 2026-12-01 — Stale Pop & Peel SEO title expectation in shared route QA (VERIFIED)
- Symptom: `qa-route-integrity.mjs --static` failed with “Sticker storefront homepage title is not aligned with active SEO” after the Pop & Peel homepage title was intentionally broadened to “Pop & Peel Studio | Digital Games & Creative Products | The Launch Era”.
- Verified root cause: the QA assertion still expected the retired “Digital & Printable Sticker Studio” title. The same run resolved 1,980/1,980 local links; no broken route or asset was reported by the static scan.
- Safe correction: align the assertion with the current title and clarify the test label. No storefront behavior, route, checkout, payment, private access, or customer data changed.
- Additional workflow correction: the public-service-copy push filter now excludes Pop & Peel-only paths, matching its existing pull-request filter, so unrelated storefront releases do not launch that TLE-specific check.
- Verification: pending PR CI for static route integrity and public-copy checks; production deployment is not required for these QA-only changes.

## 2026-12-01 — Corrected Pop & Peel game policy scope (GENERAL GAMES)
- Follow-up correction: prior FAQ/legal wording was too focused on Wedding Guest Quest. Store FAQ and policy now apply to all interactive games listed by Pop & Peel Studio, while sticker-specific guidance remains distinct.
- Added bilingual guidance for adding a game to a device using the browser's Add to Home Screen / Install option when available. Wording describes a home-screen shortcut to the browser game, not a native app or guaranteed offline install. Requires internet and browser/device support.
- Updated FAQ structured data, terms intro, game license, installation help section, and refund description for downloadable stickers and browser-based games. No external info used and no backend/checkout/game-code changes.
- Static source content re-fetched and verified after commits. Deployment workflow and actual iOS/Android behavior are not yet confirmed.

## 2026-12-01 — Pop & Peel game missing from storefront FAQ and legal copy (COPY UPDATE)
- Verified source mismatch: storefront FAQ covered stickers only; legal catalog/delivery copy described sticker PNG files only, while the repository contains the playable Wedding Guest Quest preview and an interactive-game license section still naming the older The Sticker Quest product.
- Updated storefront FAQ and FAQPage structured data in English/Spanish; clarified three game rounds from the actual preview; updated legal terms, personal/non-transferable license, delivery and refund explanation to cover interactive browser games. Kept private access, no redistribution, support route and mandatory consumer rights language.
- No external legal research, no changes to payment, prices, cart, game code, access tokens, backend, or customer records. Code changes alone do not verify publication; run static route QA and bilingual browser checks, then confirm production deployment separately.

## 2026-12-01 — Pop & Peel Studio cannot open free game preview on iPhone (FIX IN REVIEW)
- Symptom: tapping `Jugar y probar` showed `El servidor devolvió una ruta de juego inválida` and did not open the free preview. Production function logs show iPhone Safari requests to authenticated `game-preview` returned HTTP 200 (latest observed 09:25 UTC); no matching `game-launch` request followed. This establishes the block was after the preview API response and before navigation. The actual response body/URL was not recorded, so the precise URL formatting mismatch is unconfirmed.
- Existing Studio client rejected the response unless its absolute URL exactly matched the expected origin and pathname. Candidate fix trusts only the signed ticket, validates its two-part base64url shape, and reconstructs the exact canonical launch URL on the fixed Supabase origin. This avoids depending on URL formatting while preserving server-side HMAC, admin identity, expiry, R2 inventory and game-slug verification.
- Scope: `public/pop-peel-studio/games-manager.js`, its script cache key, and the dedicated private-game regression test. No change to checkout, paid access, game files, sales state or customer data. Pending CI, deployment and real authenticated iPhone Safari click-through; do not claim fully fixed until `game-launch` returns the playable HTML and game assets load.

## 2026-11-30 — Pop & Peel Christmas games storefront (REVIEW)
- Verified production game catalog: both published products are sale-enabled at $2.99, access_ready=true, sales_locked=false, and checkout_enabled=true. Both private R2 game assets are present and verified. Make checkout bridge 7219427 and paid-order delivery scenario 7218707 are active; the mixed-checkout database function accepts p_games and validates each SKU, published/sale state, protected access mode and server-side price.
- Added the bilingual Christmas games section immediately after Freebies, a matching side-drawer link, server-priced product cards, and integration with the existing shared cart/checkout. Public storefront does not expose private game HTML or cover files. Added regression checks for the fifth product family, price gating, cart persistence and buyer-library game delivery.
- No live charges, test emails or customer-data changes. Source syntax/static QA and production deployment/browser checkout verification are still pending; do not mark live until those gates pass.

## 2026-11-30 — Pop & Peel header and unified favicon (REVIEW)
- Shop header preserves original logo, prevents flex shrink, uses existing menu drawer at widths up to 1150px, and retains language/cart controls. Shop, cards, recipient, planners, buyer library and private Studio share existing studio-favicon.svg with versioned URL. No checkout or auth changes. Static CI, Pages and browser verification pending.

## 2026-11-30 — Worker CORS configuration drift (candidate)
- Owner manually deployed CORS and observed HTTP 200 with allow-origin headers. Repository lacked CORS; synchronize worker, tests and Wrangler, with 10% logs and invocation logs disabled to avoid recording signed URLs. No payment or storage changes. Automated deployment remains disabled; CI and browser download QA pending.

## 2026-11-30 — Pop & Peel signed download integration (candidate)
- Owner confirmed successful private PNG download after secret rotation. Library previously used commerce Storage URLs. Candidate changes sticker byte retrieval only; authenticated R2 fallback preserves access if Worker CORS fails. No storage deletion or payment changes. Static/browser QA and production verification pending.

## 2026-11-30 — Missing Pop & Peel purchase notifications (candidate)
- Existing TLE proof script explicitly supports only TLE marketing routes and booking products, not Pop & Peel. Database confirmed one fulfilled non-test positive Stripe order with sticker assets in preceding seven days; test and pending orders excluded. Separate storefront-only bilingual popup and read-only category-only endpoint added; no customer identifiers or false purchases, no modification of real orders. Browser and Pages release verification pending.

## 2026-11-29 — Enable verified Card Club paid paper backgrounds (REVIEW)
- Owner authorized all existing catalog items for sale. Live extras v6, commerce v32 and gift v13 already accept and return the 20 paper IDs with zoom and pan; SQL confirms a ready staged draft for each of the 20. Editor and staging JS still quarantined those selections. Removed only the obsolete paper guard; keep server-validated checkout, private staging and exact restore. Video now draws the selected paper with saved zoom and position; all three renderer references refreshed. Added mocked browser stage/restore regression and static persistence/export checks. No live orders, charges, mail or backend writes. Extended envelope shades and separate wax IDs still need paid persistence and render integration; not activated by this PR.

## 2026-11-29 — Love collection incremental release (REVIEW)
- Recovered the fourteen verified Love designs and four exact approved preview bundles from #743 on the current production base after #748. No duplicate product IDs. Live card-prices reports all 14 ready and checkout enabled at unchanged prices; original private files remain protected. Browser QA retains original-proportion envelope checks and asserts catalog and purchase controls. Publication and browser verification pending.

## 2026-11-29 — Consolidate Card Club envelope regression and public copy (REVIEW)
- PR #737 previously passed all eight checks, but overlaps with newer public copy and gift CTA work. Integrated its exact renderer, recipient stylesheet and original-proportion mobile WebKit regression into #748 after matching their original base blob hashes. Preserve exact photographed seal proportions, quarantine blurry Sweet Coquette from new selections, assert original closed photo, no artificial shadow, readable name, no name/seal overlap, and opening. Cache references refreshed on editor, recipient and private library. Latest combined CI and Pages verification pending; no customer or payment changes.

## 2026-11-29 — Card Club gift email on test orders and softer recipient controls (REVIEW)
- Owner could open/share a paid-format test card through SMS but did not receive a gift email. Verified her card orders are marked `is_test=true`; `pop-peel-card-gift` v12 returns HTTP 409 before the Resend claim for such orders, and no delivery record exists for her email. Keep test-order send protection and real paid-order checks intact. Do not convert fixtures into real purchases or falsely report a send.
- Download library now displays the specific test-order response and truthful delivery status directly beside Send my card; gift actions use muted rose/cream, recipient controls use muted rose/cream/sage. No card artwork, personalization, SMS/link behavior, backend or payment modifications. Release and real paid card delivery remain unverified.

## 2026-11-29 — Pop & Peel public copy: warmer bilingual wording (REVIEW)
- Owner requested removal of clinical wording from planner marketing and a warmer, professional voice across the public store and Card Club. Updated planners, Mini Planner, shop, Card Club editor, recipient page, private downloads and dynamic freebie confirmation. Browser-local data and backup disclosure, payment/availability and delivery failure accuracy are preserved. No changes to product pricing, routes, email templates, legal policies, payment, storage or backend logic. Release QA and live verification pending.

## 2026-11-29 — Pop & Peel freebie form stretches on iPhone (FIX IN REVIEW)
- Owner reported the 90’s Cartoon Stickers request form filled almost the entire iPhone screen, showed an orphan Template language label, blue close/privacy controls, and an unstyled delivery message. Source inspection confirmed the global dialog `height:100%` and label display override.
- Scoped fix in `public/pop-and-peel/creative-starter-kit.js`: natural dialog height with viewport cap, explicit hidden rule, existing starter-copy styling and brand pink CTA, neutral close/privacy controls, and compact accepted-request confirmation. All dynamic catalog resources share the form. Actual email delivery contract is unchanged. No real sends/charges during UI work. Existing release CI and deployment/browser verification pending.

## 2026-11-16 — Pumpkin’s Kitchen menu appears empty in HTML preview (REVIEW FIX)
- Owner reported no food dishes in digital menu. Verified markup had `<div id="menuList"></div>` until JS created all 42; an HTML viewer disabling JavaScript rendered an empty menu even though previous JS-on Chromium tests passed. Generic PK placeholders and 73px thumbnails compounded the visual emptiness.
- Fix: render all 42 real-reference dish names/prices/details as HTML, add static anchor tabs and six photo-forward concept dishes, increase menu photo readability; JS enhances search/category/cart, with cart buttons only shown when the simulated-order controller loads. No new photos sourced from other restaurants.
- Tests: 360/390/820/1440 Chromium with JavaScript OFF and ON: 42 items, 6 photo tiles, 14 illustrated dish cards, no JS errors/overflow; JS-on sample checkout/status regression also passed 360/390/820/1024/1440. GitHub Pages deployment and physical iPhone Safari not verified yet.

## 2026-11-16 — Pumpkin’s Kitchen footer logo stretched and no simulated ordering (REVIEW BRANCH FIX)
- User screenshot: footer chef-hat wordmark appeared extremely tall and distorted on iPhone. Root cause confirmed: markup `width=900 height=300` combined with CSS `.footer-logo{width:170px}` but no `height:auto`, so image rendered 170×300 instead of a natural 3:1 ratio. Fixed by `height:auto`, explicit aspect ratio and object fit, preserving original asset.
- User expressly requested complete simulated ordering. Only standalone Pumpkin’s Kitchen digital-menu demo gained a JS-only cart, sample checkout, printed-price option chooser, quantities, receipt and on-screen status transitions. No real order/payment/email/SMS or data persistence was added, and independent-site architecture remains.
- Verified locally using in-memory Chromium DOM and screenshots at 360/390/820/1024/1440: image rendered 170×56.7 mobile; 190×63.3 desktop; all 42 dishes and 3-stage simulated pickup flow passed; no JS errors/overflow. Browser HTTP/file navigation previously blocked by administrator; GitHub Pages, Safari, repository static QA runner remain unverified.

## 2026-11-16 — Pumpkin’s Kitchen browser-navigation QA blocked (OPEN)
- During new two-route prospect demo build, Chromium navigation to local `http://127.0.0.1` and `file://` returned ERR_BLOCKED_BY_ADMINISTRATOR. This is an environment restriction, not proof the website or menu is broken.
- Used in-memory Chromium rendering (HTML with embedded image data URLs) for 375/390/768/1024/1440; detected no horizontal overflow or JS page errors and confirmed the menu’s search, tabs, and details modal. Browser navigation/Pages deploy are not independently verified.
- Draft remains on review branch only. Never claim published or test actual customer orders, emails, payments, hours or location. Re-run canonical route-integrity and device checks from repository runner before public release.

## 2026-11-16 — Sweet Lisa hero storefront overlaps hand / photo needs small left shift
- Report: tablet landscape/desktop screenshot shows the real cheesecake cutout at right, upper Tulsa skyline near the top and a second unwanted architectural drawing behind and above the hand at the bottom of hero. User requests nudging hero image left and hiding the building near the hand.
- Cause confirmed in source: duplicate building visual is the `.hero-heritage` background `assets/storefront-outline-behind-cake.svg` (distinct from the Tulsa skyline `.city-mark` SVG). Responsive `.hero-stage .hero-visual` controls photo placement.
- Safe fix: remove extra architecture DOM layer; disable `.hero-heritage` in CSS as fallback; move only the photo container 18–42px left at tablet/desktop and 12px on phone. Keep the top Tulsa skyline, official image, mesh, hero copy, CTA and other sections unchanged.
- Source QA to confirm correct selectors and no duplicated markup; Pages/browser responsive screenshot not yet evidenced.

## 2026-11-16 — Sweet Lisa’s home section feels too generated and too wordy
- Owner’s iPhone screenshot of `#sweet-moment` shows a heavily framed arched dessert image with a white border, rotation, paper caption, giant background wordmark, long chapter tagline and a very tall section. User explicitly requests editing the **actual demo** and reducing reading and AI-template appearance.
- Verified CSS source `.home-page .dessert-art img` applied arched `border-radius:230px 230px 15px 15px`, 6px cream border and rotation; duplicated copy in story, photo-grid banner, chapter numerals and caption tags produce an overdesigned UI.
- Revision: retain exact dessert photo and original cafe assets, remove image's frame/border/rotation, give it straightforward rectangular styling and smaller mobile footprint; cut redundant paragraphs and marketing banners; straighten category cards. Preserve original official brand, visitor links, no-ordering intent and legally important demo disclosure.
- Menu companion update: retain all 12 dishes and on-tap description dialogs and searchable metadata; remove 12 repetitive card-level descriptions from the view-only menu and decorative arrow symbols. Shorten non-essential menu headings/notes while preserving cash-only information, concept-photo disclaimers, phone/Maps, and archived breakfast flyer access.
- QA scope: check mobile 360/390, tablet 768/820 and desktop 1024/1440 after Pages release. No Safari/browser QA claimed until witnessed; CI and site publication evidence tracked separately.

## 2026-11-16 — Oversized gray cake-slice SVGs on Sweet Lisa’s iPhone
- Owner’s screenshot shows giant block-like gray cake illustrations occupying the viewport below an awning graphic, instead of tiny decorative cake slices.
- Confirmed source-level risk: the previous `visit-cake-slice` markup used inline `<svg>` without width or height attributes, and the stylesheet URL was unversioned; if the updated CSS is cached/missing, SVGs can use large default browser dimensions. Exact iOS cache state not independently established.
- Safe corrective change: remove inline SVG drawing elements and their symbol; use empty spans with small background-image cake-slice outlines and hard width/height caps, including a phone override; cache-bust the Sweet Lisa homepage-only stylesheet; give the existing official logo watermark explicit fallback dimensions. The images, contacts, dessert content, menu and all other demos remain untouched.
- QA status: source check and CI required; published visual/mobile confirmation pending. Do not claim verified on the physical iPhone without actual browser evidence.

## 2026-11-16 — Sweet Lisa’s unwanted circle and hard transition between dessert/visit (VISUAL REVISION)
- Owner’s iPad screenshots show an unrequested outlined circle on the left of the lower `Good food is better together` section and a hard full-width boundary beneath the burgundy dessert chapter.
- Verified source: homepage `.home-page .visit-section:before` draws the circle. Design change adds rounded inset edges and a controlled overlapping boundary between dessert and visit using homepage-only CSS; removes the circle by disabling this pseudo-element, and adds quiet cake-slice vector decorations plus the existing official Sweet Lisa logo watermark.
- Existing menu route, photo assets, logo files, contact links and nontransactional demo behavior remain unchanged. Source-level/CI checks and responsive rendering need to be recorded before considering publication verified; physical Safari QA is not yet evidenced.

## 2026-11-15 — Delicious Tacos floating CTA obscured menu on iPhone; header CTA square
- Symptom from owner screenshot: square black `TRY THE DEMO` in sticky header and persistent red bottom `TRY THE SAMPLE ORDER` overlay obscuring taco menu and add controls, even after initial `.btn` rounding release.
- Verified cause: `.top-cta` lacked corner radius; `.mobile-cta` was a fixed-position overlay, and related customer preview also had a fixed call bar.
- Fix: `border-radius:9999px` on `.top-cta`, round the add/quantity actions; remove mobile CTA markup/style, associated footer extra padding; remove customer preview's fixed bar without touching ordinary Call/Maps CTAs.
- Evidence: GitHub Pages run 43751903386 success; uncached live HTML for both routes HTTP 200, `.top-cta` CSS contains `9999px` and main add buttons `50%`, no `.mobile-cta`/`.mobile-bar` markup. IPhone Safari hands-on QA is not yet evidenced.

## 2026-11-15 — Delicious Tacos square-CTA styling correction
- Owner requested fully rounded (pill-shaped) calls to action instead of square corners in the Delicious Tacos demo.
- Verified CSS in `public/demos/delicious-tacos/index.html` lacked `border-radius` for `.btn`, and linked `customer-preview.html` omitted rounding for `.contact-link`, `.solid`, `.outline`; full-width mobile bars were rectangular.
- Updated only relevant button styling to `border-radius:9999px` and inset mobile sticky CTAs from screen edges, preserving iPhone safe-area spacing; made cart icon circular. Interactive demo content and links unchanged.
- After write, re-fetched both files from main and verified targeted CSS rules. GitHub Pages deployment and Safari/real browser checks remain separate release evidence; do not treat source-level checks as published verification.

## 2026-11-15 — Delicious Tacos visual-quality rejection and redesign (NOT LIVE)
- User found the original illustrated Delicious Tacos draft generic and AI-looking even though it passed technical QA. Verified root cause in screenshot review: repetitive synthetic taco SVGs, six identical photo cards and decorative stamp/tape elements.
- Mitigation on existing draft PR #614: real licensed photography as explicitly labeled temporary stand-ins, full-bleed editorial hero, list-first menu, fewer unnecessary decorations; removed all eight rejected SVG assets from branch. Not the restaurant's official media, not customer-approved, not published.
- Visual QA revealed 375px horizontal overflow from a grid child's intrinsic menu width, then from a min-height/aspect-ratio conflict on the photo block. Both corrected. Run 43720032641 passed Chromium 375/390/820/1440, image loading, filters, EN/ES, mobile navigation and zero page errors. Screenshot artifact 14163554849 inspected at 375 and 1440.
- Remaining gates: owner approval of visual direction, real photos, logo, verified address/hours/menu, original media storage, iPhone/Safari, public Pages verification, private Studio update. Studio stage stays Qualified. No emails sent or demo URL falsely claimed as live.

## 2026-11-15 — Delicious Tacos pre-release data-conflict risk (NO CUSTOMER INCIDENT)
- Source mismatch found before draft publication: state DBPR 1950 S Federal Hwy; Boynton Beach CRA 1954 Federal Hwy; Restaurantji 1950 N Federal Hwy. Public phone (561) 781-6080 appears in CRA and local listings. This is a verified source disagreement; do not infer that each listing's full menu, hours, or address is accurate.
- Containment: independent concept `/demos/delicious-tacos/` exists ONLY in PR #614; noindex, clear non-official disclaimers, no verified prices/hours, no transactional forms, no live contact automation, no borrowed client photos; maps link is name search and address is explicitly "state listing" with call-first warning.
- Test protections: static + Chromium design checks `scripts/qa-delicious-tacos-concept.mjs`; approval gates for logo/photos/menu/location, Github Pages and real iPhone/Safari still pending. No customer has received the draft from this workflow; stage in Studio remains Qualified. No release success claimed.

## 2026-11-13 — Knockout Deli menu price drift in digital-menu source (proposed repair)
- Evidence: owner's official printed menu photo supplied November 13 shows The Jab $18, The Knockout $20, Egg McDeli $10, Cheesesteak/Chopped Cheese $15, and Loaded Fries $10. Canonical existing source had The Jab $25, The Knockout $27, Egg McDeli $12 and omitted Loaded Fries. This was a verified source discrepancy, not a Square or DoorDash incident.
- Safe scope: correct only Knockout's source menu-catalog pricing/names and feed both public concept menu and isolated Admin Panel preview from this one catalog. Preserve product IDs and the ordering logic. Do not infer missing merchant fees, live billing or backend privileges. Avoid duplicate product photography because the menu builder enforces uniqueness.
- Test gates: source uniqueness, original photo prices, new Admin Panel no-send behavior, isolated public builder, responsive browser interaction, main route integrity, GitHub Pages. These are REQUIRED before considering the change released.
- Status: branch `feature/knockout-admin-panel-menu-20261113`; code prepared, public publishing not claimed until successful CI and Pages deploy.

## 2026-11-13 — Knockout pickup form Back to Bag invisible on iPhone
- Screenshot evidence: on mobile, the outlined `BACK TO BAG` action under the Square payment preview has almost-white text on the ivory form, while the red review button remains readable. The intended action is to go back to the existing bag with its items intact.
- Verified style gap: `menu-only.css` styles checkout action dimensions but does not force text contrast; the original outlined action inherits a pale color on an ivory surface. No action routing change is needed.
- Narrow fix: `menu-redesign.css` forces a dark `#211d1b` text and iOS `-webkit-text-fill-color` on the **first** pickup checkout action, clean ivory background, dark border, full opacity and focus treatment; leaves the second red review action and customer values untouched.
- Asset cache version bumped to `20261113-back-to-bag-contrast-v8`. Static QA verifies CSS and browser QA at 390px verifies computed color/background/size, clicks Back to Bag and verifies the items survive before returning to review.
- GitHub Pages completion and physical Safari iPhone check remain mandatory before claiming actual on-device visual repair.

## 2026-11-13 — Knockout digital menu iPad CTA alignment and rounded white/dark card transitions
- User screenshots at tablet landscape show pickup + DoorDash CTA group left-weighted beneath the hero, square-ish red/black order controls, menu items, and a hard straight edge into the black "OPEN. CHOOSE. PICK UP." panel. Requested truly round primary menu CTA/buttons and dark section overlapping ivory card; also on phone.
- Verified root cause: in source `menu-redesign.css`, `.order-routing-note.km-order-choices` was capped at 650px and aligned left, `.km-order-choice` had a 12px radius, `.km-header-back` 9px and header bag 10px, menu-card radius 21/18px; `.window-order-section` had no scoped upper-radius overlap.
- Narrow correction (menu route only): 840px centered ordering CTA group on tablet (601–1050px), category pills safe-centered and scrollable; larger corner radii 24px order choices, 25px menu cards, 18px dialogs/search, 17px header controls, phone choices 18px and cards 20px. Menu sheet more prominently rounded, and `.window-order-section` layers 30px above ivory card with 36px top corners (22px/29px on phone). Preserve all existing text, images, pricing, filter functionality, cart, DoorDash link, demo-only Square preview and no-send behavior.
- CSS cache version bumped to `20261113-rounded-ipad-cta-v6`. Static and Playwright guards updated for layout, rounded corners, button centering and overlapping section. No assertion of actual Safari device success without physical evidence; require passing GitHub Actions / Pages.

## 2026-11-13 — Knockout tablet menu: baked-in poster letters behind live title
- User supplied landscape-tablet screenshot showing food and stray letters from the cropped original poster behind real "NEW YORK DELI. ON WHEELS." text; said phone poster looks excellent and must stay unchanged.
- Root cause verified in source: tablet/desktop `.km-banner` background used `knockout-menu-food-collage-20261113.webp` (derived crop of poster with letter remnants), while a separate actual HTML `h1` painted over it. Phone separately displays the full approved poster in its `<picture>`.
- Solution: generate one new genuine food-only photo, optimize as `knockout-menu-food-only-tablet-desktop-20261113.webp` (1774×887, WebP <300 KB), use exclusively as tablet/desktop background, retain live bilingual title, keep phone picture and its styling entirely untouched. Add generator asset copying and query version bump, static asset and browser checks.
- No menu pricing, checkout, food cards, header navigation, DoorDash or client data changed. Full Pages build and real Safari QA needed before calling live device validated.

## 2026-11-13 — Knockout Deli round food cards, layered panels and iPhone catering CTA contrast
- User iPhone screenshots showed square-edged homepage food-gallery cards and "CRAVING SOMETHING?" bridge, straight boundary after truck story, and an Events & Catering button disappearing into the equally pale background. Requested same 0.94 no-overshoot press feedback in the digital menu.
- Verified source: `landing.css` had `.food-card` and `.menu-bridge` without border radius, hero `.btn-light` nearly white on the ivory mobile hero without a border. `menu-redesign.css` retained 15px menu cards and several old hover transforms that compete with instant touch pressure.
- Repair scoped to Knockout only: food cards now 21px corners (17px on phone), menu bridge 22/19px, truck photo 19px with separated event caption; food chapter rounds and overlaps previous story by 25px tablet / 20px phone. Mobile Events & Catering white CTA receives a clear dark 2px border and shadow, preserving its existing `#events` anchor. Digital menu cards round to 21/18px and pickup, DoorDash, Add to Bag, item-plus and review actions press instantly to 0.94, releasing with monotonic 330ms easing; reduced motion has no transition.
- The approved food poster, menu search, filters, bag, customization, pickup/DoorDash links, Square preview, demo-only form, and customer brand are unaffected. Static assertions and 390/768/1024/1440 Playwright style/press checks added.
- GitHub source change is not proof of published browser behavior; require Pages successful deployment, build checks and actual device/screenshot verification for closure.

## 2026-11-13 — Knockout Deli approved food poster hero and two rounded photo transitions
- User provided phone and tablet screenshots, then approved a newly generated multi-dish food poster and requested completion: slightly bigger digital-menu hero, poster imagery, rounded ivory menu sheet on tablet/phone, and rounded black "Ready for a Knockout?" section over its food photograph on tablet/phone.
- Verified code cause: menu CSS had competing 158px tablet and legacy 3:2 mobile photo rules; `.order-band` had no photo-to-text overlap.
- Narrow repair: optimize and self-host the 1672x941 poster plus a food-only crop, used in the existing `km-banner`. Phone displays full uncropped poster with duplicate text visually hidden, preserving semantic headline and translation; tablet/desktop use food crop at right with real EN/ES heading at left. On tablet/phone `.menu-section` has overlapping rounded top corners. Homepage `.order-text` overlaps `.order-image` with rounded dark corners <=1050px. Rounded pickup/DoorDash press feedback also preserved.
- Image files are Knockout-only; no changes to product names/prices, cart, pickup, DoorDash links, forms, real payments, other brands, or private Studio. Static+Chromium QA updated for 390/768/1024/1440.
- Code and assets in GitHub are not proof of live behavior; require successful page build, public deployment and real mobile/tablet inspection before claiming device visual success.

## 2026-11-13 — Knockout Deli hero phrase animation and button press polish
- User supplied a phone screenshot of the Knockout homepage and requested motion confined to the two red brand words plus rounder primary buttons that instantly press to 0.94 and return without overshoot.
- Verified source: `demo-source/knockout-deli/landing/home.html` already isolates brand words as `<em>KNOCKOUT DELI.</em>`; prior `landing.css` used 5px corners and hover translateY on CTAs, with no brand-word animation.
- Scoped change: CSS animation on `.hero h1 > em` only (4.8s, -8px peak; no layout shift), primary buttons 17px corner radius and instant `:active` scale(.94) with 330ms monotonic release easing. Reduced-motion disables animation/transitions.
- Static assertion in `scripts/qa-knockout-deli-preview.mjs`; browser test in `scripts/qa-knockout-pickup-browser.mjs` checks brand-only animation and actual button scale at 390/768/1024/1440.
- No live order, checkout, images, CTA URLs, or other client work changed. Code commits do not establish live deployment or device verification; require final Actions/Pages and device validation.

## 2026-11-13 — User asks to mark photo in homepage truck section as replaceable for every event
- Screenshot shows `01 / THE TRUCK` photo of red Knockout Deli trailer and old "THE REAL KNOCKOUT DELI TRUCK" label.
- Implement an elegant caption over that photo to communicate event-by-event photo updates in English/Spanish. Preserve old label. No backend or automatic photo swapping built/claimed; site remains a public concept demo.
- Test footer label visibility across phones and tablets, static bilingual copy, and existing menu order behaviour. Deploy only after checks.

## 2026-11-13 — Knockout homepage tablet/phone section seams after mobile hero rounding
- Evidence: user provided iPad screenshots of `NOT YOUR AVERAGE LUNCH STOP` beginning with a straight edge beneath the hero, and `BRING THE FOOD. MAKE IT AN EVENT.` beginning with a straight dark edge after the menu's ivory bridge.
- Verified root cause: `landing.css` already rounded only `.hero-content` at <=760px; the separate `.intro` (tablet) and `.events-section` (tablet/phone) had no overlapping upper corners.
- Scoped repair: `demo-source/knockout-deli/landing/landing.css` gives the tablet `.intro` a 30px ivory overlap with 32px top corners and raises hero caption clear of the seam; `.events-section` overlaps the prior food section with dark 32px corners on tablet and 26px corners on phone. Existing phone hero rounding, CTA targets, menu, catering form and desktop layout unchanged.
- Regression assertions added to `scripts/qa-knockout-pickup-browser.mjs` for 390/768/1024/1440, including overlap, color and desktop exclusion. GitHub code commits are NOT proof of a deployed visual fix; CI, Pages and live viewport verification still required.

## 2026-11-13 — Knockout homepage hard hero seam and menu BACK lost beneath ivory area
- Evidence: two user photos show ivory block starting with a hard straight border beneath hero photo on original website; menu BACK drops below the brand/logo and disappears near white content.
- Fix: mobile homepage ivory title panel 22px overlap with 26px top radius; menu ivory content sheet 22px overlap with 25px radius; rebuild menu header BACK as a standalone link anchored to dark sticky header with background and contrast independent of white page.
- Tests: enforce back placement inside header at each breakpoint, mobile round overlap on both pages, links and EN/ES, plus existing product/menu/cart tests. Publish only after green CI and live checks; avoid affecting unrelated demos.

## 2026-11-13 — Original website hero shows out-of-place industrial tanks
- User supplied tablet photos of the Knockout Deli website homepage and closeup: several huge steel tanks are visible behind dining customers, harming visual credibility.
- Replaced the homepage hero/preload asset with existing self-hosted, optimized truck-at-concert `knockout-live-music.webp` after inspecting alternatives from the user's Knockout Drive/event pack. No tanks in the selected scene. Replaced duplicate usage of live-music in event gallery with `04-customer-experience.webp`. The **digital menu hero remains unchanged**.
- Browser QA added to verify correct hero load, cover presentation and distinct events image at 390/768/1024/1440px. Only declare public update after successful CI and Pages URL verification.

## 2026-11-13 — Knockout food-first hero: remove stacked chrome
- User approved redesign direction after rejecting the overly separated mobile food image, oversized title, standalone back bar, second OUR MENU heading and excessive pre-order text.
- Scoped implementation on existing Drive image with no image generation: food remains fully visible and uncropped, compact editorial dark title beneath, clear pickup/DoorDash CTA directly after, hidden visual duplicate h2 with accessible heading preserved, homepage back link integrated into logo topbar, bilingual BACK/VOLVER, no unnecessary whitespace. iPad/desktop preserve menu card and ordering behavior.
- Static/browser QA plus successful Pages release required before claiming published; maintain 3-step selection and preview-only payments.

## 2026-11-13 — Knockout menu hero reused photo; still crowded on iPhone
- User said current menu 'todavía no se ve bien' and demanded a stronger hero image from Knockout's Drive folder, not the original website hero. Verified Drive target and visual content: `07-order-online.png`, horizontal pastrami/pickles next to red truck; unlike existing standalone site's main sandwich hero.
- Fix only menu-specific asset/CSS layout and responsive QA; optimize headline contrast and two equal route controls without changing stepwise cart, real order state, payment or other demos. Cache-bust stylesheet to avoid stale UI.
- Deployment gate: package exact Drive file locally, do not hotlink Drive; static validation and Playwright images, Pages deploy, then public asset fetch. No claim of launch before those checks.
## 2026-11-13 — DoorDash arrow and double-border search make Knockout Deli mobile menu less polished
- User-provided iPhone screenshot shows 'ORDER ON DOORDASH ↗' alongside pickup and a nested search field border. Asked for more visual controls and DoorDash button/brand mark in place of the arrow.
- Scoped update: retain side-by-side choice buttons and real DoorDash destination; add pickup SVG and DoorDash logo-shaped SVG, keep translation targeting text spans, remove ↗ in both languages, and eliminate redundant search input border. No functional cart/topper/menu flow changes.
- QA: static + responsive browser checks for icons, no arrows, single search outline, and existing menu/cart/Square demo behavior. Only publish after verified CI and Pages.

## 2026-11-13 — Knockout pickup/DoorDash fused, Stripe mentions and incorrect pay-at-truck preview
- User screenshot showed pickup and DoorDash in a combined strip, while pickup checkout said "No Stripe" and green "PAY AT THE TRUCK". Requested two real buttons and planned Square payment BEFORE order acceptance.
- Scoped frontend change: two bilingual buttons, pickup scroll to menu, DoorDash preserves official external destination; Square pre-order payment step is explanatory only, not a live payment or success status. Demo remains read-only, no order sent.
- User said "no foto": no image generation or hero replacement performed. QA guards against new Stripe mentions and tests 390/768/1024/1440 viewport interactions and no-payment demo. Confirm CI/Pages/public page before claiming release.

## 2026-11-13 — Knockout Deli menu intro blocks crowd iPad viewport
- Source screenshot: huge "New York Deli" hero, repeated Our Menu intro and disclaimer, no-PDF steps, verbose pickup/delivery instructions and second bag banner. Menu items not yet visible.
- Root cause confirmed from public menu HTML and repo: `refresh-knockout-menu.mjs` renders the banner, legacy bundle renders additional intro/step/pickup text and bag hint. Together they dominate the first viewport.
- Scoped change: compact mobile/tablet/desktop banner; hide redundant nonfunctional instruction areas while retaining accessible functions; keep one shorter pickup strip with DoorDash option and clear "demo only / no order sent" text. No data/network changes.
- Release QA: built-menu regression, responsive testing, Pages deploy and public browser confirmation; no live result claim without those checks.

## 2026-11-13 — Catering CTA unexpectedly leaves Knockout concept
- Confirmed the prospect site's `#events` button was an external Linktree anchor. User requests a dedicated form behind it.
- Scoped repair replaces anchor with a bilingual accessible catering dialog and local-only preview, explicitly disclosing no data is stored or sent. It is not an actual inquiry or reservation.
- No backend, Admin Panel, notifications, business communications, other demos or production email systems altered. QA guarded; live delivery to be confirmed through GitHub Pages and public HTML.

## 2026-11-13 — Knockout Deli location card navigates to Linktree instead of showing email list
- User screenshot shows "Follow the next stop" card with external Linktree CTA; requested an email subscription area but explicitly prohibits sending, capturing or storing emails yet.
- Verified source cause: demo-source/knockout-deli/landing/home.html find-card contains a Linktree anchor and no form.
- Scoped fix: replace only that CTA with responsive bilingual email/choice/consent mockup, JS-only simulated confirmation, explicit no-delivery/no-storage copy. No database, Make, Resend or Admin Panel changes; no live customer data affected.
- Verification gate: new assertions in scripts/qa-knockout-deli-preview.mjs; pending CI and production Pages/browser check before marking released.

## 2026-11-13 — Knockout Deli direct pickup prospect demo (no payments or live submissions)
- User revised strategy: retain DoorDash's official ordering link as separate external option. The standalone website displays a digital menu, allows customers to build a list with quantities, name, optional phone, pickup time and notes, and previews a future "send to truck / pay at truck" request.
- Current prospect demo MUST NOT send or store actual orders, collect payment, create fake receipts, expose the owner/Admin Panel or impersonate a confirmed business integration. The send-to-truck control is disabled with an explicit owner-activation message. A real order receiver and secure notification channel require owner approval and onboarding; customer waits for merchant confirmation before pickup.
- Physical truck QR currently goes to Knockout Deli's Linktree. It remains unchanged; only later, with permission, an additional website link could be added to their Linktree. DoorDash stays independent; no Stripe, no DoorDash API or POS sync.
- Added digital-menu.css for a mobile search and two-route order UI. CI validates asset inclusion, no admin, no network/persistence, disabled send CTA and external DoorDash/Linktree endpoints. No unrelated app modified.
- Product names and sample prices remain provisional and need owner confirmation before any real commerce deployment.

## 2026-11-13 — Knockout Deli hero text overlays and ticker obscure food on iPhone
- **Observed owner evidence:** iPhone screenshot from the public `/demos/knockout-deli/` preview: black navigation, large cropped pastrami photograph with oversized “THE REAL DELI DEAL.” printed across food, internal “01 / HERO / WEBSITE CONCEPT PHOTOGRAPHY” labels, bright red HOT PASTRAMI moving ticker, and a seemingly empty dark section below.
- **Verified cause in source:** the client demo HTML includes the photo-caption/hero-photo-headline/ticker overlays; existing mobile CSS positions them on top of a 380px-tall heavily cropped hero image. The black area is the beginning of the QR tutorial placed before the actual food menu.
- **Scoped repair:** remove those overlays and top concept-banner (retain not-official disclosure in the footer and robots=noindex); place food photo in its own clean hero frame and headline/buttons in ivory text space; move menu immediately after hero, with QR section after menu (QR hash and functionality preserved). Add `visual-polish.css` for mobile-first hierarchy, compact nav/stop strip, restrained button depth, careful image crop, accessible 44px actions and reduced motion.
- **Safety:** keep approved logo and all eight image assets unchanged, keep DoorDash solely external, no Admin Panel, no real order/catering submission, no invented events, no client notifications. No modifications to other demos.
- **QA:** local HTML assertions, JavaScript syntax and CSS parsing pass; Playwright's file:// navigation fails with ERR_BLOCKED_BY_ADMINISTRATOR; verify the deployed site with external rendered mobile screenshot after successful PR and Pages run. Do not mark verified before that.

## 2026-11-13 — Knockout Deli QR-order prototype / constrained local browser QA
- Customer-facing request: QR at the food truck should offer a window-order mode and premium depth/button interactions; private owner Admin Panel must NOT be accessible or sent to prospect.
- Local code delivered a customer-facing in-browser list and sample-price total that can be shown to staff in person. No ticket is sent, no real checkout or order confirmation, and QR deployment to the physical truck has not occurred.
- Static tests of HTML, JS syntax, CSS parsing, bilingual strings, privacy and static assets passed. Local Chromium navigation and even inlined set_content are blocked/timed out by environment policy; therefore no local interactive browser QA claim. GitHub workflow and remote user-facing checks must verify release before presenting as complete.
- Inspiration: Figma QR restaurant UI kit; motion.dev add-to-basket and sheet modal interaction patterns, implemented independently as lightweight CSS and JS with reduced motion.
- Implementation scoped to demo-source/knockout-deli bundle, its Pages extraction step, and QA; all other websites, existing tenant apps, backend, photos, and email deliveries remain untouched.

## 2026-11-13 — Knockout Deli preview publication (no active incident)
- Owner requested a directly viewable URL for the isolated, prospect-only Knockout Deli website previously prepared with nine assets (8 brand food/truck scenes + transparent logo) from its Drive kit.
- Source is a static client-only site with no owner Admin Panel, no checkout, no data persistence and no live catering submission. Its event/location placeholders are intentionally unannounced.
- Only additive source ZIP, preview QA script, route-map and Pages extraction changes; no changes to existing demo pages, customers, payments, Supabase or CRM.
- Static source QA was previously run locally and passed. Build deployment, live URL and browser validation must be checked after merge; never claim successful public availability solely from commi…83117 tokens truncated… with sample), 16 envelope colors and 12 seal colors total (7/5 existing deliverable; 9/7 tinted preview-only). New color previews reuse approved envelope art and preserve transparency; new selections stored in local draft and explicitly blocked from paid checkout until shared backend contract and delivery support are coordinated. No payment, private data or backend changes. Device-specific font availability varies. Browser and CI verification pending.

## 2026-11-28 — Gift email checkout locale
- Owner requires exactly one email language, chosen at checkout, independently of the card artwork/message language. Gift function v5 used `shop_order_cards.language`; deployed v6 reads `shop_checkout_attempts.delivery_locale` from the same authenticated confirmed order and uses it for subject, copy, and single CTA. Preserved card content, access checks, test-order rejection and idempotency. Deployment/readback verified; no new email or payment sent. Real checkout-to-recipient email test remains pending.


## 2026-11-28 — Extensible Card Club catalog QA
- Confirmed commerce QA failures on PRs #685, #686 and #687: exact count of ten vintage IDs and exact purchase-guard string rejected additional preview-only cards and earlier accessory checks. Main production checks were passing. Commit `45be69bd121555ad88ecd685e443806d91e39152` updates only the regression script: preserves ten approved IDs, rejects duplicate/unapproved purchasable IDs, permits unlimited unique preview-only entries, requires all five existing purchase guard terms in UI and action, and requires preview-only purchase guards when present. No runtime, prices, Stripe, Make, original files or customer data changes.
- Targeted source checks passed against main and all three branches (10/10/39/36 catalog entries); identical test fix applied to branches at `3f37ede`, `9f6e449`, `132eca6`. Main commerce CI run 46211805531 and accessory branch run 46211821979 passed. Other new CI runs, browser and paid-delivery verification remain separate; drafts and conflicting older PRs were not merged. Do not treat passing static QA as commercial readiness.
## 2026-11-29 — Card Club personal photo delivery and curtain parity
- Root cause: the editor intentionally blocked any photo/message-box change because the draft `settings` JSON is capped at 4 KB; storing a compressed phone photo inside JSON failed. Paid delivery functions also only selected audio metadata, and recipient/library pages did not load the back renderer.
- Resolution: added bounded private photo metadata and `shop_stage_card_extras_v2`; `pop-peel-card-extras` v5 strips the photo from JSON, validates a JPEG up to 360 KB, stores it in the private delivery bucket and reconstructs it only for the matching UUID pair. Commerce v26 and gift v9 read the private object and pass it to the paid renderer. All 20 editor fonts and lavender curtain are server-allowlisted.
- Verification: real JPEG stage/load returned byte-identical data URL, Baskerville and lavender values; 58/58 shared-commerce guards, printable QA, static route integrity (1961/1961) and JavaScript syntax passed. No real order/payment/email created. Production browser/device QA is required after GitHub Pages publishes the source commit.


## 2026-11-29 — Card Club pocket extraction visual regression
- Owner iPhone recording showed the card emerging in front of the envelope body. Source confirmed the opening card had z-index 5 above envelope wrapper z-index 4 and independent translation/scale.
- Scoped fix in shared renderer: actual card is temporarily nested between photographic back and front pocket, clipped at the bottom, lifted after flap opens, then transferred to the final position with geometry-based transform. Reduced-motion bypass preserved. Cache keys updated in editor and private library. No artwork, pricing, checkout, data or delivery changes.
- Branch review only; static route integrity, browser/physical Safari and deployed recipient verification pending. No real purchases or messages sent.

## 2026-11-29 — Card Club recovered catalog reconciliation (release candidate)
- Rebased the approved preview catalog assets onto the current `main` snapshot without replacing gift contact, paper backgrounds, private photo/back renderer or checkout. New designs are preview-only until their paid originals and end-to-end delivery are verified. Language filtering follows artwork language; save, cart and paid renderer remain gated for new IDs. No production payment, email or database changes. Local full-repository QA unavailable in chat; run mandatory static and browser checks before merging and verify live deployment separately.

- Follow-up: replaced horizontal gallery with responsive 2/3/4-column grid, in-bounds selection/focus, full-aspect artwork, wrapped categories and 12-at-a-time progressive browsing. Read-only database check found ten new Royal artwork rows verified and stored; five other Royal rows unverified, remaining new IDs not registered. A read-only quote for verified Royal Anniversary failed with `Invalid card customization` because `shop_quote_cards` still hardcodes the old IDs. Do not enable client purchases until server quote, shared cart, paid renderer and delivery allowlist are reconciled. Production browser QA pending.

- Integrated catalog, 25 independent wax previews and merged pocket extraction; retained commercial safeguards pending paid delivery support.


## 2026-11-29 — Card Club wax separation and larger pocket card (candidate)
- Owner iPhone recordings show remaining wax silhouette on opened ornate paper and undersized extraction. Source inspection confirmed the ivory-lace pocket asset contains a circular baked-in silhouette, atelier color handling ignores several extended tones, custom wax is cleared by the color selector, and the extraction scale is capped by available space above the envelope.
- Candidate: renderer blends the separate clean paper layer over the old seal region, preserving layer alpha and original artwork; isolated wax tint, preserved custom selection and draft tint; full-scale card layout with a height-fitted extraction, increased reveal width and room for travel. Editor cache version updated. No routes, payment, prices, delivery entitlements or original assets changed.
- JavaScript syntax passed for the changed renderer and editor inline script. Full repository static QA, browser/Safari visual inspection and Pages deployment remain pending; do not mark production fixed until verified. Paid delivery of preview-only accessories is unchanged.

## 2026-11-29 — Purchase-proof live QA blocked unrelated Card Club release (candidate)
- Run 46251487017 failed only at the live purchase-proof request: DNS ENOTFOUND for the TLE Cleaning App production host. Supabase management confirmed that project INACTIVE; Pop & Peel Studio was ACTIVE_HEALTHY. No database, payment, endpoint, or customer-data change.
- Scope live verification to purchase-proof implementation paths in the PR merge diff; retain all static checks on documentation changes and run the full live contract for workflow_dispatch. Unexpected git-diff errors fail closed. Synthetic git regression checks passed for documentation-only and purchase-proof source changes. GitHub CI, actual production API recovery and Safari publication remain unverified.


## 2026-11-29 — Card Club duplicate message controls (candidate)
- Owner iPhone screenshot showed separate opening-message field and hardcoded font sample alongside the actual personal message. `cards/extras-preview.js` created both controls; main `#message` remains the sole editable greeting. Removed redundant controls in both languages, kept font/ink redraw, moved back settings above presentation and refreshed the script cache. Existing stored intro values retained for backward compatibility; no new intro field, checkout, pricing or delivery changes.
- Targeted source assertions confirm duplicate controls absent; full repository QA and browser/Pages verification pending. Coordinate overlapping editor PRs before merging.


## 2026-11-29 — Card Club paper library missing from private Studio (candidate)
- Main Card Club manifest contains 20 unique bilingual paper IDs; Studio had no manifest reference or paper library. Added authenticated Studio navigation and searchable individual preview gallery using the same manifest and assets, with unavailable-image fallback. No duplicate assets, database writes, checkout or pricing changes. New backgrounds remain preview-only pending verified paid delivery.
- Source verification pending integrated route/browser CI and public deployment; direct production URLs inaccessible from this review environment. Existing editor PRs remain independent.


## 2026-11-29 — Reconcile Card Club interface onto current main
- PR #710 was not deployed; #712 and #713 merged meanwhile. Main editor differs from the original #710 base only in the single-message extras cache reference. Reapplied the stable preview, format-first UI, two purchase actions, and shared bag thumbnails to current main, retaining #712 extras implementation and #713 Studio library. Updated the commerce regression to recognize the shared saveCardToBag handler and require both buttons to use it with the same readiness gate. No payment/price changes.
- Existing #711 catalog and #714 envelope branches are still separate; no claim of integrating them. Full CI/browser and production deployment remain pending.


## 2026-11-29 — Card Club Live Preview brand chrome (candidate)
- Source confirms higher-specificity editorial plum rules override the existing brand block; initial editor stage also had an inline beige loading background. Scoped the final head styles to editor/recipient chrome and renderer control buttons; replaced only the initial loading background. Renderer-selected paper, envelope, wax, artwork, curtains and checkout logic remain unchanged.
- Recipient page uses the same official pink/yellow/green, neutral and dark colors for page chrome and actions, preserving the chosen gift presentation. Source change checks verified only intended CSS and loading markup changed. No route changes (route map unchanged), payment, customer data or email actions.
- Pending mandatory static route/browser CI and actual GitHub Pages device verification. Do not mark live until verified.


## 2026-11-29 — Full preview and Sweet Coquette visual quarantine (candidate)
- Owner screenshots show excessive scrolling and a rectangular washed-out patch over pink gingham envelope. The main `envelopes/atelier/sweet-coquette.json` closed photo was visually inspected and is sharp; main renderer `cleanAtelierPaper` composites a rectangular feathered patch over the pocket and flap, consistent with the artifact. PR #714 remains open and non-mergeable; original URL is not demonstrated defective.
- Added bottom bilingual full-preview action using the existing protected recipient dialog; temporarily exclude Sweet Coquette from new selection, preserving existing draft selections and original artwork. Do not claim layered rendering repaired. Existing checkout, prices and paid delivery untouched.
- Source anchors checked; full route integrity, browser/device and live deployment not yet verified. Coordinate with the active envelope and preview PRs before merging.


## 2026-11-29 — Card Club Botanical Garden seal/name overlap (candidate)
- Owner iPhone screenshot confirms the name overlaps the botanical wax seal. Source applies up to 20% enlargement to the original atelier seal and an extra CSS drop shadow; original botanical image has seal center [0.5025,0.7215], size [0.193,0.2736]. The cropped seal itself retains some photographic shadow and paper pixels.
- Restore original atelier seal proportions, cap custom wax, remove added CSS drop shadow, use smaller name lettering and move names beside low seals into a nonintersecting horizontal region; reduce classic video seal and lower its name. Refresh shared renderer cache on editor, recipient and download pages. Preserve art, checkout and delivery logic. No route changes beyond already documented PR #736.
- Renderer JavaScript parsed successfully. Botanical name region begins 3.5% of envelope width beyond the seal edge. Visual Safari, full route QA, video parity and production publication remain unverified; coordinate overlapping renderer work in #714/#735 before merge. No original assets deleted or customer actions performed.


## 2026-11-29 — Christmas Wishes original closed envelope (candidate)
- Owner iPhone screenshot shows artificial wax shadow and rectangular green residue. Inspected `christmas-wishes.json`: closed photo is crisp, but extracted red seal retains surrounding paper and the pocket has a blurred seal footprint. External `recipient.css` independently applied an extra drop shadow and old name size.
- Default, unmodified atelier envelopes now display the decoded intact original closed photograph above the component layers; hide it on opening, restore on reset, and keep personalized wax/paper choices using separate layers. Removed extra shadow from live external stylesheet as well as offline CSS, and aligned name rules. Cache references updated across editor/receive/download. Existing original assets unchanged.
- JavaScript syntax passed. Personalized seal crops and opened paper still require asset-level cleanup and visual QA. Full route checks, Safari and production publication pending; coordinate #714/#735. No commerce or customer actions.


## 2026-11-29 — Colored sticker outlines on shop and Card Club (candidate)
- Owner requested existing hero-like outlined typography on section headlines using official brand colors. Shared CSS targets only the selected major headings, preserves black fill, uses responsive outline thickness, and has forced-color and unsupported-browser fallback. No new images or commerce changes. Source links verified; route/browser CI and live visual verification pending. Coordinate overlapping shop and editor PRs without reverting their work.

## 2026-11-29 — Recipient half-curtain and card flip (candidate)
- Owner iPhone recording shows only the left drape at rest. Right drape mirrored around its right edge, moving outside the stage. Mirror about its center, preserve a full-width covered stage, reopen and reset the same introduction on recipient close. Add explicit bilingual replay/close control with opening-state guard. Replace perspective-based flip with a cancellable edge-on transition, remove extra automatic particle burst on card touch, prevent competing CSS side animations, and preserve 5:7 face geometry. Soft digital corners are presentation-only; print and original downloads unchanged. JavaScript source and inline script parse passed; existing static route/Playwright QA and production verification still pending. No prices, payment, customer records or delivery changes.

## 2026-11-29 — Love Collection visibility (candidate)
- Main already contained the 14 protected English love previews via #750. All four preview bundles were checked. Prior locale filtering hid these in Spanish and default gallery pagination limited visibility. Dedicated Love Collection now loads both locale preview sets and displays all 19 distinct registered love designs; localized originals remain unchanged. Selection uses artwork language, retains server purchase readiness and preserves other gallery filters. Inline JS syntax passed; browser CI and published-page QA pending.

## 2026-11-29 — Editable front message (candidate)
- Owner screenshot shows empty heart artwork with no way to add a front greeting. Add normalized position, size, width, font, color, alignment, bold and italic; pointer drag and keyboard alternatives. Existing extras API currently rejects nonanimated extras and drops front settings, so frontend checks server echo before cart insertion; candidate backend stores a strictly front-only object and quote permits it only with zero audio/photo and no other extras. Shared paid reader delivers saved text. Normalization, geometry and JS parsing checks passed. Full browser, paid fixture, shared cart compatibility and deployment checks remain pending; do not merge/deploy frontend until backend is coordinated.

## 2026-11-29 — Soft envelope palette and wax fringe (candidate)
- Owner iPhone screenshot shows neon cyan when the Ivory Lace envelope is tinted Blue. Existing CSS sepia/hue rotation and saturation do not match the swatch #9db7d0. Use shared RGB/luminance tint on decoded paper layers and moderate texture contrast; remove CSS wax shadow and low-alpha shadow fringe. Recipient and video use the shared palette for supported paid colors. Unmodified atelier closed photographs remain original; baked opaque shadows are not removed from those photos. Existing checkout restrictions and assets unchanged. JS parse, sample blue RGB and fringe-alpha tests passed; physical Safari and live deployment pending.

## 2026-11-29 — Full-bleed card face and readable envelope names (candidate)
- Owner screenshots show cream letterbox bands around Love Collection artwork and a small thin name at the edge of Ivory Lace. Use native decoded image aspect ratio for both card sides, preserving original image without cropping. Remove extra face padding. Compute a safe name region below each atelier seal, or beside low seals, with a stronger italic Georgia and contrast selected from paper RGB. Original print dimensions and prices unchanged. JS parsing and geometry source checks passed; browser and deployment checks pending. Combined into #757 to avoid conflicting renderer changes.

## 2026-11-29 — Pop & Peel welcome email campaign remained paused

- Symptom: the private Studio showed the bilingual welcome campaign as prepared but paused, with one eligible subscriber outside the initial flow.
- Verified root cause: `studio_settings.pop_peel_email_campaign` still had `status=paused` and `send_enabled=false`; all ten EN/ES templates remained drafts; the existing consented subscriber had no `shop_email_jobs` row. Resend, the verified sender, legal mailing address, HMAC secret, five protected starter assets, cron and worker were healthy.
- Safe resolution: ran the paused end-to-end worker test successfully (signup, initial queue, provider acceptance, confirmation, five PNG checks, days 1/3/6/10, idempotency and unsubscribe cleanup); approved the ten templates; set the campaign and strategy to active; backfilled only the missing welcome job for the existing consented subscriber; ran the worker once.
- Verification: worker returned HTTP 200 with one sent, zero skipped and zero review; database recorded the welcome job as sent; Resend reported the welcome message delivered. The active 15-minute cron remains enabled for future due jobs. No checkout, prices, purchase delivery, customer opt-out or unrelated emails were changed.
- Follow-up correction: the five welcome messages are evergreen and contain no prices, discounts or promotional offer. Edge worker v20 therefore honors a separate explicit marketing consent even when the same email later became a buyer; purchase promotions remain separate. The existing subscriber now has day 1, 3, 6 and 10 queued from the delivered welcome timestamp. A second full e2e run passed after deployment, and the deployed source is versioned at `supabase/functions/pop-peel-email/index.ts`. No route changed, so `ROUTE_MAP.md` was not modified.



## 2026-11-29 — Card Club editor usability and local recovery (candidate)
- Owner approved a simpler mobile editing workflow. Existing editor exposed many vertically stacked controls, only front/envelope direct preview, manual draft save, and no dedicated editable message suggestions.
- Candidate adds sticky bilingual tool navigation, direct back view, full preview access, six editable message suggestions with replacement confirmation, text-only undo/redo, local recovery copy and confirmation before deleting saved drafts. Existing draft and renderer APIs reused; recovery excludes audio and delivery contacts, and never modifies paid orders or checkout. No prices, original artwork, backend or route changes.
- Inline JavaScript syntax passed on branch; browser, Safari, static route QA and production verification outstanding. Coordinate with #754/#711 and all other open editor PRs before merging. No new card route.


## 2026-11-29 — Card Club layers, two-finger rotation and full-screen workspace (candidate)
- Extends PR #760 on its existing branch. Native dialog moves the live editor into a full-screen workspace and restores it on Done/Escape; no cloned forms or changed checkout routes. Bilingual layer navigator links to front text, message, paper and photo controls. Existing two gift stickers can be reordered, moved, resized and rotated; paper/artwork/message/photo remain in their supported stacking model. Front text and photo rotation are not enabled because their paid schema does not support it.
- Renderer calculates signed two-pointer angle deltas with wraparound and reuses existing rotation property. Drafts preserve sticker positions and ordering by ID; staging reads back the saved sticker array and fails closed if values/order differ. Mock tests passed for bounds, restore, order, stage round trip and mismatch blocking; scripts/qa-pop-peel-card-layers.mjs records the isolated regression. Inline JS syntax passed. No live order, real email, database schema or price changes. Full route/CI, physical iPhone gestures, recipient/video parity and production deployment pending. Coordinate overlapping renderer/editor PRs before merging.


## 2026-11-29 — Private custom cover editor (candidate)
- Adds bilingual local image upload (JPG/PNG/WebP, 15 MB input, bounded decoded dimensions), 5:7 canvas crop with fit/fill, zoom, pan and rotation, normalized JPEG, full card preview and local draft recovery. No public catalog insertion, network upload, new route or recipient editing controls. Existing catalog remains unchanged. Restored drafts contain the flattened edited cover; the original file is not retained.
- Purchase disabled explicitly for custom covers until private cover storage and paid artwork delivery are implemented and verified. Do not remove this guard or substitute the original catalog artwork on purchase. Existing ordinary cards retain their checkout. Inline script parsing and source safety assertions passed; integrated browser/Safari and real private delivery remain pending.


## 2026-11-29 — Private custom cover storage connected (candidate website)
- Added isolated `pop-peel-card-cover` Edge Function v1 in project ulmjngflopipcradglno, source `supabase/functions/pop-peel-card-cover/index.ts`. Reuses private `pop-peel-card-delivery/photo/<ref>` with independent UUID for cover-only draft, existing photo-byte reservation and per-card/global quotas; no schema changes. Draft stays `ready=false` with separate `coverDraftOnly` and `coverReady` flags, so it cannot be used as normal checkout extras. Matching card key and cover ref required. No public URL, no client-side service credentials. Explicit save sends compressed JPEG and checks readback; preserves local copy on network failure and stores reference on success.
- Real synthetic 287-byte JPEG upload returned 200, readback returned 200 with matching storage bytes; wrong card key returned 404, malformed JPEG 400, anonymous public object route rejected (400/404 NoSuchBucket). Database confirmed object present, coverReady=true, ready=false and no linked order. One synthetic test object remains; no customer records or payments changed. Website inline syntax and source gate assertions passed. Full route/browser/Safari QA, private cover attachment to paid order and recipient/download artwork verification still pending. Website purchase guard remains active; do not merge or declare live commerce until verified. No changes to existing commerce, gift or card-extras functions.

## 2026-11-29 — Custom cover order association
- Added dedicated custom-cover SKU, mandatory same-card private artwork reference, exact JPEG verification, and private cart restoration. Candidate quote SQL validated in a rolled-back transaction for digital, print and animated formats; missing/mismatched references rejected. No order or charge created. Frontend purchase flag defaults closed until full delivery verification and release.
- Production backend deployed: card-extras v8, commerce v34, card-gift v15. Real stage/load of synthetic JPEG returned 200 with identical MD5; wrong card key rejected 400. Both paid readers passed isolated fixture tests for front-only and animated artwork, missing/wrong-key rejection and ordinary cards. Live card-prices 200 with existing prices; nonexistent gift 404. Candidate quote SQL not applied to production; no readiness flag enabled. Paid-order/browser/Safari end-to-end and linked-cover quota lifecycle remain pending. Do not enable custom checkout before those checks and required PR QA. Synthetic draft fixtures remain, no customer changes or payment.


## 2026-11-29 — Card Club original envelope only (owner request)
- Removed editor color swatches, independent wax designs, summary swatches and all associated state/events. New edits use the existing fixed Classic rose/rose pair or selected original atelier design with no tint/replacement. Legacy local draft customizations no longer restore standalone wax or tints. Existing paid records, renderer, original assets and checkout rules untouched; current atelier commercial delivery gate and prior Sweet Coquette new-selection exclusion retained pending existing QA. Source and inline JS syntax checked. Browser/route CI and production release pending; supersedes incompatible color/wax editor proposals (#685, #704, #753) without merging them.


## 2026-11-30 — Original envelopes commercial delivery (candidate)
- Owner approved all original envelopes for sale. Verified root cause: editor blocked non-classic atelier selection, extras staging discarded atelierDesign, paid readers omitted it, and video/offline envelope loading did not default to paid extras.
- Candidate restores all eight original options, removes obsolete note and editor envelope gate, stages a bounded original-envelope ID with readback verification, restores cart edits, carries the ID through both paid readers and uses it for shared rendering. No price, payment, storage policy or customer record changes. Sweet Coquette is reintroduced by owner request; prior visual defect still requires browser QA.
- Deploy all three updated Edge Functions before publishing the editor; verify each envelope ID round trip, paid recipient and video, and required static/browser CI. No live payment, email or production deployment performed. Existing preview-font and payment/auth safeguards remain.

## 2026-11-30 — Remove fixed original envelope limit (candidate)
- Owner confirmed Botanical Garden worked after PR #765 and requested automatic support for future originals. Fixed enumerations in editor, renderer and paid extras readers/writer replaced with generated catalog + bounded IDs. Writer checks the published catalog for new IDs; preserves the seven original non-classic IDs as backward-compatible fallback. Paid readers retain validated staged IDs; do not re-gate existing sales. Studio lists same shared catalog. CI fixture adds a complete new envelope and rejects an incomplete one, tests full mobile WebKit animations. No real purchase or new asset created. Pending CI, synchronized Edge deployment, live Pages verification, and private test with a real new envelope.

## 2026-11-30 — Dynamic envelope catalog release QA repair (candidate)
- PR #766 was merged despite failing several checks. Static route scanner mistook dynamically constructed thumbnail directory for a missing static asset; editor and Studio now construct actual complete URLs using validated IDs. Wax regression still expected the removed commercial delivery gate; now asserts staging selected original, dynamic discovery and absence of old purchase block. All existing asset transparency and original-envelope-only checks retained. Mobile browser and production release checks pending; do not mark future envelopes purchasable until synchronized backend and Pages verification.

## 2026-11-30 — Six owner-approved envelope recuts (candidate)
- Recovered supplied `card-club-recuts.zip` with six original envelopes and 30 production layers. Private original ZIP and converted bundles backed up in existing Drive envelopes folder. Added six unique stable IDs as WebP bundles; all Git blob hashes match converted files. Original closed image retained, native canvas proportions and closure dimensions preserved; new layers already reconstructed so avoid repeated paper cleanup. Existing designs and prices unchanged. Browser QA exercises generated catalog, opening, reveal and native reclosure; production and paid test pending. Do not claim live until Pages serves all 13 nonclassic entries and recipient validation passes.

## 2026-11-30 — Pop & Peel storefront polish and purchase notice aliases (candidate)
- Root and `/es/` are published copies of the Pop & Peel storefront, so the previous path allowlist suppressed verified notices on those entry points. Permit those exact paths only when actual storefront nodes exist; clear stale categories on request failure; support Safari via AbortController. Regression covers all 3 aliases, both languages, empty/error/test-like category responses, cart and private routes, and 3-second duration. Dedicated stylesheet softens existing borders, distinguishes primary and secondary actions, improves 44px touch targets, readable product labels and mobile filter scrolling, without changing artwork, catalog, cart, payments, prices or fulfillment. CI and production verification pending.


## 2026-11-30 — Pop & Peel purchase notice visual refinement (candidate)
- The existing verified-order toast was visually generic on iPhone. Refined only its presentation: compact ivory surface, subtle pink/yellow top accent, branded bag icon tile, POP & PEEL STUDIO eyebrow, clearer purchase message, verified indicator and larger accessible close target. Preserved the real-order-only endpoint, anonymized category payload, bilingual copy, three-second dismissal, deduplication, cooldown and cart/dialog/hidden suppression. No order, customer, payment, price, catalog or fulfillment data changed.
- Regression updated for the new DOM structure and cache versions; run targeted purchase notice QA, full static route QA and production Pages verification before marking released. Browser/iPhone Safari acceptance remains separate.


## 2026-12-01 — Replace free sticker editor with The Sticker Quest (REVIEW)
- Owner selected The Sticker Quest as the next Pop & Peel Studio free game and asked to replace the existing sticker game, not add a second entry. The prior free game was a sticker composition/editor challenge, not a complete board game.
- Implemented a new sequential board adventure at the same canonical `/play/sticker-studio-challenge/` route. It has 12 stops across three worlds, four distinct mini-puzzle types (find, match pairs, pattern completion, sticker selection), a dice roll with bonus-token reward, a 12-piece sticker collection, local progress saving, optional sound, rules and reset confirmation.
- Updated the existing private Games Manager card and cache-busted its script. Preserved the analytics entity ID `sticker-studio-challenge` and existing authenticated private Studio preview launch; no paid catalog, checkout, pricing, R2 delivery, buyer access or customer records changed.
- Source changes are on `feat/pop-peel-the-sticker-quest-20261201`. Static source assertions and browser/production QA are still required; this is not yet verified live. No customer-facing messages or emails were sent.


## 2026-12-01 — The Sticker Quest deployed to production
- Release PR #805 merged as `c7a5a0148c0aa460f32d7faca7095c961a2c1f4e`; a stale Games Manager cache assertion was corrected in #806, and the existing game page's analytics asset version was refreshed in #807.
- Pop & Peel GitHub Pages workflow run `46622566148` completed successfully. The artifact included `/play/sticker-studio-challenge/`, the private Studio and existing Pop & Peel assets. Production fetch confirms the new **The Sticker Quest** page is live at the original route; the Games Manager script is also live with the new title and link.
- The private-game QA suite passed 38/38. The follow-up Pages run `46622662814` also completed successfully, including build, route checks and deployment. Source-level game syntax/feature checks passed. Interactive click-through in a real browser and authenticated private Studio visual verification remain pending.
- The unrelated TLE-wide route-integrity workflow still flags five missing Self Love Gym photo assets. Those were not changed as part of this Pop & Peel release.


## 2026-12-01 — The Sticker Quest completion restore and match reward (FIXED AND PUBLISHED)
- Source review found `load()` accepted saved positions only through 11, although the final puzzle stores position 12 and `finishGame()` derives completion from that value. A completed sticker book therefore could not be restored after refresh.
- Updated the save validator to accept positions 0–12. Also corrected the Match puzzle reward to award the actual sticker in the final matched pair rather than always awarding the flower.
- Added regression assertions for completed-position restore and the matched-pair reward. The fix merged in PR #811 (`ffd7031a3eb9d0ddedf8d2ffafe74fc7b271928a`); private-game QA passed 39/39 and Pop & Peel commerce QA passed 66/66. GitHub Pages deployment run `46623110851` completed successfully. No route, analytics ID, paid games, checkout, R2 access, or other Pop & Peel products changed. Interactive physical iPhone click-through remains unverified.

## 2026-12-01 — Sticker Quest buttons look flat and sticker art has unwanted white backing (FIX IN REVIEW)
- Owner requested more button-like controls and removal of white backing behind the transparent sticker artwork.
- Candidate CSS-only fix is isolated to `public/play/sticker-studio-challenge/index.html`: stronger tactile primary/secondary/choice/match controls with visible active states; path tiles, revealed/matched cards and collected sticker chips no longer paint opaque white surfaces behind SVG stickers. Original inline SVGs and their intentional die-cut outlines are unchanged.
- No game logic, progress storage, navigation, analytics, checkout, paid games, Supabase or customer data changed. Pending static QA, browser layout/interaction checks and real iPhone Safari verification. Do not merge or call published until verified.


## 2026-12-01 — Sticker Quest artwork still plain and board background unattractive (CANDIDATE)
- Owner feedback after the tactile-button/transparent-chip release: stickers still looked too plain and the newly layered board background did not look good.
- Candidate visual-only revision in `public/play/sticker-studio-challenge/index.html`: replace the 14 simple inline SVGs with more detailed original vector sticker art (shaded fills, folds/veins/sprinkles, facial details where appropriate, highlights and retained white die-cut edge), and remove radial gradients, blurred color blobs and dotted board texture. Board uses a single warm neutral surface so transparent stickers read cleanly. Controls and existing game logic remain intact.
- No verified root cause beyond visual feedback. No changes to routes, analytics IDs, progress keys, rewards, commerce, checkout, Supabase or customer data. Static source checks and responsive browser/iPhone visual checks remain pending; do not mark resolved or published before verification.

## 2026-12-01 — Wedding Guest Quest word puzzle could not recover after Clear (FIXED)
- Symptom: in the playable preview at `/play/wedding-guest-quest-preview/`, tapping Clear emptied the `placed` array. The renderer still created the correct number of answer slots from the current word, but the next letter tap used `findIndex` on the empty array and returned -1, so letters could no longer be placed until the game was restarted.
- Root cause verified in source: the Clear handler assigned `placed=[]` instead of recreating an empty slot array sized to the active word. This was independent of the earlier first-word/next-word initialization issue.
- Resolution: Clear now resets `placed` to `Array(wordData[wordIndex].answer.length).fill(null)`, preserving the active word length. Existing score, round order, stickers, feedback, and game route remain unchanged.
- Regression coverage: `scripts/qa-private-christmas-games.mjs` now checks initial slot sizing, Clear recovery, next-word slot sizing, and replay initialization. GitHub Pages run `46641182710` built and deployed successfully from commit `6999133988719cdb0df59d7914ac6201cefa1421`; the private-game suite passed 49/49, including all four Wedding Guest Quest regressions. Physical iPhone Safari click-through remains a separate verification step.
- No checkout, price, catalog, payment, customer data, R2 access or paid-delivery settings changed.


## 2026-12-01 — Pop & Peel Studio sticker library: individual PNG upload (FIX IN REVIEW)
- Symptom: the private Studio sticker library exposed only ZIP import, preventing the owner from selecting individual PNGs or multiple PNGs from an iPhone.
- Verified source: `public/pop-peel-studio/index.html` contains the existing ZIP importer and uses the authenticated `pop-peel-sticker-import` function, which accepts one PNG per request, stores original bytes in private `pop-peel-originals`, and enforces PNG signature, dimensions, size, admin identity and duplicate checks.
- Candidate fix: add a separate multi-select PNG picker, local transparency-checkerboard previews, filename/size labels, and sequential authenticated calls to the existing importer. Preserve the existing ZIP importer and do not transform, resize, recompress or flatten PNGs. Imported assets remain private and pending review; this does not publish products or enable sales.
- Scope: only `public/pop-peel-studio/index.html`; no changes to checkout, public catalog, pricing, storage policy, customer data or backend function. Pending syntax/static route QA, CI, deployment and real iPhone Safari verification. Do not claim production fixed until these gates pass.


## 2026-12-02 — Card Club gift sticker manager permission denied (DATABASE FIX)
- Symptom: Pop & Peel Studio → Card Club · Stickers de regalo failed to open with `permission denied for table shop_card_bonus_catalog`.
- Verified root cause: `shop_card_bonus_catalog` had RLS enabled but no SELECT policy and no SELECT grant for the authenticated Studio session. The catalog still contained exactly 10 configured gift sticker IDs. The existing save RPC validates Studio admin membership and all 10 sticker eligibility conditions before replacing the selection.
- Safe production correction in Pop & Peel Supabase: grant SELECT only to `authenticated`; add a SELECT RLS policy requiring membership in `studio_admins`; leave anonymous/public table access denied. Restrict the save RPC EXECUTE privilege to `authenticated` (revoke PUBLIC/anon); its internal `auth.uid()` + Studio-admin check remains in place.
- Verification: RLS remains enabled; authenticated SELECT privilege = true; anon SELECT = false; authenticated RPC execute = true; anon RPC execute = false; configured gift sticker count remains 10. No catalog rows, gift selections, checkout, prices, customer orders or buyer claims changed.
- Route remains `/pop-peel-studio/` → Card Club · Stickers de regalo. Database permissions are verified; authenticated browser/iPhone click-through after refresh remains pending and must be confirmed before calling the UI fully verified.


## 2026-12-02 — Missing commercial listing action for good Sticker Library designs
- Symptom: active stickers in the private Studio tab `Sin ficha comercial` had no action to create a storefront product record.
- Production database read-only audit found 245 active library stickers without a linked `shop_catalog` row (94 Content Lab raw PNG/SVG references, 26 private original PNGs, remainder including Drive-linked sources). These records were not automatically public or sale-enabled.
- Added a Studio action to create a private commercial draft and a new authenticated Edge Function. The endpoint verifies the current user and Studio admin membership, validates the sticker/category/PNG, copies supported remote PNGs into private storage (or accepts a PNG upload for unsupported sources), and inserts a catalog row with publication and sale disabled and quality review pending. It never auto-publishes. Existing private PNGs are reused. No bulk records, prices, orders, gift selections or buyer data were changed.
- Backend deployment confirmed ACTIVE (version 1); GitHub source/UI are on feature branch `feature/pop-peel-commercial-sticker-sheets-20261202`. Browser/iPhone, Cloudflare Pages preview and end-to-end listing/quality checks are pending. Do not claim the Studio UI is live until the branch is merged and production click-through succeeds.


## 2026-12-02 — Commercial sticker listing PR preview URL mismatch (NOT A STUDIO PREVIEW)
- The Cloudflare Pages bot reported a successful deployment and emitted `feature-pop-peel-commercial.the-launch-era-new-website.pages.dev`, but live read-only checks showed that `/pop-peel-studio/`, `/pop-peel-studio/index.html`, and `/pop-and-peel/` all return HTTP 404. The root URL serves a separate service-host landing page, not the Pop & Peel static site. Do not share this Pages URL as a Studio preview.
- The separate Cloudflare Workers & Pages integration comment for the same PR reports the `the-launch-era-new-website` Worker build as FAILED / Not deployed (build `a54a9ef9-ea5d-4121-94f1-a7bc9f466053`); detailed Cloudflare build logs require the connected Cloudflare dashboard and are not available through the current tools. The Pages bot success is not evidence that the Worker deployed.
- Actual production publication is handled by `.github/workflows/pages.yml` on `main`, which assembles the standalone `public/pop-peel-studio/` directory into the GitHub Pages artifact. It is not the Cloudflare Worker preview. Do not run that workflow from a feature branch because it deploys the production custom domain.
- Status: feature code and authenticated backend are on PR #842; Cloudflare Worker preview failed; GitHub Pages branch preview is not configured. Use the actual private Studio URL for current production access, but do not claim the new button is live until PR merge, GitHub Pages publish, and authenticated iPhone/browser click-through succeed.


## 2026-12-02 — Commercial sticker listing workflow published to production
- PR #842 merged to `main` as `a89821c4fd198dfada2e308558c301eb412aa303`.
- GitHub Pages workflow run #46872531402 completed successfully. Its build and route verification steps passed, including the private Studio route and storefront route checks.
- Production source verified at `https://thelaunchera.com/pop-peel-studio/` with a cache-busting query: the live HTML contains the `Crear ficha comercial` action and calls `pop-peel-sticker-commercialize`. The Supabase Edge Function is ACTIVE v1 with JWT verification enabled.
- Owner path: Store → Sticker Library → Sin ficha comercial → Crear ficha comercial. New rows remain unpublished, sale-disabled and pending quality review. No sticker records were bulk-converted. Authenticated owner click-through / first draft creation remains the final functional check; do not claim a real draft was created before the owner tests one.


## 2026-12-02 — Sticker Library Sin ficha comercial excludes originals already in catalog (FIXED AND PUBLISHED)
- Symptom: the private Studio tab listed library records whose original artwork was already represented in shop_catalog, because the library and catalog rows had different sticker IDs.
- Verified production DB read-only after release: 1,280 active records (239 draft, 1,041 ready); 1,035 match by sticker ID, 26 additional records match an existing catalog row by exact original storage_path, and 219 have neither an ID nor exact-path match. The 26 are excluded from the unlisted tab; the 219 remain visible for owner verification. This is exact-path reconciliation, not a pixel/hash comparison.
- Fix: PR #845 populates an all-catalog-by-original-path index and applies ID-or-path matching consistently to Sin ficha comercial, Por calificar, inventory metrics, and the Crear ficha comercial action. No catalog rows, sticker records, original files, prices, publication flags, or customer data were modified.
- Release: PR #845 merged to main as e1aa799d09e18d017fed60e960b5e7c2337bc227. Targeted Pop & Peel commercial-sticker QA, commerce QA and sticker-sheet QA runs on the PR commit all completed successfully. The Cloudflare Worker PR preview separately reported Failed/Not deployed; that is not the production host. Production uses .github/workflows/pages.yml on main.
- Verification: fresh production fetch of https://thelaunchera.com/pop-peel-studio/ confirms the deployed HTML now contains allCatalogByPath and the ID-or-original-path filter. A fresh read-only database query confirms 26 path-only matches and 219 remaining unlisted records. Authenticated visual click-through on the owner's iPhone was not available in this release check and remains the final UI acceptance step.


## 2026-12-02 — Owner needs multi-select for independent commercial sticker drafts (MERGED AND LIVE)
- Symptom: Sticker Library only exposed one `Crear ficha comercial` action per card, forcing the owner to repeat the workflow for every sticker.
- Fix: PR #846 merged to `main` as `b7f5d8125d22eaf9775c74703eb38499c72f4806`. Eligible cards in `Sin ficha comercial` now have selection checkboxes; selection persists across pagination; the owner can select the current page or clear the selection. The batch review panel gives every selected sticker its own editable title, category and PNG upload.
- Submission makes sequential authenticated calls to the existing commercialize function, creating one independent private catalog draft per sticker (never one combined pack). Successful items are not resubmitted; failed items remain selected for correction/retry. The original single-item action remains available.
- Safety: each new row remains unpublished, sale-disabled and pending quality review. No price, checkout, customer/order data, original artwork or existing catalog rows are changed by the feature itself.
- Verification: all five PR workflows completed successfully (Pop & Peel commerce QA, commercial sticker listing QA, sticker-sheet splitter QA, verified purchase notice QA, and TLE route/demo safety guard). GitHub main source and a fresh production fetch of `https://thelaunchera.com/pop-peel-studio/?release=bulk-check` both contain `openBulkCommercialSheet`, `Seleccionar esta página` and the independent batch-create action. This confirms the feature source is published on the private Studio route.
- Remaining acceptance: authenticated visual click-through on the owner's iPhone and a real owner-selected batch have not been performed in this check. No catalog drafts were created during deployment verification.


## 2026-12-02 — Studio save refresh jumps back to the top (MERGED; LIVE DEPLOYMENT CHECK PENDING)
- Symptom: After saving a record in the private Pop & Peel Studio, the user is returned to the top/start of the current section. The same behavior affected other Studio areas whose save/archive/update callbacks call the shared `load()` refresh.
- Verified source cause: the shared `load()` immediately replaced the entire `#view` with a temporary loading paragraph, collapsing the page while the save handler awaited refresh; it then rebuilt the view without restoring the prior scroll position. The generic editor save and several business-tools save/archive callbacks use this shared loader.
- Fix: PR #848 merged to `main` as `c4eb8fdfeb49e09a4e774b5f710c5cf5bb9c4fa1`. Keep the current view mounted during refresh; after rendering, restore the prior window, main-content and sidebar scroll positions on the same tab. All save flows using the shared loader inherit the fix; no route, permissions, database schema, customer data or save semantics changed.
- Scope checked: generic editor saves, Sticker Library and other shared-load refreshes, business tools (promotions/finance/recovery), quality section's in-place redraw, and games manager. Game launch `window.location.assign` calls are deliberate navigation to play a game, not save refreshes; they remain unchanged.
- Verification: all five PR workflows passed, including mandatory `node scripts/qa-route-integrity.mjs --static`, commercial sticker QA, commerce QA, sticker-sheet QA and route/demo safety guard. Main branch source confirms the wrapper and scroll restoration are present. A fresh production HTML scrape did not expose the updated script section, so GitHub Pages publication is not yet independently confirmed here.
- Remaining acceptance: confirm Pages deployment and perform authenticated iPhone Safari save checks in representative Studio sections. Do not claim fully resolved until those pass.

## 2026-12-02 — Free apps had pricing-level auth flags but no user login or follow-up consent (BACKEND ACTIVE; FRONTENDS IN REVIEW)
- Verified gap: `slg_product_settings` already marked `better-eating` and `self-love-gym-free` as free, published and `access_requires_auth=true`, but the actual Better Eating and workout frontends used localStorage only and did not create Supabase Auth sessions. The email preference/event tables existed but had no delivery worker or user-facing consent flow.
- Added shared magic-link auth UI for both free apps. Email entry sends a secure sign-in link; an optional unchecked-by-default checkbox records explicit marketing/follow-up consent. The app can be used without opting into marketing. Account panel lets the user change preferences and sign out. Workout history and meal plans remain local-only; no cloud sync is claimed.
- Added `slg-app-email` v2 (JWT required, checks confirmed email and published free app), `slg-app-email-worker` v1 (Vault token required), and `slg-app-email-unsubscribe` v1 (per-app random unsubscribe token). Migration adds consent audit fields, event recipient/locale/attempt/lease fields, private queue claim and worker-token RPCs, and a two-minute cron job. Preferences are readable only by their owner; queue is service-role only.
- Active Make scenario 7278191 `Self Love Gym — Free App Welcome & Follow-ups` uses the existing healthy Resend connection. It sends HTML + text messages with idempotency and a List-Unsubscribe header. Queue creates one immediate transactional welcome per user/app, then Day 2 and Day 7 follow-ups only for users who separately opt in. Repeat login does not create another welcome; unsubscribe cancels queued follow-ups.
- Backend migration and three functions are active. No auth user, test client, email recipient, queue event or real email was created. Make's webhook schema was learned with a reserved `.invalid` QA address while the scenario was inactive; no email action ran during learning.
- Pending end-to-end release verification: Supabase Auth redirect allowlist and real magic-link callbacks, authenticated preferences, safe QA email delivery, unsubscribe, route-integrity test, Cloudflare Pages build, and iPhone Safari/desktop browser review. Frontend changes remain in review PRs; do not claim production access gates are live until deployed.


## 2026-12-02 — Card Club public design count corrected (COPY ONLY; PR QA PENDING)
- Verified source and production data: the Card Club page includes 10 original designs plus 50 approved bilingual preview-catalog entries. The private readiness RPC returns all 50 new entries as ready; the vintage asset gate is true and card checkout is enabled. The gallery's 12-item initial batch is pagination, not the total design count.
- Fix: update the bilingual collection label from 12 designs to 50+ designs. Keep the 12-item pagination, catalog allowlist, artwork, prices, checkout, paid delivery, routes and buyer entitlements unchanged.
- No catalog rows, original artwork, order, customer record, price, payment or email was created or changed. Static route and Card Club workflow CI plus production Pages confirmation are pending this branch's PR; do not call the copy live until the deployed page is verified.

## 2026-12-02 — Self Love Gym free-app Resend recipient guard (MAKE FIX; VERIFIED CONFIG)
- Symptom: a malformed webhook sample reached the Free App Welcome & Follow-ups Resend module with a null recipient, producing Resend HTTP 422.
- Verified cause: the active Make scenario 7278191 had no filter between its custom webhook and Resend send-email module. The rejected request contained a null `to` value.
- Fix: add a pre-send filter requiring a valid email pattern in `customer_email` and a present `email_html`. Valid production deliveries continue through the same healthy Resend connection; malformed payloads are stopped before provider submission.
- Verification: Make saved the filter successfully and a fresh scenario read confirms both conditions. No test or customer email was sent by this correction. Monitor the next genuine delivery; no claim of a new end-to-end send is made here.


## 2026-12-02 — Pop & Peel R2 sync appeared unresponsive in Studio (FIX IN REVIEW)
- Symptom: owner starts `Integraciones → Cloudflare R2 → Sincronizar / reintentar stickers pendientes`, waits without seeing progress or a final response.
- Verified source cause: the UI awaited up to 80 sequential worker batches for each of two buckets but only updated the status after the entire loop. In parallel, the initial `pop-peel-r2-check` status request could resolve late and overwrite the active/final sync message.
- Correction in review: update the visible status after every batch, show current bucket/batch and cumulative verified/error/request counts, yield to the browser between batches, guard duplicate clicks, and prevent the initial status poll from replacing active/completed sync feedback. Preserve partial counts and error details when a batch fails.
- Safety: retain the existing worker, batch size/limits, authentication and retry semantics. No Supabase original/preview object, catalog row, price, publication/sale flag, order or customer record is changed by this frontend patch.
- Verification pending: PR CI, `node scripts/qa-route-integrity.mjs --static`, deployed GitHub Pages source and authenticated iPhone Safari run. No claim of a production fix until those pass.


## 2026-12-03 — Pop & Peel chunk-based sticker R2 reconciliation (AUDIT UI IN REVIEW; PHYSICAL CHECK OWNER-RUN)
- Scope: owner-only Studio route `/pop-peel-studio/` → Integraciones → Cloudflare R2. No public route, product price, sale state, original file, checkout or customer record changed.
- Verified database facts: 89 active `shop_catalog` rows have `preview_path IS NULL` and non-null `preview_chunk`; all 89 have unique `sticker_id` and `public_id`. All 89 original paths match verified `pop-peel-originals` ledger rows. Exactly 55 of 89 have a verified `pop-peel-previews` ledger row at `v5/thumb/<public_id>.jpg`. Supabase Storage currently contains 83 matching `v5/thumb` cache objects; six cleaning-category stickers have no cached preview object: `powder-blue-clipboard-checklist-sticker`, `powder-blue-planner-checkmark-sticker`, `ribbon-tied-house-keys-sticker`, `smartphone-calendar-checkmark-sticker`, `sparkling-checkmark-door-hanger-sticker`, `sparkling-victory-cleaning-gloves`.
- Root cause clarification: the live `pop-peel-preview` function does not dereference the value of `preview_chunk`; it uses that field as a catalog eligibility gate, serves `pop-peel-previews/v5/thumb/<public_id>.jpg` when cached, and otherwise generates a thumbnail from the original PNG. Therefore a missing preview ledger entry is not proof that the sticker's original is missing from R2. The delivery audit row `supabase-preview-cache` with `input_source=none` describes a cached preview response, not an R2-origin response.
- Safe resolution added: new admin-authenticated Edge Function `pop-peel-r2-audit` v1 performs read-only R2 GET + SHA-256/byte-length comparison against verified ledger rows for batches of up to 12 object paths. It does not write the ledger, copy/delete objects, or modify catalog QA/publication/sale fields. The function validates the Studio user's Supabase session and `studio_admins` membership server-side.
- Studio source change on branch `fix/pop-peel-r2-physical-audit-20261203` adds an owner-only action to audit the 89 chunk-based stickers' original and expected preview keys, with progress and separate counts for physically verified, missing ledger, missing object and integrity mismatch. The button refuses to run if the live query does not return exactly 89 catalog rows. No customer-facing route changed.
- Pending: PR review/CI, static route-integrity QA, production Studio deployment and owner-authenticated iPhone Safari run. The new function is deployed, but the physical audit has NOT yet been executed from the authenticated Studio; do not claim any R2 object is physically confirmed until that run completes. The six absent Supabase preview cache objects remain to be regenerated/reviewed safely. Preserve all Supabase originals.


## 2026-12-03 — Six Pop & Peel chunk-based previews reuse verified v4 R2 assets (FUNCTION LIVE; FRONTEND CACHE-BUST IN REVIEW)
- Follow-up to the 89-row chunk-based sticker audit. The six named cleaning stickers have verified original PNG objects and verified v4 preview JPEG ledger rows. Their v4 preview objects are also present in the private Supabase preview bucket; the matching R2 keys are `previews/v4/thumb/<public_id>.jpg`.
- The six catalog rows intentionally remain chunk-based: `preview_path IS NULL`, `preview_chunk` is populated, `preview_qa='passed'`, `published=true`, `sale_enabled=true`, `original_verified=true`, and `review_state='qualified'`. The storefront calls the existing `pop-peel-preview` endpoint; `preview_path` is not required for these chunk-based rows.
- Verified source cause: the prior endpoint checked only the v5 thumbnail cache. On a v5 cache miss it regenerated from the original PNG, even when a verified v4 preview existed. That generation path can change catalog QA/publication/sale flags if its transparency validation rejects the original.
- Safe correction deployed to the existing `pop-peel-preview` Edge Function as v33: after a v5 cache miss, it checks for the exact verified v4 preview ledger key and serves those bytes directly from R2. If a verified v4 ledger row exists but its R2 read fails, the function returns 503 instead of falling through to generation. No original PNG is rewritten, no v5 cache is created, and no catalog row is patched by this fallback.
- Verification: all six `?check=1` requests returned `ready=true` with source `cloudflare-r2-legacy-preview`; all six normal preview requests returned `image/jpeg`. A post-check database read confirmed all six catalog rows retained their prior QA, publication, sale and review values. The six v5 cache objects remain absent; the v4 previews are served without creating replacement objects.
- Frontend cache-busting: all three storefront preview URL references in `public/pop-and-peel/index.html` are updated from `v=4` to `v=5`. No public route, price, checkout, order, customer record, original or catalog state changed.
- Pending release evidence: PR CI, GitHub Pages deployment, and rendered storefront/iPhone Safari confirmation. Do not claim the public storefront cache-bust is live until those pass. The separate buyer-email original-artwork delivery path is unchanged.


## 2026-12-03 — Pop & Peel Bonus Vault email recovery and purchase receipt correction (BACKEND ACTIVE; UI IN REVIEW)
- Owner requirement: a buyer can enter the email used at checkout and receive the Bonus Vault gift by email; the post-purchase email must visibly demonstrate the actual purchase rather than only provide a contact link.
- Verified cause: the existing purchase email diagnostic sent only a plain system test, and the active storefront checkout bridge sent a basic receipt without a Bonus Vault block. The private order library already assigned one eligible Bonus Vault resource per verified paid order and returned it to the buyer library, but there was no separate email-recovery form.
- Live checkout bridge update: Make scenario `7219427` now assigns the order's eligible Bonus Vault gift before sending the receipt, reads the purchased line items, and includes the actual item names, Stripe-confirmed paid total, order reference, private order link, gift cover and Bonus Vault access CTA. Existing live Stripe verification, idempotency, refund revocation and delivery-completion steps remain in place. Scenario remains active with zero incomplete executions. No real checkout or customer email was triggered by the configuration change.
- Private email recovery backend: production migration `pp_purchase_bonus_email_claim` plus function correction applied; table stores only keyed email/IP fingerprints and provider status, with RLS and service-role-only access. `pp_claim_purchase_bonus` finds the latest non-test paid/fulfilled order for the normalized checkout email, requires confirmed payment and non-revoked access, and reuses the order's existing idempotent bonus assignment. Limits: 3 requests per email per 24 hours, 12 per IP per hour, and a 5-minute resend cooldown. The public response is generic whether or not a purchase is found.
- Supabase Edge Function `pop-peel-bonus-claim` is ACTIVE v1 with JWT verification disabled by design; it enforces the exact storefront Origin, validates the email, uses HMAC fingerprints, sends the assigned gift only to the matching checkout email via the verified Resend sender, and records provider acceptance. A read-only negative-path RPC check returned `no_purchase` for a non-customer test address; no email or customer data was created by that check.
- Corrected private purchase-demo email sent to the owner's previously approved test address; Resend reports `delivered`. It shows a sample sticker, $0.89 sample total, sample order reference, explicit no-charge notice, Bonus Vault cover/title and access button. This was not a Stripe payment or real purchase.
- UI route `/pop-and-peel/bonus/`, Edge Function source and migrations are on branch `feature/pop-peel-bonus-email-claim-20261203`. Pending PR CI, static route-integrity QA, deployment and real iPhone Safari/desktop form test. Do not call the public page live until the branch is merged, Pages deploy succeeds and the claim email is verified with a controlled eligible test purchase.

## 2026-12-03 — Bonus Vault claim throttling covers no-match lookups
- Hardening follow-up: valid email requests with no matching paid purchase are now also recorded using HMAC-only email/IP fingerprints, so the same 3-per-email/24-hour and 12-per-IP/hour limits protect the lookup path instead of applying only after a purchase match.
- Spanish locale matching accepts both `es` and `es-419`.
- Applied to Pop & Peel production as migration `20261203095703_pp_purchase_bonus_claim_rate_limit_all_attempts`. A no-purchase negative-path RPC check returned `no_purchase` successfully; no email was sent.
- Source migration is on branch `fix/pp-bonus-claim-rate-limit-20261203`, pending review and merge.


## 2026-12-03 — Bonus Vault email claim page published; positive browser test pending
- PR #892 merged as `3e14adefe2d3975dace417563401e8f78d154af7`. GitHub Pages deployment workflow run 5222 completed successfully; the Pop & Peel commerce QA and TLE route/safety guard workflows also passed. Static `node scripts/qa-route-integrity.mjs --static` passed on the PR.
- Public route: `https://thelaunchera.com/pop-and-peel/bonus/`. It is published from the main repo and offers EN/ES copy, email input, a generic privacy-preserving confirmation and a link to the shop.
- Production Edge Function `pop-peel-bonus-claim` is ACTIVE v1. Production migrations create the private claim-attempt table, service-role-only RPCs and rate limits. PR #893 merged; migration `20261203095703_pp_purchase_bonus_claim_rate_limit_all_attempts` is applied.
- Make storefront checkout bridge `7219427` remains active and now sends a detailed receipt plus the assigned Bonus Vault gift. It also links buyers to the recovery page. Diagnostic scenario `7218888` is inactive after the private sample email test.
- Resend confirmed delivery of the private sample purchase email to the previously approved owner test address. It contains a $0.89 sample sticker, sample order reference, no-charge notice, Editorial Carousel Covers image and bonus CTA. No Stripe payment was created.
- A positive end-to-end browser submission of the new email form was not completed: the browser-automation provider refused to start because its wallet balance was negative. No form submission was made and no claim email was triggered by that attempted browser test. Manual use of the published page or a funded browser run is still needed to confirm the positive claim-email path.


## 2026-12-03 — Pop & Peel delivery trace history compacted
- Private route remains `/pop-peel-studio/` → Integraciones → Trazabilidad de archivos; no public route, checkout, catalog, customer record, delivery function or storage object changed.
- The Studio now groups repeated delivery audit entries by asset path + consumer, showing the latest outcome/source/time and byte count in a compact row. Prior individual trace IDs and timestamps remain accessible in an expandable per-file detail section; the query remains limited to the 30 most recent audit records.
- The panel refreshes on entry and every 12 hours while the Integraciones view remains open; the manual action is now labeled “Actualizar ahora”. A cache-busting version was updated for the shared Studio business-tools script.
- Source change is on branch `fix/pp-delivery-history-compact-12h-20261203`; static route QA, CI, deployment and authenticated iPhone Safari verification remain pending. Do not describe the change as live until merged and the GitHub Pages deployment plus browser check succeed.


## 2026-12-03 — Self Love Gym sign-in button remained inert before OTP step (FIX IN REVIEW)
- Symptom: owner reports the Workout app showed only the email field; tapping “Send my sign-in code” left the screen unchanged and never revealed the six-digit field.
- Verified root cause: the six-digit input was `required` while its parent code step was hidden, but it remained inside the email form. Native browser constraint validation can therefore block the form submit event before `sendLink` executes; this matches the reported no-response behavior and explains why the OTP field never appears. A second verified robustness risk was an unguarded cooldown `sessionStorage.setItem` before the handler's `try/catch`, which could also terminate the handler without visible feedback.
- Safe fix on branch `fix/slg-submit-storage-safety-20261203`: direct click binding to the email action, preserve keyboard form submission, and wrap session/local storage access so browser storage restrictions cannot abort authentication. Bump only Workout's shared auth asset reference to v7; leave Better Eating's route, backend, Make/Resend, OTP verification, rate limits, consent, account data and local workout data unchanged.
- No live email, account, billing or customer data was touched. No backend function or Make scenario was modified.
- Pending: syntax and mandatory static route QA, CI, merge/deploy, live asset confirmation, and owner-controlled iPhone Safari click + six-digit verification. Until then this is a source fix under review, not a production resolution.


## 2026-12-03 — Pop & Peel growth system: consent-based freebie enrollment and purchase event repair (IN REVIEW)
- Verified freebie gap: Canva, Notion and 90s creative requests store `marketing_consent`, but the active welcome worker previously accepted only `starter-freebie`; its copy is fitness-specific. A new bilingual, resource-neutral sequence is added for future creative-freebie opt-ins only. The latest delivery attempt must be accepted and carry explicit consent before the DB trigger creates/updates the subscriber and queues the welcome job. No historical requests are backfilled or enrolled. A false consent never creates a subscriber. Existing starter-freebie templates remain unchanged.
- Verified analytics gap: the signed Stripe webhook already attempted to insert `event_name='purchase'` and `entity_type='order'`, but the analytics table CHECK constraints rejected both values. The fix permits both, enforces one purchase event per order, changes the webhook conflict target to `order_id`, preserves `bot` traffic classification, and backfills only existing verified, non-test paid/fulfilled orders as non-visitor when attribution is missing.
- Abandoned-cart status remains disabled: `shop_recovery_config.enabled=false`, `reminders_enabled=false`, and no recovery carts/outbox items were present at audit time. The create/confirm/outbox database flow passed a rollback-only synthetic fixture. Do not enable reminders until real verification-email delivery, confirm/unsubscribe, payment suppression and reminder suppression are verified end to end.
- Resend domain tracking update returned success twice, but `get_domain` and `list_domains` still read Open Tracking=false and Click Tracking=false. Treat tracking as NOT enabled until provider readback changes.
- SEO: the Pages build retains `/` as a legacy English storefront alias and generates `/es/` as the Spanish storefront route; the canonical Pop & Peel store URL is `/pop-and-peel/`. The canonical/hreflang change preserves pending body changes in open PRs #740, #741 and #897.
- No real customer email, Stripe charge, order, subscriber record, cart recovery record, or customer data was created by the rollback-only tests. Pending: CI, production migration/function deployment, GitHub Pages deployment, Resend tracking readback, and production HTML verification.


## 2026-12-03 — Production release verification
- Supabase migration `20261203115511_pop_peel_growth_system_20261203` is recorded in the project migration history. The 10 bilingual creative-freebie templates and consent-per-attempt enrollment trigger are present. No existing creative-freebie request was backfilled; there are currently zero `creative-freebie` subscribers and zero related email jobs.
- Analytics backfill recorded one historical verified, non-test purchase as an `unclassified` purchase event. No test orders or test events were backfilled.
- `pop-peel-email` and `pop-peel-commerce` are ACTIVE after the main-branch deployment; both keep `verify_jwt=false` as before. Creative-freebie source is accepted by the welcome worker.
- The purchase event insert uses `source_event_id` as the PostgREST conflict target. The partial unique index on `order_id` independently prevents a second purchase event for the same order. This avoids trying to infer a partial index with `on_conflict=order_id`.
- The live cart-recovery config remains disabled (`enabled=false`, `reminders_enabled=false`); there are no QA carts or outbox rows.
- Resend provider readback still reports open and click tracking disabled. This remains an open item; do not describe tracking as enabled.


## 2026-12-03 — Self Love Gym standalone source reconciliation (PARTIAL; LEGACY CLEANUP BLOCKED)

- Verified standalone repository inventory: bilingual landing, Workout PWA, Better Eating, Coach Desk, demo, private Studio, photos/icons/manifests, shared free-app auth, legal/preferences routes, QA and deployment workflows are present. Legacy Workout comparison found 26 identical app/runtime files, a route/auth-specific HTML entry difference, and its README already represented in `docs/WORKOUT-APP.md`.
- Compared the 20 active production Edge Functions in Supabase project `atrkarecooxkzmpkxrdu` with the standalone repository. Stale source files were synchronized to the live production versions. The OTP auth-link function was additionally updated and deployed as v12: its email now uses Self Love Gym branding/logo and distinct Workout versus Better Eating photography/color treatment. No real emails or charges were sent.
- Make Gym scenarios 7278191, 7277339, 7277404, 7277371 and 7277368 are active with zero incomplete executions and healthy Resend connection. Mixed scenario 7258537 is inactive; it was not changed. Resend `thelaunchera.com` sending is enabled but domain status is partially verified.
- Current CI and Pages deployment succeeded for commit `646b909b9b6d40aa2a8a5584ba07a64103f14fcc`. GitHub web tool could not access the live `gym.thelaunchera.com` routes during this audit; do not claim public browser verification.
- Production reports 45 applied migrations, but only 13 matching migration source files exist in the standalone repo. The remaining 32 migration SQL sources were not found in the inspected legacy website repo either. Never reset production or invent missing migration SQL; recover from a trusted backup or create a separately reviewed baseline.
- The standalone GitHub repository metadata reports public, while its README says it should be private. Visibility was not changed because this may affect Pages hosting and needs owner decision.
- Legacy copies remain in the TLE website and `launch-Era-App-` repositories. No legacy Gym code was deleted and no legacy redirects were published. Continue only after public route, auth/OTP, Stripe/webhook, delivery and Pop & Peel isolation verification; preserve all purchase, R2, catalog, freebie and bonus workflows.


## 2026-12-03 — Legacy product URLs still used for auth and Stripe Connect callbacks (FIX PUBLISHED; PUBLIC CLICK-THROUGH PENDING)

- Verified production `slg_product_settings` had old app URLs for Workout (`https://app.thelaunchera.com/self-love-gym/`) and Better Eating (`https://thelaunchera.com/eating/`). Updated both to the independent Gym routes and read back the new values. Apps remain published/free/email-authenticated; no customer or consent records changed.
- Verified `coach-stripe-connect` had an old Coach Desk APP_URL and did not allow the new Gym origin. Updated the source and deployed function v9 with `https://gym.thelaunchera.com/apps/self-love-gym/` as the onboarding return destination and Gym origin in CORS. Legacy origins remain allowed until redirects are verified. No Stripe onboarding or charge was initiated.
- Corrected Workout canonical/Open Graph/structured metadata from the landing URL to its own `/workout/` route and added a static QA assertion.
- Focused CI for commit `29b05b14fb2dc592d47b6ceb9834c5f7e541cbe1` passed; Pages build succeeded and deployment was queued at the last check. The newer Stripe Connect commit's CI was still running at the last check.
- Public-route click-through remains pending; do not delete legacy copies or remove old CORS origins until live route and auth callback tests pass.

## 2026-12-04 — Pop & Peel / Self Love Gym email logos missing or inconsistent

- **Symptom:** `/pop-and-peel/assets/checkout-logo.png` returned 404; Self Love Gym's landing used an embedded WebP; automated email sources referenced the missing PNG, the old Pop & Peel SVG, the Gym favicon, or had no brand image.
- **Cause:** the approved originals had not been committed as repository PNG assets and downstream Resend, Supabase and Make HTML still referenced historical paths.
- **Resolution:** committed each approved original to its brand repository, changed email HTML to versioned permanent public PNG URLs, preserved template IDs/aliases/variables and automation delivery logic, and removed the embedded Gym WebP reference.
- **Protected behavior:** Pink Sticker Collection delivery/popup, prices, Stripe, consent, unsubscribe, access control and customer data were not changed.
- **Required verification:** PNG signature/content type on both public domains; GitHub Actions and Pages; published Resend template readback; Supabase Edge Function version/source readback; Make scenario configuration, connections, schedules and recent execution status.

## 2026-12-06 — Pop & Peel Studio Metricool content visibility (read-only snapshot)

- **Symptom:** Instagram calendar in Studio used Notion editorial drafts and demanded a creative asset URL for approval even when the actual image/caption already existed in Metricool.
- **Verified cause:** Studio calendar rendered only `pop_peel_instagram_calendar` and `pop_peel_content_progress`; it had no read path for Metricool's existing scheduled/published content. Make's approval scenario updates Notion only and does not create or schedule Metricool posts.
- **Resolution in progress:** Added a private `pp_metricool_post_snapshot` table scoped to `pop_and_peel`, with unique Metricool post IDs and Notion page IDs, RLS allowing authenticated Studio reads only, and a first snapshot of 12 existing Metricool posts (9 published, 3 scheduled). Studio now has a Metricool view that renders the original media URLs, captions, dates, IDs-backed links and read-only statuses.
- **Safety:** This is a read-only snapshot. It does not write to Metricool, change schedules/media/captions, publish, or copy media files. Self Love Gym / legacy TLE posts are not included.
- **Verification required:** Read back all 12 rows, run repository static route QA and the relevant workflow, then verify the deployed Studio on iPhone and desktop. Snapshot refresh is currently a controlled sync operation, not a live Metricool API connection from the browser.


## 2026-12-06 — Pop & Peel planner mascot still requested deleted Supabase Storage buckets (FUNCTION v20 DEPLOYED; LIVE ASSET QA PENDING)
- **Symptom:** Storage logs showed repeated GET /object/info requests for `pop-peel-previews/planner-mascot-v1/640/20261128-creator-coffee-and-work-girl.png` and GET requests for originals in `pop-peel-originals`. The requests returned `NoSuchBucket` / HTTP 400 and did not deliver file bytes.
- **Verified root cause:** Production Edge Function `pop-peel-planner-mascot` v19 directly checked the legacy preview bucket and then fetched the original from the legacy originals bucket. The two buckets are no longer available. R2 inventory readback confirms verified originals for the four allowlisted mascot IDs, including the most-requested 20261128 creator coffee artwork.
- **Resolution deployed:** Edge Function `pop-peel-planner-mascot` v20 now checks the verified `pop_peel_r2_objects` inventory, reads the original from the existing private Cloudflare R2 bucket `pop-peel-assets`, generates the same transparent PNG sizes (220px / 640px), and caches generated previews under `previews/planner-mascot-v2/{size}/{id}.png` in R2. It no longer calls Supabase Storage or falls back to the deleted buckets. The function remains public as before; no authentication, purchase, pricing, listing, consent, or customer data behavior changed.
- **Source control:** Added the deployed function source at `supabase/functions/pop-peel-planner-mascot/index.ts` on the isolated branch `fix/pp-planner-mascot-r2-20261206` so the live function is versioned with the website repository.
- **Verification:** Supabase confirms ACTIVE v20 and the deployed source contains no `/storage/v1/object/` references. R2 inventory confirms the allowlisted original objects are verified. The deployment succeeded. A direct HTTP/browser response check for the generated PNG is still pending; current Storage logs predate deployment, so they cannot prove the new route has been exercised yet.
- **Remaining audit:** Other failed `v4/thumb` requests in the same 24-hour sample are not included in this fix and remain to be traced. Do not count the failed 400 requests as successful downloads or as measured egress savings.


## 2026-12-07 — Card Club bonus preview audit counted source originals as delivered bytes (FUNCTION v27 DEPLOYED; CACHE-HIT BROWSER QA PENDING)
- **Symptom:** `pop_peel_asset_delivery_audit` showed the largest Card Club bonus asset, `01-fox-coffee`, as 13 requests / 12.455 MiB (about 981 KiB each), apparently competing with catalog previews for transfer.
- **Verified root cause:** Production `pop-peel-card-bonus` v26 wrote an audit row immediately after reading the verified full-resolution original from R2, before validating, resizing to a maximum 320 px, and writing the generated transparent PNG preview to R2. It labeled the original byte count as `delivered` / HTTP 200 even though the browser receives a 302 redirect to the separately generated R2 preview. Thus those historical bytes are R2 source-read/generation input, not browser-delivered bytes and not Supabase Storage egress.
- **Resolution deployed:** v27 moves the audit write after the generated R2 object has been read back and byte-for-byte verified. It records the consumer as `card-club-bonus-preview-cache-generation`, source as `cloudflare-r2-generated-preview`, input source as `cloudflare-r2`, outcome `miss`, status code 302, and the actual generated preview object's byte length. Existing cache hits still redirect directly to R2 and are not represented as per-browser delivery counts; this audit measures cache generation only.
- **Safety:** No original assets, card claims, reservations, customer data, purchase authorization, or delivery access rules were changed. No customer email or purchase was sent/created.
- **Verification:** Supabase reports `pop-peel-card-bonus` ACTIVE v27. Source readback and an isolated code diff confirm the old pre-resize audit is removed and the verified post-write audit is present. Public cache-hit redirect verification and PR CI remain pending. Historical v26 rows must not be interpreted as actual browser egress.


## 2026-12-07 — Catalog preview image bytes proxied through Supabase Edge Function (FUNCTION v43 DEPLOYED; PR QA PENDING)
- **Symptom / measured path:** `pop_peel_asset_delivery_audit` recorded 1,732 catalog preview responses / 146.356 MiB from 2026-12-03 through 2026-12-07. The function was reading the preview from R2 but returning the JPEG bytes in its own HTTP response, so the browser received image bytes through the Supabase Edge Function rather than from R2 directly.
- **Verified root cause:** Production `pop-peel-preview` v42 returned `new Response(data)` for R2 cache hits, legacy R2 preview hits, copied Supabase preview-cache hits, and newly generated previews. This made R2 the origin but still proxied the image body through Supabase. The 146.356 MiB is the audited catalog preview response volume, not proof of Supabase Storage bucket egress.
- **Resolution deployed:** v43 keeps the same public route and published/review/QA/archive checks, but uses a signed Cloudflare R2 URL and HTTP 302 for normal public preview requests. It uses HEAD to verify cached JPEG objects before signing; legacy preview objects must still appear as verified in the R2 inventory. Generated previews are cached in R2 first, then redirected. If R2 write/signing fails, the existing Supabase preview fallback remains to protect availability. The `?check=1` JSON readiness path remains unchanged in purpose; admin review remains supported.
- **Audit semantics:** Redirect rows record 0 image-body bytes and status 302 because the Edge Function did not transfer the JPEG body. They count redirect events, not actual R2 browser downloads. The R2 origin transfer must be measured separately from Cloudflare/R2 analytics if exact end-user image bytes are required.
- **Verification:** Supabase reports ACTIVE v43. Four affected 640x640 previews all passed `?check=1` with verified R2 sources. A normal `fitness-freebie-yoga` image request returned GET 302 in Supabase function logs, and the audit row records status 302 / 0 response-body bytes. GitHub Pages storefront HTML already points to this same Edge Function route, so no public URL change was required. PR CI and merge remain pending.
- **Safety:** No original files, catalog listing flags, prices, purchases, customer data, consent, or download authorization changed. No asset was deleted.


## 2026-12-07 — Pop & Peel Studio settings panel read-cache optimization (PR QA pending)
- **Observed:** In a 24-hour Supabase gateway log sample, `studio_settings` had 3,441 requests (2,740 GET) and `shop_catalog` had 2,487 requests (2,111 GET). These are request counts, not measured image egress or proof of savings.
- **Change:** Reuse the existing 60-second `studioCachedRead` for the general `studio_settings` listing in Collections / Settings panels. Keep campaign templates, operational settings and post-save validation on fresh reads. Explicitly invalidate existing per-user cached reads after a successful `saveStudioSetting` write (the existing global fetch wrapper also invalidates on all non-GET/HEAD calls).
- **Safety:** No credentials, database schema, prices, orders, delivery, customer data, or R2 assets changed. The cache remains in-memory, per authorized user, is cleared on sign-out and on writes, and has the existing 60-second expiry. Do not cache admin authorization.
- **Verification:** Static diff/CI pending; do not claim live Studio verification until a logged-in browser test confirms fresh values after saving.

## 2026-12-07 — Back control placed on storefront instead of interior pages
- Owner iPhone screenshots confirmed incorrect placement. Removed main landing control and added bilingual neutral links to cards and planners. No commerce/backend changes. CI and live click-through pending.


## 2026-12-08 — Internal Worker Neon connectivity diagnostic (QA pending)
- Existing scheduled invocation now runs a separate read-only identity query using the existing Neon binding; logs only connected/unavailable. No new route, cron, R2 operation or payment action. Existing cleanup remains unchanged.
- Runtime verification requires deployed Worker logs; unit tests use injected fixtures and do not certify live connectivity. Preview deployment remains blocked until R2 isolation is verified. Coordinate worker.mjs with PR #996 before merge.


## 2026-12-09 — Pop & Peel production commerce integration
Mounted existing commerce router and signed LIVE webhook on pop-peel-downloads, preserving /surprise/claim and /download. LIVE release gates remain unchanged; deployment and provider QA pending.


## 2026-12-09 — Pop & Peel Worker build omitted Neon tests
- **Observed:** Owner-provided Cloudflare Workers Builds log showed the configured build command still ran only `node --test test.mjs` and reported 13 passing tests; it did not invoke `neon.test.mjs`, despite the requested dashboard command update.
- **Correction:** `workers/pop-peel-downloads/test.mjs` imports `./neon.test.mjs` so the existing build command executes both test suites even if the dashboard override remains stale. The intended dashboard command remains `node --test test.mjs neon.test.mjs`.
- **Verification required:** Next Cloudflare build must show Neon test cases and zero failures. This is unit-test coverage only, not proof of live Neon connectivity. Do not change production credentials or activate checkout based on this test run alone.


## 2026-12-09 — Pop & Peel production Neon recovery and PR #1008 reconciliation
- Run 48371531451 established a mismatch between the stored GitHub URL password and the current Neon API credential; both native PostgreSQL and Neon HTTP authenticated successfully with the API credential. No password rotation was performed.
- Production run 48372725219 certified both authentication methods, catalog identity, guarded synchronization to existing pop-peel-downloads and authenticated readiness HTTP 200. Workflow uses existing PP_NEON_API_KEY and production-specific probe token. The legacy GitHub database URL was not rewritten.
- PR #1008 preserves direct-host production Neon policy, Business Surprise dependencies, private R2 authorization and purchase library compatibility; checkout activation, final integration QA and live delivery remain unverified. No new infrastructure or charges.

## 2026-12-09 — Commercial R2 namespace reconciliation
Production Neon read-only audit: 1186 eligible stickers; 963 catalog and 223 recovered-lab originals; all have verified ledger records, positive size and SHA-256. SQL and Worker previously rejected recovered-lab. Candidate allows exact recovered-lab SHA-256 PNG paths while preserving paid order, token, revocation, verified ledger and unique asset checks. No object copies, no production writes. Physical R2 checks and release flags remain pending.


## 2026-12-10 — Card Club draft requires manual preview uploads (proposed fix; QA pending)
- Owner iPhone screenshot and main source confirmed two additional required preview file inputs. The existing Worker requires four verified objects, not four manually selected files.
- Fix: derive JPEGs in the browser from the unchanged EN/ES originals, preserve aspect ratio, white background for transparency, enforce the existing 10,000–1,048,576 byte preview bounds, submit the same multipart fields, and fail closed on encoding errors. No change to Worker, Neon, pricing or previous orders.
- Local mocked-canvas helper test passed sizing, quality retry, input rejection and URL cleanup. Full route integrity, actual browser image encoding, authenticated R2/Neon draft and publish QA and production deployment remain pending. No customer data written.

## 2026-12-10 — Natalia planner audio authorization migration (candidate)
- Neon production authorization function installed from #1056; worker-only grant, unknown token denied. Existing R2 bytes pinned to #1055 readback baseline. Candidate Worker validates token, entitlement, exact key, stable ETag, MIME, length, MP3 signature and SHA-256 before streaming; no source comparison to ElevenLabs, no new copies or customer data changes. Pending CI, production endpoint verification and client playback cutover.

## 2026-12-10 — Natalia audio in purchased planners

The deployed #1057 Worker returned 204 for the official-origin preflight and 404 for an unknown purchase token. This candidate connects the four buyer planner pages to that endpoint and revokes audio Blob URLs on stop or page exit. Playback with an authorized purchase in Safari remains a release check.

## 2026-12-10 — Pop & Peel purchase follow-up scheduler migration

Supabase still schedules the legacy follow-up processor. Neon has the live delivery trigger, and both follow-up queues were empty at inspection. The existing download Worker can now claim one due Neon job atomically, validate order eligibility, and preserve the Resend idempotency key. Only a provider response with an identifier transitions a job to sent. Uncertain outcomes require review. The Worker activation flag defaults off pending scheduler cutover. Production Neon function access and mocked provider responses were verified. No email was sent.

## 2026-12-11 — Studio illustrated artwork ingestion (candidate)
- PR #1091 merged and Pages/commerce push checks passed. Direct browser connector returned an originating-browser-context error; no authorized upload took place. Added Studio navigation entry reusing the single importer, not a duplicate storage integration. Public repository contains no paid PNG binaries. Confirm physical R2 readback and matching Neon receipts before claiming import success. No changes to auth, prior purchases, Mini or Wedding.

## 2026-12-11 — Notebook photo/graphics review candidate
Owner reported photos fixed in center, shared decorations between sheets and oversized pale month tabs. Candidate PR #1131 separates graphics page identity, stores bounded local sample photos per page with drag/resize and restores same-tab state, and refines tab styling. Original private PNG collections remain access-controlled; do not release public copies. Previous Everyday QA failed during Playwright installation (packages.microsoft.com 403), before browser test execution; rerun required, no checks bypassed.

## 2026-12-12 — Mini Planner opens without emailed access; Card Club zero-order not received
- Verified source: Dec 5 commit a395ec5 removed backend request/confirm, trusted local name/email or token format; no new Neon Mini Planner requests since. Restore request, delivery receipt, single-use confirmation and validated persistent access through existing Worker/Neon/Resend. Preserve current UI and local planner progress. Rehearsal pp_worker rollback fixture passed request, duplicate limit, pending denial, receipt, one-time confirm and access validation; zero fixture rows remained.
- Card Club: production private grant active but unredeemed; no corresponding zero order or delivery job. One unrelated pending $4.99 order cannot be identified as owner's test. Paid route lacked explicit card-test guard; storefront stale quote could fall through to paid checkout. Candidate blocks that path and revalidates the code. Exact failed user interaction remains unverified; no real purchase, coupon consumption or email send initiated. Coordinate storefront change with #1129.
- CI and real deployment/owner click-through are release gates; do not claim live until verified.

## 2026-12-12 — Card Club recipient not emailed; exported video pocket extraction
- Owner's $0 test order completed; buyer delivery recorded sent with provider receipt, zero gift intents/deliveries. Existing free checkout ignored explicitly saved recipient intent; paid auto gift had legacy scheduling dependency. Corrected source to preserve consent and use existing Neon/Worker/Resend for both. Do not infer missing original recipient email or send without confirmation. No new charge or code redemption.
- Exported video began at a fixed y/size that could protrude below the envelope, enlarged before leaving the pocket. Candidate uses actual native envelope dimensions, fixed-size extraction, bottom clipping and separate expansion. Visual playback on the owner's device remains unverified.
- Rehearsal branch predates private card entitlement function; cannot certify full SQL there without reconciling its schema. Require production function dependency check and rollback fixture before publishing.

## 2026-12-12 — Missing email logo and surprise artwork
- Owner screenshot shows broken external logo in received Card Club gift email and no hero photo. Inventory found four inconsistent logo URLs; existing optimized PNG is valid (source visually inspected), but external HTTP cause not isolated by the image-fetch tool. Preserve approved artwork, package email fallback to decouple logo from storefront, allow independent owner uploads to R2, use per-template settings in Neon.
- Existing published Resend templates (five freebies, four post-purchase) retain subject, links, text and variable schemas; coordinate provider URLs only after public asset byte checks. Preserve dynamic creative covers and configured marketing photos.
- Rehearsal SQL rollback passed independent slots, reset and list with zero fixture rows. New automated checks verify image content, authorization, R2 dedup and private isolation. No real customer mail, no schedule activation, no new subscriptions. Provider readback, production release and owner Gmail rendering proof pending.

## 2026-12-12 — Marketing scheduler cutover audit
- Neon and Supabase marketing queues reconciled 18/18 (8 sent, 10 queued), two subscriber identities and consent state matched, signing secret equality verified by digest without disclosure. Legacy gift and purchase followup queues empty; no live gift intents. Three legacy crons still active. Legacy checkout status remains live and public starter signup, Studio campaign edits and older unsubscribe links still use Supabase. Mailing address is not yet configured for new processor.
- Additive gated Neon marketing claim/authorize/finish, promotion reconciliation and sticker drop preparation; no activation while legacy writers remain. Rehearsal rollback fixture passed single claim, accepted provider receipt, four followups, ambiguous outcome review, sticker drop claim and unsubscribe denial/cancellation; zero fixture rows. No real sends, no cron changes. New Worker migration tests and live dormant verification required. Owner requested one Gmail test only after completion; do not send it early.

## 2026-12-12 — Starter pack migration readiness
- PR #1156 production deployment and public email visual verification passed. Existing business mailing footer matched in three historical Resend receipts and was installed in Neon without printing or changing it.
- Five starter originals match verified Neon R2 ledger. Rehearsal starter RPCs returned all five; rollback fixture verified optional consent, single welcome job, historical confirmation and refresh, and unsubscribe retains download without resubscription; zero fixture rows. Registration remains gated pending old writers and unsubscribe compatibility. No real email sent or cron disabled.

## 2026-12-12 — Legacy one-click unsubscribe cutover
Verified signing and scheduler credential equality by digest, without printing secrets. Added server-authorized mirror with invalid credential denial, idempotent repeat and queued-job cancellation. Rehearsal rollback passed, zero fixture rows; production SQL installed dormant. Current deployed legacy function v68 differs from repository by existing visual changes; preserve deployed source when applying isolated relay. No actual subscriber opt-out or email sent. Legacy edge activation and live proof pending Worker release.

## 2026-12-13 — Owner marketing preview legacy dependency
- Existing welcome and promotion preview buttons invoked legacy Edge function. Candidate uses existing Neon admin session and Worker, fixed server-side recipient, request-scoped provider idempotency, and no queue or subscriber writes. Added regression tests; execution and live verification pending. Owner reports recipient secret configured; actual runtime value not independently verified. Template edits and other legacy actions are outside this patch; do not retire schedulers based on it.

## 2026-12-13 — Creative Starter Kit still depended on Supabase
- **Observed:** Public `creative-starter-kit.js` still called `ulmjngflopipcradglno/functions/v1/pop-peel-creative-freebie`; Studio template reads/writes and Resend image synchronization also retained direct Supabase dependencies. Three legacy crons were still active.
- **Reconciliation:** Neon Production contains the same five published resources, original Canva/Notion URLs, covers and Resend template IDs as Supabase. Existing historical requests, jobs and subscribers were preserved.
- **Candidate correction:** Added an independent Worker controller with restricted Neon claim/receipt functions, duplicate suppression, abuse limits, optional consent, existing-template delivery and administrative notification. Added owner-authenticated Neon template settings and existing Resend-template image synchronization. Public frontend changes only the endpoint URL.
- **Verification so far:** 180 Worker tests passed and static route QA resolved 1,279/1,279 links. Production Neon functions were installed with execute privilege for `pp_worker` and revoked from `PUBLIC`; a live `pp_worker` catalog read returned exactly five resources. Worker deployment, public delivery, final authorized Gmail proof and cron retirement remain release gates.
