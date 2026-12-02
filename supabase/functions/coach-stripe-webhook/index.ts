const PROJECT=Deno.env.get("SUPABASE_URL")??"";
const SERVICE_KEY=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
const STRIPE_KEY=Deno.env.get("STRIPE_SECRET_KEY")??"";
const WEBHOOK_SECRET=Deno.env.get("STRIPE_CONNECT_WEBHOOK_SECRET")??"";
const EXPECT_LIVE=Deno.env.get("STRIPE_LIVEMODE")==="true";
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}){
 const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
 const t=await r.text();if(!r.ok)throw new Error("DB_"+r.status);return t?JSON.parse(t):null;
}
async function stripeGet(path:string,accountId:string){
 if(!STRIPE_KEY)throw new Error("STRIPE_KEY_MISSING");
 if(EXPECT_LIVE!==STRIPE_KEY.startsWith("sk_live_")||(!EXPECT_LIVE&&!STRIPE_KEY.startsWith("sk_test_")))throw new Error("STRIPE_KEY_MODE_MISMATCH");
 const r=await fetch("https://api.stripe.com"+path,{headers:{Authorization:"Bearer "+STRIPE_KEY,"Stripe-Account":accountId}});
 const data=await r.json();if(!r.ok)throw new Error("STRIPE_"+r.status);return data;
}
async function verify(raw:string,header:string|null){
 if(!header||!WEBHOOK_SECRET)return false;
 const parts=header.split(",").map(x=>x.trim());const ts=parts.find(x=>x.startsWith("t="))?.slice(2);
 const signatures=parts.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));const stamp=Number(ts);
 if(!Number.isInteger(stamp)||Math.abs(Date.now()/1000-stamp)>300||!signatures.length)return false;
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(WEBHOOK_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(ts+"."+raw)));
 const expected=Array.from(digest).map(x=>x.toString(16).padStart(2,"0")).join("");
 return signatures.some(s=>{
  if(s.length!==expected.length)return false;
  let mismatch=0;for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^s.toLowerCase().charCodeAt(i);
  return mismatch===0;
 });
}
function subscriptionId(invoice:any){
 const id=invoice?.subscription??invoice?.parent?.subscription_details?.subscription??null;
 return typeof id==="string"?id:typeof id?.id==="string"?id.id:null;
}
function periodEnd(sub:any){
 const sec=sub?.current_period_end??sub?.items?.data?.[0]?.current_period_end??null;
 return typeof sec==="number"?new Date(sec*1000).toISOString():null;
}
async function upsertSubscription(coachId:string,accountId:string,sub:any,metadata:any,customerId:string|null,latestInvoice:string|null,eventCreated:number){
 const oldRows=await db("coach_client_subscriptions?stripe_subscription_id=eq."+encodeURIComponent(sub.id)+"&select=event_created&limit=1");
 if(oldRows?.[0]&&Number(oldRows[0].event_created??0)>eventCreated)return;
 const row={coach_id:coachId,stripe_account_id:accountId,stripe_subscription_id:sub.id,stripe_customer_id:customerId,client_id:metadata?.client_id??null,membership_id:metadata?.membership_id??null,status:sub.status??"incomplete",current_period_end:periodEnd(sub),cancel_at_period_end:!!sub.cancel_at_period_end,latest_invoice_id:latestInvoice,event_created:eventCreated,updated_at:new Date().toISOString()};
 await db("coach_client_subscriptions?on_conflict=stripe_subscription_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(row)});
}
async function savePayment(coachId:string,accountId:string,row:any,conflict:string){
 const value=row[conflict];
 if(value){
  const oldRows=await db("coach_payments?"+conflict+"=eq."+encodeURIComponent(value)+"&select=event_created,status&limit=1");
  const old=oldRows?.[0];
  if(old&&Number(old.event_created??0)>Number(row.event_created??0))return;
 }
 await db("coach_payments?on_conflict="+conflict,{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({...row,coach_id:coachId,stripe_account_id:accountId,updated_at:new Date().toISOString()})});
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 if(!PROJECT||!SERVICE_KEY||!WEBHOOK_SECRET)return json({error:"Webhook not configured"},503);
 try{
  const raw=await req.text();
  if(!await verify(raw,req.headers.get("stripe-signature")))return json({error:"Invalid signature"},400);
  const event=JSON.parse(raw);if(!!event.livemode!==EXPECT_LIVE)return json({error:"Unexpected Stripe mode"},400);
  const eventId=String(event.id??"");const type=String(event.type??"");const accountId=String(event.account??"");
  if(!eventId||!accountId)return json({received:true,ignored:true});
  const accountRows=await db("coach_stripe_accounts?stripe_account_id=eq."+encodeURIComponent(accountId)+"&select=coach_id&limit=1");
  const coachId=accountRows?.[0]?.coach_id;if(!coachId)return json({received:true,ignored:true});
  const inserted=await db("coach_stripe_events",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({stripe_event_id:eventId,event_type:type,stripe_account_id:accountId,status:"processing"})});
  if(!inserted?.length){
    const previous=await db("coach_stripe_events?stripe_event_id=eq."+encodeURIComponent(eventId)+"&select=status&limit=1");
    if(previous?.[0]?.status==="processed")return json({received:true,duplicate:true});
    await db("coach_stripe_events?stripe_event_id=eq."+encodeURIComponent(eventId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"processing",error_code:null})});
  }
  const obj=event.data?.object??{};
  if(type==="account.updated"&&(typeof obj.charges_enabled==="boolean"||typeof obj.payouts_enabled==="boolean")){
    const oldAccount=await db("coach_stripe_accounts?stripe_account_id=eq."+encodeURIComponent(accountId)+"&select=last_event_created&limit=1");
    if(!oldAccount?.[0]||Number(oldAccount[0].last_event_created??0)<=Number(event.created??0)){
      await db("coach_stripe_accounts?stripe_account_id=eq."+encodeURIComponent(accountId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({details_submitted:!!obj.details_submitted,charges_enabled:!!obj.charges_enabled,payouts_enabled:!!obj.payouts_enabled,requirements_due:obj.requirements?.currently_due??[],disabled_reason:obj.requirements?.disabled_reason??null,last_event_created:Number(event.created)||0,updated_at:new Date().toISOString()})});
    }
  }else if(type==="account.application.deauthorized"){
    const oldAccount=await db("coach_stripe_accounts?stripe_account_id=eq."+encodeURIComponent(accountId)+"&select=last_event_created&limit=1");
    if(!oldAccount?.[0]||Number(oldAccount[0].last_event_created??0)<=Number(event.created??0)){
      await db("coach_stripe_accounts?stripe_account_id=eq."+encodeURIComponent(accountId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({charges_enabled:false,payouts_enabled:false,disabled_reason:"account_deauthorized",last_event_created:Number(event.created)||0,updated_at:new Date().toISOString()})});
    }
  }else if(type==="payment_intent.succeeded"||type==="payment_intent.payment_failed"){
    const metadata=obj.metadata??{};
    const id=String(obj.id??"");
    // Subscription invoices are recorded from invoice.paid; only Checkout-created
    // one-time payments carry both metadata keys here.
    if(id&&metadata.client_id&&metadata.membership_id){
      await savePayment(coachId,accountId,{stripe_payment_intent_id:id,stripe_charge_id:typeof obj.latest_charge==="string"?obj.latest_charge:null,client_id:metadata.client_id,membership_id:metadata.membership_id,amount:Number(type==="payment_intent.succeeded"?obj.amount_received:obj.amount??0),currency:String(obj.currency??"usd"),status:type==="payment_intent.succeeded"?"succeeded":"failed",payment_type:"one_time",customer_email:obj.receipt_email??null,description:"One-time coaching payment",paid_at:type==="payment_intent.succeeded"?new Date((Number(event.created)||Date.now()/1000)*1000).toISOString():null,event_created:Number(event.created)||0},"stripe_payment_intent_id");
    }
  }else if(type==="invoice.paid"||type==="invoice.payment_failed"){
    const subId=subscriptionId(obj);
    if(subId){
      const sub=await stripeGet("/v1/subscriptions/"+encodeURIComponent(subId),accountId);
      const metadata=sub.metadata??{};
      const amount=Number(type==="invoice.paid"?obj.amount_paid:obj.amount_due??0);
      await savePayment(coachId,accountId,{stripe_invoice_id:obj.id,stripe_payment_intent_id:typeof obj.payment_intent==="string"?obj.payment_intent:null,stripe_subscription_id:subId,client_id:metadata.client_id??null,membership_id:metadata.membership_id??null,amount,currency:String(obj.currency??"usd"),status:type==="invoice.paid"?"succeeded":"failed",payment_type:"subscription",customer_email:obj.customer_email??null,description:"Coaching membership payment",paid_at:type==="invoice.paid"?new Date((Number(event.created)||Date.now()/1000)*1000).toISOString():null,event_created:Number(event.created)||0},"stripe_invoice_id");
      await upsertSubscription(coachId,accountId,sub,metadata,typeof obj.customer==="string"?obj.customer:null,obj.id??null,Number(event.created)||0);
    }
  }else if(type.startsWith("customer.subscription.")){
    const sub=obj;const metadata=sub.metadata??{};
    await upsertSubscription(coachId,accountId,sub,metadata,typeof sub.customer==="string"?sub.customer:null,typeof sub.latest_invoice==="string"?sub.latest_invoice:null,Number(event.created)||0);
  }else if(type==="checkout.session.completed"&&obj.mode==="subscription"&&obj.subscription){
    const metadata=obj.metadata??{};
    const sub=await stripeGet("/v1/subscriptions/"+encodeURIComponent(typeof obj.subscription==="string"?obj.subscription:obj.subscription.id),accountId);
    await upsertSubscription(coachId,accountId,sub,metadata,typeof obj.customer==="string"?obj.customer:null,typeof obj.invoice==="string"?obj.invoice:null,Number(event.created)||0);
  }else if(type==="charge.refunded"){
    const paymentIntent=typeof obj.payment_intent==="string"?obj.payment_intent:null;
    const chargeId=String(obj.id??"");
    const eventCreated=Number(event.created)||0;
    const patch={amount_refunded:Number(obj.amount_refunded??0),status:obj.refunded?"refunded":"partially_refunded",refunded_at:new Date((eventCreated||Date.now()/1000)*1000).toISOString(),event_created:eventCreated,updated_at:new Date().toISOString()};
    let existing:any[]=[];
    if(paymentIntent)existing=await db("coach_payments?stripe_payment_intent_id=eq."+encodeURIComponent(paymentIntent)+"&select=event_created&limit=1");
    else if(chargeId)existing=await db("coach_payments?stripe_charge_id=eq."+encodeURIComponent(chargeId)+"&select=event_created&limit=1");
    if(existing.length){
      if(Number(existing[0].event_created??0)<=eventCreated){
        const field=paymentIntent?"stripe_payment_intent_id":"stripe_charge_id";
        const value=paymentIntent??chargeId;
        await db("coach_payments?"+field+"=eq."+encodeURIComponent(value),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify(patch)});
      }
    }else if(paymentIntent){
      // Webhooks can arrive out of order. Rebuild the payment context from Stripe
      // so a refund event received first still creates the correct final record.
      const intent=await stripeGet("/v1/payment_intents/"+encodeURIComponent(paymentIntent),accountId);
      let metadata=intent.metadata??{};let invoiceId=typeof intent.invoice==="string"?intent.invoice:intent.invoice?.id??null;let subId:string|null=null;let paymentType="one_time";
      if(invoiceId){
        const invoice=await stripeGet("/v1/invoices/"+encodeURIComponent(invoiceId),accountId);
        subId=subscriptionId(invoice);
        if(subId){const sub=await stripeGet("/v1/subscriptions/"+encodeURIComponent(subId),accountId);metadata=sub.metadata??{};paymentType="subscription";}
      }
      if(metadata.client_id&&metadata.membership_id){
        const row={stripe_payment_intent_id:paymentIntent,stripe_charge_id:chargeId||null,stripe_invoice_id:invoiceId,stripe_subscription_id:subId,client_id:metadata.client_id,membership_id:metadata.membership_id,amount:Number(intent.amount_received??obj.amount??0),amount_refunded:Number(obj.amount_refunded??0),currency:String(intent.currency??obj.currency??"usd"),status:obj.refunded?"refunded":"partially_refunded",payment_type:paymentType,customer_email:intent.receipt_email??null,description:paymentType==="subscription"?"Coaching membership payment":"One-time coaching payment",paid_at:new Date((Number(intent.created)||Number(event.created)||Date.now()/1000)*1000).toISOString(),refunded_at:new Date((Number(event.created)||Date.now()/1000)*1000).toISOString(),event_created:eventCreated};
        await savePayment(coachId,accountId,row,invoiceId?"stripe_invoice_id":"stripe_payment_intent_id");
      }
    }
  }
  await db("coach_stripe_events?stripe_event_id=eq."+encodeURIComponent(eventId),{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"processed",processed_at:new Date().toISOString(),error_code:null})});
  return json({received:true});
 }catch(error){
  const message=error instanceof Error?error.message:"PROCESSING_FAILED";
  console.error("Coach Connect webhook failed",message);
  return json({error:"Webhook processing failed; Stripe may retry this event."},500);
 }
});
