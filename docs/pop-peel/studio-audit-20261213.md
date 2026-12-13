# Pop & Peel Studio audit — 2026-12-13

Scope: private Studio only; no customer mutations or campaign activation. Actual navigation count 35, not 32.

## Source-level inventory
| Module | Source finding | Gate / next check |
|---|---|---|
| dashboard | legacy reads, legacy checkout status | reconcile Neon authoritative totals and status before replacing |
| notifications | Neon | authenticated browser read and mark fixture |
| orders, customers | Neon commerce desk | read-only live browser check |
| activity | legacy cart activity and order reads | reconcile event records |
| inquiries | legacy table and reply/follow-up edge function | migrate records and authorized delivery, no replay |
| products, packs | Neon commercial catalog; optional historical drafts | verify current filters and readback |
| planners | hybrid pricing, legacy private HTML sync | preserve access and isolate legacy sync |
| planner-stickers-2027 | Neon private iframe | verify approved import without reupload |
| games | passes legacy client | identify operations and migrate |
| card-papers, card-envelopes | existing static catalogs | remove unnecessary secondary gate; check browser |
| card-catalog, card-designs, card-gifts | Neon authenticated reads/writes | remove unnecessary secondary gate; fixture tests |
| launches | Neon catalog and marketing settings | remove unnecessary secondary gate |
| stickers, catalog, quality | Neon catalog | regression QA, no real edits |
| marketing | Neon summary / creative kit | remove unnecessary secondary gate; actual freebie delivery still pending |
| bonuses | Neon bonus resources | remove unnecessary secondary gate |
| email-marketing | hybrid reads, legacy provider status/test | replace verified routes only; preserve paused campaigns |
| email-visuals | Neon/R2/Worker | #1186 merged; Pages QA passed; Worker and real preview pending |
| instagram | legacy snapshots/settings | verify scheduler and reconcile |
| collections | historical data | inspect current authoritative source before migration |
| physical | planned, not live | preserve planned status |
| analytics | hybrid historical snapshots | distinguish unavailable from zero and archived from live |
| roadmap, agent | planning data / integrations | verify current access and operations |
| discounts, recovery, finance | hybrid growth tools | preserve live commercial behavior |
| integrations, settings | hybrid | remove obsolete account link; inventory remaining operations |

## Changes in first batch
- Remove secondary login gate for eight independently migrated/static modules. Keep existing Neon authorization and any explicit optional historical access.
- Central feedback: compact existing single banner, three-second success/pending, persistent dismissible error, accessible status, scrub common technical errors from central feedback. No global claim that every inline error is sanitized.
- Do not alter approved email images, payment, pricing, customer records, credentials or campaign state.

## Evidence and limitations
- #1186 post-merge six workflows succeeded, including Pages, Neon credential and Resend image QA. Cloudflare deployment and private live email not confirmed.
- Six recent Notion EN/ES attempts had unknown state without receipt; no resend without reconciliation.
- Browser connector requires originating browser context; no verified iPhone/iPad click-through.
- All modules require targeted live verification before audit closure. Source inventory is not end-to-end certification.
