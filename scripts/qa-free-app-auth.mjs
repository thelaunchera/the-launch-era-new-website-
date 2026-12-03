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
assert(eating.includes("../shared/slg-free-app-auth.js?v=6"), "Better Eating must load the corrected shared auth asset");
assert(eating.includes('data-app-id="better-eating"'), "Better Eating must retain its own app ID");
assert(!eating.includes("localhost:3000"), "Better Eating must not contain a localhost auth destination");
assert(auth.includes("slg-auth-visual"), "Free-app sign-in must render its photo-led visual");
assert(auth.includes("function showToast(message,kind=\"success\")"), "Free-app auth must show accessible popup confirmations");
assert(auth.includes("aria-live"), "Popup confirmations must be announced to assistive technology");
assert(auth.includes("showToast(msg.textContent,\"success\")"), "Successful code requests must show a confirmation banner");
assert(auth.includes("showToast(msg.textContent,\"error\")"), "Failed code requests and invalid codes must show an error banner");
assert(auth.includes("showToast(t(\"verified\"),\"success\")"), "Successful OTP verification must show a confirmation banner");
assert(auth.includes('id="slg-auth-resend"'), "The code step must provide a resend action");
assert(auth.includes("async function resendCode()"), "Resending must reuse the same app-specific OTP flow");
assert(auth.includes("q(\"slg-auth-resend\").disabled=state.busy||state.cooldownUntil>Date.now()"), "Resend must respect the active cooldown");
assert(auth.includes("Tu correo quedó verificado."), "OTP confirmation must be localized in Spanish");
assert(auth.includes("photo-1517836357463-d25dfeac3438"), "Workout must use its own fitness photo");
assert(auth.includes("photo-1490645935967-10de6ba17061"), "Better Eating must use its own food photo");
assert(auth.includes('data-app-id="self-love-gym-free"') && auth.includes('data-app-id="better-eating"'), "Both app-specific visual themes must remain isolated");

const account = readFileSync("public/eating/account.html", "utf8");
new Script(account.slice(account.indexOf("<script>(()=>") + 8, account.lastIndexOf("</script>")), { filename: "better-eating-account.js" });
assert(account.includes("/functions/v1/slg-app-auth-link"), "Better Eating account must use the shared OTP email sender");
assert(account.includes("verifyOtp({email:pendingEmail,token,type:verificationType})"), "Better Eating account must verify the six-digit code");
assert(!account.includes("signInWithOtp"), "Better Eating account must not send a separate magic-link email");
assert(account.includes("font:16px/1.5 system-ui"), "Better Eating account email input must not trigger iPhone Safari auto-zoom");
console.log("Free-app auth QA passed: shared OTP endpoint, rate-limit cooldowns, Better Eating identity and account OTP flow, and JavaScript syntax.");
