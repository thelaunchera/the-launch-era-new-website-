
const project = Deno.env.get("SUPABASE_URL") || "";
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const resend = (Deno.env.get("RESEND_API_KEY") || "").trim();
const origin = "https://thelaunchera.com";
const logo = "https://thelaunchera.com/pop-and-peel/assets/checkout-logo.png?v=20261204";
const cors = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-pop-peel-worker","Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
const reply = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const authHeaders = () => ({apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"});
async function db(path:string,method="GET",body?:unknown,prefer=""):Promise<any[]> {
 const r=await fetch(project+"/rest/v1/"+path,{method,headers:{...authHeaders(),...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error("db_"+r.status);
 const raw=await r.text();if(!raw)return [];
 const data=JSON.parse(raw);return Array.isArray(data)?data:[data];
}
async function workerToken():Promise<string>{const r=await db("shop_email_worker_config?select=scheduler_token&id=eq.true&limit=1");return typeof r[0]?.scheduler_token==="string"?r[0].scheduler_token:"";}
function copy(step:string,locale:string):any{
 const es=locale==="es";
 if(step==="day1")return es?{subject:"¿Pudiste acceder a tu compra?",pre:"Solo queremos asegurarnos de que todo haya llegado bien.",heading:"¿Todo listo por ahí?",paragraphs:["Queríamos comprobar que pudiste abrir tu pedido y encontrar tus diseños sin problemas.","Si el enlace privado no abre, no encuentras una descarga o algo no se ve como esperabas, responde a este correo. Estamos aquí para ayudarte."],cta:"Escríbenos si necesitas ayuda",note:"Puedes volver a abrir tu pedido desde el correo original de compra."}:{subject:"Did everything arrive?",pre:"Just checking that you could access your new finds.",heading:"All set on your end?",paragraphs:["We wanted to make sure you could open your order and find everything without a hitch.","If your private link will not open, a download is missing, or something does not look right, just reply to this email. We are happy to help."],cta:"Get help",note:"You can reopen your private order from your original purchase email."};
 if(step==="day3")return es?{subject:"Una pequeña guía para tus nuevos diseños",pre:"Unos consejos rápidos para disfrutar lo que compraste.",heading:"Sácales partido a tus diseños",paragraphs:["Stickers: abre tu pedido privado y descarga cada diseño en PNG transparente para usarlo en tu planner, diario o proyecto creativo.","Tarjetas: abre tu diseño para personalizarlo y compartirlo. Si compraste un juego, usa el botón para jugar desde tu pedido.","Planners: abre la versión interactiva o descarga los archivos disponibles en tu pedido.","¿Te atascaste en algún paso? Responde a este correo y te ayudamos."],cta:"Visitar Pop & Peel",note:"Tu enlace privado está en el correo original de confirmación de compra."}:{subject:"A little guide to your new finds",pre:"A few quick tips to help you enjoy what you picked.",heading:"Make the most of your new designs",paragraphs:["Stickers: open your private order and download each transparent PNG to use in your planner, journal or creative project.","Cards: open your design to personalize and share it. If you purchased a game, use the play button in your order.","Planners: open the interactive version or download the files included with your order.","Got stuck on any step? Just reply to this email and we will help."],cta:"Visit Pop & Peel",note:"Your private link is in your original purchase confirmation email."};
 return es?{subject:"¿Cómo te ha ido con tu compra?",pre:"Nos encantaría saber si todo está funcionando bien.",heading:"Queremos saber cómo te va",paragraphs:["Ya han pasado unos días desde que recibiste tu pedido. ¿Pudiste disfrutar tus diseños?","Si algo no funciona, falta un archivo o necesitas una mano, responde a este mensaje y cuéntanos.","Y si todo salió bien, nos encantará saber qué fue lo que más te gustó. Tus comentarios nos ayudan a crear mejores colecciones."],cta:"Visitar Pop & Peel",note:"Gracias por apoyar a un pequeño estudio creativo."}:{subject:"How is everything going?",pre:"We would love to know how your order is working out.",heading:"How are you getting on?",paragraphs:["It has been a few days since your order arrived. Have you had a chance to enjoy your new designs?","If something is not working, a file is missing, or you need a hand, simply reply and tell us.","And if everything went smoothly, we would love to hear what you liked most. Your feedback helps us make better collections."],cta:"Visit Pop & Peel",note:"Thank you for supporting a small creative studio."};
}
function htmlMail(locale:string,c:any):string{
 const paras=c.paragraphs.map((p:string)=>'<p style="font-size:15px;line-height:1.75;color:#40343A;margin:0 0 16px">'+p+'</p>').join("");
 return '<!doctype html><html lang="'+locale+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#FEF9F5;color:#242021;font-family:Arial,Helvetica,sans-serif"><div style="display:none;max-height:0;overflow:hidden;opacity:0">'+c.pre+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#FEF9F5"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px"><tr><td align="center" style="padding:6px 0 24px"><img src="'+logo+'" alt="Pop &amp; Peel Studio" width="170" style="display:block;width:170px;max-width:75%;height:auto;margin:auto;border:0"><div style="font-family:Georgia,serif;font-size:18px;letter-spacing:.3px;color:#242021;margin-top:7px">Pop &amp; Peel Studio</div></td></tr><tr><td align="center" bgcolor="#FAE5EE" style="border-radius:24px 24px 0 0;padding:30px 24px"><div style="font-size:10px;font-weight:bold;letter-spacing:2px;color:#65374b">LITTLE THINGS. BIG PERSONALITY.</div><h1 style="font-size:30px;line-height:1.15;letter-spacing:-.7px;margin:12px 0 0;color:#242021">'+c.heading+'</h1></td></tr><tr><td bgcolor="#ffffff" style="padding:30px 25px;border:1px solid #FAE5EE;border-top:0;border-radius:0 0 24px 24px">'+paras+'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:18px"><tr><td align="center" bgcolor="#EF8CB3" style="border:2px solid #242021;border-radius:30px"><a href="'+origin+'/pop-and-peel/" style="display:block;padding:15px 12px;font-size:15px;font-weight:bold;color:#242021;text-decoration:none">'+c.cta+'</a></td></tr></table><p style="text-align:center;font-size:12px;line-height:1.6;color:#765969;margin:18px 0 0">'+c.note+'</p><p style="font-size:14px;line-height:1.6;margin:24px 0 0">'+(locale==="es"?"Con cariño,":"With love,")+'<br><strong>Pop &amp; Peel Studio</strong></p><p style="font-size:12px;color:#765969;line-height:1.6;margin:20px 0 0">¿Necesitas ayuda? / Need a hand? <a href="mailto:hello@thelaunchera.com" style="color:#65374b">hello@thelaunchera.com</a></p></td></tr><tr><td align="center" style="padding:22px 12px;font-size:12px;line-height:1.7;color:#765969">Pop &amp; Peel Studio · Powered by The Launch Era<br><a href="'+origin+'/pop-and-peel/legal/?lang='+locale+'#privacy" style="color:#65374b">Privacy / Privacidad</a></td></tr></table></td></tr></table></body></html>';
}
async function send(to:string,locale:string,step:string,key:string,test=false):Promise<string>{
 if(!resend)throw new Error("resend_not_configured");
 const c=copy(step,locale);
 const payload={from:"Pop & Peel Studio <hello@thelaunchera.com>",to:[to],subject:(test?"[TEST] ":"")+c.subject,html:htmlMail(locale,c),text:c.heading+"\n\n"+c.paragraphs.join("\n\n")+"\n\n"+c.note+"\n\nhello@thelaunchera.com",reply_to:"hello@thelaunchera.com"};
 const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":key},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
 const data=await r.json().catch(()=>({}));if(!r.ok||typeof data.id!=="string")throw new Error("resend_"+r.status);return data.id;
}
async function runWorker():Promise<any>{
 const setting=(await db("studio_settings?select=value&key=eq.pop_peel_purchase_followups&limit=1"))[0]?.value;
 if(setting?.send_enabled!==true||setting?.status!=="active")return {paused:true};
 const jobs=await db("shop_purchase_followup_jobs?select=id,order_id,step,recipient_email,locale&status=eq.queued&due_at=lte."+encodeURIComponent(new Date().toISOString())+"&order=due_at.asc&limit=10");
 let sent=0,skipped=0,review=0;
 for(const job of jobs){
  const claimed=await db("shop_purchase_followup_jobs?id=eq."+job.id+"&status=eq.queued","PATCH",{status:"sending",attempts:1},"return=representation");
  if(!claimed.length)continue;
  try{
   const order=(await db("orders?select=id,status,is_test,customer_id&id=eq."+job.order_id+"&limit=1"))[0];
   const attempts=await db("shop_checkout_attempts?select=payment_confirmed_at,access_revoked_at,checkout_email&order_id=eq."+job.order_id+"&order=created_at.desc&limit=1");
   const ca=attempts[0];
   if(!order||!["paid","fulfilled"].includes(order.status)||order.is_test===true||!ca?.payment_confirmed_at||ca.access_revoked_at||String(ca.checkout_email||"").toLowerCase()!==String(job.recipient_email).toLowerCase()){
    await db("shop_purchase_followup_jobs?id=eq."+job.id,"PATCH",{status:"skipped",reason:"order_not_eligible"});skipped++;continue;
   }
   const provider=await send(job.recipient_email,job.locale,job.step,"pp-purchase-followup-"+job.order_id+"-"+job.step);
   await db("shop_purchase_followup_jobs?id=eq."+job.id,"PATCH",{status:"sent",provider_id:provider,sent_at:new Date().toISOString(),reason:null});sent++;
  }catch(e){
   await db("shop_purchase_followup_jobs?id=eq."+job.id,"PATCH",{status:"review",reason:e instanceof Error?e.message.slice(0,100):"send_error"});review++;
  }
 }
 return {sent,skipped,review};
}
Deno.serve(async(req:Request)=>{
 try{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  if(req.method!=="POST")return reply({error:"method"},405);
  const d=await req.json().catch(()=>({}));
  if(!["scheduled_run","test","status"].includes(d.action))return reply({error:"invalid_action"},400);
  const supplied=req.headers.get("x-pop-peel-worker")||"",expected=await workerToken();
  if(supplied.length!==72||!expected||supplied!==expected)return reply({error:"unauthorized"},401);
  if(d.action==="status"){
   const setting=(await db("studio_settings?select=value&key=eq.pop_peel_purchase_followups&limit=1"))[0]?.value;
   const lr=await fetch(logo,{method:"HEAD",signal:AbortSignal.timeout(10000)}).catch(()=>null);
   return reply({configured:!!resend,send_enabled:setting?.send_enabled===true,status:setting?.status||"paused",logo_http_status:lr?.status||0});
  }
  if(d.action==="test"){
   const step=["day1","day3","day7"].includes(d.step)?d.step:"day1";
   const lr=await fetch(logo,{method:"HEAD",signal:AbortSignal.timeout(10000)}).catch(()=>null);
   const id=await send("delivered@resend.dev",d.language==="es"?"es":"en",step,"pp-purchase-followup-test-"+crypto.randomUUID(),true);
   return reply({test_accepted:true,provider_id:id,logo_http_status:lr?.status||0,step});
  }
  return reply(await runWorker());
 }catch(e){console.error("purchase follow-up worker failed");return reply({error:e instanceof Error?e.message:"request_failed"},503);}
});
