// Self Love Gym — Coach Desk Stripe webhook
// Webhook signature verification is mandatory. Secrets are stored encrypted in Supabase Vault.
const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const EXPECTED_PRICE = "price_1UeFfsCnlGzKRSIMSwIvk1Y4";
const EXPECTED_PAYMENT_LINK = "plink_1UeFgmCnlGzKRSIMsW9WOjGb";
const headers = {
  "apikey": SERVICE_KEY,
  "Authorization": "Bearer " + SERVICE_KEY,
  "Content-Type": "application/json"
};
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status,headers:{"content-type":"application/json","cache-control":"no-store"}});
function normalizeEmail(input: unknown) {
  return typeof input === "string" ? input.trim().toLowerCase() : null;
}
function periodFrom(obj: any): string | null {
  let sec = obj?.items?.data?.find((it:any) => (it?.price?.id ?? it?.plan?.id)===EXPECTED_PRICE)?.current_period_end
    ?? obj?.current_period_end ?? null;
  if (typeof sec !== "number" || sec <= 0) return null;
  return new Date(sec * 1000).toISOString();
}
function monthFrom(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day,last));
  return d.toISOString();
}
async function db(path: string, options: RequestInit={}) {
  const res=await fetch(PROJECT + "/rest/v1/" + path,{...options,headers:{...headers,...options.headers}});
  if (!res.ok) throw Error("Database request failed: " + res.status);
  return res.status===204?null:await res.json();
}
async function getSecret() {
  const res=await db("rpc/coach_billing_webhook_secret",{method:"POST",body:"{}"});
  if(typeof res!=="string" || !res.startsWith("whsec_")) throw Error("Webhook signing secret not configured");
  return res;
}
async function verify(raw: string, sig: string | null, secret: string) {
  if(!sig) return false;
  const fields=sig.split(",").map(k=>k.trim());
  const t=fields.find(x=>x.startsWith("t="))?.slice(2);
  const signatures=fields.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));
  const ts=Number(t);
  if(!Number.isInteger(ts)||Math.abs(Date.now()/1000-ts)>300||signatures.length===0)return false;
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signed=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(t+"."+raw));
  const expected=new Uint8Array(signed);
  return signatures.some(hex=>{
    if(!/^[a-f0-9]{64}$/i.test(hex))return false;
    const bytes=new Uint8Array(hex.match(/.{2}/g)!.map(h=>parseInt(h,16)));
    let delta=0;for(let i=0;i<expected.length;i++)delta|=bytes[i]^expected[i];
    return delta===0;
  });
}
async function getSub(id: string) {
  const rows=await db("coach_subscriptions?stripe_subscription_id=eq."+encodeURIComponent(id)+"&select=*",{method:"GET"});
  return Array.isArray(rows)?rows[0]??null:null;
}
async function writeSub(row:any) {
  await db("coach_subscriptions?on_conflict=stripe_subscription_id",{method:"POST",headers:{"Prefer":"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(row)});
}
function getSubId(data:any) {
 const id=data?.subscription??data?.parent?.subscription_details?.subscription??null;
 return typeof id==="string"?id:typeof id?.id==="string"?id.id:null;
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST") return json({error:"Method not allowed"},405);
 if(!PROJECT||!SERVICE_KEY)return json({error:"Server not configured"},503);
 try {
   const raw=await req.text();
   const secret=await getSecret();
   if(!await verify(raw,req.headers.get("stripe-signature"),secret))return json({error:"Invalid signature"},400);
   const event=JSON.parse(raw);
   const type=String(event.type??"");
   const obj=event.data?.object;
   if(!obj || !event.livemode) return json({received:true,ignored:true});
   const created=Number(event.created)||0;
   if(type==="checkout.session.completed"){
     if(obj.mode!=="subscription"||obj.payment_link!==EXPECTED_PAYMENT_LINK)return json({received:true,ignored:true});
     const id=getSubId(obj);
     const customer=typeof obj.customer==="string"?obj.customer:obj.customer?.id;
     const email=normalizeEmail(obj.customer_details?.email??obj.customer_email);
     if(!id||!customer||!email||obj.payment_status!=="paid")return json({received:true,pending:true});
     const old=await getSub(id);
     if(old?.stripe_customer_id && old.stripe_customer_id!==customer)throw Error("Customer mismatch");
     const next={
       stripe_subscription_id:id,stripe_customer_id:customer,
       email,price_id:EXPECTED_PRICE,checkout_verified:true,
        checkout_completed_at:old?.checkout_completed_at??new Date((created||Number(obj.created)||Math.floor(Date.now()/1000))*1000).toISOString(),
       status:old?.status==="canceled"?"canceled":old?.status==="past_due"?"past_due":"active",
       current_period_end:old?.current_period_end ?? monthFrom(obj.created||created),
       last_stripe_event_created:Math.max(created,old?.last_stripe_event_created??0),
       updated_at:new Date().toISOString()
     };
     await writeSub(next);
     await db("slg_studio_notifications",{method:"POST",headers:{"Prefer":"return=minimal"},body:JSON.stringify({kind:"subscription",title:"New Coach Desk subscription",body:email+" completed the $2.99/month checkout."})});
   } else if(type.startsWith("customer.subscription.")){
     const id=obj.id;
     const item=obj.items?.data?.find((x:any)=>(x?.price?.id??x?.plan?.id)===EXPECTED_PRICE);
     const old=await getSub(id);
     if(!item&&!old)return json({received:true,ignored:true});
     const customer=typeof obj.customer==="string"?obj.customer:obj.customer?.id;
     if(!id||!customer||old?.stripe_customer_id&&old.stripe_customer_id!==customer)throw Error("Subscription customer mismatch");
     if(old && created < Number(old.last_stripe_event_created||0))return json({received:true,stale:true});
     let status=type==="customer.subscription.deleted"?"canceled":String(obj.status??"incomplete");
     if(!["active","trialing","past_due","canceled","unpaid","incomplete","incomplete_expired","paused"].includes(status))status="incomplete";
     const next={
       stripe_subscription_id:id,stripe_customer_id:customer,
       email:old?.email??null,price_id:EXPECTED_PRICE,
       status,checkout_verified:old?.checkout_verified??false,
       current_period_end:periodFrom(obj)??old?.current_period_end??null,
       last_stripe_event_created:created,updated_at:new Date().toISOString()
     };
     await writeSub(next);
   } else if(type==="invoice.paid"||type==="invoice.payment_failed"){
     const id=getSubId(obj);if(!id)return json({received:true,ignored:true});
     const old=await getSub(id);if(!old||old.price_id!==EXPECTED_PRICE)return json({received:true,ignored:true});
     if(created < Number(old.last_stripe_event_created||0))return json({received:true,stale:true});
     const period = obj.lines?.data?.filter((line:any)=>(line.price?.id??line.pricing?.price_details?.price)===EXPECTED_PRICE)
       ?.map((line:any)=>line.period?.end).filter((t:any)=>typeof t==="number").sort((a:number,b:number)=>b-a)[0];
     await writeSub({...old,
        status:type==="invoice.paid"?"active":"past_due",
        current_period_end:typeof period==="number"?new Date(period*1000).toISOString():old.current_period_end,
        last_stripe_event_created:created,updated_at:new Date().toISOString()});
   }
   return json({received:true});
 } catch(e) {
   // No secrets or customer PII are returned or logged.
   console.error("Coach Desk webhook processing failed",e instanceof Error?e.message:"unknown");
   return json({error:"Webhook processing unavailable"},503);
 }
});
