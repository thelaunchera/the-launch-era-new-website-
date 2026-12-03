import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const file = process.argv[2];
assert.ok(file, "Pass the archived Self Love Gym Studio index.html path");
const html = readFileSync(file, "utf8");
const studioBilling = readFileSync("supabase/functions/slg-studio-billing/index.ts", "utf8");
for (const [label, pattern] of [
  ["Better Eating link", /https:\/\/thelaunchera\.com\/eating\//],
  ["owner-only pricing panel", /id="slg-product-pricing"/],
  ["Coach Desk live pricing panel", /id="slg-coach-desk-pricing"/],
  ["owner-only Coach Desk payment monitoring navigation", /data-page="payments"/],
  ["private Stripe payment monitoring panel", /id="page-payments"/],
  ["Stripe webhook health section", /stripe-events-list/],
  ["Better Eating product card", /Better Eating · FREE/],
  ["admin-only Supabase table access", /slg_product_settings/],
  ["price change scope note", /Price changes apply to new subscriptions/],
]) assert.match(html, pattern, label);
assert.match(studioBilling, /action==="get_coach_payments"/, "Studio billing endpoint must expose owner-only Stripe monitoring");
assert.ok(!studioBilling.includes("api_key_ciphertext") && !studioBilling.includes("webhook_secret_ciphertext"), "Studio endpoint must never return encrypted coach credentials");
const productFile = file.replace(/index\.html$/, "../studio-products.json");
const productData = JSON.parse(readFileSync(productFile, "utf8"));
const productIds = new Set(productData.products.map(product => product.id));
assert.ok(productIds.has("self-love-gym-free"), "Free Workout App must remain in Studio product settings");
assert.ok(productIds.has("better-eating"), "Better Eating must remain in Studio product settings");
assert.ok(productIds.has("self-love-gym-coach-desk"), "Coach Desk must remain in Studio product settings");
const coach = productData.products.find(product => product.id === "self-love-gym-coach-desk");
assert.equal(coach.price_usd, 4.99, "Coach Desk Studio metadata must show $4.99/month");

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1].trim()).filter(Boolean);
assert.ok(scripts.length, "Studio should contain inline scripts");
const dir = mkdtempSync(join(tmpdir(), "slg-studio-qa-"));
try {
  for (let i = 0; i < scripts.length; i++) {
    const path = join(dir, `inline-${i}.mjs`);
    writeFileSync(path, scripts[i]);
    const result = spawnSync(process.execPath, ["--check", path], { encoding: "utf8" });
    assert.equal(result.status, 0, `Inline Studio script ${i} syntax failed:\n${result.stderr || result.stdout}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log("Self Love Gym Studio links, pricing controls and inline JavaScript syntax verified.");
