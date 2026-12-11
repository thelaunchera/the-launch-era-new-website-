# Planner Engine 2027 — isolated candidate

Base audited: main at 68a85954390027b68ee6d0cf664406dfaec26d69.
Existing commercial entry pages: everyday, wellness, creative, money. Their shared planner-access.js currently mounts an integrity-checked private HTML original, supports optional remembered purchase links, local appearance and private Natalia audio. Owner preview uses the existing Neon Studio authorization. Buyer HTML still has a legacy fallback; delivery migration is separately owned by PRs #1069 and #1070 and the private HTML integration branches.

## Scope of this candidate
core.mjs is a browser-neutral model for the four editions only. It implements UTC calendar identities (including weeks crossing year boundaries), theme/cover/language preferences, editable text and tasks, ordered text/sticker/photo element geometry, bounded input validation and local revision increments. Cover identifiers are not completed cover artwork. The model is not an authorization boundary, server database schema, full planner renderer, or persistence implementation. No runtime references to this file have been added. No private planner originals, actual purchase tokens, customer data or R2 object keys are stored here.

## Integration contract (not deployed)
- Keep paid and Studio routes intact until verified. No mandatory customer account: use existing private order authorization and an independent server-issued instance identity. Do not derive identity from client-provided email, local profile or edition-only storage.
- Verify the order token and exact purchased edition/version server-side on every instance or asset request. Never put a token in logs, query parameters or export data. Revocation must block access; never permit cross-order/edition access.
- Use the existing pop-peel-downloads Worker and Neon Production only after coordinated rehearsal. Use narrow worker-only RPCs, fixed search_path, no public grants; retain old originals and all prior entitlements.
- Define optimistic server revision checks: stale expected revisions return conflict without overwriting either device's data; explicit reconciliation preserves both drafts. Client core revision is not proof of a committed server write.
- Keep temporary device drafts scoped by verified instance; do not reuse existing edition-only localStorage keys for multi-customer synchronization. Clear private caches on explicit forget/logout, and never cache protected assets in a public service worker.
- Resolve opaque asset IDs on server against purchase entitlements, included sticker collection, or instance-owned photo metadata. Validate MIME/size/hash before private R2 upload and keep raw keys internal. No arbitrary URL fetches.
- Existing PDF/HTML exports, audio, remembered order access and earlier deliveries remain untouched. Mini Free Planner, Wedding, Gym, prices and shared cart/checkout/Studio files are excluded.
- Next: inspect canonical Neon entitlement functions and private original source; agree on worker integration ownership with active delivery agents; implement isolated transactional instance storage, then the real Everyday rendering layer, before adapting other editions. No storefront or production activation until authorization, persistence, export, responsive browser and actual iPhone/iPad QA pass.

## Tests
Run node public/pop-and-peel/planners/engine/core.test.mjs. The pure state model checks are not deployment, browser or authorization evidence.

## 2026-12-11 — Everyday design review and Worker candidate
- Review-only route: /pop-and-peel/planners/engine/everyday-review/ on isolated branch. Not linked from store, buyer library or Studio. No private assets or real customer data. Six original CSS cover patterns, light/dark, bilingual year/month/week/day/notes, tasks, text, reset and browser print. Demo uses tab-scoped sessionStorage only; no server calls. A sample review is not a paid product or an approved visual release.
- Existing Worker owns candidate POST /commerce/planner-engine/read and /commerce/planner-engine/save. The module is not registered in worker.mjs and PP_PLANNER_ENGINE_ENABLED is not configured. Exact origin allowlist, purchase bearer only, bounded streamed JSON, no query parameters, strict edition/version, private/no-store, parameterized narrow Neon RPCs, conflict 409. No change to shared Worker dispatcher or Wrangler configuration while other agents own commercial delivery.
- Persisted graphics remain denied by Neon until ownership and asset authorization are added. No cloud synchronization claim for the review UI. Browser print is not a verified PDF export.
- QA workflow checks core and adapter, static route integrity, and synthetic Chromium/WebKit interactions at widths 360/390/768/820/1024/1440 with isolated CI-only Playwright. Physical iPhone/iPad and real authorized cross-device integration remain outstanding.
- Shared route map/incident log handoff before merging: record the new review path and the two private candidate endpoints once the integration owner is available; do not modify shared records concurrently. Existing buyer, free mini and Wedding routes remain intact.

## Sticker drawer — 2027 review iteration
- Fifteen original CSS/SVG review-only samples, categorized with favorites and recent selections in memory. Page-specific sticker geometry uses the existing core and tab-scoped sample recovery; touch/pointer drag, keyboard nudges, size, rotation, layering, duplicate, remove, and print rendering. No real purchase data, photos or private R2 resources. Favorites/recent selection are not persisted yet.
- Scope confined to the existing Everyday review route; no changed live commercial planner routes, worker dispatcher, database, or payment settings. Existing Neon payload still intentionally rejects graphics. Future server entitlement must authorize each opaque asset id against purchased/included stickers or instance-owned files, then serve verified bytes from existing private R2 via worker. Do not use sample IDs as paid entitlements or expose direct object keys.
- Browser QA extends previous Chromium/WebKit tests at six viewports to pointer drag, transforms, layering, removal, filters and reload/page isolation. Physical touch and Apple Pencil testing remain separate. No claim of production sync.
