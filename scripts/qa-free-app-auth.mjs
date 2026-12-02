import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const auth = readFileSync("public/shared/slg-free-app-auth.js", "utf8");
const eating = readFileSync("public/eating/index.html", "utf8");

new Script(auth, { filename: "slg-free-app-auth.js" });
assert(auth.includes("/functions/v1/slg-app-auth-link"), "Free-app sign-in must use the dedicated auth-link Edge Function");
assert(!auth.includes("signInWithOtp"), "Free-app sign-in must not use Supabase's built-in OTP email sender");
assert(!auth.includes("location.origin+location.pathname"), "Email redirect must not be derived from the current host or localhost");
assert(auth.includes("COOLDOWN_KEY"), "A per-app cooldown must persist across reloads");
assert(auth.includes("15*60*1000"), "HTTP 429 must activate the 15-minute cooldown");
assert(auth.includes("Date.now()+60000"), "Normal requests must activate a 60-second client cooldown");
assert(auth.includes("state.cooldownUntil-Date.now()+100"), "Persisted cooldown must expire after reload instead of leaving the button disabled");
assert(eating.includes("../shared/slg-free-app-auth.js?v=4"), "Better Eating must load the corrected shared auth asset");
assert(eating.includes('data-app-id="better-eating"'), "Better Eating must retain its own app ID");
assert(!eating.includes("localhost:3000"), "Better Eating must not contain a localhost auth destination");
assert(auth.includes("slg-auth-visual"), "Free-app sign-in must render its photo-led visual");
assert(auth.includes("slg-auth-success"), "Free-app sign-in must show a dedicated email confirmation card");
assert(auth.includes("state.emailSent=true;state.sentEmail=email"), "Confirmation must appear only after the auth email endpoint accepts the request");
assert(auth.includes("Check your inbox") && auth.includes("Revisa tu correo"), "Email confirmation must be localized");
assert(auth.includes("photo-1517836357463-d25dfeac3438"), "Workout must use its own fitness photo");
assert(auth.includes("photo-1490645935967-10de6ba17061"), "Better Eating must use its own food photo");
assert(auth.includes('data-app-id="self-love-gym-free"') && auth.includes('data-app-id="better-eating"'), "Both app-specific visual themes must remain isolated");

console.log("Free-app auth QA passed: dedicated auth-link endpoint, production redirect source, rate-limit cooldowns, Better Eating app identity and JavaScript syntax.");
