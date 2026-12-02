import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const STRIPE_KEY = Deno.env.get("SLG_BILLING_STRIPE_SECRET_KEY") ?? "";
const ALLOWED = new Set(["https://thelaunchera.com","https://www.thelaunchera.com","https://app.thelaunchera.com","http://localhost:5173"]);
const cors = (req:Request) => {
  const origin=req.headers.get("origin")??"";
  return {"Access-Control-Allow-Origin":ALLOWED.has(origin)?origin:"https://thelaunchera.com","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
};
const json=(req:Request,body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"}});
async function db(path:string,init:RequestInit={}) {
  const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
  const raw=await r.text(); if(!r.ok)throw new Error("Database request failed: "+r.status+" "+raw.slice(0,300)); return raw?JSON.parse(raw):null;
}
async function userFrom(req:Request) {
  const token=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");
  if(!token||!PROJECT||!SERVICE_KEY)throw new Error("Sign in required");
  const r=await fetch(PROJECT+"/auth/v1/user",{headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token}});
  if(!r.ok)throw new Error("Sign in required"); return await r.json();
}
async function requireOwner(req:Request) {
  const user=await userFrom(req);
  const rows=await db("app_admins?select=user_id&user_id=eq."+encodeURIComponent(user.id)+"&limit=1");
  if(!Array.isArray(rows)||!rows.length)throw new Error("Studio admin access required");
  return user;
}
function stripeReady(){if(!STRIPE_KEY.startsWith("sk_live_"))throw new Error("Live Stripe billing is not configured.");}
async function stripePost(path:string,p:URLSearchParams,key:string) {
  stripeReady();const r=await fetch("https://api.stripe.com/v1"+path,{method:"POST",headers:{Authorization:"Bearer "+STRIPE_KEY,"Content-Type":"application/x-www-form-urlencoded","Idempotency-Key":key},body:p.toString()});
  const data=await r.json();if(!r.ok)throw new Error(data?.error?.message??"Stripe request failed");return data;
}
async function product(id:string) {
  const rows=await db("slg_product_settings?select=*&id=eq."+encodeURIComponent(id)+"&limit=1");
  if(!Array.isArray(rows)||!rows[0])throw new Error("App product not found");return rows[0];
}
async function configProduct(body:any,user:any) {
  const id=String(body.appId??"").trim().toLowerCase(),name=String(body.name??"").trim(),url=String(body.appUrl??"").trim(),desc=String(body.description??"").trim();
  if(!/^[a-z0-9-]{2,80}$/.test(id)||name.length<2||name.length>120||!/^https:\/\//.test(url))throw new Error("Enter a valid app ID, name and HTTPS app URL.");
  const mode=body.accessMode==="paid"?"paid":"free",period=String(body.billingPeriod??"one_time");
  const amount=Number(body.amountCents??0);
  if(mode==="paid"&&(!Number.isInteger(amount)||amount<50||amount>1000000))throw new Error("Enter a price from $0.50 to $10,000.");
  if(mode==="paid"&&!["one_time","month","year"].includes(period))throw new Error("Choose one-time, monthly or yearly billing.");
  let currentRows=await db("slg_product_settings?select=*&id=eq."+encodeURIComponent(id)+"&limit=1");
  let current=currentRows?.[0]??null;
  if(!current) {
    await db("slg_product_settings",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify({id,name,price_usd:0,access_mode:"free",billing_period:null,public_status:"published",app_url:url,description:desc,access_requires_auth:true,updated_by:user.id})});
    current=await product(id);
  }
  let stripeProductId=current.stripe_product_id??null,price=null;
  if(mode==="paid") {
    stripeReady();
    if(!stripeProductId) {
      const pp=new URLSearchParams();pp.set("name",name);pp.set("description",desc||name);pp.set("metadata[platform]","the_launch_era");pp.set("metadata[brand]","self_love_gym");pp.set("metadata[app_id]",id);
      const created=await stripePost("/products",pp,"slg-app-product-"+id);stripeProductId=created.id;
    }
    const priceParams=new URLSearchParams();priceParams.set("product",stripeProductId);priceParams.set("currency","usd");priceParams.set("unit_amount",String(amount));priceParams.set("metadata[platform]","the_launch_era");priceParams.set("metadata[app_id]",id);
    if(period!=="one_time")priceParams.set("recurring[interval]",period);
    const createdPrice=await stripePost("/prices",priceParams,"slg-app-price-"+id+"-"+amount+"-"+period+"-"+Date.now());
    price=createdPrice.id;
    if(current.stripe_price_id) {const off=new URLSearchParams();off.set("active","false");await stripePost("/prices/"+encodeURIComponent(current.stripe_price_id),off,"slg-app-retire-price-"+current.stripe_price_id);}
  } else if(current.stripe_price_id) {
    const off=new URLSearchParams();off.set("active","false");await stripePost("/prices/"+encodeURIComponent(current.stripe_price_id),off,"slg-app-free-"+current.stripe_price_id);
  }
  const payload={name,description:desc,app_url:url,price_usd:mode==="paid"?amount/100:0,access_mode:mode,billing_period:mode==="paid"?period:null,stripe_product_id:stripeProductId,stripe_price_id:price,stripe_price_status:price?"active":null,access_requires_auth:true,updated_by:user.id,updated_at:new Date().toISOString()};
  await db("slg_product_settings?id=eq."+encodeURIComponent(id),{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify(payload)});
  return {ok:true,appId:id,accessMode:mode,priceUsd:mode==="paid"?amount/100:0,billingPeriod:mode==="paid"?period:null,stripeProductId,stripePriceId:price,checkoutReady:mode==="paid"&&!!price};
}
async function checkout(req:Request,body:any) {
  const user=await userFrom(req),id=String(body.appId??"");
  const p=await product(id);
  if(p.public_status!=="published")throw new Error("This app is not available.");
  if(p.access_mode==="free")return {ok:true,free:true,url:p.app_url};
  if(!p.stripe_price_id)throw new Error("This app's Stripe price is not configured.");
  const existing=await db("slg_app_entitlements?select=status,current_period_end&user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&limit=1");
  if(existing?.[0]?.status==="active"||existing?.[0]?.status==="trialing")return {ok:true,alreadyEntitled:true,url:p.app_url};
  const mode=p.billing_period==="one_time"?"payment":"subscription",params=new URLSearchParams();
  params.set("mode",mode);params.set("line_items[0][price]",p.stripe_price_id);params.set("line_items[0][quantity]","1");
  const appBase=p.app_url.endsWith("/")?p.app_url:p.app_url+"/";
  params.set("success_url",appBase+"account.html?checkout=success&session_id={CHECKOUT_SESSION_ID}");
  params.set("cancel_url",appBase+"account.html?checkout=cancelled");
  params.set("customer_email",user.email??"");
  params.set("client_reference_id",user.id);
  params.set("metadata[app_id]",id);params.set("metadata[user_id]",user.id);params.set("metadata[platform]","the_launch_era");
  if(mode==="subscription"){params.set("subscription_data[metadata][app_id]",id);params.set("subscription_data[metadata][user_id]",user.id);params.set("subscription_data[metadata][platform]","the_launch_era");}
  const session=await stripePost("/checkout/sessions",params,"slg-app-checkout-"+id+"-"+user.id+"-"+crypto.randomUUID());
  if(!session.url)throw new Error("Stripe did not return a checkout URL.");return {ok:true,url:session.url,sessionId:session.id};
}
async function access(req:Request,body:any) {
  const user=await userFrom(req),id=String(body.appId??"");const p=await product(id);
  if(p.access_mode==="free")return {ok:true,allowed:true,accessMode:"free"};
  const rows=await db("slg_app_entitlements?select=status,current_period_end&user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&limit=1");
  const e=rows?.[0],valid=!!e&&["active","trialing"].includes(e.status)&&(!e.current_period_end||new Date(e.current_period_end)>new Date());
  return {ok:true,allowed:valid,accessMode:"paid",status:e?.status??"inactive"};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors(req)});
  if(req.method!=="POST")return json(req,{error:"Method not allowed"},405);
  try {
    const body=await req.json().catch(()=>({})),action=String(body.action??"");
    if(action==="configure_product"){const owner=await requireOwner(req);return json(req,await configProduct(body,owner));}
    if(action==="checkout")return json(req,await checkout(req,body));
    if(action==="access")return json(req,await access(req,body));
    if(action==="catalog"){
      const rows=await db("slg_product_settings?select=id,name,description,app_url,price_usd,access_mode,billing_period,public_status,access_requires_auth&public_status=eq.published&order=name");
      return json(req,{ok:true,products:rows??[]});
    }
    if(action==="first_login"){
      const user=await userFrom(req),id=String(body.appId??""),locale=body.locale==="es"?"es":"en",p=await product(id);
      if(!user.email_confirmed_at)throw new Error("Confirm your email before receiving app onboarding.");
      const prefs=await db("slg_app_email_preferences?select=marketing_consent,followups_enabled,locale,welcome_sent_at&user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&limit=1");
      const existing=prefs?.[0];
      const followupsEnabled=(existing?.marketing_consent===true&&existing?.followups_enabled===true)||(body.marketingConsent===true&&body.followupsEnabled===true);
      await db("slg_app_email_preferences?on_conflict=user_id,app_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:user.id,app_id:id,locale,marketing_consent:followupsEnabled,followups_enabled:followupsEnabled,updated_at:new Date().toISOString()})});
      if(existing?.welcome_sent_at)return json(req,{ok:true,alreadyWelcomed:true});
      let welcomeRows=await db("slg_app_email_events?select=id,status&user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&event_type=eq.welcome&limit=1");
      if(welcomeRows?.[0]?.status==="sent")return json(req,{ok:true,alreadyWelcomed:true});
      if(!welcomeRows?.[0]){
        await db("slg_app_email_events?on_conflict=user_id,app_id,event_type",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify({user_id:user.id,app_id:id,event_type:"welcome",status:"queued"})});
        welcomeRows=await db("slg_app_email_events?select=id,status&user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&event_type=eq.welcome&limit=1");
      }
      const welcomeEventId=welcomeRows?.[0]?.id;
      if(!welcomeEventId)return json(req,{error:"Welcome event could not be queued."},503);
      if(p.welcome_email_enabled!==false){
        const hook=await db("rpc/slg_make_freebie_webhook_url",{method:"POST",body:"{}"});
        if(typeof hook!=="string"||!hook.startsWith("https://hook."))throw new Error("Welcome email delivery is not configured.");
        const es=locale==="es",appUrl=p.app_url,now=Date.now();
        const subject=es?"Te damos la bienvenida a "+p.name:"Welcome to "+p.name;
        const day1Subject=es?"¿Ya pudiste probar "+p.name+"?":"Have you had a chance to try "+p.name+"?";
        const day3Subject=es?"Un pequeño recordatorio de "+p.name:"A little reminder from "+p.name;
        const day1Html=es?'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>Un pequeño paso cuenta.</h1><p>Queríamos recordarte que '+p.name+' está aquí cuando quieras volver.</p><p><a href="'+appUrl+'">Abrir '+p.name+'</a></p><p>Si prefieres no recibir estos recordatorios, puedes cambiar tus preferencias desde tu cuenta.</p></div>':'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>A small step counts.</h1><p>A gentle reminder that '+p.name+' is here whenever you want to return.</p><p><a href="'+appUrl+'">Open '+p.name+'</a></p><p>You can change your email preferences from your account at any time.</p></div>';
        const day3Html=es?'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>Seguimos aquí cuando quieras.</h1><p>¿Cómo te ha ido con '+p.name+'? Puedes retomarlo a tu ritmo.</p><p><a href="'+appUrl+'">Volver a la aplicación</a></p><p>Puedes desactivar los recordatorios desde tus preferencias.</p></div>':'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>We are here when you are ready.</h1><p>How has '+p.name+' been going? You can pick it up at your own pace.</p><p><a href="'+appUrl+'">Return to the app</a></p><p>You can turn off reminders in your preferences.</p></div>';
        const html=es?'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><p style="letter-spacing:2px">THE LAUNCH ERA</p><h1>¡Te damos la bienvenida!</h1><p>Tu cuenta ya está lista. Puedes volver a tu aplicación cuando quieras.</p><p><a href="'+appUrl+'" style="display:inline-block;background:#191919;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none">ABRIR MI APLICACIÓN</a></p><p>Gracias por estar aquí.</p></div>':'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><p style="letter-spacing:2px">THE LAUNCH ERA</p><h1>Welcome — your account is ready.</h1><p>Your account is set up. You can return to your app whenever you are ready.</p><p><a href="'+appUrl+'" style="display:inline-block;background:#191919;color:#fff;padding:14px 22px;border-radius:8px;text-decoration:none">OPEN MY APP</a></p><p>Thanks for being here.</p></div>';
        const sent=await fetch(hook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"slg_app_welcome",source:"self_love_gym",campaign:"app_"+id+"_welcome",customer_email:user.email,email_subject:subject,email_html:html,locale,order_id:welcomeEventId,followups_enabled:followupsEnabled,day_1_subject:day1Subject,day_3_subject:day3Subject,day_1_html:day1Html,day_3_html:day3Html,day_1_scheduled_at:new Date(now+86400000).toISOString(),day_3_scheduled_at:new Date(now+3*86400000).toISOString()})});
        if(!sent.ok)throw new Error("Welcome email provider did not accept the message.");
        await db("slg_app_email_events?id=eq."+welcomeEventId,{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"sent",sent_at:new Date().toISOString()})});
        await db("slg_app_email_preferences?on_conflict=user_id,app_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:user.id,app_id:id,locale,welcome_sent_at:new Date().toISOString(),marketing_consent:followupsEnabled,followups_enabled:followupsEnabled,updated_at:new Date().toISOString()})});
        if(followupsEnabled){
          const base=Date.now();
          await db("slg_app_email_events?on_conflict=user_id,app_id,event_type",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify([{user_id:user.id,app_id:id,event_type:"day_1",scheduled_at:new Date(base+86400000).toISOString()},{user_id:user.id,app_id:id,event_type:"day_3",scheduled_at:new Date(base+3*86400000).toISOString()}])});
        }
      }
      return json(req,{ok:true,welcomeSent:p.welcome_email_enabled!==false});
    }
    if(action==="set_email_preferences"){
      const user=await userFrom(req),id=String(body.appId??""),locale=body.locale==="es"?"es":"en",consent=body.marketingConsent===true,followups=consent&&body.followupsEnabled===true;
      await db("slg_app_email_preferences?on_conflict=user_id,app_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({user_id:user.id,app_id:id,locale,marketing_consent:consent,followups_enabled:followups,updated_at:new Date().toISOString()})});
      if(followups){
        const now=Date.now(),productRow=await product(id);
        const queued=await db("slg_app_email_events?on_conflict=user_id,app_id,event_type",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify([{user_id:user.id,app_id:id,event_type:"day_1",scheduled_at:new Date(now+86400000).toISOString()},{user_id:user.id,app_id:id,event_type:"day_3",scheduled_at:new Date(now+3*86400000).toISOString()}])});
        if(Array.isArray(queued)&&queued.length){
          const hook=await db("rpc/slg_make_freebie_webhook_url",{method:"POST",body:"{}"});
          if(typeof hook!=="string"||!hook.startsWith("https://hook."))throw new Error("Follow-up email delivery is not configured.");
          const es=locale==="es",appUrl=productRow.app_url,name=productRow.name;
          const day1Html=es?'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>Un pequeño paso cuenta.</h1><p>Un recordatorio amable: '+name+' está aquí cuando quieras volver.</p><p><a href="'+appUrl+'">Abrir '+name+'</a></p></div>':'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>A small step counts.</h1><p>A gentle reminder: '+name+' is here whenever you want to return.</p><p><a href="'+appUrl+'">Open '+name+'</a></p></div>';
          const day3Html=es?'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>Seguimos aquí cuando quieras.</h1><p>Retoma '+name+' a tu ritmo.</p><p><a href="'+appUrl+'">Volver a la aplicación</a></p></div>':'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#191919"><h1>We are here when you are ready.</h1><p>Pick up '+name+' again at your own pace.</p><p><a href="'+appUrl+'">Return to the app</a></p></div>';
          const sent=await fetch(hook,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"slg_app_followups",source:"self_love_gym",campaign:"app_"+id+"_followups",customer_email:user.email,locale,followups_enabled:true,day_1_subject:es?"Un pequeño paso cuenta":"A small step counts",day_3_subject:es?"Seguimos aquí":"We are here when you are ready",day_1_html:day1Html,day_3_html:day3Html,day_1_scheduled_at:new Date(now+86400000).toISOString(),day_3_scheduled_at:new Date(now+3*86400000).toISOString()})});
          if(!sent.ok)throw new Error("Follow-up email provider did not accept the schedule.");
        }
      }else{
        await db("slg_app_email_events?user_id=eq."+user.id+"&app_id=eq."+encodeURIComponent(id)+"&event_type=in.(day_1,day_3)&status=eq.queued",{method:"PATCH",headers:{Prefer:"return=minimal"},body:JSON.stringify({status:"skipped"})});
      }
      return json(req,{ok:true,marketingConsent:consent,followupsEnabled:followups});
    }
    return json(req,{error:"Unknown action."},400);
  } catch(error) {
    const message=error instanceof Error?error.message:"Request failed";
    const status=message==="Sign in required"?401:message==="Studio admin access required"?403:422;
    return json(req,{error:message},status);
  }
});
