import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const products = JSON.parse(readFileSync("public/self-love-gym/studio-products.json", "utf8"));
const webhook = readFileSync("supabase/functions/coach-desk-stripe-webhook/index.ts", "utf8");
const checkout = readFileSync("supabase/functions/slg-coach-desk-checkout/index.ts", "utf8");
const coachApp = readFileSync("apps-source/self-love-gym/src/App.tsx", "utf8");
const landing = readFileSync("public/self-love-gym/index.html", "utf8");
const coach = products.products.find(item => item.id === "self-love-gym-coach-desk");
const livePriceId = "price_1UiItsCnlGzKRSIMKSW16RXl";
const legacyPriceId = "price_1UeFfsCnlGzKRSIMSwIvk1Y4";
const legacyPaymentLink = "plink_1UeFgmCnlGzKRSIMsW9WOjGb";

assert.ok(coach, "Coach Desk product metadata must exist");
assert.equal(products.products.filter(item => item.id === "self-love-gym-coach-desk").length, 1, "Coach Desk must not be duplicated");
assert.equal(coach.billing_period, "month", "Coach Desk must remain a monthly subscription");
assert.equal(Number(coach.price_usd), 4.99, "Coach Desk public price must remain $4.99/month");
assert.equal(coach.subscription_price_id, livePriceId, "Studio metadata must use the verified Stripe LIVE recurring Price");
assert.equal(coach.checkout_mode, "server_created_stripe_checkout_session", "Coach Desk must use a server-created Checkout Session, not a hard-coded Payment Link");
assert.ok(landing.includes("Coach Desk"), "Public landing must describe Coach Desk");
assert.ok(coachApp.includes("function isStripePaymentLink"), "Coach Desk must validate Stripe Payment Link origin safely");
assert.ok(coachApp.includes("hostname === 'buy.stripe.com'"), "Coach Desk must accept only HTTPS Stripe Payment Links");
assert.ok(coachApp.includes("<option>Monthly</option><option>Weekly</option>"), "Coach Desk must retain weekly and monthly membership intervals");
assert.ok(coachApp.includes("cannot verify link ownership, billing frequency or whether a payment succeeded"), "Coach Desk must disclose manual-link verification limits");
assert.ok(!coachApp.includes("StripeConnectPanel") && !coachApp.includes("coach-stripe-connect"), "Canonical Coach Desk must not depend on Stripe Connect");
assert.ok(checkout.includes("checkoutReady=STRIPE_KEY.startsWith(\"sk_live_\")"), "Public checkout must require a LIVE Stripe key");
assert.ok(checkout.includes('price.status==="active"&&price.billing_interval==="month"'), "Public checkout must require an active monthly price");
assert.ok(checkout.includes("checkoutReady});"), "Public checkout config must expose readiness to the landing page");
assert.ok(landing.includes('id="coach-desk-subscribe" type="button" disabled'), "Landing checkout button must remain disabled until config is verified");
assert.ok(!landing.includes("buy.stripe.com/"), "Public Coach Desk subscription must not fall back to a hard-coded Payment Link");

assert.ok(webhook.includes('const LEGACY_PRICE="' + legacyPriceId + '";'), "Webhook must retain the retired Price only for historical events");
assert.ok(webhook.includes('const LEGACY_PAYMENT_LINK="' + legacyPaymentLink + '";'), "Webhook must retain the retired Payment Link only for historical events");
assert.ok(webhook.includes('slg_billing_prices?select=status&stripe_price_id=eq.'), "New checkout prices must be checked against the active/legacy billing registry");
assert.match(webhook, /\["active","legacy"\]\.includes\(rows\[0\]\?\.status\)/, "Webhook must accept only registered active or legacy prices");
assert.ok(webhook.includes('metadata.product_code!=="slg_coach_desk_monthly"'), "New checkout must identify the Coach Desk product");
assert.ok(webhook.includes('metadata.price_id'), "New checkout must carry the registered recurring Price ID");
assert.ok(!webhook.includes("EXPECTED_PRICE") && !webhook.includes("EXPECTED_PAYMENT_LINK"), "Webhook must not rely on stale hard-coded active checkout references");
assert.match(webhook, /crypto\.subtle\.importKey\(["']raw["']/, "Webhook must verify Stripe signatures cryptographically");
assert.ok(webhook.includes('req.headers.get("stripe-signature")'), "Webhook must read the Stripe signature header");
assert.ok(webhook.includes("Math.abs(Date.now()/1000-ts)>300"), "Webhook must reject stale signatures");
assert.ok(webhook.includes("!event.livemode"), "Webhook must ignore non-live events");
assert.ok(webhook.includes('["paid","no_payment_required"].includes(String(obj.payment_status))'), "Checkout entitlement must require paid or explicitly eligible no-payment-required sessions");
assert.ok(webhook.includes('type==="invoice.paid"||type==="invoice.payment_failed"'), "Webhook must handle recurring invoice outcomes");
assert.ok(webhook.includes("created<Number(old.last_stripe_event_created"), "Webhook must reject stale subscription events");
assert.ok(webhook.includes("on_conflict=stripe_subscription_id"), "Subscription writes must be idempotent");

console.log("Coach Desk billing regression passed: $4.99 monthly metadata, verified LIVE Price ID, dynamic registry, legacy-event guard, signature verification, live-mode gate, paid checkout, invoice lifecycle and idempotent updates.");
