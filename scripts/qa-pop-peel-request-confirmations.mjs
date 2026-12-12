import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const read = path => readFileSync(path, "utf8");
const helper = read("public/pop-and-peel/assets/confirmation-modal.js");
const home = read("public/pop-and-peel/index.html");
const mini = read("public/pop-and-peel/planners/mini/index.html");
const bonus = read("public/pop-and-peel/bonus/index.html");

for (const [label, pattern] of [
  ["accessible native dialog", /createElement\(['"]dialog['"]\)/],
  ["dialog labels", /aria-labelledby/],
  ["native modal open", /dialog\.showModal\(\)/],
  ["focusable close action", /pp-confirmation-close/],
  ["single reusable public API", /window\.PPConfirm = Object\.freeze/],
]) assert.match(helper, pattern, label);

assert.match(home, /confirmation-modal\.js\?v=/, "Storefront loads the shared confirmation modal");
assert.match(home, /FREEBIE READY/, "Fitness sticker freebie success opens confirmation");
assert.match(home, /MESSAGE RECEIVED/, "Pop & Peel inquiry success opens confirmation");
assert.match(home, /Your five stickers are ready below/, "Freebie confirmation explains where downloads appear");
assert.match(home, /We received your message\. We’ll review it and reply by email\./, "Inquiry copy confirms receipt without claiming delivery or payment");
assert.match(mini, /id="signupEmail"[^>]*required/, "Mini Planner requires email");
assert.match(mini, /downloads\.thelaunchera\.com\/freebies\/mini-planner/, "Uses existing Neon/Resend Worker");
assert.match(mini, /action:'request'[\s\S]*?verification_pending!==true/, "Request must be acknowledged by server");
assert.match(mini, /action:'confirm'[\s\S]*?planner_ready!==true[\s\S]*?localStorage\.setItem\(accessKey,access\)/, "Only verified activation persists access");
assert.match(mini, /action:'validate'[\s\S]*?planner_ready!==true[\s\S]*?unlocked=true/, "Saved access is validated without OTP");
assert.doesNotMatch(mini, /pop-peel-mini-local-profile-v1|No verification needed/, "Local name/email cannot unlock planner");
assert.match(home, /enteredCardCode\.startsWith\('CARDTEST100'\)[\s\S]*?await submitFreeOrder\(\);return;/, "Card test cannot fall through to paid checkout");
assert.match(bonus, /id="successModal"/, "Bonus Vault retains its previously added success popup");

const targets = [
  ["public/pop-and-peel/assets/confirmation-modal.js", helper],
  ["public/pop-and-peel/index.html", home],
  ["public/pop-and-peel/planners/mini/index.html", mini],
  ["public/pop-and-peel/bonus/index.html", bonus],
];
const temp = mkdtempSync(join(tmpdir(), "pp-confirmation-qa-"));
try {
  for (let i = 0; i < targets.length; i++) {
    const [label, source] = targets[i];
    const scripts = label.endsWith(".js")
      ? [source]
      : [...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
        .filter(match => !/type\s*=\s*["']application\/(?:ld\+json|json)["']/i.test(match[1]))
        .map(match => match[2].trim()).filter(Boolean);
    for (let j = 0; j < scripts.length; j++) {
      const file = join(temp, `source-${i}-${j}.js`);
      writeFileSync(file, scripts[j]);
      const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
      assert.equal(result.status, 0, `${label} inline script ${j} syntax failed:\n${result.stderr || result.stdout}`);
    }
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

console.log("Pop & Peel request and inquiry confirmation source checks passed.");
