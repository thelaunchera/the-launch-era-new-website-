import {createDirectCheckout} from "./direct-checkout.mjs";
import {createNeonAdapter} from "./neon-adapter.mjs";
// Mount on existing Pop & Peel Worker only after selecting the corresponding DB and Stripe mode.
export function createCheckoutHandler({query,env,authorize,rateLimit,stripeFetch}) {
  const json=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  return async request=>{
    if(request.method!=="POST")return json({error:"Method not allowed"},405);
    const live=env.PP_COMMERCE_MODE==="LIVE";
    const test=env.PP_COMMERCE_MODE==="TEST";
    if((!live&&!test)||(live&&(env.PP_LIVE_CHECKOUT_ENABLED!=="true"||env.PP_NEON_TARGET!=="production"))||(test&&(env.PP_STAGING_CHECKOUT!=="true"||env.PP_DATABASE_IS_STAGING!=="true")))return json({error:"Unavailable"},503);
    if(typeof authorize!=="function"||!await authorize(request))return json({error:"Unauthorized"},401);
    if(typeof rateLimit!=="function"||!await rateLimit(request))return json({error:"Try again later"},429);
    try{
      const raw=await request.text();
      if(raw.length>65536)return json({error:"Request too large"},413);
      const selection=JSON.parse(raw);
      const adapter=createNeonAdapter(query);
      const checkout=createDirectCheckout({...adapter,secret:live?env.STRIPE_LIVE_SECRET_KEY:env.STRIPE_TEST_SECRET_KEY,origin:live?env.PP_LIVE_ORIGIN:env.PP_STAGING_ORIGIN,enabled:true,live,stripeFetch});
      return json(await checkout(selection),200);
    }catch{
      return json({error:"Checkout unavailable or quote changed"},409);
    }
  };
}
