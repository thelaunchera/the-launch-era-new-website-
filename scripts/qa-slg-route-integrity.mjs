import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const exists = (file) => fs.existsSync(path.join(root, file));
const assert = (condition, message) => { if (!condition) throw new Error(message); };

const required = [
  'apps-source/self-love-gym/src/App.tsx',
  'apps-source/self-love-gym/src/supabaseClient.ts',
  'public/eating/index.html',
  'public/shared/slg-free-app-auth.js',
  'public/email-preferences/index.html',
  'public/self-love-gym/studio-products.json',
  'public/_headers',
  'supabase/functions/slg-coach-automation-worker/index.ts',
  'supabase/functions/slg-coach-email/index.ts',
  'supabase/functions/slg-app-auth-link/index.ts',
  'supabase/migrations/20261202225721_slg_inquiry_coach_assignment.sql',
];
for (const file of required) assert(exists(file), `Missing Self Love Gym release resource: ${file}`);

const pages = read('.github/workflows/pages.yml');
assert(pages.includes('cp -a public/shared/. .output/public/shared/'), 'Pages artifact does not include shared auth.');
assert(pages.includes('cp -a public/email-preferences/. .output/public/email-preferences/'), 'Pages artifact does not include email preferences.');
assert(pages.includes('test -s .output/public/apps/self-love-gym/index.html'), 'Canonical Coach Desk route is not verified.');
assert(pages.includes('test -s .output/public/shared/slg-free-app-auth.js'), 'Shared auth asset is not verified in the artifact.');
assert(pages.includes("if: github.event_name != 'pull_request'"), 'PR builds must never deploy to production.');
assert(!pages.includes('.output/public/self-love-gym-coaching'), 'A second Coach Desk route must not be assembled for publication.');

const landing = read('public/self-love-gym/index.html');
assert(!/no password|sin contraseña/i.test(landing), 'Public Self Love Gym landing must not mention passwords in customer-facing access copy.');

assert(landing.includes('/functions/v1/slg-coach-desk-checkout'), 'Coach Desk must use server-created dynamic Stripe Checkout, not a static payment link.');
const cacheHeaders = read('public/_headers');
for (const route of ['/self-love-gym/', '/apps/self-love-gym/', '/eating/', '/email-preferences/', '/shared/*']) {
  assert(cacheHeaders.includes(route), `Cache revalidation policy is missing ${route}.`);
}
assert(cacheHeaders.includes('no-cache, no-store, must-revalidate'), 'Self Love Gym HTML routes must revalidate rather than rely on version query parameters.');
const appSource = read('apps-source/self-love-gym/src/App.tsx');
assert(appSource.includes("authError?.message === 'Auth session missing!'") || appSource.includes("authError?.message === 'Auth session missing!'"), 'Coach Desk restore must treat the ordinary missing-session state as signed out.');

const eating = read('public/eating/index.html');
assert(eating.includes('Your meal plan is saved only on this device.') && eating.includes('Tu plan de comidas se guarda solo en este dispositivo.'), 'Better Eating must accurately explain in English and Spanish that its meal plan is stored locally on the device.');
assert(eating.includes('data-app-id="better-eating"'), 'Better Eating does not declare its own auth app ID.');
assert(/\.\.\/shared\/slg-free-app-auth\.js\?v=\d+/.test(eating), 'Better Eating must load a versioned shared auth asset.');

const sharedAuth = read('public/shared/slg-free-app-auth.js');
assert(sharedAuth.includes('/functions/v1/slg-app-auth-link'), 'Free apps do not use the shared auth-link endpoint.');
assert(!sharedAuth.includes('signInWithOtp('), 'Legacy OTP path remains in the shared auth script.');
const authLink = read('supabase/functions/slg-app-auth-link/index.ts');
assert(authLink.includes('normalizedReturnUrl(actualRedirect)'), 'Auth-link generator must reject unexpected redirects such as localhost.');
assert(authLink.includes('redirect allowlist'), 'Auth-link generator must explain how to fix a rejected production redirect.');
const appEmail = read('supabase/functions/slg-app-email/index.ts');
for (const event of ['welcome', 'followup_day_2', 'followup_day_7']) {
  assert(appEmail.includes(event), `Free-app email flow is missing ${event}.`);
}
assert(appEmail.includes('marketing_consent') && appEmail.includes('followups_enabled'), 'Free-app follow-ups must be consent-gated.');
assert(appEmail.includes('existing.status==="cancelled"'), 'Free-app event idempotency/cancellation recovery is missing.');
const appEmailWorker = read('supabase/functions/slg-app-email-worker/index.ts');
assert(appEmailWorker.includes('!prefs.marketing_consent||!prefs.followups_enabled'), 'Email worker must re-check consent before sending follow-ups.');
assert(appEmailWorker.includes('welcome_sent_at'), 'Welcome delivery must be idempotently recorded.');
assert(appEmailWorker.includes('Math.pow(2'), 'Email worker must apply exponential retry backoff.');
const appUnsubscribe = read('supabase/functions/slg-app-email-unsubscribe/index.ts');
assert(appUnsubscribe.includes('marketing_consent:false') && appUnsubscribe.includes('followups_enabled:false'), 'Unsubscribe must revoke follow-up consent.');
assert(appUnsubscribe.includes('status:"cancelled"'), 'Unsubscribe must cancel queued follow-up events.');

