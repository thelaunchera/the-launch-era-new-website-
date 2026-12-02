import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const products = JSON.parse(readFileSync("public/self-love-gym/studio-products.json", "utf8"));
const webhook = readFileSync("supabase/functions/coach-desk-stripe-webhook/index.ts", "utf8");
const landing = readFileSync("public/self-love-gym/index.html", "utf8");
const coach = products.products.find(item => item.id === "self-love-gym-coach-desk");

assert.ok(coach, "Coach Desk product metadata must exist exactly once");
assert.equal(products.products.filter(item => item.id === "self-love-gym-coach-desk").length, 1, "Coach Desk must not be duplicated");
assert.equal(coach.billing_period, "month", "Coach Desk must remain a monthly subscription");
assert.ok(Number.isFinite(coach.price_usd) && coach.price_usd > 0, "Coach Desk must have a positive configured price");
assert.match(coach.checkout_url, /^https:\/\/buy\.stripe\.com\//, "Coach Desk must use its configured Stripe Payment Link");
assert.ok(coach.subscription_price_id, "Coach Desk metadata must identify its Stripe recurring Price");
assert.ok(webhook.includes('const EXPECTED_PRICE = "' + coach.subscription_price_id + '";'), "Webhook must validate the same recurring Price ID as Studio metadata");
assert.match(webhook, /const EXPECTED_PAYMENT_LINK = "plink_[A-Za-z0-9]+";/, "Webhook must restrict checkout to the configured Payment Link");
assert.match(webhook, /crypto\.subtle\.importKey\(["']raw["']/, "Webhook must verify Stripe signatures cryptographically");
assert.match(webhook, /stripe-signature/, "Webhook must read the Stripe signature header");
assert.match(webhook, /Math\.abs\(Date\.now\(\)\/1000-ts\)>300/, "Webhook must reject stale signatures");
assert.match(webhook, /if\(!obj \|\| !event\.livemode\)/, "Webhook must ignore non-live events");
assert.match(webhook, /obj\.payment_status!==\"paid\"/, "Checkout entitlement must require a paid Checkout Session");
assert.match(webhook, /customer\.subscription\./, "Webhook must handle subscription lifecycle events");
assert.match(webhook, /invoice\.paid|invoice\.payment_failed/, "Webhook must handle recurring invoice outcomes");
assert.match(webhook, /created < Number\(old\.last_stripe_event_created/, "Webhook must reject stale subscription events");
assert.match(webhook, /on_conflict=stripe_subscription_id/, "Subscription writes must be idempotent");
assert.ok(landing.includes("Coach Desk"), "Public landing must describe Coach Desk");

console.log("Coach Desk billing regression passed: product metadata, Stripe Price ID, payment-link guard, signature verification, paid checkout gate, subscription lifecycle and idempotent updates.");
