const PROJECT=Deno.env.get("SUPABASE_URL")??"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const STRIPE_KEY=Deno.env.get("SLG_BILLING_STRIPE_SECRET_KEY")??"";
const ORIGINS=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","http://localhost:5173"]);
const APP="https://thelaunchera.com/self-love-gym/";
const cors=(req:Request)=>{const origin=req.headers.get("origin")??"";return {"Access-Control-Allow-Origin":ORIGINS.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"content-type, apikey, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"}};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}){const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});const t=await r.text();if(!r.ok)throw new Error("Billing configuration unavailable.");return t?JSON.parse(t):null}
async function getConfig(){const rows=await db("slg_billing_settings?select=active_price_id,currency,trial_period_days,allow_promotion_codes&singleton=eq.true&limit=1");if(!rows?.[0])throw new Error("Billing configuration unavailable.");const settings=rows[0];const prices=await db("slg_billing_prices?select=amount,currency,billing_interval,status&stripe_price_id=eq."+encodeURIComponent(settings.active_price_id)+"&limit=1");if(!prices?.[0])throw new Error("Billing price unavailable.");const price=prices[0];const checkoutReady=STRIPE_KEY.startsWith("sk_live_")&&price.status==="active"&&price.billing_interval==="month"&&String(price.currency).toLowerCase()===String(settings.currency).toLowerCase()&&Number.isFinite(Number(price.amount))&&Number(price.amount)>0;return {settings,price,checkoutReady}}
async function stripeCheckout(params:URLSearchParams,requestId:string){if(!STRIPE_KEY.startsWith("sk_live_"))throw new Error("Checkout is not configured.");const r=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{Authorization:"Bearer "+STRIPE_KEY,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":"slg-checkout-"+requestId},body:params.toString()});const data=await r.json();if(!r.ok)throw new Error(data?.error?.message??"Checkout could not be created.");return data}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
 const origin=req.headers.get("origin")??"";if(origin&&!ORIGINS.has(origin))return json(req,{error:"Origin not allowed"},403);
 try{
  const body=await req.json().catch(()=>({}));const action=String(body.action??"config");
  const {settings,price,checkoutReady}=await getConfig();
  if(action==="config")return json(req,{ok:true,amount:price.amount,currency:price.currency,interval:price.billing_interval,trialPeriodDays:settings.trial_period_days,allowPromotionCodes:settings.allow_promotion_codes,checkoutReady});
  if(action!=="create")return json(req,{error:"Unknown checkout action."},400);
  if(!checkoutReady)return json(req,{error:"Checkout is temporarily unavailable."},503);
  const requestId=String(body.requestId??"");
  if(!/^[a-f0-9-]{20,64}$/i.test(requestId))return json(req,{error:"Refresh the page and try again."},422);
  const priceId=settings.active_price_id;if(!priceId||price.status!=="active"||price.billing_interval!=="month")throw new Error("Billing price unavailable.");
  const p=new URLSearchParams();
  p.set("mode","subscription");p.set("line_items[0][price]",priceId);p.set("line_items[0][quantity]","1");
  p.set("success_url",APP+"thanks.html?session_id={CHECKOUT_SESSION_ID}");p.set("cancel_url",APP+"#coach");
  p.set("automatic_tax[enabled]","true");p.set("allow_promotion_codes",String(settings.allow_promotion_codes));
  p.set("payment_method_collection","always");
  p.set("metadata[product_code]","slg_coach_desk_monthly");p.set("metadata[price_id]",priceId);p.set("metadata[trial_period_days]",String(settings.trial_period_days));
  p.set("subscription_data[metadata][product_code]","slg_coach_desk_monthly");p.set("subscription_data[metadata][price_id]",priceId);
  p.set("subscription_data[trial_settings][end_behavior][missing_payment_method]","create_invoice");
  if(settings.trial_period_days>0)p.set("subscription_data[trial_period_days]",String(settings.trial_period_days));
  const session=await stripeCheckout(p,requestId);
  if(!session.url)throw new Error("Stripe did not return a checkout URL.");
  return json(req,{ok:true,url:session.url,sessionId:session.id});
 }catch(error){const message=error instanceof Error?error.message:"Checkout could not be created.";return json(req,{error:message==="Checkout is not configured."?"Checkout is temporarily unavailable.":message},503)}
});
