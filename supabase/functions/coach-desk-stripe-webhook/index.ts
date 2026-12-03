// Self Love Gym — platform Coach Desk subscription webhook.
// Dynamic Studio Checkout Sessions are validated against the active/legacy price registry.
// The retired $2.99 Payment Link remains recognized only for historical checkout events.
const PROJECT=Deno.env.get("SUPABASE_URL")??"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const LEGACY_PRICE="price_1UeFfsCnlGzKRSIMSwIvk1Y4";
const LEGACY_PAYMENT_LINK="plink_1UeFgmCnlGzKRSIMsW9WOjGb";
const headers={apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json","cache-control":"no-store"}});
function normalizeEmail(input:unknown){return typeof input==="string"?input.trim().toLowerCase():null}
function periodFrom(obj:any):string|null{
 const candidates=[obj?.current_period_end,...(obj?.items?.data??[]).map((x:any)=>x?.current_period_end)].filter((x:any)=>typeof x==="number"&&x>0);
 return candidates.length?new Date(Math.max(...candidates)*1000).toISOString():null;
}
function monthFrom(timestamp:number):string{
 const d=new Date(timestamp*1000),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString();
}
async function db(path:string,options:RequestInit={}){
 const res=await fetch(PROJECT+"/rest/v1/"+path,{...options,headers:{...headers,...options.headers}});
 if(!res.ok)throw Error("Database request failed: "+res.status);
 return res.status===204?null:await res.json();
}
async function getSecret(){
 const res=await db("rpc/coach_billing_webhook_secret",{method:"POST",body:"{}"});
 if(typeof res!=="string"||!res.startsWith("whsec_"))throw Error("Webhook signing secret not configured");
 return res;
}
async function verify(raw:string,sig:string|null,secret:string){
 if(!sig)return false;
 const fields=sig.split(",").map(x=>x.trim()),t=fields.find(x=>x.startsWith("t="))?.slice(2);
 const signatures=fields.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3)),ts=Number(t);
 if(!Number.isInteger(ts)||Math.abs(Date.now()/1000-ts)>300||!signatures.length)return false;
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const expected=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(t+"."+raw)));
 return signatures.some(hex=>{
  if(!/^[a-f0-9]{64}$/i.test(hex))return false;
  const bytes=new Uint8Array(hex.match(/.{2}/g)!.map(h=>parseInt(h,16)));let delta=0;
  for(let i=0;i<expected.length;i++)delta|=bytes[i]^expected[i];return delta===0;
 });
}
async function isDeskPrice(id:string|null|undefined){
 if(!id)return false;
 if(id===LEGACY_PRICE)return true;
 const rows=await db("slg_billing_prices?select=status&stripe_price_id=eq."+encodeURIComponent(id)+"&limit=1");
 return Array.isArray(rows)&&["active","legacy"].includes(rows[0]?.status);
}
async function getPriceAmount(id:string){
 const rows=await db("slg_billing_prices?select=amount,currency&stripe_price_id=eq."+encodeURIComponent(id)+"&limit=1");
 if(Array.isArray(rows)&&rows[0])return rows[0];
 if(id===LEGACY_PRICE)return {amount:299,currency:"usd"};
 return null;
}
async function getSub(id:string){const rows=await db("coach_subscriptions?stripe_subscription_id=eq."+encodeURIComponent(id)+"&select=*");return Array.isArray(rows)?rows[0]??null:null}
async function writeSub(row:any){await db("coach_subscriptions?on_conflict=stripe_subscription_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(row)})}
function getSubId(data:any){const id=data?.subscription??data?.parent?.subscription_details?.subscription;return typeof id==="string"?id:typeof id?.id==="string"?id.id:null}
function itemPriceId(item:any){return item?.price?.id??item?.pricing?.price_details?.price??item?.plan?.id??null}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 if(!PROJECT||!SERVICE_KEY)return json({error:"Server not configured"},503);
 try{
  const raw=await req.text(),secret=await getSecret();
  if(!await verify(raw,req.headers.get("stripe-signature"),secret))return json({error:"Invalid signature"},400);
  const event=JSON.parse(raw),type=String(event.type??""),obj=event.data?.object;
  if(!obj||!event.livemode)return json({received:true,ignored:true});
  const created=Number(event.created)||0;
  if(type==="checkout.session.completed"){
   const metadata=obj.metadata??{},legacy=obj.payment_link===LEGACY_PAYMENT_LINK;
   const priceId=typeof metadata.price_id==="string"?metadata.price_id:legacy?LEGACY_PRICE:null;
   // New checkouts must identify Coach Desk and use a price registered as active/legacy.
   if(obj.mode!=="subscription"||(!legacy&&metadata.product_code!=="slg_coach_desk_monthly")||!await isDeskPrice(priceId))return json({received:true,ignored:true});
   const id=getSubId(obj),customer=typeof obj.customer==="string"?obj.customer:obj.customer?.id,email=normalizeEmail(obj.customer_details?.email??obj.customer_email);
   if(!id||!customer||!email||!["paid","no_payment_required"].includes(String(obj.payment_status)))return json({received:true,pending:true});
   const old=await getSub(id);if(old?.stripe_customer_id&&old.stripe_customer_id!==customer)throw Error("Customer mismatch");
   const trialDays=Math.max(0,Math.min(365,Number(metadata.trial_period_days)||0));
   const status=obj.payment_status==="no_payment_required"&&trialDays>0?"trialing":"active";
   const period=trialDays>0?new Date(((Number(obj.created)||created)+trialDays*86400)*1000).toISOString():monthFrom(Number(obj.created)||created);
   await writeSub({stripe_subscription_id:id,stripe_customer_id:customer,email,price_id:priceId,checkout_verified:true,status,current_period_end:old?.current_period_end??period,last_stripe_event_created:Math.max(created,old?.last_stripe_event_created??0),checkout_completed_at:new Date((Number(obj.created)||created)*1000).toISOString(),updated_at:new Date().toISOString()});
   const amount=await getPriceAmount(priceId),priceLabel=amount?"$"+(amount.amount/100).toFixed(2)+"/month":"Coach Desk";
   await db("slg_studio_notifications",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({kind:"subscription",title:"New Coach Desk subscription",body:email+(status==="trialing"?" started a "+trialDays+"-day trial.":" subscribed to "+priceLabel+".")})});
  }else if(type.startsWith("customer.subscription.")){
   const id=obj.id,old=await getSub(id),items=obj.items?.data??[];let priceId:string|null=null;
   for(const item of items){const candidate=itemPriceId(item);if(await isDeskPrice(candidate)){priceId=candidate;break}}
   priceId=priceId??old?.price_id??null;
   if(!priceId||!await isDeskPrice(priceId))return json({received:true,ignored:true});
   const customer=typeof obj.customer==="string"?obj.customer:obj.customer?.id;
   if(!id||!customer||(old?.stripe_customer_id&&old.stripe_customer_id!==customer))throw Error("Subscription customer mismatch");
   if(old&&created<Number(old.last_stripe_event_created||0))return json({received:true,stale:true});
   let status=type==="customer.subscription.deleted"?"canceled":String(obj.status??"incomplete");
   if(!["active","trialing","past_due","canceled","unpaid","incomplete","incomplete_expired","paused"].includes(status))status="incomplete";
   await writeSub({stripe_subscription_id:id,stripe_customer_id:customer,email:old?.email??null,price_id:priceId,status,checkout_verified:old?.checkout_verified??false,current_period_end:periodFrom(obj)??old?.current_period_end??null,last_stripe_event_created:created,updated_at:new Date().toISOString()});
  }else if(type==="invoice.paid"||type==="invoice.payment_failed"){
   const id=getSubId(obj);if(!id)return json({received:true,ignored:true});
   const old=await getSub(id);if(!old||!await isDeskPrice(old.price_id))return json({received:true,ignored:true});
   if(created<Number(old.last_stripe_event_created||0))return json({received:true,stale:true});
   let lineEnd:number|null=null;
   for(const line of obj.lines?.data??[]){const candidate=itemPriceId(line);if(await isDeskPrice(candidate)&&typeof line.period?.end==="number")lineEnd=Math.max(lineEnd??0,line.period.end)}
   await writeSub({...old,status:type==="invoice.paid"?"active":"past_due",current_period_end:lineEnd?new Date(lineEnd*1000).toISOString():old.current_period_end,last_stripe_event_created:created,updated_at:new Date().toISOString()});
  }
  return json({received:true});
 }catch(e){
  console.error("Coach Desk webhook processing failed",e instanceof Error?e.message:"unknown");
  return json({error:"Webhook processing unavailable"},503);
 }
});
