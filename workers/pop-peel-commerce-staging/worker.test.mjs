import test from "node:test";
import assert from "node:assert/strict";
import worker,{databaseUrl} from "./worker.mjs";
const prod="ep-mute-hall-be5h4hlz.c-9.us-east-2.aws.neon.tech";
const rehearsal="ep-mute-frost-bectwk9u.c-9.us-east-2.aws.neon.tech";
const connection=(host,role="pp_worker")=>"postgresql://"+role+":fixture@"+host+"/neondb?sslmode=require";
test("LIVE only allows production host and least-privileged role",()=>{
 const env={PP_COMMERCE_MODE:"LIVE",PP_NEON_TARGET:"production",DATABASE_URL:connection(prod)};
 assert.equal(databaseUrl(env).hostname,prod);
 assert.throws(()=>databaseUrl({...env,DATABASE_URL:connection(rehearsal)}),/Wrong Pop/);
 assert.throws(()=>databaseUrl({...env,DATABASE_URL:connection(prod,"neondb_owner")}),/Wrong Pop/);
 assert.throws(()=>databaseUrl({...env,PP_NEON_TARGET:"preproduction"}),/Wrong Pop/);
 assert.throws(()=>databaseUrl({...env,DATABASE_URL:connection(prod).replace("sslmode=require","sslmode=disable")}),/Wrong Pop/);
});
test("TEST isolated from production role endpoint",()=>{
 const env={PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",DATABASE_URL:connection(rehearsal)};
 assert.equal(databaseUrl(env).hostname,rehearsal);
 assert.throws(()=>databaseUrl({...env,DATABASE_URL:connection(prod)}),/Wrong Pop/);
});
test("unauthenticated Worker health cannot query Neon or return SQL detail",async()=>{
 const r=await worker.fetch(new Request("https://example.test/health"),{});
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{service:"pop-peel-commerce",status:"online"});
});
test("unknown routes and unauthorised checkout are denied",async()=>{
 const missing=await worker.fetch(new Request("https://example.test/internal/neon-readiness"),{});
 assert.equal(missing.status,404);
 const checkout=await worker.fetch(new Request("https://example.test/checkout",{method:"POST"}),{});
 assert.equal(checkout.status,403);
});
test("webhook fails closed without explicit LIVE release",async()=>{
 const r=await worker.fetch(new Request("https://example.test/stripe/webhook",{method:"POST",body:"{}"}),{});
 assert.equal(r.status,503);
});

test("TEST webhook is disabled unless isolated staging flag and private secret exist",async()=>{
 const env={PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",DATABASE_URL:connection(rehearsal)};
 const request=()=>new Request("https://example.test/stripe/webhook",{method:"POST",body:"{}"});
 assert.equal((await worker.fetch(request(),env)).status,503);
 assert.equal((await worker.fetch(request(),{...env,PP_STAGING_WEBHOOK:"true"})).status,503);
 // Invalid signed fixture returns 400 only after staging authorization and role-gated database access.
 // The secret cannot independently enable the endpoint when the staging flag is absent.
 assert.equal((await worker.fetch(request(),{...env,STRIPE_TEST_WEBHOOK_SECRET:"whsec_fixture"})).status,503);
});
test("TEST webhook cannot be enabled on a production-target database",async()=>{
 const env={PP_COMMERCE_MODE:"TEST",PP_DATABASE_IS_STAGING:"true",PP_STAGING_WEBHOOK:"true",DATABASE_URL:connection(prod),STRIPE_TEST_WEBHOOK_SECRET:"whsec_fixture"};
 const r=await worker.fetch(new Request("https://example.test/stripe/webhook",{method:"POST",body:"{}"}),env);
 assert.equal(r.status,503);
});
test("LIVE webhook requires independent checkout and webhook release flags",async()=>{
 const env={PP_COMMERCE_MODE:"LIVE",PP_NEON_TARGET:"production",DATABASE_URL:connection(prod),STRIPE_WEBHOOK_SECRET:"whsec_fixture"};
 const request=()=>new Request("https://example.test/stripe/webhook",{method:"POST",body:"{}"});
 assert.equal((await worker.fetch(request(),{...env,PP_LIVE_WEBHOOK_ENABLED:"true"})).status,503);
 assert.equal((await worker.fetch(request(),{...env,PP_LIVE_CHECKOUT_ENABLED:"true"})).status,503);
});
