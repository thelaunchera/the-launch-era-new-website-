import {paidExtras} from "./paid-extras.ts";
import {paidArtwork} from "./paid-artwork.ts";

const ENV=(n:string)=>Deno.env.get(n)||"";
const origin="https://thelaunchera.com";
const project=ENV("SUPABASE_URL");
const key=ENV("SUPABASE_SERVICE_ROLE_KEY");
const enc=new TextEncoder();
const headers={"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json"};
const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"content-type, apikey, authorization","Cache-Control":"no-store","Referrer-Policy":"no-referrer"};
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const slug=/^[a-z0-9][a-z0-9_-]{0,160}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
const hex=(v:ArrayBuffer)=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,"0")).join("");
const sha=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const hkey=async(secret:string)=>crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
async function tokenFor(id:string){const b=await crypto.subtle.sign("HMAC",await hkey(ENV("POP_PEEL_ACCESS_SECRET")),enc.encode("pop-peel-v1:"+id));return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function api(path:string,method="GET",data?:unknown){const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...headers,"Prefer":"return=representation"},body:data===undefined?undefined:JSON.stringify(data)});if(!r.ok)throw Error("Database request failed: "+r.status);return r.status===204?null:await r.json()}
const rpc=(name:string,data:unknown)=>api("rpc/"+name,"POST",data);
async function notifyAdmin(eventKey:string,eventType:"purchase"|"freebie",email:string|null,detail:string,amountCents:number|null=null,currency="USD",metadata:Record<string,unknown>={}) {
  try {
    const inserted=await fetch(project+"/rest/v1/studio_notifications?on_conflict=event_key",{method:"POST",headers:{...headers,"Prefer":"resolution=ignore-duplicates,return=representation"},body:JSON.stringify({event_key:eventKey,event_type:eventType,title:eventType==="purchase"?"New purchase · Pop & Peel Studio":"New freebie request · Pop & Peel Studio",message:detail,customer_email:email,amount_cents:amountCents,currency:String(currency||"USD").toUpperCase(),metadata})});
    if(!inserted.ok)throw Error("Notification insert failed");
    const rows=await inserted.json();if(!Array.isArray(rows)||!rows[0])return;
    const id=rows[0].id;
    const settings=await api("studio_settings?key=eq.admin_notification_email&select=value");
    const to=typeof settings?.[0]?.value==="string"?settings[0].value:"";
    const mailKey=ENV("RESEND_API_KEY");
    if(!to||!mailKey){await api("studio_notifications?id=eq."+param(id),"PATCH",{email_status:"not_configured"});return;}
    const amount=Number.isSafeInteger(amountCents)&&amountCents!==null?new Intl.NumberFormat("en-US",{style:"currency",currency:String(currency||"USD").toUpperCase()}).format(amountCents/100):"—";
    const textBody=[detail,"Buyer: "+(email||"Not provided"),"Amount: "+amount,"Reference: "+String(metadata.order_id||metadata.request_id||id)].join("\n");
    const safe=(v:string)=>v.replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]||ch));
    const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+mailKey,"Content-Type":"application/json","Idempotency-Key":"pp-admin-notice-"+id},body:JSON.stringify({from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],subject:eventType==="purchase"?"New purchase at Pop & Peel Studio":"New freebie request at Pop & Peel Studio",text:textBody,html:"<div style=\"font-family:Arial,sans-serif;color:#242124;line-height:1.6\"><h2>"+(eventType==="purchase"?"New purchase":"New freebie request")+"</h2><p>"+safe(detail)+"</p><p><b>Buyer:</b> "+safe(email||"Not provided")+"<br><b>Amount:</b> "+safe(amount)+"<br><b>Reference:</b> "+safe(String(metadata.order_id||metadata.request_id||id))+"</p><p>Pop &amp; Peel Studio</p></div>",reply_to:"hello@thelaunchera.com"}),signal:AbortSignal.timeout(12000)});
    const payload=await sent.json().catch(()=>({}));
    if(!sent.ok||typeof payload.id!=="string")throw Error("Resend notification failed");
    await api("studio_notifications?id=eq."+param(id),"PATCH",{email_status:"sent",email_provider_id:payload.id,email_sent_at:new Date().toISOString()});
  } catch(e) { console.error("Studio admin notification failed",e instanceof Error?e.message:"unknown"); }
}
const param=(s:string)=>encodeURIComponent(s);
async function stripe(path:string,method="GET",data?:URLSearchParams,idempotency?:string){const r=await fetch("https://api.stripe.com/v1/"+path,{method,headers:{"Authorization":"Bearer "+ENV("STRIPE_SECRET_KEY"),...(data?{"Content-Type":"application/x-www-form-urlencoded"}:{}),...(idempotency?{"Idempotency-Key":idempotency}:{})},body:data});if(!r.ok)throw Error("Stripe request failed: "+r.status);return await r.json()}
function secretsReady(){return !!(key&&project&&ENV("STRIPE_SECRET_KEY")&&ENV("STRIPE_WEBHOOK_SECRET")&&ENV("MAKE_API_TOKEN")&&ENV("POP_PEEL_ACCESS_SECRET").length>=32&&ENV("POP_PEEL_RETRY_SECRET").length>=32)}
function paymentMode(){const k=ENV("STRIPE_SECRET_KEY");return /^[sr]k_live_/.test(k)?"live":/^[sr]k_test_/.test(k)?"test":"unconfigured"}
async function bridgeConfig(){const c=await rpc("shop_checkout_bridge_config",{});return c?.ready===true&&typeof c.endpoint==="string"&&/^https:\/\/hook\.us2\.make\.com\/[a-zA-Z0-9_-]+$/.test(c.endpoint)?c:null}
async function enabled(){const config=await bridgeConfig();if(config){const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}if(!secretsReady()||paymentMode()==="unconfigured")return false;const live=paymentMode()==="live";if(live&&(ENV("POP_PEEL_LIVE_APPROVED")!=="true"||ENV("POP_PEEL_CHECKOUT_ENABLED")!=="true"))return false;const rows=await api("studio_settings?key=eq.checkout_enabled&select=value");return rows?.[0]?.value===true}
async function validStripeSignature(raw:string,signature:string){const parts=signature.split(",").map(x=>x.trim().split("="));const t=parts.find(x=>x[0]==="t")?.[1];if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)return false;const k=await hkey(ENV("STRIPE_WEBHOOK_SECRET"));for(const a of parts.filter(x=>x[0]==="v1")){if(!/^[a-f0-9]{64}$/i.test(a[1]||""))continue;const bytes=new Uint8Array(a[1].match(/../g)!.map(s=>parseInt(s,16)));if(await crypto.subtle.verify("HMAC",k,bytes,enc.encode(t+"."+raw)))return true}return false}
async function dispatch(id:string){const job=await rpc("shop_claim_delivery",{p_order:id});if(!job)return;try{const token=await tokenFor(id);if(await sha(token)!==job.token_hash)throw Error("Access key mismatch");const r=await fetch("https://us2.make.com/api/v2/scenarios/7218707/run",{method:"POST",headers:{"Authorization":"Token "+ENV("MAKE_API_TOKEN"),"Content-Type":"application/json"},body:JSON.stringify({responsive:true,data:{order_id:id,checkout_email:job.email,access_token:token}}),signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error("Make request failed");const result=await r.json();const out=result.outputs||result.output;const msg=out?.message_id;if(!msg||Number(out?.status_code)<200||Number(out?.status_code)>=300)throw Error("Delivery not confirmed");await rpc("shop_finish_delivery",{p_order:id,p_message:String(msg)});}catch(e){await api("shop_delivery_jobs?order_id=eq."+param(id)+"&status=eq.processing","PATCH",{status:"failed"});throw e}}
Deno.serve(async(req:Request)=>{
  const route=new URL(req.url).pathname.split("/").filter(Boolean).at(-1);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  try{
    if(req.method==="GET"&&route==="planner-prices"){
      const cfg=(await api("studio_settings?key=eq.pop_peel_planner_commerce_draft&select=value"))?.[0]?.value;
      const ready=await rpc("shop_planner_delivery_ready",{});
      const prices:Record<string,number>={};const eds=["everyday","wellness","creative","money"];
      for(const ed of eds){const v=cfg?.products?.find((x:any)=>x.id===ed);for(const [fmt,field] of [["pdf","pdf_cents"],["full","full_cents"]]){const n=v?.[field];if(!Number.isSafeInteger(n)||n<50||n>999999)return response({error:"Planner prices unavailable"},503);prices[ed+"-"+fmt]=n}}
      if(!Number.isSafeInteger(cfg?.bundle_cents)||cfg.bundle_cents<50||cfg.bundle_cents>999999)return response({error:"Planner prices unavailable"},503);prices.collection=cfg.bundle_cents;
      const gifts=ready&&Array.isArray(cfg.gifts)?cfg.gifts.filter((v:any)=>slug.test(v.pack_slug||"")&&eds.includes(v.planner_id)&&["pdf","full"].includes(v.format)).map((v:any)=>({pack_slug:v.pack_slug,planner_id:v.planner_id,format:v.format})):[];return response({currency:"usd",prices,gifts,checkout_enabled:ready===true&&await enabled()});
    }
    if(req.method==="GET"&&route==="card-prices"){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value"),v=rows?.[0]?.value;const prices:Record<string,number>={};for(const f of ["digital","print","animated"]){const n=v?.prices?.[f];if(!Number.isSafeInteger(n)||n<1||n>1000000)return response({error:"Card prices unavailable"},503);prices[f]=n;}const vintageReady=await rpc("shop_vintage_card_assets_ready",{});let new_cards_ready=[];try{const rows=await rpc("shop_card_club_new_ready",{});if(Array.isArray(rows))new_cards_ready=rows}catch{}return response({currency:"usd",prices,checkout_enabled:v.checkout_enabled===true&&await enabled(),vintage_ready:vintageReady===true,new_cards_ready});}
    if(req.method==="GET"&&route==="auto-gift-status"){try{const cfg=await api("shop_card_auto_gift_config?id=eq.true&select=enabled");return response({enabled:cfg?.[0]?.enabled===true,email:true,sms:false})}catch{return response({enabled:false,email:false,sms:false})}}
    if(req.method==="GET"&&route==="status"){const bridge=await bridgeConfig();return response({checkout_enabled:await enabled(),payment_mode:bridge?"live":paymentMode(),configuration_ready:!!bridge||secretsReady()})}
    if(req.method!=="POST")return response({error:"Method not allowed"},405);
    if(route==="checkout"){
      if(!await enabled())return response({error:"Checkout not available yet"},503);
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const raw=await req.text();if(raw.length>1000000)return response({error:"Invalid selection"},400);
      const d=JSON.parse(raw);if(d.return_key!==undefined&&!tokenPattern.test(d.return_key||""))return response({error:"Invalid return credential"},400);const returnHash=d.return_key?await sha(d.return_key):null;const bindReturn=async()=>returnHash?await rpc("pp_bind_checkout_return",{p_request:d.request_id,p_hash:returnHash})===true:false;const cards=d.cards===undefined?[]:d.cards;if(!Array.isArray(cards)||cards.length>100)return response({error:"Invalid cards"},400);if(cards.length){const rows=await api("studio_settings?key=eq.pop_peel_card_pricing&select=value");if(rows?.[0]?.value?.checkout_enabled!==true)return response({error:"Card checkout is not available yet"},409);try{await rpc("shop_quote_cards",{p_cards:cards})}catch{return response({error:"Invalid card selection"},409);}}const singles=d.singles,packs=d.packs,checkoutLang=d.locale==="es"?"es":d.locale==="en"?"en":"auto";
      if(!uuid.test(d.request_id||"")||!Array.isArray(singles)||!Array.isArray(packs)||![...singles,...packs].every(x=>typeof x==="string"&&slug.test(x)))return response({error:"Invalid selection"},400);
      const planners=d.planners??[];if(!Array.isArray(planners)||planners.length>9||!planners.every(x=>typeof x==="string"&&/^(collection|(everyday|wellness|creative|money)-(pdf|full))$/.test(x)))return response({error:"Invalid planners"},400);
      if((planners.length||d.expected_total!==undefined)&&(!Number.isSafeInteger(d.expected_total)||d.expected_total<50||d.expected_total>99999999))return response({error:"Invalid quote"},400);
      const selection:any={p_request:d.request_id,p_singles:singles,p_packs:packs,p_cards:cards};
      if(d.expected_total!==undefined){selection.p_planners=planners;selection.p_expected_total=d.expected_total}
      // Optional transactional gift intent. Do not pass recipient email to Make or Stripe.
      if(d.auto_gifts!==undefined){
        if(!Array.isArray(d.auto_gifts)||d.auto_gifts.length>25)return response({error:"Invalid gift selection"},400);
        const used=new Set<string>(),keys=new Set(cards.map((c:any)=>c.key));
        const gifts=[];
        for(const g of d.auto_gifts){
          if(!g||typeof g.card_key!=="string"||!keys.has(g.card_key)||used.has(g.card_key)||typeof g.email!=="string"||g.email.length>254||g.confirm!==true||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email))return response({error:"Invalid recipient details"},400);
          used.add(g.card_key);gifts.push({card_key:g.card_key,email:g.email.trim().toLowerCase()});
        }
        if(gifts.length){try{if(await rpc("shop_stage_auto_gift",{p_request:d.request_id,p_gifts:gifts})!==true)return response({error:"Automatic gift delivery unavailable"},503)}catch{return response({error:"Automatic gift delivery unavailable"},503)}}
      }
      const bridge=await bridgeConfig();if(bridge){const r=await fetch(bridge.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:checkoutLang==="es"?"checkout_es":checkoutLang==="en"?"checkout_en":"checkout",selection_json:JSON.stringify(selection)}),signal:AbortSignal.timeout(30000)});if(!r.ok)return response({error:"Checkout unavailable"},503);const b=await r.json();if(typeof b.url!=="string"||!/^https:\/\/checkout\.stripe\.com\//.test(b.url))return response({error:"Selection or pricing not available"},409);let return_ready=false;try{return_ready=await bindReturn()}catch{}return response({url:b.url,return_ready})}
      let order;try{order=await rpc("shop_prepare_mixed_checkout",selection)}catch{return response({error:"Selection or pricing not available. Review your pack."},409)}
      const form=new URLSearchParams({mode:"payment",success_url:origin+"/pop-and-peel/thank-you/"+(checkoutLang==="auto"?"":"?lang="+checkoutLang),cancel_url:origin+"/#all",locale:checkoutLang==="es"?"es-419":checkoutLang,"branding_settings[display_name]":"Pop & Peel Studio","branding_settings[background_color]":"#FFF8EF","branding_settings[button_color]":"#79425C","branding_settings[border_style]":"rounded","branding_settings[logo][type]":"url","branding_settings[logo][url]":origin+"/pop-and-peel/assets/checkout-logo.png",client_reference_id:order.order_id,"metadata[store]":"pop-peel","metadata[order_id]":order.order_id,"payment_intent_data[metadata][store]":"pop-peel","payment_intent_data[metadata][order_id]":order.order_id,"adaptive_pricing[enabled]":"false"});
      order.lines.forEach((line:any,i:number)=>{const k="line_items["+i+"]";form.set(k+"[quantity]","1");form.set(k+"[price_data][currency]","usd");form.set(k+"[price_data][unit_amount]",String(line.amount));form.set(k+"[price_data][product_data][name]",line.name)});
      const session=await stripe("checkout/sessions","POST",form,"pop-peel-"+order.order_id);
      if(!session.id||!session.url||!/^https:\/\/checkout\.stripe\.com\//.test(session.url))throw Error("Invalid checkout response");
      await api("shop_checkout_attempts?order_id=eq."+param(order.order_id),"PATCH",{stripe_session_id:session.id});
      let return_ready=false;try{return_ready=await bindReturn()}catch{}return response({url:session.url,return_ready});
    }
    if(route==="stripe-webhook"){
      if(!ENV("STRIPE_WEBHOOK_SECRET")||!ENV("STRIPE_SECRET_KEY")||ENV("POP_PEEL_ACCESS_SECRET").length<32)return response({error:"Webhook not configured"},503);
      const raw=await req.text();if(raw.length>1000000||!await validStripeSignature(raw,req.headers.get("Stripe-Signature")||""))return response({error:"Invalid signature"},400);
      const e=JSON.parse(raw);
      if(e.type==="charge.refunded"){
        const charge=e.data?.object,pi=charge?.payment_intent;if(!charge?.refunded||typeof pi!=="string")return response({received:true});
        const rows=await api("orders?stripe_payment_intent_id=eq."+param(pi)+"&select=id");
        for(const row of rows||[]){await api("shop_checkout_attempts?order_id=eq."+param(row.id),"PATCH",{access_revoked_at:new Date().toISOString()});await api("orders?id=eq."+param(row.id),"PATCH",{status:"refunded"})}
        return response({received:true})
      }
      if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(e.type))return response({received:true});
      const snapshot=e.data?.object;if(snapshot?.metadata?.store!=="pop-peel")return response({received:true});
      if(typeof snapshot.id!=="string"||!/^cs_(test|live)_[A-Za-z0-9]+$/.test(snapshot.id))return response({error:"Invalid session"},400);
      const session=await stripe("checkout/sessions/"+param(snapshot.id));
      const id=session.metadata?.order_id;
      if(session.metadata?.store!=="pop-peel"||!uuid.test(id||"")||session.client_reference_id!==id)return response({error:"Order mismatch"},400);
      if(session.mode!=="payment"||session.status!=="complete"||session.payment_status!=="paid")return response({received:true});
      const live=/^[sr]k_live_/.test(ENV("STRIPE_SECRET_KEY"));if(session.livemode!==live||e.livemode!==live)return response({error:"Payment mode mismatch"},400);
      const token=await tokenFor(id);
      await rpc("shop_confirm_payment",{p_event:e.id,p_order:id,p_session:session.id,p_intent:session.payment_intent,p_amount:session.amount_total,p_currency:session.currency,p_email:session.customer_details?.email,p_token_hash:await sha(token)});
      await notifyAdmin("purchase:"+id,"purchase",session.customer_details?.email||session.customer_email||null,"A customer completed a paid order.",Number.isSafeInteger(session.amount_total)?session.amount_total:null,session.currency||"USD",{order_id:id,payment_intent:session.payment_intent||null});
      // A failed Make call remains recorded and Stripe will retry this signed event.
      if(!ENV("MAKE_API_TOKEN"))return response({error:"Delivery not configured"},503);
      await dispatch(id);return response({received:true});
    }
    if(route==="checkout-return"){
      if(req.headers.get("origin")!==origin)return response({error:"Invalid origin"},403);
      const raw=await req.text();if(raw.length>500)return response({error:"Invalid access"},400);
      const d=JSON.parse(raw);if(!uuid.test(d.request_id||"")||!tokenPattern.test(d.return_key||""))return response({error:"Invalid access"},404);
      const a=await rpc("pp_resolve_checkout_return",{p_request:d.request_id,p_hash:await sha(d.return_key)});
      if(!a)return response({status:"unavailable"},404);
      if(a.status==="pending")return response({status:"pending"},202);
      let token=a.bridge_token;
      if(!tokenPattern.test(token||"")||await sha(token)!==a.hash){if(ENV("POP_PEEL_ACCESS_SECRET").length<32)return response({status:"unavailable"},404);token=await tokenFor(a.order_id)}
      if(!tokenPattern.test(token)||await sha(token)!==a.hash)return response({status:"unavailable"},404);
      return response({status:"ready",token,locale:a.locale==="es"?"es":"en"});
    }
    if(route==="card-share"){
      const raw=await req.text();if(raw.length>300)return response({error:"Invalid card"},404);
      const d=JSON.parse(raw);if(typeof d.id!=="string"||!uuid.test(d.id))return response({error:"Invalid card"},404);
      const rows=await api("shop_order_cards?share_id=eq."+param(d.id)+"&format=eq.animated&select=order_id,card_key,extras_ref,design_id,format,language,background_id,recipient,sender,message&limit=1"),a=rows?.[0];if(!a)return response({error:"Card unavailable"},404);
      const [paid,access]=await Promise.all([api("orders?id=eq."+param(a.order_id)+"&status=in.(paid,fulfilled)&select=id"),api("shop_checkout_attempts?order_id=eq."+param(a.order_id)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id")]);if(!paid?.length||!access?.length)return response({error:"Card unavailable"},404);
      return response({card:{id:a.design_id,format:a.format,lang:a.language,bg:a.background_id,to:a.recipient,from:a.sender,message:a.message,...(a.design_id==="vintage-new-personal-cover"?{}:await paidArtwork(a.design_id,a.language)),...await paidExtras(a.extras_ref,a.card_key,a.design_id==="vintage-new-personal-cover")}});
    }
    if(route==="download"){
      if(!key)return response({error:"Downloads unavailable"},503);
      const raw=await req.text();if(raw.length>3000)return response({error:"Invalid access"},400);
      const d=JSON.parse(raw);if(typeof d.token!=="string"||!tokenPattern.test(d.token))return response({error:"Invalid access"},404);
      const rows=await api("shop_checkout_attempts?access_token_hash=eq."+await sha(d.token)+"&access_revoked_at=is.null&payment_confirmed_at=not.is.null&select=order_id");
      const id=rows?.[0]?.order_id;if(!id)return response({error:"Invalid access"},404);
      const paid=await api("orders?id=eq."+param(id)+"&status=in.(paid,fulfilled)&select=id");if(!paid?.length)return response({error:"Invalid access"},404);
      const assets=await api("shop_order_assets?order_id=eq."+param(id)+"&select=public_id,title,storage_path&order=title.asc");
      const ent=await api("shop_order_planners?order_id=eq."+param(id)+"&select=edition,format,is_gift");
      const editions:Record<string,string>={everyday:"My Everyday Planner",wellness:"The Wellness Club",creative:"The Creative Planner",money:"Money & Goals"};
      if(d.planner_file!==undefined){
        if(typeof d.planner_file!=="string")return response({error:"Not purchased"},404);
        const m=d.planner_file.match(/^(everyday|wellness|creative|money)_(planner|stickers)_(en|es)\.(pdf|png)$/);
        if(!m||((m[2]==="planner")!==(m[4]==="pdf"))||!ent.some((x:any)=>x.edition===m[1]&&(m[2]==="planner"||x.format==="full")))return response({error:"Not purchased"},404);
        const r=await fetch(project+"/storage/v1/object/sign/pop-peel-planner-delivery/"+(m[2]==="planner"?"v2/":"v1/")+param(d.planner_file),{method:"POST",headers,body:JSON.stringify({expiresIn:120})});if(!r.ok)throw Error("Planner storage unavailable");const a=await r.json();if(typeof a.signedURL!=="string"||!a.signedURL.startsWith("/object/sign/"))throw Error("Invalid storage result");return response({url:project+"/storage/v1"+a.signedURL});
      }
      if(d.card_key!==undefined){if(typeof d.card_key!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(d.card_key))return response({error:"Card unavailable"},404);const rows=await api("shop_order_cards?order_id=eq."+param(id)+"&card_key=eq."+param(d.card_key)+"&select=card_key,extras_ref,design_id,format,language,background_id,recipient,sender,message,share_id"),a=rows?.[0];if(!a)return response({error:"Card not purchased"},404);return response({card:{key:a.card_key,id:a.design_id,format:a.format,lang:a.language,bg:a.background_id,to:a.recipient,from:a.sender,message:a.message,...(a.design_id==="vintage-new-personal-cover"?{}:await paidArtwork(a.design_id,a.language)),...await paidExtras(a.extras_ref,a.card_key,a.design_id==="vintage-new-personal-cover"),...(a.format==="animated"?{share_id:a.share_id}:{})}});}
      if(!d.sticker_id){const [cards,bonus]=await Promise.all([api("shop_order_cards?order_id=eq."+param(id)+"&select=card_key,design_id,format,language,recipient&order=created_at.asc"),rpc("pp_assign_purchase_bonus",{p_order:id})]);return response({stickers:assets.map((a:any)=>({id:a.public_id,title:a.title})),cards:cards.map((a:any)=>({key:a.card_key,id:a.design_id,format:a.format,lang:a.language,to:a.recipient})),planners:ent.map((v:any)=>({edition:v.edition,title:editions[v.edition],format:v.format,is_gift:v.is_gift})),bonus:bonus?{resource_key:bonus.resource_key,title:bonus.title,delivery_url:bonus.delivery_url}:null});}
      const asset=assets.find((a:any)=>a.public_id===d.sticker_id);if(!asset)return response({error:"Sticker not purchased"},404);
      const path=asset.storage_path.split("/").map(param).join("/");
      const r=await fetch(project+"/storage/v1/object/sign/pop-peel-originals/"+path,{method:"POST",headers,body:JSON.stringify({expiresIn:120})});
      if(!r.ok)throw Error("Storage unavailable");const s=await r.json();if(typeof s.signedURL!=="string"||!s.signedURL.startsWith("/object/sign/"))throw Error("Invalid storage result");
      return response({url:project+"/storage/v1"+s.signedURL});
    }
    if(route==="retry-delivery"){
      const secret=ENV("POP_PEEL_RETRY_SECRET");if(secret.length<32||req.headers.get("Authorization")!=="Bearer "+secret)return response({error:"Unauthorized"},401);
      const d=await req.json();if(!uuid.test(d.order_id||""))return response({error:"Invalid order"},400);await dispatch(d.order_id);return response({ok:true});
    }
    return response({error:"Not found"},404);
  }catch(e){console.error("Pop Peel commerce request failed",route,e instanceof Error?e.message:"unknown");return response({error:"Unable to complete request"},500)}
});
