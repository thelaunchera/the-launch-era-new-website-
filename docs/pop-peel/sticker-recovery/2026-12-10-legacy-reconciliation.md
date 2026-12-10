# Pop & Peel — Legacy sticker source reconciliation (read-only)

Date: 2026-12-10. Scope: **Pop & Peel only**. Source: production Neon read-only SELECT, Google Drive provider metadata (SHA-256 and bytes), R2 inventory ledger, historical GitHub commits. No files have been copied, purchased, published, deleted, or modified in R2, Neon, Drive, or the storefront by this audit.

## Independent populations

The `stickers` table contains 1,802 rows. Of those, 296 are **not linked by sticker_id** to the 1,506 rows of `shop_catalog`. Do not add 296 to the commercial count as unique downloadable products: row identity is not content identity.

Previously reconciled 296:
- 27 rows have an existing R2 ledger object by path: 26 SHA-256 values are already present in the commercial catalog; one draft has a different valid SHA-256 (needs review).
- 112 other rows have individual original Drive URLs, without an R2 ledger match by their legacy path: 18 archived, 94 draft.
- 46 rows have historical URL-based `storage_path` values: 3 archived PNG, 11 draft PNG, 30 draft SVG, 2 ready PNG.
- 111 archived rows have neither storage_path nor Drive URL.

## Drive 112: SHA-256 cross-reference

All 112 individual Drive URLs were resolved to accessible PNG file metadata, with Google-provided SHA-256 and positive file sizes. The 112 Drive URLs were unique.

- **51/112** match SHA-256 in `public.pop_peel_r2_objects`, despite differing object paths/names. **Do not copy these.**
- **61/112** have no exact SHA-256 match in that R2 ledger. See [the companion CSV](2026-12-10-drive-not-in-r2-ledger.csv), containing 61 distinct Drive file IDs and 61 distinct SHA-256 values. SQL cross-check joined all 61 entries back to the original Neon `stickers.drive_file_url`: 60 draft, 1 archived.
- **14 of the 61** also occur in `shop_lab_recovery`, with `review_state='pending'`, `alpha_verified=false` and `transferred_at IS NULL`. They have proposed `recovered-lab/<SHA-256>.png` paths **but no certified transfer**.
- **47 of the 61** have no `shop_lab_recovery` record.
- No errors were returned for the 112 Google file metadata lookups.

**Integrity semantics:** Initial Drive SHA-256 is provider-computed metadata. On 2026-12-10, **all 61 candidate original PNG bytes were also downloaded privately and independently rehashed with SHA-256**. The 61 downloaded file hashes match 61 Google checksums exactly; all 61 independently decode as valid PNG and contain actual transparent pixels (minimum alpha 0), and their combined size is **33,132,105 bytes**, matching the sum of Google Drive provider-reported file sizes exactly. None was transferred to Cloudflare R2. The R2 comparison is still against the stored object ledger, not a direct R2 HEAD/GET for these 61. Absence from the ledger alone does **not** establish physical absence from the bucket. A candidate remains unverified for transfer until physical bytes, SHA-256, media type/transparency, and existing alternate R2 keys are checked.

Example exact duplicate across different file names: Drive `15_checklist_rosa.png` (ID `1QNrML_rkk88TpJSepa6sydPyWoblzadP`) SHA-256 `54d12ba2edafe2f0ce744f478442ee6c92976abf55ae01aff0b34b5a4cbaa865` = R2 `originals/catalog/creator-pink-checklist.png`.

## Legacy 46 URLs / historical GitHub provenance

All 46 non-R2 `storage_path` values point at `raw.githubusercontent.com/thelaunchera/todavia-estoy-a-tiempo/main/content-lab/public/resources/...`. The connected GitHub account receives 404 when reading that repository. It must not be assumed that the referenced binaries are presently accessible, or that a raw URL proves an original has been preserved.

No matching `pilates-princess`, `universal-editorial-stickers`, `branding-marketing-stickers-2026-11` or `creative-stickers-2026-11-05` paths were found in the **current** 3,687-entry tree of `thelaunchera/the-launch-era-new-website-` (tree was non-truncated). Historical commits and other branches can still contain references, but Git blob SHA-1 is **not** a SHA-256 and should never be substituted for a content-integrity comparison.

## Legacy 111 archived rows without original reference

All 111 are archived, created at the same timestamp in Neon (2026-11-27 21:36:06.457 UTC), and grouped as follows:

| Collection | Rows |
|---|---:|
| Pilates & Wellness | 80 |
| Seasons & Celebrations | 9 |
| Business & Creator | 7 |
| Cuban Kitchen & Culture | 5 |
| Cleaning Business | 4 |
| Avatar Collection | 3 |
| Christmas Stickers | 3 |
| **Total** | **111** |

