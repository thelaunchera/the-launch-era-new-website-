import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const html = readFileSync("public/self-love-gym/index.html", "utf8");
assert.match(html, /id="slg-confirmation"/, "Self Love Gym confirmation dialog exists");
assert.match(html, /aria-labelledby="slg-confirmation-title"/, "Confirmation dialog has an accessible title");
assert.match(html, /aria-describedby="slg-confirmation-message"/, "Confirmation dialog has an accessible description");
assert.match(html, /confirmationDialog\.showModal\(\)/, "Confirmation uses a native modal dialog");
assert.match(html, /id="slg-confirmation-close"/, "Confirmation has a close action");

assert.match(html, /REQUEST RECEIVED/, "Free app email request uses the confirmation popup");
assert.match(html, /Your Free Workout App access link is on its way/, "Free app popup explains the email delivery");
assert.match(html, /INQUIRY RECEIVED/, "Contact inquiry uses the confirmation popup");
assert.match(html, /We received your inquiry\. We’ll review it and reply by email\./, "Inquiry popup confirms receipt without claiming the acknowledgement email was delivered");
assert.match(html, /contactDialog\.close\(\);\s*showConfirmation\(/, "Contact form closes before opening the confirmation popup");
assert.match(html, /Could not send the message\. Please retry or use the email link\./, "Contact failures remain visible as errors");
assert.match(html, /We couldn't send the access link\. Please try again in a few minutes\./, "Freebie delivery failures remain visible as errors");

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1].trim()).filter(Boolean);
assert.ok(scripts.length, "Landing page contains inline application code");
const temp = mkdtempSync(join(tmpdir(), "slg-confirmation-qa-"));
try {
  for (let i = 0; i < scripts.length; i++) {
    const file = join(temp, `inline-${i}.js`);
    writeFileSync(file, scripts[i]);
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    assert.equal(result.status, 0, `Inline script ${i} syntax failed:\n${result.stderr || result.stdout}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

console.log("Self Love Gym email request and inquiry confirmation checks passed.");
