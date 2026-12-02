const PROJECT=Deno.env.get("SUPABASE_URL")??"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const STRIPE_KEY=Deno.env.get("STRIPE_SECRET_KEY")??"";
const EXPECT_LIVE=Deno.env.get("STRIPE_LIVEMODE")==="true";
const ALLOWED=new Set(["https://thelaunchera.com","https://www.thelaunchera.com","http://localhost:5173"]);
const cors=(req:Request)=>{const origin=req.headers.get("origin")??"";return {"Access-Control-Allow-Origin":ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function coach(req:Request){
 const token=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");
 if(!token||!PROJECT||!SERVICE_KEY)throw new Error("Sign in required");
 const r=await fetch(PROJECT+"/auth/v1/user",{headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token}});
 if(!r.ok)throw new Error("Sign in required");
 const user=await r.json();
 const approved=await fetch(PROJECT+"/rest/v1/rpc/coach_is_approved",{method:"POST",headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"{}"});
 if(!approved.ok||await approved.json()!==true)throw new Error("Active Coach Desk access required");
 return user;
}
async function db(path:string,init:RequestInit={}){
 const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
 const t=await r.text();if(!r.ok)throw new Error("Database operation failed: "+r.status);return t?JSON.parse(t):null;
}
async function stripe(path:string,params:URLSearchParams,accountId:string,idempotencyKey:string){
 if(!STRIPE_KEY)throw new Error("Stripe credentials are not configured");
 if(EXPECT_LIVE!==STRIPE_KEY.startsWith("sk_live_")||(!EXPECT_LIVE&&!STRIPE_KEY.startsWith("sk_test_")))throw new Error("Stripe key mode mismatch");
 const r=await fetch("https://api.stripe.com"+path,{method:"POST",headers:{Authorization:"Bearer "+STRIPE_KEY,"Stripe-Account":accountId,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":idempotencyKey},body:params.toString()});
 const data=await r.json();if(!r.ok)throw new Error(data?.error?.message??"Stripe checkout could not be created");return data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
 const origin=req.headers.get("origin")??"";if(origin&&!ALLOWED.has(origin))return json(req,{error:"Origin not allowed"},403);
 try{
  const user=await coach(req);const body=await req.json();
  const membershipId=String(body.membershipId??"");const clientId=String(body.clientId??"");
  if(!membershipId||!clientId)return json(req,{error:"Choose a membership and client."},400);
  const accounts=await db("coach_stripe_accounts?coach_id=eq."+encodeURIComponent(user.id)+"&select=*&limit=1");
  const account=accounts?.[0];
  if(!account?.stripe_account_id||!account.charges_enabled||!account.payouts_enabled)return json(req,{error:"Your Stripe account is not ready to accept payments."},409);
  const workspaces=await db("coach_workspaces?user_id=eq."+encodeURIComponent(user.id)+"&select=workspace&limit=1");
  const workspace=workspaces?.[0]?.workspace;
  const membership=Array.isArray(workspace?.memberships)?workspace.memberships.find((row:any)=>row.id===membershipId&&row.clientId===clientId):null;
  const client=Array.isArray(workspace?.clients)?workspace.clients.find((row:any)=>row.id===clientId):null;
  if(!membership||!client)return json(req,{error:"This client membership could not be found in your workspace."},404);
  if(membership.status!=="Active")return json(req,{error:"This membership is paused. Activate it before creating a checkout."},409);
  const services=await db("coach_services?coach_id=eq."+encodeURIComponent(user.id)+"&membership_id=eq."+encodeURIComponent(membershipId)+"&active=eq.true&order=version.desc&select=*&limit=1");
  const service=services?.[0];
  if(!service||!membership.stripePriceId||service.stripe_price_id!==membership.stripePriceId||Number(service.amount)!==Math.round(Number(membership.amount)*100)){
    return json(req,{error:"The membership price needs to be synced again before checkout."},409);
  }
  const mode=service.billing_interval==="one_time"?"payment":"subscription";
  const params=new URLSearchParams();
  params.set("mode",mode);params.set("line_items[0][price]",service.stripe_price_id);params.set("line_items[0][quantity]","1");
  params.set("success_url","https://thelaunchera.com/apps/self-love-gym/?payment=success&session_id={CHECKOUT_SESSION_ID}");
  params.set("cancel_url","https://thelaunchera.com/apps/self-love-gym/?payment=cancelled");
  params.set("client_reference_id",clientId);
  params.set("metadata[coach_user_id]",user.id);params.set("metadata[client_id]",clientId);params.set("metadata[membership_id]",membershipId);
  if(client.email)params.set("customer_email",String(client.email).trim());
  if(mode==="payment"){
    params.set("payment_intent_data[metadata][coach_user_id]",user.id);
    params.set("payment_intent_data[metadata][client_id]",clientId);
    params.set("payment_intent_data[metadata][membership_id]",membershipId);
  }else{
    params.set("subscription_data[metadata][coach_user_id]",user.id);
    params.set("subscription_data[metadata][client_id]",clientId);
    params.set("subscription_data[metadata][membership_id]",membershipId);
  }
  const session=await stripe("/v1/checkout/sessions",params,account.stripe_account_id,"coach-checkout-"+user.id+"-"+membershipId+"-"+crypto.randomUUID());
  return json(req,{ok:true,url:session.url,sessionId:session.id,mode});
 }catch(error){
  const message=error instanceof Error?error.message:"Unable to create checkout";
  const status=message==="Sign in required"?401:message==="Active Coach Desk access required"?403:503;
  return json(req,{error:status===503?"Could not create a secure Stripe checkout. Try again after checking your connection.":message},status);
 }
});
