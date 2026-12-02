# Self Love Gym Coach Desk

Private coaching workspace. GitHub Pages hosts the frontend; Supabase handles authentication and account-isolated storage.

## Stripe Connect (direct charges)

- Each coach connects their own U.S. Stripe account through Stripe-hosted onboarding using Stripe Accounts v2 (enable Accounts v2 for the Connect platform in Stripe Dashboard first).
- Client checkouts and recurring memberships are created in that connected account using direct charges.
- Stripe fees are collected from the connected account; Stripe is configured as the losses collector for connected-account risk.
- Service price edits create a new immutable Stripe Price. Existing subscriptions are not silently repriced.
- The Connect webhook records v1 payment, invoice, refund and subscription events. Account capability status is refreshed from the Accounts v2 API when the coach opens the Stripe panel; the existing v1 account.updated event is handled only when the v1 enabled flags are present. The Payments view displays confirmed payments separately from active/canceled client subscriptions. It is separate from the existing webhook for the $2.99 Coach Desk subscription.
- The Coach Desk SaaS subscription remains billed to The Launch Era's platform Stripe account.

### Required Supabase Edge Function secrets

Configure these in the Self Love Gym Supabase project before enabling Connect:

- `STRIPE_SECRET_KEY`: platform test secret key (`sk_test_...`) for initial QA.
- `STRIPE_CONNECT_WEBHOOK_SECRET`: signing secret for a Stripe webhook endpoint configured to receive connected-account events.
- `STRIPE_LIVEMODE=false`: keep test mode enforced until the complete end-to-end QA is approved.

The project already supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put Stripe secrets in frontend code or the repository.

### Release gates

1. Enable Connect for the platform Stripe account and confirm direct charges are available.
2. Configure the connected-account webhook endpoint at `/functions/v1/coach-stripe-webhook`.
3. Add the test-mode secrets above.
4. Test onboarding, account restrictions, one-time checkout, weekly/monthly subscriptions, failed payments, refunds, out-of-order events, and tenant isolation.
5. Only after those tests pass, plan the separate live-mode activation and live webhook secret.
