const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const STRIPE_KEY = Deno.env.get("SLG_BILLING_STRIPE_SECRET_KEY") ?? "";
const ALLOWED = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","http://localhost:5173"]);
const cors = (req: Request) => {
  const origin=req.headers.get("origin") ?? "";
  return {"Access-Control-Allow-Origin":ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function requireOwner(req:Request){
  const token=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");
  if(!token||!PROJECT||!SERVICE_KEY)throw new Error("Sign in required");
  const auth=await fetch(PROJECT+"/auth/v1/user",{headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token}});
  if(!auth.ok)throw new Error("Sign in required");
  const user=await auth.json();
  const rows=await db("app_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  if(!Array.isArray(rows)||!rows.length)throw new Error("Studio admin access required");
  return user;
}
async function db(path:string,init:RequestInit={}){
  const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
  const body=await r.text();
  if(!r.ok)throw new Error("Billing database request failed: "+r.status);
  return body?JSON.parse(body):null;
}
function requireLiveStripe(){
  if(!STRIPE_KEY.startsWith("sk_live_"))throw new Error("Add the live The Launch Era Stripe secret as SLG_BILLING_STRIPE_SECRET_KEY in Supabase Edge Function Secrets.");
}
async function stripePost(path:string,params:URLSearchParams,idempotencyKey:string){
  requireLiveStripe();
  const r=await fetch("https://api.stripe.com/v1"+path,{method:"POST",headers:{Authorization:"Bearer "+STRIPE_KEY,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":idempotencyKey},body:params.toString()});
  const data=await r.json();
  if(!r.ok)throw new Error(data?.error?.message??"Stripe could not complete the billing update.");
  return data;
}
async function settings(){
  const rows=await db("slg_billing_settings?select=*&singleton=eq.true&limit=1");
  if(!Array.isArray(rows)||!rows[0])throw new Error("Coach Desk billing settings are not initialized.");
  return rows[0];
}
async function getConfig(){
  const s=await settings();
  const [prices,offers,counts]=await Promise.all([
    db("slg_billing_prices?select=stripe_price_id,amount,currency,billing_interval,status,created_at&order=created_at.desc"),
    db("slg_billing_offers?select=id,code,name,discount_type,discount_value,currency,duration,duration_in_months,max_redemptions,expires_at,active,created_at&order=created_at.desc"),
    db("coach_subscriptions?select=status")
  ]);
  const current=Array.isArray(prices)?prices.find((p:any)=>p.stripe_price_id===s.active_price_id):null;
  const rows=Array.isArray(counts)?counts:[];
  return {ok:true,stripeReady:STRIPE_KEY.startsWith("sk_live_"),currency:s.currency,trialPeriodDays:s.trial_period_days,allowPromotionCodes:s.allow_promotion_codes,activePrice:current,prices:prices??[],offers:offers??[],subscriptionCounts:{active:rows.filter((x:any)=>x.status==="active").length,trialing:rows.filter((x:any)=>x.status==="trialing").length,pastDue:rows.filter((x:any)=>x.status==="past_due").length}};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
  if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
  const origin=req.headers.get("origin")??"";
  if(origin&&!ALLOWED.has(origin))return json(req,{error:"Origin not allowed"},403);
  try{
    await requireOwner(req);
    const body=await req.json().catch(()=>({}));
    const action=String(body.action??"get_config");
    if(action==="get_config")return json(req,await getConfig());
    if(action==="set_trial"){
      const days=Number(body.days);
      if(!Number.isInteger(days)||days<0||days>365)return json(req,{error:"Trial length must be between 0 and 365 days."},422);
      const user=await requireOwner(req);
      await db("slg_billing_settings?singleton=eq.true",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({trial_period_days:days,updated_by:user.id,updated_at:new Date().toISOString()})});
      return json(req,await getConfig());
    }
    if(action==="update_price"){
      requireLiveStripe();
      const amount=Number(body.amountCents);
      if(!Number.isInteger(amount)||amount<50||amount>1000000)return json(req,{error:"Enter a monthly price between $0.50 and $10,000."},422);
      const s=await settings();
      const old=await db("slg_billing_prices?stripe_price_id=eq."+encodeURIComponent(s.active_price_id)+"&select=amount&limit=1");
      if(old?.[0]?.amount===amount)return json(req,{error:"That is already the active price."},409);
      const p=new URLSearchParams();
      p.set("product",s.stripe_product_id);p.set("currency",s.currency);p.set("unit_amount",String(amount));
      p.set("recurring[interval]","month");p.set("tax_behavior","exclusive");
      p.set("nickname","Coach Desk $"+(amount/100).toFixed(2)+"/month + applicable tax");
      p.set("metadata[product_code]","slg_coach_desk_monthly");p.set("metadata[brand]","self_love_gym");p.set("metadata[platform]","thelaunchera");
      const price=await stripePost("/prices",p,"slg-price-"+s.active_price_id+"-"+amount);
      const user=await requireOwner(req);
      await db("slg_billing_prices?stripe_price_id=eq."+encodeURIComponent(s.active_price_id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"legacy"})});
      await db("slg_billing_prices",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({stripe_price_id:price.id,amount,currency:s.currency,billing_interval:"month",status:"active"})});
      await db("slg_billing_settings?singleton=eq.true",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active_price_id:price.id,updated_by:user.id,updated_at:new Date().toISOString()})});
      return json(req,{...(await getConfig()),priceCreated:true,existingSubscriptionsUnchanged:true});
    }
    if(action==="create_offer"){
      requireLiveStripe();
      const code=String(body.code??"").trim().toUpperCase();
      const name=String(body.name??code).trim().slice(0,80);
      const type=body.discountType==="amount"?"amount":"percent";
      const value=Number(body.discountValue);
      const duration=String(body.duration??"once");
      const months=duration==="repeating"?Number(body.durationInMonths):null;
      const max=body.maxRedemptions===""||body.maxRedemptions==null?null:Number(body.maxRedemptions);
      const expiry=body.expiresAt?Math.floor(new Date(String(body.expiresAt)).getTime()/1000):null;
      if(!/^[A-Z0-9_-]{4,24}$/.test(code))return json(req,{error:"Use 4–24 letters, numbers, hyphens or underscores for the code."},422);
      if(!Number.isFinite(value)||value<=0||(type==="percent"&&value>100)||(type==="amount"&&value>10000))return json(req,{error:"Enter a valid discount value."},422);
      if(!["once","repeating","forever"].includes(duration)||(duration==="repeating"&&(!Number.isInteger(months)||months<1||months>24)))return json(req,{error:"Choose a valid discount duration."},422);
      if(max!==null&&(!Number.isInteger(max)||max<1||max>100000))return json(req,{error:"Maximum redemptions must be a positive whole number."},422);
      if(expiry!==null&&(!Number.isFinite(expiry)||expiry<=Math.floor(Date.now()/1000)))return json(req,{error:"The expiry date must be in the future."},422);
      const s=await settings();
      const couponParams=new URLSearchParams();
      couponParams.set("name",name||code);couponParams.set("duration",duration);couponParams.set("applies_to[products][0]",s.stripe_product_id);
      if(type==="percent")couponParams.set("percent_off",String(value));
      else {couponParams.set("amount_off",String(Math.round(value*100)));couponParams.set("currency",s.currency);}
      if(duration==="repeating")couponParams.set("duration_in_months",String(months));
      const coupon=await stripePost("/coupons",couponParams,"slg-coupon-"+code);
      const promoParams=new URLSearchParams();promoParams.set("coupon",coupon.id);promoParams.set("code",code);promoParams.set("active","true");
      if(max!==null)promoParams.set("max_redemptions",String(max));
      if(expiry!==null)promoParams.set("expires_at",String(expiry));
      const promo=await stripePost("/promotion_codes",promoParams,"slg-promo-"+code);
      await db("slg_billing_offers",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({stripe_coupon_id:coupon.id,stripe_promotion_code_id:promo.id,code,name,discount_type:type,discount_value:value,currency:type==="amount"?s.currency:null,duration,duration_in_months:months,max_redemptions:max,expires_at:expiry?new Date(expiry*1000).toISOString():null,active:true})});
      return json(req,{...(await getConfig()),offerCreated:true});
    }
    if(action==="deactivate_offer"){
      requireLiveStripe();
      const id=String(body.id??"");
      const rows=await db("slg_billing_offers?select=id,stripe_promotion_code_id&id=eq."+encodeURIComponent(id)+"&limit=1");
      if(!rows?.[0])return json(req,{error:"Offer not found."},404);
      const p=new URLSearchParams();p.set("active","false");
      await stripePost("/promotion_codes/"+encodeURIComponent(rows[0].stripe_promotion_code_id),p,"slg-disable-promo-"+rows[0].stripe_promotion_code_id);
      await db("slg_billing_offers?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:false})});
      return json(req,await getConfig());
    }
    if(action==="get_coach_payments"){
      const [connections,links,payments,events,subscriptions]=await Promise.all([
        db("coach_owned_stripe_connections?select=coach_id,stripe_account_id,livemode,connection_status,last_sync_at,last_webhook_at,updated_at&order=updated_at.desc"),
        db("coach_owned_payment_links?select=coach_id,id,client_id,name,url,amount_cents,currency,billing_interval,active,created_at&order=created_at.desc&limit=100"),
        db("coach_owned_payments?select=coach_id,id,client_id,description,amount_cents,amount_refunded_cents,currency,status,customer_email,paid_at,created_at&order=created_at.desc&limit=150"),
        db("coach_owned_stripe_events?select=coach_id,stripe_event_id,event_type,event_created,status,processed_at&order=processed_at.desc&limit=100"),
        db("coach_owned_subscriptions?select=coach_id,stripe_subscription_id,status,current_period_end,cancel_at_period_end,updated_at&order=updated_at.desc&limit=100")
      ]);
      const paymentRows=Array.isArray(payments)?payments:[];
      return json(req,{ok:true,connections:connections??[],links:links??[],payments:paymentRows,events:events??[],subscriptions:subscriptions??[],summary:{connectedCoaches:(connections??[]).filter((x:any)=>x.connection_status==="connected").length,paidPayments:paymentRows.filter((x:any)=>["paid","partially_refunded"].includes(x.status)).length,paidVolumeCents:paymentRows.filter((x:any)=>["paid","partially_refunded"].includes(x.status)).reduce((sum:number,x:any)=>sum+Math.max(0,Number(x.amount_cents??0)-Number(x.amount_refunded_cents??0)),0),attentionEvents:(events??[]).filter((x:any)=>x.status!=="processed").length}});
    }
    return json(req,{error:"Unknown billing action."},400);
  }catch(error){
    const message=error instanceof Error?error.message:"Billing request failed";
    const status=message==="Sign in required"?401:message==="Studio admin access required"?403:message.startsWith("Add the live")?503:500;
    return json(req,{error:message},status);
  }
});
