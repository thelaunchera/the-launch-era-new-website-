# Pop & Peel Studio reconciliation — 2026-12-06
Scope: Pop & Peel only. Preserve current main, checkout, email consent, R2 assets and all Gym separation changes.

## Confirmed production records
- Happy Mornings: $4.99, published and sale enabled; all 12 members approved and sellable. Previous Studio displayed stale or incomplete pack status. Current candidate clears read cache after QA and reads exact membership before publication, confirms both persisted flags. No additional pack created.
- Welcome campaign and promotional campaign enabled; New Sticker Drops config absent when queried, therefore not activated. Keep explicit activation.
- Calendar setting: 78 posts. PR #935 merged, private approval queue includes notion_sync_status and metricool_post_id. One pending_review / queued record; queued is not proof of Notion write, scheduled post, or publication.
- Make scenario 7329805 active and no incomplete executions at inspection; Notion write still requires independent evidence. Marketing Image Library scenario 7331341 active with Google Drive and Supabase modules, so do not claim it is R2-only. Checkout bridge 7219427 and delivery 7218707 active. No changes made to scenario configuration.
- Metricool brand 6983799 currently exposes Instagram @popandpeelstudio; display name still Self Love Gym. Pinterest and TikTok are not assumed to be Pop & Peel. No cross-brand posting.
- Recent PRs: #934 sticker drops and R2 email image editor; #935 Notion approval webhook; #936 Studio workspace. Prior changes for Christmas promotion, cart request reduction and retirement of old workflows preserved.
- No Crowdfire/Pin Scheduler scenario located by exact-name search in this team; not proof of absence in other providers. Verify alternate route before showing a live action.
- Existing card, planner, game, customer, finance and push controls retained. No authenticated browser click test for every section in this pass; no claim of complete cross-provider QA.

## Candidate changes
- Home: direct shortcuts and payment-confirmed order metrics.
- Packs/Quality: fresh server check and confirmation, no duplicate originals.
- Content Studio: direct read of approval/Notion state and Metricool ID; not a new publishing integration.
- Integrations: current saved campaign/analytics states, routes to existing controls; no invented live provider health.
- Promotions: collapsible New Sticker Drops editor, no change to marketing execution.
- Peel Assistant: exclude test orders and require payment confirmation for sales totals.
- Release gate: source syntax, static routes, existing commerce checks; deploy and authenticated mobile verification pending.

- Reconciled the concurrent Metricool snapshot on current main; preserved the snapshot migration, removed duplicate rendering, and added regression assertion.
