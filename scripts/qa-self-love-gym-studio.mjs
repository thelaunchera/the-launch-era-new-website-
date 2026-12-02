import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const file = process.argv[2];
assert.ok(file, "Pass the archived Self Love Gym Studio index.html path");
const html = readFileSync(file, "utf8");
for (const [label, pattern] of [
  ["Better Eating link", /https:\/\/thelaunchera\.com\/eating\//],
  ["owner-only pricing panel", /id="slg-product-pricing"/],
  ["free workout app pricing row", /self-love-gym-free/],
  ["Better Eating pricing row", /better-eating/],
  ["paid draft safety note", /only creates a draft\. It does not enable checkout/],
  ["admin-only Supabase table access", /slg_product_settings/],
]) assert.match(html, pattern, label);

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
