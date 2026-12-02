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

## Studio pricing and offers

- The owner-only Self Love Gym Studio now has a Pricing & Offers section, protected by the existing `app_admins` allowlist and the `slg-studio-billing` authenticated Edge Function.
- Monthly price changes create a new immutable Stripe Price for the existing Coach Desk product. The previous Price is retained as legacy so current subscriptions keep access and their existing rate.
- The owner can create percentage or fixed-amount promotion codes with first-invoice, repeating-month or lifetime duration, optional redemption limits and expiry dates.
- A free-month offer can be configured as a 30-day Stripe subscription trial. Checkout collects a payment method and billing starts after the trial. Trial and promotion settings affect new sign-ups only.
- The public landing page reads the active price and creates a Stripe Checkout Session through `slg-coach-desk-checkout`. The session keeps Stripe Tax enabled and supports promotion codes. Until the live platform key is configured, the public page retains the existing Stripe Payment Link as a fallback.
- The existing Coach Desk subscription webhook now accepts both the legacy Payment Link and Studio-managed Price IDs. `coach_is_approved()` checks active and legacy price versions rather than a single hard-coded Price ID.

### Required platform billing secret

Add `SLG_BILLING_STRIPE_SECRET_KEY` (The Launch Era live secret key, `sk_live_...`) to Supabase Edge Function Secrets for the Self Love Gym project. This is separate from the test-mode `STRIPE_SECRET_KEY` used for coach Connect QA. Never add either key to frontend code or GitHub. Until the live billing key is present, Studio shows the current price but disables live price and promotion changes; the existing live Payment Link remains the checkout fallback.


### Per-client payment links

- Each client row and profile exposes two independent options: one-time payment and recurring membership.
- The coach sets a separate USD price for each option. Memberships default to monthly billing; weekly billing remains available in the membership editor.
- Saving an offer syncs an immutable Stripe Price into that coach's connected account. Editing the amount creates a new Price version and does not silently change existing client subscriptions.
- The coach generates a secure Checkout link for the selected client, then copies it or opens an email/SMS draft. Each generated Checkout Session is intended for that client and can be regenerated when another payment is needed.
- One-time Checkout uses a PaymentIntent; membership Checkout creates a Stripe subscription. The signed connected-account webhook reconciles successful/failed charges, invoices, refunds and subscription status into coach_payments and coach_client_subscriptions.
- The Payments section shows Stripe-confirmed transactions separately from manually recorded cash/check payments. Client names are resolved from the coach's private workspace; rows are isolated by coach account.
- This flow is not production-ready until Connect functions, the connected-account webhook secret, and live/test mode are configured and the full end-to-end QA passes.


## Coach email integration (central Resend)

Coach Desk uses one centrally managed Resend connection through dedicated Make scenarios. Coaches do not connect personal Gmail or Outlook accounts and never enter mailbox passwords. Emails are sent from `Self Love Gym <coaching@thelaunchera.com>`; replies are addressed to the dedicated `coaching@thelaunchera.com` inbox. Each coach still sees only their own workspace data, preferences and conversations.

### Inbox receiving setup

- Dedicated Resend inbox: `coaching@thelaunchera.com` (separate from the existing `replies@thelaunchera.com` CRM inbox).
- Resend created a forwarding destination: `d2021805@nupelke.resend.app`.
- The current Resend domain receiving setting is disabled. To receive customer replies, configure forwarding for `coaching@thelaunchera.com` at the existing mailbox provider to the Resend forwarding destination above. This is an address-level forwarding rule; do not replace the domain's root MX records.
- Until forwarding is configured and a real customer reply is received, the Coach Desk inbox is not considered end-to-end ready.

### Runtime architecture

- The app calls the authenticated `slg-coach-email` Edge Function. Coach approval is checked server-side; no Resend API key or Make webhook URL is exposed to the browser.
- Supabase Vault stores the private Make webhook route map under `slg_coach_email_routes`; the `slg_coach_email_routes()` RPC is executable only by `service_role`.
- Dedicated Make scenarios handle sending, listing inbox threads, opening a conversation and replying. They use the existing Resend connection and the dedicated coaching inbox ID.
- The shared CRM inbox `replies@thelaunchera.com` and its existing workflows are not reused or modified.
- The previous native Gmail/Microsoft OAuth path is retired from the Coach Desk UI. Its historical migrations are retained for auditability; no coach mailbox tokens are needed.

### Follow-up behavior and release gates

1. Coaches can review and edit client email drafts before sending. Messages are addressed to the client, not to the coach.
2. Follow-up preferences remain off by default. Saving a preference does not start automatic sending; the scheduler and event triggers must be connected and tested separately.
3. Inquiry follow-ups remain unavailable until coach-specific inquiry leads are connected.
4. Before production release, configure the forwarding rule, verify one real outbound message, receive a real customer reply, open the thread in Coach Desk, reply from the thread, and confirm that the reply stays in the same conversation.
5. Run the mobile/iPhone and desktop QA checks. Keep PR #860 in draft and do not merge or deploy the frontend until the complete flow passes.

No Google Cloud project, Microsoft Entra application, coach OAuth consent or per-coach mailbox credentials are required.
