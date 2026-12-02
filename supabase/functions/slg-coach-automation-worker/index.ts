const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const TOKEN_KEY = Deno.env.get("SLG_EMAIL_TOKEN_ENCRYPTION_KEY") ?? "";
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const MICROSOFT_CLIENT_ID = Deno.env.get("MICROSOFT_CLIENT_ID") ?? "";
const MICROSOFT_CLIENT_SECRET = Deno.env.get("MICROSOFT_CLIENT_SECRET") ?? "";
type Provider = "google" | "microsoft";
type Account = { coach_id:string; provider:Provider; email:string; refresh_token_encrypted:string; grant_status:string };
type QueueItem = { id:string; coach_id:string; recipient:string; subject:string; body:string; locale:string; event_key:string; event_type:string; attempt_count:number; approved_at:string|null };
const headers = { apikey:SERVICE_KEY, Authorization:"Bearer "+SERVICE_KEY, "Content-Type":"application/json" };
const enc = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes));
const dec = (value:string) => Uint8Array.from(atob(value), c=>c.charCodeAt(0));
const b64url = (value:string|Uint8Array) => btoa(typeof value==="string"?value:String.fromCharCode(...value)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
async function db(path:string,init:RequestInit={}) {
 const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{...headers,...(init.headers??{})}});
 const raw=await r.text();if(!r.ok)throw new Error("Database request failed ("+r.status+"): "+raw.slice(0,180));return raw?JSON.parse(raw):null;
}
async function verifyToken(token:string) { if(!token)return false;return (await db("rpc/slg_verify_coach_automation_token",{method:"POST",body:JSON.stringify({p_token:token})}))===true; }
async function encryptionKey() {
 if(!TOKEN_KEY||TOKEN_KEY.length<32)throw new Error("Email token encryption is not configured.");
 const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(TOKEN_KEY));
 return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
}
async function unseal(value:string) {
 const bytes=dec(value);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},await encryptionKey(),bytes.slice(12));return new TextDecoder().decode(plain);
}
function providerConfig(provider:Provider) {
 if(provider==="google")return {clientId:GOOGLE_CLIENT_ID,clientSecret:GOOGLE_CLIENT_SECRET,token:"https://oauth2.googleapis.com/token",scopes:"openid email profile https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.send"};
 return {clientId:MICROSOFT_CLIENT_ID,clientSecret:MICROSOFT_CLIENT_SECRET,token:"https://login.microsoftonline.com/common/oauth2/v2.0/token",scopes:"openid profile email offline_access User.Read Mail.ReadWrite Mail.Send"};
}
async function exchange(provider:Provider,params:Record<string,string>) {
 const cfg=providerConfig(provider);if(!cfg.clientId||!cfg.clientSecret)throw new Error("Email provider credentials are not configured.");
 const r=await fetch(cfg.token,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({...params,client_id:cfg.clientId,client_secret:cfg.clientSecret}),signal:AbortSignal.timeout(20000)});
 const data=await r.json();if(!r.ok)throw new Error(data.error_description??data.error??"Email token refresh failed.");return data;
}
async function accessToken(account:Account) {
 const refresh=await unseal(account.refresh_token_encrypted),cfg=providerConfig(account.provider);
 const data=await exchange(account.provider,{grant_type:"refresh_token",refresh_token:refresh,scope:cfg.scopes});
 if(data.refresh_token&&data.refresh_token!==refresh) {
  const iv=crypto.getRandomValues(new Uint8Array(12)),raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(TOKEN_KEY));
  const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(data.refresh_token));
  await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(account.coach_id),{method:"PATCH",body:JSON.stringify({refresh_token_encrypted:enc(new Uint8Array([...iv,...new Uint8Array(cipher)])),token_expires_at:new Date(Date.now()+Number(data.expires_in??3600)*1000).toISOString(),updated_at:new Date().toISOString()})});
 }
 return String(data.access_token);
}
async function api(url:string,token:string,init:RequestInit={}) {
 const r=await fetch(url,{...init,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(init.headers??{})},signal:init.signal??AbortSignal.timeout(20000)});
 const raw=await r.text();let data:any=null;try{data=raw?JSON.parse(raw):null}catch{}
 if(!r.ok)throw new Error(data?.error?.message??data?.error_description??data?.message??"Provider request failed ("+r.status+").");return data;
}
const htmlEscape=(v:string)=>String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]!));
function emailHtml(subject:string,body:string,locale:string) {
 const paragraphs=String(body??"").split(/\n{2,}/).map(p=>"<p style=\"margin:0 0 16px;line-height:1.7;color:#39343a\">"+htmlEscape(p).replace(/\n/g,"<br>")+"</p>").join("");
 const pre=locale==="es"?"Un mensaje de Self Love Gym":"A note from Self Love Gym";
 return '<!doctype html><html><body style="margin:0;padding:24px 10px;background:#f7f3f1;font-family:Arial,Helvetica,sans-serif;color:#19141e"><div style="display:none;max-height:0;overflow:hidden;opacity:0">'+htmlEscape(pre)+'</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-radius:18px;overflow:hidden"><tr><td style="padding:28px 34px;background:#211b24;color:#fff"><div style="font-size:12px;letter-spacing:2.2px;font-weight:700">SELF LOVE GYM</div><div style="font-size:11px;letter-spacing:1.5px;color:#e6d5df;margin-top:6px">COACHING · A LITTLE MORE CARE, EVERY DAY</div></td></tr><tr><td style="padding:34px"><h1 style="font-size:22px;line-height:1.3;margin:0 0 22px;color:#211b24">'+htmlEscape(subject)+'</h1>'+paragraphs+'<div style="height:1px;background:#eee7e9;margin:28px 0 18px"></div><div style="font-size:12px;color:#817780;line-height:1.6">SELF LOVE GYM<br>'+htmlEscape(locale==="es"?"Pequeños pasos. Progreso real.":"Small steps. Real progress.")+'</div></td></tr></table><div style="font-size:11px;color:#968d94;padding:18px;text-align:center">Self Love Gym · The Launch Era</div></td></tr></table></body></html>';
}
function mimeHeader(value:string){return "=?UTF-8?B?"+btoa(unescape(encodeURIComponent(value)))+"?=";}
function mimeMessage(item:QueueItem) {
 const boundary="slg_"+crypto.randomUUID().replaceAll("-",""),plain=btoa(unescape(encodeURIComponent(item.body))),html=btoa(unescape(encodeURIComponent(emailHtml(item.subject,item.body,item.locale))));
 return b64url(["To: "+item.recipient,"Subject: "+mimeHeader(item.subject),"MIME-Version: 1.0","X-SLG-Event-ID: "+item.event_key,'Content-Type: multipart/alternative; boundary="'+boundary+'"',"","--"+boundary,'Content-Type: text/plain; charset="UTF-8"',"Content-Transfer-Encoding: base64","",plain,"--"+boundary,'Content-Type: text/html; charset="UTF-8"',"Content-Transfer-Encoding: base64","",html,"--"+boundary+"--"].join("\r\n"));
}
async function send(account:Account,token:string,item:QueueItem) {
 if(account.provider==="google") {
  const result=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",token,{method:"POST",body:JSON.stringify({raw:mimeMessage(item)})});
  return {id:"gmail:"+result.id,threadId:result.threadId??null};
 }
 await api("https://graph.microsoft.com/v1.0/me/sendMail",token,{method:"POST",body:JSON.stringify({message:{subject:item.subject,body:{contentType:"HTML",content:emailHtml(item.subject,item.body,item.locale)},toRecipients:[{emailAddress:{address:item.recipient}}],internetMessageHeaders:[{name:"X-SLG-Event-ID",value:item.event_key}]},saveToSentItems:true})});
 return {id:null,threadId:null};
}
function template(workspace:any,key:string,locale:string) {
 const custom=workspace?.emailTemplates?.[key]?.[locale];
 const defaults:any={
  inquiry:{en:{subject:"A quick follow-up from Self Love Gym",body:"Hi {{client_name}},\n\nI wanted to follow up on your coaching inquiry and see if you had any questions. If you are still interested, just reply to this email and we can talk through the next step.\n\nWith care,\nSelf Love Gym"},es:{subject:"Quería dar seguimiento a tu consulta",body:"Hola {{client_name}},\n\nQuería dar seguimiento a tu consulta sobre coaching y saber si tienes alguna pregunta. Si todavía te interesa, responde a este correo y conversamos sobre el próximo paso.\n\nCon cariño,\nSelf Love Gym"}},
  new_client:{en:{subject:"A little check-in from Self Love Gym",body:"Hi {{client_name}},\n\nI wanted to check in and see how you are feeling as you get started. You can reply whenever you have a question or need support. We are cheering you on.\n\nSelf Love Gym"},es:{subject:"Un pequeño seguimiento de Self Love Gym",body:"Hola {{client_name}},\n\nQuería saber cómo te has sentido al comenzar. Puedes responder cuando tengas una pregunta o necesites apoyo. Estamos acompañándote.\n\nSelf Love Gym"}},
  session_reminder:{en:{subject:"A reminder about our coaching session",body:"Hi {{client_name}},\n\nA friendly reminder about your coaching session on {{session_date}}. We look forward to seeing you.\n\nSelf Love Gym"},es:{subject:"Recordatorio de nuestra sesión de coaching",body:"Hola {{client_name}},\n\nTe recordamos tu sesión de coaching el {{session_date}}. Nos encantará verte.\n\nSelf Love Gym"}},
  checkin_reminder:{en:{subject:"How are you feeling this week?",body:"Hi {{client_name}},\n\nJust checking in. How are you feeling about your goals this week? Reply and let us know how we can support you.\n\nSelf Love Gym"},es:{subject:"¿Cómo te has sentido esta semana?",body:"Hola {{client_name}},\n\nSolo queríamos saber cómo te sientes con tus metas esta semana. Responde y cuéntanos cómo podemos apoyarte.\n\nSelf Love Gym"}}
 };
 return custom??defaults[key]?.[locale]??defaults[key]?.en??{subject:"A note from Self Love Gym",body:"Hello {{client_name}},\n\nWe are checking in with you.\n\nSelf Love Gym"};
}
function renderTemplate(tpl:any,vars:any) {
 const replace=(v:string)=>String(v??"").replaceAll("{{client_name}}",vars.client_name??"there").replaceAll("{{coach_name}}",vars.coach_name??"Self Love Gym").replaceAll("{{session_date}}",vars.session_date??"your scheduled session");
 return {subject:replace(tpl.subject),body:replace(tpl.body)};
}
function zonedDateTime(date:string,time:string,timezone:string) {
 const [y,m,d]=date.split("-").map(Number),[hh,mm]=String(time||"09:00").split(":").map(Number),target=Date.UTC(y,m-1,d,hh||0,mm||0,0);
 const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
 let guess=target;
 for(let i=0;i<3;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));guess+=target-Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute),Number(p.second));}
 return new Date(guess);
}
const isoWeek=(date:Date)=>{const d=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate()));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const y=d.getUTCFullYear(),start=new Date(Date.UTC(y,0,1));return y+"-"+String(Math.ceil((((d.getTime()-start.getTime())/86400000)+1)/7)).padStart(2,"0")};
async function coachEmail(id:string) {
 const r=await fetch(PROJECT+"/auth/v1/admin/users/"+encodeURIComponent(id),{headers});if(!r.ok)return "";
 const data=await r.json();return String(data.user?.email??data.email??"").trim().toLowerCase();
}
async function enqueue(coachId:string,eventKey:string,eventType:string,recipient:string,subject:string,body:string,locale:string,due:Date) {
 if(!recipient||!recipient.includes("@"))return false;
 await db("coach_email_queue?on_conflict=coach_id,event_key",{method:"POST",headers:{Prefer:"resolution=ignore-duplicates,return=minimal"},body:JSON.stringify({coach_id:coachId,event_key:eventKey,event_type:eventType,recipient,subject,body,locale,scheduled_at:due.toISOString(),next_attempt_at:due.toISOString(),status:"pending"})});
 return true;
}
async function logsFor(coachId:string,email:string,from:string) {
 return await db("coach_email_log?coach_id=eq."+encodeURIComponent(coachId)+"&recipient=eq."+encodeURIComponent(email)+"&sent_at=gte."+encodeURIComponent(from)+"&select=event_key,sent_at&limit=200");
}
const clientStatus=(client:any)=>String(client?.status??"").trim().toLowerCase();
const clientCreatedAt=(client:any)=>String(client?.created_at??client?.joined??"").trim();
const sessionClientId=(session:any)=>String(session?.client_id??session?.clientId??"");
const sessionStartTime=(session:any)=>String(session?.time??session?.startTime??"09:00");
const checkinClientId=(checkin:any)=>String(checkin?.client_id??checkin?.clientId??"");
async function generateJobs(account:Account,prefs:any,workspace:any,coachUserEmail:string) {
 const now=new Date(),tz=String(prefs.timezone||"America/New_York"),clients=Array.isArray(workspace?.clients)?workspace.clients:[],sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[],checkins=Array.isArray(workspace?.checkins)?workspace.checkins:[];
 const byId=new Map(clients.map((c:any)=>[String(c.id),c]));let created=0;
 if(prefs.new_client_followups)for(const c of clients) {
  const joined=clientCreatedAt(c);
  if(clientStatus(c)==="paused"||!c.email||!joined)continue;
  const createdAt=new Date(joined);if(isNaN(createdAt.getTime())||createdAt.getTime()+86400000>now.getTime())continue;
  const email=String(c.email).trim().toLowerCase();if(email===account.email.toLowerCase()||email===coachUserEmail)continue;
  const prior=await logsFor(account.coach_id,email,joined);if(prior.some((l:any)=>!String(l.event_key??"").startsWith("new_client:"+c.id)))continue;
  const locale=c.locale==="es"?"es":"en",tpl=renderTemplate(template(workspace,"new_client",locale),{client_name:c.name,coach_name:"Self Love Gym"});
  if(await enqueue(account.coach_id,"new_client:"+c.id,"new_client",email,tpl.subject,tpl.body,locale,createdAt))created++;
 }
 if(prefs.session_reminders)for(const s of sessions) {
  if(String(s.status??"").toLowerCase()==="completed"||!s.date)continue;
  const start=zonedDateTime(String(s.date),sessionStartTime(s),tz),due=new Date(start.getTime()-86400000);
  if(start<=now||due>now||start.getTime()-now.getTime()>86400000)continue;
  const c=byId.get(sessionClientId(s));if(!c?.email||clientStatus(c)==="paused")continue;
  const email=String(c.email).trim().toLowerCase();if(email===account.email.toLowerCase()||email===coachUserEmail)continue;
  const locale=c.locale==="es"?"es":"en",dateLabel=new Intl.DateTimeFormat(locale==="es"?"es-US":"en-US",{timeZone:tz,weekday:"long",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"}).format(start);
  const tpl=renderTemplate(template(workspace,"session_reminder",locale),{client_name:c.name,coach_name:"Self Love Gym",session_date:dateLabel});
  if(await enqueue(account.coach_id,"session_reminder:"+s.id,"session_reminder",email,tpl.subject,tpl.body,locale,due))created++;
 }
 if(prefs.checkin_reminders)for(const c of clients) {
  if(clientStatus(c)==="paused"||!c.email)continue;
  const email=String(c.email).trim().toLowerCase();if(email===account.email.toLowerCase()||email===coachUserEmail)continue;
  const rows=checkins.filter((x:any)=>checkinClientId(x)===String(c.id)).sort((a:any,b:any)=>new Date(b.date||b.created_at).getTime()-new Date(a.date||a.created_at).getTime());
  const base=rows[0]?.date||rows[0]?.created_at||clientCreatedAt(c);if(!base)continue;
  const baseDate=new Date(base);if(isNaN(baseDate.getTime()))continue;
  const due=new Date(baseDate.getTime()+7*86400000);if(due>now)continue;
  const cycle=Math.floor((now.getTime()-due.getTime())/(7*86400000)),sendAt=new Date(due.getTime()+cycle*7*86400000);
  const locale=c.locale==="es"?"es":"en",tpl=renderTemplate(template(workspace,"checkin_reminder",locale),{client_name:c.name,coach_name:"Self Love Gym"});
  if(await enqueue(account.coach_id,"checkin_reminder:"+c.id+":"+isoWeek(sendAt),"checkin_reminder",email,tpl.subject,tpl.body,locale,sendAt))created++;
 }
 return created;
}
async function generateInquiryJobs(accounts:Map<string,{account:Account,prefs:any,coachUserEmail:string,workspace:any}>) {
 const inquiries=await db("slg_inquiries?topic=eq.coach_desk&status=in.(new,contacted,in_progress)&last_response_at=is.null&select=id,email,full_name,locale,created_at,assigned_coach_id&order=created_at.asc&limit=100");
 let created=0;
 for(const row of inquiries??[]) {
  const assignedCoachId=String(row.assigned_coach_id??"").trim();
  if(!assignedCoachId)continue;
  const target=accounts.get(assignedCoachId);if(!target?.prefs?.inquiry_followups)continue;
  const email=String(row.email??"").trim().toLowerCase();if(!email||email===target.account.email.toLowerCase()||email===target.coachUserEmail)continue;
  const prior=await logsFor(target.account.coach_id,email,row.created_at);
  const sentKeys=new Set((prior??[]).map((l:any)=>String(l.event_key??"")));
  const firstSent=sentKeys.has("inquiry:"+row.id+":24h");
  const createdAt=new Date(row.created_at),locale=row.locale==="es"?"es":"en";
  if(isNaN(createdAt.getTime()))continue;
  for(const hours of [24,72]) {
   const eventKey="inquiry:"+row.id+":"+hours+"h";
   if(hours===72&&!firstSent)continue;
   if(sentKeys.has(eventKey))continue;
   const due=new Date(createdAt.getTime()+hours*3600000);if(due>new Date())continue;
   const tpl=renderTemplate(template(target.workspace,"inquiry",locale),{client_name:row.full_name,coach_name:"Self Love Gym"});
   if(await enqueue(target.account.coach_id,eventKey,"inquiry",email,tpl.subject,tpl.body,locale,due))created++;
  }
 }
 return created;
}
async function hasInboundReply(account:Account,token:string,email:string,since:string) {
 const after=new Date(since);if(isNaN(after.getTime()))return false;
 if(account.provider==="google") {
  const q="from:"+email+" after:"+Math.floor(after.getTime()/1000);
  const data=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=1&q="+encodeURIComponent(q),token);
  return Array.isArray(data.messages)&&data.messages.length>0;
 }
 const safeEmail=email.replace(/'/g,"''");
 const filter="from/emailAddress/address eq '"+safeEmail+"' and receivedDateTime ge "+after.toISOString();
 const data=await api("https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$top=1&$select=id&$filter="+encodeURIComponent(filter),token);
 return Array.isArray(data.value)&&data.value.length>0;
}
async function stillEligible(item:QueueItem,target:{account:Account,prefs:any,coachUserEmail:string,workspace:any},token:string) {
 const prefKey:Record<string,string>={inquiry:"inquiry_followups",new_client:"new_client_followups",session_reminder:"session_reminders",checkin_reminder:"checkin_reminders"};
 if(!target.prefs[prefKey[item.event_type]??""])return false;
 const workspace=target.workspace??{},clients=Array.isArray(workspace.clients)?workspace.clients:[],checkins=Array.isArray(workspace.checkins)?workspace.checkins:[];
 const parts=item.event_key.split(":"),now=new Date();
 if(item.event_type==="inquiry") {
  const id=parts[1],rows=await db("slg_inquiries?id=eq."+encodeURIComponent(id)+"&select=id,email,status,last_response_at,created_at,assigned_coach_id&limit=1"),row=rows?.[0];
  if(!row||!["new","contacted","in_progress"].includes(row.status)||row.last_response_at||String(row.assigned_coach_id??"")!==item.coach_id)return false;
  const prior=await logsFor(item.coach_id,item.recipient,row.created_at);
  if(prior.some((l:any)=>String(l.event_key??"")===item.event_key))return false;
  if(await hasInboundReply(target.account,token,item.recipient,row.created_at))return false;
  return true;
 }
 if(item.event_type==="new_client") {
  const c=clients.find((x:any)=>String(x.id)===parts[1]);
  if(!c||clientStatus(c)==="paused"||String(c.email??"").trim().toLowerCase()!==item.recipient.toLowerCase())return false;
  const prior=await logsFor(item.coach_id,item.recipient,c.created_at||item.scheduled_at);
  if(prior.some((l:any)=>!String(l.event_key??"").startsWith("new_client:"+c.id)))return false;
  if(await hasInboundReply(target.account,token,item.recipient,c.created_at||item.scheduled_at))return false;
  return true;
 }
 if(item.event_type==="session_reminder") {
  const session=(Array.isArray(workspace.sessions)?workspace.sessions:[]).find((x:any)=>String(x.id)===parts[1]);
  if(!session||String(session.status??"").toLowerCase()==="completed"||!session.date)return false;
  const client=clients.find((x:any)=>String(x.id)===sessionClientId(session));
  if(!client||clientStatus(client)==="paused"||String(client.email??"").trim().toLowerCase()!==item.recipient.toLowerCase())return false;
  const start=zonedDateTime(String(session.date),sessionStartTime(session),String(target.prefs.timezone||"America/New_York"));
  return start>now&&start.getTime()-now.getTime()<=86400000;
 }
 if(item.event_type==="checkin_reminder") {
  const c=clients.find((x:any)=>String(x.id)===parts[1]);
  if(!c||clientStatus(c)==="paused"||String(c.email??"").trim().toLowerCase()!==item.recipient.toLowerCase())return false;
  const rows=checkins.filter((x:any)=>checkinClientId(x)===String(c.id)).sort((a:any,b:any)=>new Date(b.date||b.created_at).getTime()-new Date(a.date||a.created_at).getTime());
  const base=rows[0]?.date||rows[0]?.created_at||clientCreatedAt(c);if(!base)return false;
  const due=new Date(new Date(base).getTime()+7*86400000);if(due>now)return false;
  const cycle=Math.floor((now.getTime()-due.getTime())/(7*86400000)),sendAt=new Date(due.getTime()+cycle*7*86400000);
  return parts[2]===isoWeek(sendAt);
 }
 return false;
}
async function processQueue() {
 const rawAccounts=await db("coach_email_accounts?grant_status=eq.valid&select=coach_id,provider,email,refresh_token_encrypted,grant_status");
 const accounts=new Map<string,{account:Account,prefs:any,coachUserEmail:string,workspace:any}>();let generated=0;
 for(const raw of rawAccounts??[]) {
  const account=raw as Account,prefRows=await db("coach_email_preferences?coach_id=eq."+encodeURIComponent(account.coach_id)+"&select=*"),prefs=prefRows?.[0]??{};
  const userEmail=await coachEmail(account.coach_id),workspaces=await db("coach_workspaces?user_id=eq."+encodeURIComponent(account.coach_id)+"&select=workspace&limit=1"),workspace=workspaces?.[0]?.workspace??{};
  accounts.set(String(account.coach_id),{account,prefs,coachUserEmail:userEmail,workspace});
  generated+=await generateJobs(account,prefs,workspace,userEmail);
 }
 generated+=await generateInquiryJobs(accounts);
 const claimed=await db("rpc/slg_claim_coach_email_queue",{method:"POST",body:JSON.stringify({p_limit:25})});
 let sent=0,failed=0,needsReview=0;
 for(const item of (claimed??[]) as QueueItem[]) {
  const target=accounts.get(item.coach_id);
  if(!target){await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:"cancelled",last_error:"Coach mailbox is no longer connected.",locked_at:null})});continue;}
  const recipient=String(item.recipient).trim().toLowerCase();
  if(recipient===target.account.email.toLowerCase()||recipient===target.coachUserEmail){await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:"cancelled",last_error:"Self-recipient protection.",locked_at:null})});continue;}
  if(!item.approved_at) {
   await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:"needs_review",locked_at:null,last_error:"Coach review and explicit approval are required before delivery."})});
   needsReview++;
   continue;
  }
  try {
   const token=await accessToken(target.account);
   if(!(await stillEligible(item,target,token))){await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:"cancelled",last_error:"The event is no longer eligible, a reply was received, or its preference was turned off.",locked_at:null})});continue;}
   const result=await send(target.account,token,item);
   await db("coach_email_log",{method:"POST",body:JSON.stringify({coach_id:item.coach_id,recipient,subject:item.subject,provider_message_id:result.id,thread_id:result.threadId,event_key:item.event_key,status:"sent"})});
   await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:"sent",sent_at:new Date().toISOString(),provider_message_id:result.id,locked_at:null,last_error:null})});sent++;
  } catch(error) {
   const message=error instanceof Error?error.message:"Unknown email delivery error",ambiguous=/network|timeout|timed out|connection|fetch failed/i.test(message);
   await db("coach_email_queue?id=eq."+encodeURIComponent(item.id),{method:"PATCH",body:JSON.stringify({status:ambiguous?"needs_review":"failed",locked_at:null,last_error:message.slice(0,500),next_attempt_at:new Date(Date.now()+Math.min(60,5*item.attempt_count)*60000).toISOString()})});
   if(ambiguous)needsReview++;else failed++;
  }
 }
 return {ok:true,generated,claimed:(claimed??[]).length,sent,failed,needs_review:needsReview};
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers:{"Content-Type":"application/json"}});
 if(!PROJECT||!SERVICE_KEY)return new Response(JSON.stringify({error:"Worker is not configured"}),{status:503,headers:{"Content-Type":"application/json"}});
 try {
  if(!(await verifyToken(req.headers.get("x-slg-automation-token")??"")))return new Response(JSON.stringify({error:"Unauthorized"}),{status:401,headers:{"Content-Type":"application/json"}});
  const result=await processQueue();return new Response(JSON.stringify(result),{status:200,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 } catch(error) {
  const message=error instanceof Error?error.message:"Automation worker failed";console.error("SLG coaching automation worker failed:",message);
  return new Response(JSON.stringify({error:message}),{status:500,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 }
});
