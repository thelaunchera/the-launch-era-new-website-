# Pop & Peel: private Worker → Neon connection (staging gate)

Status: **code wired, deployment/secret binding not verified**. This supplements, not replaces, the mandatory QA route map and incident log. Do not route public storefront checkout here until payment, webhook, delivery, and refund certification is complete.

## Existing infrastructure (reuse)
- Worker: `pop-peel-downloads`, custom domain `downloads.thelaunchera.com`.
- Existing R2 binding `ASSETS` to `pop-peel-assets` and existing scheduled cleanup are unchanged.
- Neon project: `polished-heart-23570698`; default branch: `br-bitter-union-be2i11jv` (`production`); database `neondb`.
- Production compute: `ep-mute-hall-be5h4hlz` in `aws-us-east-2`. Only the exact Neon host and its pooled host are accepted; Gym or arbitrary hosts fail closed.
- Connector: `@neondatabase/serverless` HTTP `neon().query(sql, parameters)`, server-side only.
- Private GET `/internal/neon-readiness`: disabled unless explicitly enabled; bearer token required; returns only `{service:"pop-peel",database:"connected"}`, without records, passwords, DB role or connection details.

## Secure Cloudflare configuration (not completed)
1. Confirm the deployment's actual Cloudflare account and existing Worker name. Do not create a duplicate Worker.
2. Provision or reuse a **least-privilege** Pop & Peel database role. A connection string using the database owner/admin role is not approved for production.
3. Set **Worker secrets** `PP_NEON_DATABASE_URL` (Neon connection URL with TLS `sslmode=require`) and `PP_NEON_PROBE_TOKEN` (32+ character random token) using Cloudflare's secret store. **Never** commit, log, echo, or send either value to the browser.
4. Enable `PP_NEON_READINESS_ENABLED=true` only in an isolated preview/testing configuration after deployment; it defaults to disabled. Use a private authenticated request to check the endpoint and turn the readiness flag off after certification.
5. Execute `npm install --ignore-scripts --no-audit --no-fund` inside `workers/pop-peel-downloads` and the existing Worker QA suite; confirm worker deploy and R2 downloads still work before promotion.

## Test gates
- No changes to the storefront, Studio, Stripe checkout, existing signed downloads, R2 keys or scheduled cleanup as part of this connector.
- `node --test workers/pop-peel-downloads/neon.test.mjs`
- `node --test workers/pop-peel-downloads/test.mjs`
- `node scripts/qa-route-integrity.mjs --static`
- Runtime request must prove the authenticated Worker reached Neon; a successful Neon dashboard SQL query or a GitHub commit alone does not prove it.
- Keep Supabase and all existing purchase/fulfillment paths intact until a complete end-to-end payment + fulfillment test proves replacement.
