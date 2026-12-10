// Static QA for the single-use free sticker checkout. Never creates orders or sends email.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Script} from "node:vm";
const html=readFileSync("public/pop-and-peel/index.html","utf8");
let inline=0;
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
  if(/\bsrc\s*=/.test(m[1])||/application\/ld\+json/i.test(m[1]))continue;
  new Script(m[2],{filename:"pop-and-peel/index.html:inline-"+inline++});
}
assert.ok(inline>=3,"Shop inline JavaScript must compile");
assert.match(html,/id="ppFreeCheckoutEmail"[^>]*type="email"/);
assert.match(html,/activePromoCode==='BUILDTEST100'/);
assert.match(html,/WORKER_COMMERCE\+'\/free-checkout'/);
assert.match(html,/promoQuote\?\.total_cents===0/);
const worker=readFileSync("workers/pop-peel-downloads/commerce-routes.mjs","utf8");
assert.match(worker,/function freeCheckoutReady\(env\)/);
assert.match(worker,/PP_FREE_CHECKOUT_ENABLED==="true"/);
assert.ok(worker.includes('if(path==="/commerce/free-checkout"){'));
assert.match(worker,/adapter\.redeemFree\(s\)/);
assert.match(worker,/resendFreeOrder\(env,order\)/);
assert.match(worker,/Idempotency-Key":"pop-peel-free\//);
const adapter=readFileSync("workers/pop-peel-commerce-staging/neon-adapter.mjs","utf8");
assert.match(adapter,/pp_free_checkout_redeem/);
assert.match(adapter,/pp_free_checkout_delivery_failed/);
const sql=readFileSync("docs/pop-peel/commerce-r2/20261210-buildtest100-free-checkout.sql","utf8");
assert.match(sql,/pp_free_checkout_redeem/);
assert.match(sql,/free_confirmed_at/);
assert.match(sql,/shop_checkout_attempts_expected_total_cents_check/);
console.log("Pop & Peel free checkout static safety QA passed; "+inline+" inline scripts compiled.");
