import {createDirectCheckout} from "./direct-checkout.mjs";
import {createNeonAdapter} from "./neon-adapter.mjs";
// Mount only in an authenticated, isolated staging worker after binding a staging DB.
export function createCheckoutHandler({query,env,authorize,rateLimit,stripeFetch}) {
  const json=(body,status)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
  return async request=>{
    if (request.method!=="POST") return json({error:"Method not allowed"},405);
    if (env.PP_STAGING_CHECKOUT!=="true" || env.PP_DATABASE_IS_STAGING!=="true") return json({error:"Unavailable"},503);
    if (!await authorize(request)) return json({error:"Unauthorized"},401);
    if (!await rateLimit(request)) return json({error:"Try again later"},429);
    try {
      const raw=await request.text();
      if (raw.length>65536) return json({error:"Request too large"},413);
      const selection=JSON.parse(raw);
      const adapter=createNeonAdapter(query);
      const checkout=createDirectCheckout({...adapter,secret:env.STRIPE_TEST_SECRET_KEY,origin:env.PP_STAGING_ORIGIN,enabled:true,stripeFetch});
      return json(await checkout(selection),200);
    } catch {
      return json({error:"Checkout unavailable or quote changed"},409);
    }
  };
}
