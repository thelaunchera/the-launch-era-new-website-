// Isolated Stripe TEST webhook on the existing Pop & Peel downloads Worker.
// Reuse the shared signature verifier; no new Worker, customer email, R2 or LIVE route.
import { createStripeWebhook } from "../pop-peel-commerce-staging/stripe-webhook.mjs";
import { createPopPeelNeonQuery } from "./neon.mjs";

const unavailable = () => Response.json({error:"webhook_unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
export async function handleStripeTestWebhook(request,env,{neonFactory,now}={}) {
  // This route is NEVER activated on the production Worker, even if a flag is misconfigured.
  if (env?.PP_NEON_TARGET!=="preproduction" || env?.PP_COMMERCE_MODE!=="TEST" ||
      env?.PP_DATABASE_IS_STAGING!=="true" || env?.PP_STAGING_WEBHOOK!=="true" ||
      !/^whsec_[A-Za-z0-9_+-]+$/.test(env?.STRIPE_TEST_WEBHOOK_SECRET||"")) return unavailable();
  if (request.method!=="POST") return Response.json({error:"method_not_allowed"},{status:405});
  try {
    const query=createPopPeelNeonQuery(env,neonFactory);
    return createStripeWebhook({
      live:false,
      secret:env.STRIPE_TEST_WEBHOOK_SECRET,
      now,
      // TEST database RPC records Stripe event idempotently; no delivery/email callbacks.
      confirm:async({live,event_id,order_id,session_id,payment_intent,amount_total,currency,email})=>{
        if(live!==false) throw Error("LIVE rejected");
        const r=await query("select public.pp_confirm_verified_test_checkout($1::text,$2::uuid,$3::text,$4::text,$5::integer,$6::text,$7::text) as result",
          [event_id,order_id,session_id,payment_intent,amount_total,currency,email]);
        const v=r.rows?.[0]?.result;
        return typeof v==="string"?JSON.parse(v):v;
      }
    })(request);
  }catch{return unavailable();}
}
