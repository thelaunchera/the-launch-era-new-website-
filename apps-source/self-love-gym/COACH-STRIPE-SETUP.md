# Coach Desk — coach-owned Stripe setup (no Connect)

Coach Desk's own $4.99/month subscription remains separate from the payments a coach collects from clients. Client payments go directly to each coach's own standalone Stripe account. This integration does not use Stripe Connect.

## Required Supabase Edge Function secret

Before deploying either new Edge Function, create one project secret:

- Name: COACH_STRIPE_ENCRYPTION_KEY
- Value: a fresh base64-encoded 32-byte random key (generate with openssl rand -base64 32).
- Optional live-mode gate: COACH_STRIPE_LIVE_ENABLED=true. Leave this unset during implementation and test-mode QA. The backend rejects rk_live_ keys unless this explicit release flag is enabled after a verified test payment and approval.

Add it under Supabase Dashboard → Project Settings → Edge Functions → Secrets. Never put this value in GitHub, the frontend, a screenshot, or a chat message. Keep a secure backup: losing it makes existing encrypted coach credentials unreadable. Rotating it requires a planned re-encryption migration; do not simply replace it.

## Database and functions

Apply the additive migration 20261202235900_coach_owned_stripe_billing.sql before deploying the functions. Deploy:

- coach-owned-stripe with JWT verification enabled.
- coach-owned-stripe-webhook with JWT verification disabled; it authenticates Stripe using the per-coach webhook signing secret and a timestamp-limited HMAC signature.

Do not deploy or activate the Connect functions for this flow. Existing Connect-related database objects and dormant functions are left untouched; this migration does not delete or repurpose them.

## Coach onboarding

1. Coach creates a Stripe restricted key with only the permissions needed to read the account and create/read products, prices, Payment Links and Checkout Sessions. Start with a test-mode key (rk_test_...).
2. Coach creates a webhook endpoint in that same Stripe mode, using the personal URL shown in Coach Desk's Stripe connection panel before connecting. Subscribe to checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, invoice.paid, invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted and charge.refunded.
3. Coach pastes the restricted key and the matching endpoint signing secret (whsec_...) into Coach Desk. Secrets are sent only to the authenticated Edge Function and encrypted with AES-GCM before storage.
4. Coach creates a test Payment Link, completes a test payment, and confirms the webhook-driven transaction appears in Coach Desk. Run reconciliation to recover missed successful Checkout Sessions.
5. Only after test-mode QA passes and the owner explicitly enables COACH_STRIPE_LIVE_ENABLED should a coach repeat onboarding with their own live-mode restricted key and live webhook secret.

## Release gates

- Never use a platform-wide Stripe secret as a coach's credential.
- Never expose or return encrypted credentials to the browser.
- Verify coach approval and auth on every management action.
- Keep payment records, subscriptions and webhook events scoped to the coach.
- Deduplicate Stripe event IDs and reject stale or invalid webhook signatures.
- Confirm payment only from a verified Stripe event or authenticated reconciliation; cash/check records stay separate.
- Demo uses sample data only and must never call the real Stripe service.
- This feature is not ready for production until the migration is applied, the encryption secret is configured, both functions are deployed, CI passes and a complete Stripe test-mode payment is verified.
