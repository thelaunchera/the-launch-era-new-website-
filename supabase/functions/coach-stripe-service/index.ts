const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const STRIPE_KEY = Deno.env.get("STRIPE_SECRET_KEY") ?? "";
const EXPECT_LIVE = Deno.env.get("STRIPE_LIVEMODE") === "true";
const ALLOWED = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","http://localhost:5173"]);
const cors = (req:Request) => {
 const origin=req.headers.get("origin")??"";
 return {"Access-Control-Allow-Origin":ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
};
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
async function stripe(path:string,method="GET",params?:URLSearchParams,accountId?:string,key?:string){
 if(!STRIPE_KEY)throw new Error("Stripe credentials are not configured");
 if(EXPECT_LIVE!==STRIPE_KEY.startsWith("sk_live_")||(!EXPECT_LIVE&&!STRIPE_KEY.startsWith("sk_test_")))throw new Error("Stripe key mode mismatch");
 const headers:Record<string,string>={Authorization:"Bearer "+STRIPE_KEY};
 if(params)headers["Content-Type"]="application/x-www-form-urlencoded";
 if(accountId)headers["Stripe-Account"]=accountId;
 if(key)headers["Idempotency-Key"]=key;
 const r=await fetch("https://api.stripe.com"+path,{method,headers,body:params?.toString()});
 const data=await r.json();if(!r.ok)throw new Error(data?.error?.message??"Stripe request failed");return data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
 if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
 const origin=req.headers.get("origin")??"";if(origin&&!ALLOWED.has(origin))return json(req,{error:"Origin not allowed"},403);
 try{
  const user=await coach(req);const body=await req.json();
  const membershipId=String(body.membershipId??"").trim();
  const name=String(body.name??"").trim().slice(0,80);
  const description=String(body.description??"").trim().slice(0,500);
  const amount=Number(body.amount);
  const interval=String(body.interval??"");
  if(!membershipId||!name||!Number.isFinite(amount)||amount<=0||amount>100000||!["Monthly","Weekly","One-time"].includes(interval))return json(req,{error:"Enter a valid service name, price and billing frequency."},400);
  const accountRows=await db("coach_stripe_accounts?coach_id=eq."+encodeURIComponent(user.id)+"&select=*&limit=1");
  const account=accountRows?.[0];
  if(!account?.stripe_account_id||!account.charges_enabled||!account.payouts_enabled)return json(req,{error:"Connect and finish your Stripe account before syncing prices."},409);
  const amountCents=Math.round(amount*100);
  const billingInterval=interval==="Monthly"?"month":interval==="Weekly"?"week":"one_time";
  const existingRows=await db("coach_services?coach_id=eq."+encodeURIComponent(user.id)+"&membership_id=eq."+encodeURIComponent(membershipId)+"&active=eq.true&order=version.desc&select=*&limit=1");
  const existing=existingRows?.[0];
  if(existing&&Number(existing.amount)===amountCents&&existing.billing_interval===billingInterval){
    if(existing.name!==name||existing.description!==description){
      const update=new URLSearchParams();update.set("name",name);update.set("description",description);
      await stripe("/v1/products/"+encodeURIComponent(existing.stripe_product_id),"POST",update,account.stripe_account_id);
      await db("coach_services?id=eq."+encodeURIComponent(existing.id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({name,description,updated_at:new Date().toISOString()})});
    }
    return json(req,{ok:true,serviceId:existing.id,productId:existing.stripe_product_id,priceId:existing.stripe_price_id,version:existing.version,amount:amountCents/100,interval:billingInterval,reused:true});
  }
  const version=Number(existing?.version??0)+1;
  let productId=existing?.stripe_product_id;
  if(productId){
    const update=new URLSearchParams();update.set("name",name);update.set("description",description);
    await stripe("/v1/products/"+encodeURIComponent(productId),"POST",update,account.stripe_account_id);
  }else{
    const params=new URLSearchParams();params.set("name",name);params.set("description",description);params.set("metadata[coach_user_id]",user.id);params.set("metadata[coach_membership_id]",membershipId);
    const product=await stripe("/v1/products","POST",params,account.stripe_account_id,"coach-product-"+user.id+"-"+membershipId);
    productId=product.id;
  }
  const priceParams=new URLSearchParams();priceParams.set("product",productId);priceParams.set("currency","usd");priceParams.set("unit_amount",String(amountCents));priceParams.set("metadata[coach_user_id]",user.id);priceParams.set("metadata[coach_membership_id]",membershipId);priceParams.set("metadata[version]",String(version));
  if(billingInterval!=="one_time")priceParams.set("recurring[interval]",billingInterval);
  const price=await stripe("/v1/prices","POST",priceParams,account.stripe_account_id,"coach-price-"+user.id+"-"+membershipId+"-"+version+"-"+amountCents+"-"+billingInterval);
  // The database enforces one active price per offer. Retire the previous row
  // before inserting the new version, then compensate if the insert fails.
  if(existing){
    await db("coach_services?id=eq."+encodeURIComponent(existing.id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:false,updated_at:new Date().toISOString()})});
  }
  let inserted:any[]|null=null;
  try{
    inserted=await db("coach_services",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({coach_id:user.id,membership_id:membershipId,name,description,amount:amountCents,currency:"usd",billing_interval:billingInterval,stripe_product_id:productId,stripe_price_id:price.id,version,active:true})});
  }catch(insertError){
    if(existing){
      const activeRows=await db("coach_services?coach_id=eq."+encodeURIComponent(user.id)+"&membership_id=eq."+encodeURIComponent(membershipId)+"&active=eq.true&select=id&limit=1");
      if(!activeRows?.length){
        await db("coach_services?id=eq."+encodeURIComponent(existing.id),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({active:true,updated_at:new Date().toISOString()})});
      }
    }
    const inactiveNewPrice=new URLSearchParams();inactiveNewPrice.set("active","false");
    try{await stripe("/v1/prices/"+encodeURIComponent(price.id),"POST",inactiveNewPrice,account.stripe_account_id);}catch{}
    throw insertError;
  }
  if(existing){
    const inactive=new URLSearchParams();inactive.set("active","false");
    await stripe("/v1/prices/"+encodeURIComponent(existing.stripe_price_id),"POST",inactive,account.stripe_account_id);
  }
  return json(req,{ok:true,serviceId:inserted?.[0]?.id??null,productId,priceId:price.id,version,amount:amountCents/100,interval:billingInterval,reused:false});
 }catch(error){
  const message=error instanceof Error?error.message:"Unable to sync the service price";
  const status=message==="Sign in required"?401:message==="Active Coach Desk access required"?403:503;
  return json(req,{error:status===503?"Could not sync this price with Stripe. Your saved membership was not changed.":message},status);
 }
});
