# Pop & Peel Studio — Weekly Planner Collection

Status: **design and implementation specification — not published**
Working branch: `feature/pop-peel-weekly-planner-collection`
Scope: a new, independently versioned planner collection inside the existing Pop & Peel website.

## Product direction

Create an original, editorial, colorful planner family with the playful visual language of Pop & Peel. Reuse the existing approved Pop & Peel sticker artwork as source assets and create new page compositions around it. Never overwrite, recolor destructively, flatten, or replace the original sticker files. New compositions must reference source asset paths and retain attribution/provenance in the collection manifest.

The collection is a repeatable product system: the first planner is one release in a growing weekly series. New planners must be addable through product data and their own isolated assets/files, not by cloning or editing previous products.

## Deliverables for every planner

1. **Digital PDF** — screen-first page layout, clickable contents/index, persistent section tabs, internal navigation, return-to-index links, and verified page-to-page destinations.
2. **Printable PDF** — separate print-first export with safe margins, writing room, ink-conscious backgrounds, and the declared paper sizes. No reliance on interactive links.
3. **Product preview** — real cover and selected inside-page previews, clearly marked as previews.
4. **Product information** — language, page count, dimensions, paper sizes, file formats, intended apps/use, limitations, and delivery contents.
5. **Private buyer delivery** — isolated product entitlement and exact files for that purchase, using the existing private delivery architecture only after the integration contract is confirmed.

## Weekly product manifest

Each release must have a unique immutable `planner_id` and its own folder. Required metadata:

- `planner_id`: unique lowercase slug; never recycle an ID.
- `title_en`, `title_es`, `description_en`, `description_es`.
- `release_status`: `draft`, `qa`, or `published`.
- `cover_asset`, `preview_assets[]`, `sticker_assets[]`.
- `digital_pdf`, `printable_pdf` (private storage object identifiers only; never public file URLs).
- `languages[]`, `page_count`, `page_size`, `print_sizes[]`, `orientation`.
- `navigation_map`: page IDs, section IDs, and destination page IDs for every internal link.
- `compatibility`: supported PDF annotation workflows and known limitations.
- `limitations_en`, `limitations_es`.
- `version`, `created_at`, `updated_at`.

Prices, sale eligibility, checkout SKU, entitlement and storage access are server-owned values. Do not hardcode them in a public manifest or infer them from a planner slug. Do not add a product to the live cart until the existing server pricing and private-delivery contracts have an explicit, tested entry for it.

## Product limits and customer-facing disclosures

Every product page and buyer download page must show the actual values for that specific planner. Never assume all future planners share identical page counts or dimensions.

The disclosure template must cover:

- Digital download only; no physical planner or printed item is shipped.
- The digital PDF is intended for a tablet or compatible PDF annotation app. Handwriting, bookmarks and annotation tools depend on the app/device.
- Internal PDF links work in compatible PDF readers; some browser previews or file viewers may not preserve all interactive PDF behavior.
- The printable edition is a separate, non-interactive file. Its pages are optimized for the listed paper sizes; hyperlinks and digital navigation are not part of the print experience.
- Printing results depend on printer, paper, scaling and color settings. Recommend “Actual size” / 100% where appropriate and confirm the selected paper size before printing.
- Unless explicitly listed for a product, do not promise auto-dating, automatic calendar sync, reminders, cloud sync, collaboration, editable source files, or compatibility with every notes app.
- Do not claim Goodnotes, Notability, Noteshelf, Xodo or other app compatibility until the exact exported PDF has been tested in that app/version.
- State the real language(s), page count, page dimensions, file count and included sticker files for each release.
- No placeholder, estimated or unverified specification may appear as a confirmed product fact.

## Visual and asset rules

- Pop & Peel brand identity only; do not apply The Launch Era corporate design system to this storefront product.
- Colorful editorial layouts, strong hierarchy, generous writing space, polished typography and carefully placed sticker compositions.
- Existing sticker art remains unchanged as source material. New layouts can combine, crop for composition (without changing the original source), scale and layer copies.
- Keep one consistent visual system across cover, divider pages, monthly/weekly/daily pages, index, stickers and preview imagery.
- Create new files under a dedicated collection folder; never replace assets or PDFs belonging to Everyday, Wellness, Creative, Money & Goals or Mini.
- Provide mobile-friendly product previews and readable details on the existing website.

## Isolation and weekly expansion

- One folder per planner release, e.g. `planners/collections/<planner-id>/`.
- One manifest entry per planner; no array position as identity.
- One versioned digital PDF and one versioned printable PDF per planner.
- New releases must not change existing planner IDs, prices, purchase records, entitlement rules, order history, files, links or copy.
- Existing shared storefront/cart/checkout files and Studio integration files are protected integration points. Do not edit them concurrently or as part of a visual-only task.
- A future release should require adding its own assets, PDFs, metadata, navigation map and server-side catalog/entitlement entry, followed by the same QA checklist.
- If the weekly release cannot pass QA, keep it in `draft` or `qa`; never expose it for sale.

## Release QA checklist

### Files and PDF
- [ ] Both editions exist, open successfully and match the advertised planner/version.
- [ ] Digital PDF page count matches manifest.
- [ ] Every tab, index item, section link and return link has a valid destination.
- [ ] All internal links remain within the same planner PDF.
- [ ] No dead links, off-by-one pages, accidental external links or orphaned navigation elements.
- [ ] Printable PDF has no broken links presented as controls, clipped content, unsafe margins or tiny writing areas.
- [ ] US Letter and A4 exports are verified if both are advertised.
- [ ] File size, orientation, fonts, images and page order are checked.

### Product and delivery
- [ ] Product page metadata matches the actual files.
- [ ] Limitations and compatibility disclosures are visible in English and Spanish.
- [ ] Price and sale eligibility come from the existing server-owned catalog.
- [ ] A test entitlement returns only the purchased planner's private files.
- [ ] Unauthorized access to the private PDF is denied.
- [ ] Existing planners and Mini remain unchanged.
- [ ] No live charge, customer email or real customer data is used during QA.

### Website
- [ ] Existing Pop & Peel route and shared cart remain intact.
- [ ] Product preview images load and link to the correct new planner.
- [ ] iPhone widths 360/375/390, tablet 768/820 and desktop 1024/1440 are checked.
- [ ] English and Spanish content, focus states, touch targets and keyboard navigation are checked.
- [ ] No console errors, failed asset requests or horizontal overflow.
- [ ] GitHub Pages deployment and real browser route are verified separately from commit success.

## Current integration boundary

The existing planner catalog currently recognizes only `collection`, `everyday`, `wellness`, `creative`, and `money` cart values. The existing private buyer access flow is implemented in `public/pop-and-peel/planners/planner-access.js`. Do not add a new public SKU or alter that access flow until the corresponding server-side price, checkout and private file-delivery contracts have been inspected and tested. The current catalog's FAQ also makes broad PDF compatibility claims; new collection copy must use precise per-product disclosures rather than extending those claims.

## Publication rule

This specification and its branch are not a product launch. No new planner is for sale until its creative assets, both PDFs, all navigation links, product metadata, server-side entitlement, private delivery, website route and production deployment have passed verification.
