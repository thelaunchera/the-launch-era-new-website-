# Card Club commercial release — integration gate

Do not deploy the SQL before the paid readers have been deployed and verified in both pop-peel-commerce and pop-peel-card-gift.
- Replace only paid-artwork.ts in each existing function with the staged reader, preserving the current entrypoint, all other modules and verify_jwt configuration. Compare deployed source before applying; do not overwrite concurrent edits.
- In commerce card-prices, return new_cards_ready from service-only RPC shop_card_club_new_ready after the SQL contract has been applied. Preserve existing validated prices, checkout_enabled, and vintage_ready. Fail closed for the new cards if readiness RPC fails.
- Apply verified-catalog-contract.sql only after both paid readers and the checkout integration are verified. It admits exactly the approved design-language pairs with verified private JPEGs and matching storage metadata; no public artwork, price or payment setting changes.
- Convert remaining approved original Drive PNGs to private delivery JPEGs, register the exact design-language and matching byte count, use the existing authenticated vintage importer to verify SHA-256 on storage readback. Do not substitute watermarked previews. The 15 Royal originals were already verified; the remaining 25 have original PNGs in the EN/ES folders.
- Test valid and invalid language/ID quotes, all three formats, cart roundtrip, protected paid fixture delivery, and new-card renderer. New papers and custom wax are separate paid-extras gates, not enabled by this change.
- Update cache versions in the private recipient/library and verify production separately. Do not create real payments or send emails for tests.