Historical GitHub commits prove that **some** earlier Pilates designs were deliberately removed from the public manifest:
- [3088f382](https://github.com/thelaunchera/the-launch-era-new-website-/commit/3088f38261f31e8c620ac5ac9cff18dd85aeb05e) — hide rejected Pilates artwork, 46 manifest entries removed in the commit diff.
- [9fb08366](https://github.com/thelaunchera/the-launch-era-new-website-/commit/9fb08366360eff8a6e5f35a05dc036f573a75fa8) — remove Pilates reformer from public catalog.
- [b69d8037](https://github.com/thelaunchera/the-launch-era-new-website-/commit/b69d8037e493777c6af5d3446dd330ff51e4b18b) — remove three rejected Pilates accents.
- [06d0b7f8](https://github.com/thelaunchera/the-launch-era-new-website-/commit/06d0b7f826d07e19fc8342f3cf4a5b857430c9dd) — hide archived sticker records by default in Studio.

Exact-slug comparison found **5 of the 111 current unreferenced archived records** within the 50 distinct Pilates manifest IDs removed across the three commits above: `pilates-princess-01`, `pilates-princess-05`, `pilates-princess-43`, `pilates-princess-44`, and `pilates-princess-48`. This is documentary evidence of intentional removal, not evidence that binaries exist. **The other 106 records did not match those 50 removed manifest IDs.**

These historical removed-manifest entries **must not** be assumed to map one-to-one to the 80 current unreferenced Pilates rows. Some current titles describe sheets/sets rather than a single original. Source paths and bytes remain unverified; keep archived status.

## Follow-up gates — do not bypass

1. For each of the 61 CSV candidates, obtain the original Drive bytes privately and independently recompute SHA-256; compare to provider checksum and positive size, and check media type and transparency.
2. Query R2 under **all alternate key prefixes** and perform authorized HEAD/GET before planning a create-only object. The same name is insufficient to assert identity; SHA-256 of full bytes is required.
3. Route 14 already-pending lab recovery records through their **existing** idempotent recovery workflow; do not create duplicate entries or mark transferred without physical certification.
4. Use current Studio quality checks to assess the 47 remaining Drive originals; do not automatically import because some are brand/editorial assets, not approved commercial stickers.
5. For 46 historical raw.githubusercontent.com sources, recover historical Git tree/blob or alternative Drive original only after confirming repository permissions and design ownership. For 111 archive-only rows, find approved original source evidence and retain rejected designs archived.
6. No automatic sale_enabled, published, price, collection, checkout, Worker, or production changes. The open PR #1040 has its own integration owner.

No sensitive credentials or personal details are included. This forensic document is a source-pointer and recovery backlog, not certification of the missing physical objects.

## Additional historical recovery evidence: embedded WebP previews

The **current** main branch contains source-embedded `data:image/webp;base64` previews at `public/digital-stickers/assets/data/{wellness,seasonal,creator,cuban,cleaning}-*.js`. Cross-checking exact `stickers.slug` strings confirms that some rows with no Drive or storage URL still have a Git-hosted **WebP preview**. These previews are useful provenance evidence **but are not original lossless transparent PNG assets and must never trigger commercial publication or be counted as restored originals**.

Verified exact-slug matches include:
- Pilates & Wellness: `coquette-pilates-reformer-with-hibiscus` (wellness-1), `pastel-pilates-princess-sticker-collection` (wellness-7), `pilates-princess-01` (wellness-9), `pilates-princess-05` (wellness-10), `pilates-princess-43`, `pilates-princess-44`, `pilates-princess-48` (wellness-16). **7 matches**.
- Cleaning Business: `freshly-reset-cleaning-sticker-set` (cleaning-2). **1 match**.
- Seasons & Celebrations / Christmas: `cozy-christmas-sticker-collection`, `cozy-pink-christmas-sticker-sheet`, `lucky-st-patricks-day-sticker-set`, `pastel-christmas-sticker-collection`, `pastel-coquette-halloween-sticker-collection`, `pastel-easter-sticker-sheet`, `pastel-mothers-day-sticker-collage`, `pastel-spring-sticker-sheet`, `patriotic-summer-sticker-collection`, `patriotic-summer-sticker-sheet`, `pink-and-gold-new-year-sticker-set`, `valentines-day-sticker-collection`. **12 matches**.
- Business & Creator: `friendly-robot-assistant-sticker-set`, `kawaii-kitten-marketing-sticker-set` (creator-1). **2 matches**.
- Cuban Kitchen & Culture: `cuban-cafe-con-leche-and-toast` (cuban-1), `golden-cuban-arroz-con-pollo` (cuban-6), `homemade-cuban-vanilla-flan` (cuban-9), `homestyle-cuban-black-beans-and-rice`, `homestyle-cuban-ropa-vieja-plate` (cuban-10). **5 matches**.

**Total 27 distinct archival records with exact-slug evidence of existing embedded WebP previews**, across inspected current modules. This can supplement image review, but the other 84 archival records require independent source tracing. Where old artwork was rejected, retain archived status regardless of preview availability. No preview has been extracted or imported.
