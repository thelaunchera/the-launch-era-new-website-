# Card Club envelope name placement — release handoff

This directory contains candidate patches based on deployed Edge Function source versions, **not deployed**. Re-fetch live source before applying the narrowly scoped changes; preserve all concurrent updates.
- pop-peel-card-extras v7: normalize bounded numeric x/y, stage in private settings, return saved position for client validation.
- pop-peel-commerce v33 and pop-peel-card-gift v14: include normalized envelopeName in paid extras responses; preserve all other files and deployment options.
- Existing shop_stage_card_extras_v2 stores the supplied JSON settings unchanged; no schema migration required.
- Frontend stores local active placement and includes it in saved drafts, previews, staged cart customization, receiver, offline HTML, and video. Older cards keep default placement. Coordinates are percentages of envelope size. Client refuses to proceed when a moved name's staged position is not acknowledged.
- Deploy backend compatibility first only after reviewing current source and staging fixture checks, then publish frontend after required PR gates pass. Do not replace an entire live function with only the partial paid-extras.ts file.

Required checks: static route integrity, JS syntax, iPhone/Safari touch drag with no accidental opening, scroll outside label, different envelope sizes, long names, language changes, refresh/reopen saved draft, cart reload, and paid delivery fixture (buyer library and recipient link). Verify stage/load round trip using noncustomer fixture and ensure older cards remain unchanged. Do not place a real order or send real email for QA.
