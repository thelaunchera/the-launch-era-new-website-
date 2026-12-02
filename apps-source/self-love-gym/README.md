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


## Coach email integration (native Google and Microsoft OAuth)

Coach Desk connects directly to each coach's own Gmail or Outlook/Microsoft 365 mailbox. There is no Nylas dependency or shared mailbox account. OAuth refresh tokens are encrypted with AES-GCM before storage; access tokens are refreshed server-side and are never sent to the browser. Each coach can connect one mailbox, send editable client drafts, view recent inbox messages, and reply from that same mailbox.

### Required Supabase Edge Function secrets

Configure these in the Self Love Gym Supabase project's Edge Function Secrets before enabling the connection buttons:

- `GOOGLE_CLIENT_ID`: OAuth 2.0 Web application client ID from Google Cloud.
- `GOOGLE_CLIENT_SECRET`: matching Google OAuth client secret.
- `MICROSOFT_CLIENT_ID`: application (client) ID from Microsoft Entra.
- `MICROSOFT_CLIENT_SECRET`: matching client secret.
- `SLG_EMAIL_TOKEN_ENCRYPTION_KEY`: high-entropy random secret (at least 32 characters) used to derive the AES-GCM encryption key for per-coach refresh tokens.

Generate a 64-character random password with a password manager and add it directly to Supabase secrets. Never paste it into GitHub, frontend code, or chat.

### Google setup

1. In Google Cloud Console, create/select the project, enable the Gmail API, and configure the OAuth consent screen and audience.
2. Create an OAuth Client ID of type Web application.
3. Add this exact Authorized redirect URI: `https://thelaunchera.com/apps/self-love-gym/`.
4. Request OpenID identity plus Gmail `gmail.modify` and `gmail.send` scopes. Google may require OAuth app verification and additional security review before unrestricted public use because Gmail mailbox access includes restricted scopes. During development, add test users to the consent screen.

### Microsoft setup

1. In Microsoft Entra admin center, register a new application that supports personal Microsoft accounts and work/school accounts.
2. Add a Web platform redirect URI: `https://thelaunchera.com/apps/self-love-gym/`.
3. Add delegated Microsoft Graph permissions: `User.Read`, `Mail.ReadWrite`, `Mail.Send`, and OpenID/offline access.
4. Create a client secret and add it to Supabase. The secret's expiry must be monitored and rotated.

### Runtime and release gates

1. Apply migration `20261202220000_slg_native_email_oauth.sql` and deploy `slg-coach-email` with JWT verification enabled.
2. Add all five secrets above. Do not configure Nylas secrets.
3. Test Gmail and Outlook consent, token refresh, send, inbox, threaded reply, disconnect, and per-coach data isolation with dedicated test mailboxes.
4. Google OAuth verification may be required before coaches outside the configured test-user list can connect. Microsoft publisher verification/consent policies may also affect first-time sign-in.
5. Keep all follow-up preferences OFF until end-to-end tests pass. New-client, session-reminder and check-in events open editable drafts addressed to the client; no messages are automatically sent. Inquiry follow-ups remain unavailable until coach-specific inquiry leads are connected.

The direct provider integration is not production-ready until the provider app credentials, redirect URIs, Supabase encryption key, OAuth verification/consent requirements, and end-to-end tests are complete.