const products = JSON.parse(read('public/self-love-gym/studio-products.json'));
for (const id of ['self-love-gym-free', 'better-eating']) {
  const app = products.products.find((item) => item.id === id);
  assert(app?.access === 'email_required' && app.access_requires_auth === true, `${id} must require email sign-in.`);
}
const coach = products.products.find((item) => item.id === 'self-love-gym-coach-desk');
assert(coach?.price_usd === 4.99 && coach.subscription_price_id === 'price_1UiItsCnlGzKRSIMKSW16RXl', 'Coach Desk metadata must match the active $4.99 price.');
assert(coach.billing_status === 'stripe_live_dynamic_checkout_configured' && coach.checkout_mode === 'server_created_stripe_checkout_session', 'Coach Desk must identify its live dynamic checkout route.');
assert(!coach.checkout_url, 'Do not publish the inactive legacy $2.99 payment link as a checkout URL.');
assert(coach.tax_registration_status === 'florida_state_sales_tax_active' && coach.stripe_tax_registration_id === 'taxreg_1UiL0ZCnlGzKRSIMus4UKtDn', 'Coach Desk Studio metadata must match the active Florida Stripe Tax registration.');
assert(read('public/self-love-gym/studio/index.html').includes('Coach Desk · $4.99'), 'Studio does not show the $4.99 Coach Desk price.');

const webhook = read('supabase/functions/coach-desk-stripe-webhook/index.ts');
assert(!webhook.includes('EXPECTED_PRICE'), 'Coach Desk webhook must not pin all subscriptions to the retired $2.99 price.');
assert(!webhook.includes('EXPECTED_PAYMENT_LINK'), 'Coach Desk webhook must not require the retired static Payment Link for new checkouts.');
assert(webhook.includes('slg_billing_prices?select=status&stripe_price_id='), 'Webhook must validate dynamic Checkout prices against the billing price registry.');
assert(webhook.includes('["active","legacy"].includes(rows[0]?.status)'), 'Webhook must accept only active or explicitly legacy registered prices.');
assert(webhook.includes('metadata.product_code!=="slg_coach_desk_monthly"'), 'New dynamic Checkout sessions must identify Coach Desk in signed Stripe metadata.');
assert(webhook.includes('metadata.price_id') && webhook.includes('isDeskPrice(priceId)'), 'New dynamic Checkout sessions must validate the signed metadata price against the registered price.');
assert(webhook.includes('LEGACY_PAYMENT_LINK') && webhook.includes('LEGACY_PRICE'), 'Historical $2.99 subscriptions must retain explicit legacy compatibility.');

const app = read('apps-source/self-love-gym/src/App.tsx');
assert(app.includes('coachEmailQueue') && app.includes('coachEmailMailbox'), 'Canonical Coach Desk is missing the mailbox/queue client.');
assert(app.includes('Approve & queue') && app.includes('Cancel'), 'Canonical Coach Desk is missing explicit queue approval/cancellation controls.');
assert(app.includes('completeConnect') && app.includes('sendEmailReply'), 'Canonical Coach Desk is missing OAuth return or inbox reply flow.');
assert(app.includes('INQUIRY ROUTING') && app.includes('assignInquiryToCoach'), 'Admin inquiry-to-coach assignment UI is missing.');

const client = read('apps-source/self-love-gym/src/supabaseClient.ts');
for (const action of ['queue-list', 'queue-update', 'queue-approve', 'queue-cancel', 'inquiry-list', 'inquiry-assign']) {
  assert(client.includes(action), `Coach email client is missing ${action}.`);
}
const emailApi = read('supabase/functions/slg-coach-email/index.ts');
for (const action of ['queue-list', 'queue-update', 'queue-approve', 'queue-cancel', 'inquiry-list', 'inquiry-assign']) {
  assert(emailApi.includes(`action==="${action}"`), `Coach email API is missing ${action}.`);
}
assert(emailApi.includes('locked_at=is.null'), 'Queue changes must reject items already locked by the worker.');

const worker = read('supabase/functions/slg-coach-automation-worker/index.ts');
for (const field of ['client?.joined', 'session?.clientId', 'session?.startTime', 'checkin?.clientId', 'assigned_coach_id']) {
  assert(worker.includes(field), `Worker is missing React field mapping: ${field}`);
}
assert(worker.includes('!item.approved_at'), 'Worker must keep the explicit approval gate before delivery.');
assert(!worker.includes('app_admins?select=user_id'), 'Inquiry follow-ups must not broadcast to every admin.');

const migration = read('supabase/migrations/20261202225721_slg_inquiry_coach_assignment.sql');
assert(migration.includes('assigned_coach_id') && migration.includes('ON DELETE SET NULL'), 'Inquiry assignment migration is incomplete.');

console.log('Self Love Gym route, shared auth, live $4.99 dynamic Stripe checkout metadata, worker mapping and approval/cancel checks passed.');
