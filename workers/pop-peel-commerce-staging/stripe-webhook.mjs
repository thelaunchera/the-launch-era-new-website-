// Server-only: verify Stripe's raw-body signature before parsing or touching Neon.
const encoder=new TextEncoder();
const json=(body,status)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const isUuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const hexBytes=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
export async function verifyStripeSignature(raw,header,secret,now=Math.floor(Date.now()/1000)){
  if(typeof raw!=="string"||typeof header!=="string"||header.length>2048||typeof secret!=="string"||!secret.startsWith("whsec_"))return false;
  const entries=header.split(",").map(s=>s.trim().split("="));
  const ts=entries.find(([k])=>k==="t")?.[1];
  const sigs=entries.filter(([k,v])=>k==="v1"&&/^[0-9a-f]{64}$/i.test(v||"")).map(([,v])=>v);
  if(!ts||!/^[0-9]{10,11}$/.test(ts)||Math.abs(now-Number(ts))>300||!sigs.length)return false;
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
  const payload=encoder.encode(ts+"."+raw);
  for(const sig of sigs){if(await crypto.subtle.verify("HMAC",key,hexBytes(sig),payload))return true;}
  return false;
}
export function createStripeWebhook({confirm,finish,sendEmail,revokeRefund,secret,now,live=true}){
  return async request=>{
    if(request.method!=="POST")return json({error:"Method not allowed"},405);
    try{
      const raw=await request.text();
      if(raw.length>131072)return json({error:"Payload too large"},413);
      if(!await verifyStripeSignature(raw,request.headers.get("Stripe-Signature"),secret,now?.()))return json({error:"Invalid signature"},400);
      const event=JSON.parse(raw);
      if(typeof live!=="boolean"||event.livemode!==live)return json({error:"Wrong event mode"},422);
      if(event.type==="charge.refunded"){
        const charge=event.data?.object;
        if(!live||!charge||charge.object!=="charge"||charge.livemode!==true||
           !/^evt_[A-Za-z0-9]+$/.test(event.id||"")||!/^ch_[A-Za-z0-9]+$/.test(charge.id||"")||
           !/^pi_[A-Za-z0-9]+$/.test(charge.payment_intent||"")||
           charge.currency!=="usd"||!Number.isSafeInteger(charge.amount)||charge.amount<89||
           !Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded!==charge.amount||
           charge.refunded!==true)return json({received:true,ignored:true},200);
        if(typeof revokeRefund!=="function")return json({error:"Refund revocation unavailable"},503);
        const revoked=await revokeRefund({event_id:event.id,payment_intent:charge.payment_intent});
        if(!revoked||typeof revoked.matched!=="boolean")return json({error:"Refund revocation pending"},503);
        return json({received:true,refund:revoked.matched?"access_revoked":"no_matching_order"},200);
      }
      if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type))return json({received:true,ignored:true},200);
      const s=event.data?.object;
      if(typeof live!=="boolean"||event.livemode!==live)return json({error:"Wrong event mode"},422);
      if(!s||s.object!=="checkout.session"||s.livemode!==live||s.mode!=="payment"||s.payment_status!=="paid")return json({received:true,ignored:true},200);
      const order=s.metadata?.order_id;
      const email=s.customer_details?.email||s.customer_email;
      if(!/^evt_[A-Za-z0-9]+$/.test(event.id||"")||!(live?/^cs_live_[A-Za-z0-9]+$/:/^cs_test_[A-Za-z0-9]+$/).test(s.id||"")||!/^pi_[A-Za-z0-9]+$/.test(s.payment_intent||"")||!isUuid(order)||s.client_reference_id!==order||s.metadata?.store!=="pop-peel"||!Number.isSafeInteger(s.amount_total)||s.amount_total<89||s.amount_total>100000||s.currency!=="usd"||typeof email!=="string"||email.length>254)return json({error:"Payment mismatch"},422);
      if(s.amount_subtotal!==s.amount_total||s.total_details?.amount_tax!==0||s.automatic_tax?.enabled!==false)return json({error:"Unexpected tax or total"},422);
      const result=await confirm({live,event_id:event.id,order_id:order,session_id:s.id,payment_intent:s.payment_intent,amount_total:s.amount_total,currency:s.currency,email});
      if(!result?.paid||result.order_id!==order)return json({error:"Payment not recorded"},503);
      if(!live){
        if(result.send!==false||result.delivery_status!=="test_suppressed")return json({error:"Unsafe TEST result"},503);
        return json({received:true,delivery:"test_suppressed"},200);
      }
      if(!result.send){
        if(result.delivery_status==="sent")return json({received:true,delivery:"sent"},200);
        // Preserve Stripe's retry path instead of falsely acknowledging an unsent email.
        return json({error:"Delivery pending"},503);
      }
      if(result.email!==email||typeof result.html!=="string"||!result.html)return json({error:"Invalid delivery payload"},503);
      const messageId=await sendEmail({order_id:order,to:result.email,locale:result.locale,html:result.html});
      if(!messageId||!await finish({order_id:order,message_id:messageId}))return json({error:"Delivery confirmation pending"},503);
      return json({received:true,delivery:"sent"},200);
    }catch{return json({error:"Processing unavailable"},503);}
  };
}
