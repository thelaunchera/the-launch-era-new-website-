const PROJECT = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const APP_URL = "https://thelaunchera.com/apps/self-love-gym/";
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const MICROSOFT_CLIENT_ID = Deno.env.get("MICROSOFT_CLIENT_ID") ?? "";
const MICROSOFT_CLIENT_SECRET = Deno.env.get("MICROSOFT_CLIENT_SECRET") ?? "";
const TOKEN_KEY = Deno.env.get("SLG_EMAIL_TOKEN_ENCRYPTION_KEY") ?? "";
const ALLOWED = new Set(["https://thelaunchera.com", "https://www.thelaunchera.com", "http://localhost:5173"]);
type Provider = "google" | "microsoft";
type Account = { coach_id:string; provider:Provider; email:string; refresh_token_encrypted:string; grant_status:string };
const cors = (req:Request) => {
  const origin = req.headers.get("origin") ?? "";
  return { "Access-Control-Allow-Origin": ALLOWED.has(origin) ? origin : "https://thelaunchera.com", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Vary":"Origin" };
};
const json = (req:Request, body:unknown, status=200) => new Response(JSON.stringify(body), { status, headers:{...cors(req),"Content-Type":"application/json","Cache-Control":"no-store"} });
const enc = (bytes:Uint8Array) => btoa(String.fromCharCode(...bytes));
const dec = (value:string) => Uint8Array.from(atob(value), c=>c.charCodeAt(0));
const b64url = (value:string|Uint8Array) => btoa(typeof value === "string" ? value : String.fromCharCode(...value)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const sha256 = async (value:string) => new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
async function digest(value:string) { return [...await sha256(value)].map(x=>x.toString(16).padStart(2,"0")).join(""); }
async function encryptionKey() {
  if (!TOKEN_KEY) throw new Error("Email security is not configured. Add SLG_EMAIL_TOKEN_ENCRYPTION_KEY to Supabase secrets.");
  if (TOKEN_KEY.length < 32) throw new Error("SLG_EMAIL_TOKEN_ENCRYPTION_KEY must contain at least 32 random characters.");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(TOKEN_KEY));
  return crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function seal(value:string) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await encryptionKey();
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));
  return enc(new Uint8Array([...iv,...new Uint8Array(encrypted)]));
}
async function unseal(value:string) {
  const bytes=dec(value); const iv=bytes.slice(0,12); const ciphertext=bytes.slice(12);
  const key=await encryptionKey();
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},key,ciphertext);
  return new TextDecoder().decode(plain);
}
async function coach(req:Request) {
  const token=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");
  if(!token) throw new Error("Sign in required");
  const r=await fetch(PROJECT+"/auth/v1/user",{headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token}});
  if(!r.ok) throw new Error("Sign in required");
  const user=await r.json();
  const approval=await fetch(PROJECT+"/rest/v1/rpc/coach_is_approved",{method:"POST",headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"{}"});
  if(!approval.ok || await approval.json()!==true) throw new Error("Active Coach Desk access required");
  return user;
}
async function db(path:string,init:RequestInit={}) {
  const r=await fetch(PROJECT+"/rest/v1/"+path,{...init,headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json",...init.headers}});
  const t=await r.text();
  if(!r.ok) throw new Error("Email data operation failed: "+r.status+" "+t.slice(0,180));
  return t?JSON.parse(t):null;
}
function providerConfig(provider:Provider) {
  if(provider==="google") {
    if(!GOOGLE_CLIENT_ID||!GOOGLE_CLIENT_SECRET) throw new Error("Google email connection is not configured yet.");
    return {clientId:GOOGLE_CLIENT_ID,clientSecret:GOOGLE_CLIENT_SECRET,authorize:"https://accounts.google.com/o/oauth2/v2/auth",token:"https://oauth2.googleapis.com/token",scopes:["openid","email","profile","https://www.googleapis.com/auth/gmail.modify","https://www.googleapis.com/auth/gmail.send"].join(" ")};
  }
  if(!MICROSOFT_CLIENT_ID||!MICROSOFT_CLIENT_SECRET) throw new Error("Outlook email connection is not configured yet.");
  return {clientId:MICROSOFT_CLIENT_ID,clientSecret:MICROSOFT_CLIENT_SECRET,authorize:"https://login.microsoftonline.com/common/oauth2/v2.0/authorize",token:"https://login.microsoftonline.com/common/oauth2/v2.0/token",scopes:["openid","profile","email","offline_access","User.Read","Mail.ReadWrite","Mail.Send"].join(" ")};
}
async function exchange(provider:Provider, params:Record<string,string>) {
  const cfg=providerConfig(provider);
  const form=new URLSearchParams({...params,client_id:cfg.clientId,client_secret:cfg.clientSecret});
  const response=await fetch(cfg.token,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:form});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error_description??data.error??"Email authorization failed.");
  return data;
}
async function accessToken(account:Account) {
  const refresh=await unseal(account.refresh_token_encrypted);
  const cfg=providerConfig(account.provider);
  const data=await exchange(account.provider,{grant_type:"refresh_token",refresh_token:refresh,scope:cfg.scopes});
  const nextRefresh=data.refresh_token??refresh;
  if(nextRefresh!==refresh) await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(account.coach_id),{method:"PATCH",body:JSON.stringify({refresh_token_encrypted:await seal(nextRefresh),updated_at:new Date().toISOString()})});
  return String(data.access_token);
}
async function api(url:string,token:string,init:RequestInit={}) {
  const r=await fetch(url,{...init,headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...init.headers}});
  const t=await r.text(); const data=t?JSON.parse(t):null;
  if(!r.ok) throw new Error(data?.error?.message??data?.error_description??data?.message??"Email provider request failed ("+r.status+").");
  return data;
}
async function getAccount(coachId:string):Promise<Account|null> {
  const rows=await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(coachId)+"&select=coach_id,provider,email,refresh_token_encrypted,grant_status&limit=1");
  return rows?.[0]??null;
}
function mimeHeader(value:string) { return "=?UTF-8?B?"+btoa(unescape(encodeURIComponent(value)))+"?="; }
function htmlEscape(value:string) { return String(value??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]!)); }
function renderEmailHtml(subject:string,body:string,locale:string) {
  const paragraphs=String(body??"").split(/\n{2,}/).map(p=>'<p style="margin:0 0 16px;line-height:1.7;color:#39343a">'+htmlEscape(p).replace(/\n/g,"<br>")+'</p>').join("");
  const footer=locale==="es"?"Pequeños pasos. Progreso real.":"Small steps. Real progress.";
  return '<!doctype html><html><body style="margin:0;padding:24px 10px;background:#f7f3f1;font-family:Arial,Helvetica,sans-serif;color:#19141e"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-radius:18px;overflow:hidden"><tr><td style="padding:28px 34px;background:#211b24;color:#fff"><div style="font-size:12px;letter-spacing:2.2px;font-weight:700">SELF LOVE GYM</div><div style="font-size:11px;letter-spacing:1.5px;color:#e6d5df;margin-top:6px">COACHING · A LITTLE MORE CARE, EVERY DAY</div></td></tr><tr><td style="padding:34px"><h1 style="font-size:22px;line-height:1.3;margin:0 0 22px;color:#211b24">'+htmlEscape(subject)+'</h1>'+paragraphs+'<div style="height:1px;background:#eee7e9;margin:28px 0 18px"></div><div style="font-size:12px;color:#817780;line-height:1.6">SELF LOVE GYM<br>'+footer+'</div></td></tr></table><div style="font-size:11px;color:#968d94;padding:18px;text-align:center">Self Love Gym · The Launch Era</div></td></tr></table></body></html>';
}
function mimeMessage(to:string,subject:string,body:string,reply?:{messageId:string;references:string},locale="en") {
  const boundary="slg_"+crypto.randomUUID().replaceAll("-","");
  const plain=btoa(unescape(encodeURIComponent(body)));
  const html=btoa(unescape(encodeURIComponent(renderEmailHtml(subject,body,locale))));
  const lines=["To: "+to,"Subject: "+mimeHeader(subject),"MIME-Version: 1.0",'Content-Type: multipart/alternative; boundary="'+boundary+'"'];
  if(reply?.messageId) lines.push("In-Reply-To: "+reply.messageId);
  if(reply?.references) lines.push("References: "+reply.references);
  const raw=lines.join("\r\n")+"\r\n\r\n"+"--"+boundary+"\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"+plain+"\r\n--"+boundary+"\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"+html+"\r\n--"+boundary+"--";
  return b64url(raw);
}
async function gmailSend(token:string,to:string,subject:string,body:string,replyId?:string,locale="en") {
  let threadId:string|undefined; let headers:{messageId:string;references:string}|undefined;
  if(replyId) {
    const id=replyId.replace(/^gmail:/,"");
    const original=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+encodeURIComponent(id)+"?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References",token);
    threadId=original.threadId;
    const hs=original.payload?.headers??[];
    const find=(name:string)=>hs.find((h:any)=>String(h.name).toLowerCase()===name.toLowerCase())?.value??"";
    headers={messageId:find("Message-ID"),references:[find("References"),find("Message-ID")].filter(Boolean).join(" ")};
  }
  const result=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",token,{method:"POST",body:JSON.stringify({raw:mimeMessage(to,subject,body,headers,locale),...(threadId?{threadId}:{})})});
  return {id:"gmail:"+result.id,threadId:result.threadId};
}
async function outlookSend(token:string,to:string,subject:string,body:string,replyId?:string,locale="en") {
  if(replyId) {
    const id=replyId.replace(/^outlook:/,"");
    const draft=await api("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(id)+"/createReply",token,{method:"POST",body:"{}"});
    await api("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(draft.id),token,{method:"PATCH",body:JSON.stringify({subject,body:{contentType:"HTML",content:renderEmailHtml(subject,body,locale)}})});
    await api("https://graph.microsoft.com/v1.0/me/messages/"+encodeURIComponent(draft.id)+"/send",token,{method:"POST"});
    return {id:"outlook:"+draft.id,threadId:draft.conversationId};
  }
  await api("https://graph.microsoft.com/v1.0/me/sendMail",token,{method:"POST",body:JSON.stringify({message:{subject,body:{contentType:"Text",content:body},toRecipients:[{emailAddress:{address:to}}]},saveToSentItems:true})});
  return {id:null,threadId:null};
}
async function inbox(account:Account,token:string,limit:number) {
  if(account.provider==="google") {
    const list=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults="+limit+"&q=in%3Ainbox",token);
    const messages=await Promise.all((list.messages??[]).slice(0,limit).map(async (item:any)=>{
      const m=await api("https://gmail.googleapis.com/gmail/v1/users/me/messages/"+encodeURIComponent(item.id)+"?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date",token);
      const hs=m.payload?.headers??[]; const find=(n:string)=>hs.find((h:any)=>String(h.name).toLowerCase()===n.toLowerCase())?.value??"";
      const from=find("From"); const match=from.match(/<([^>]+)>/) ; const email=match?.[1]??from;
      return {id:"gmail:"+m.id,threadId:m.threadId,subject:find("Subject"),from:[{email}],snippet:m.snippet??"",date:Math.floor(Number(m.internalDate??Date.now())/1000)};
    }));
    return messages;
  }
  const data=await api("https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$top="+limit+"&$select=id,subject,from,bodyPreview,receivedDateTime,conversationId&$orderby=receivedDateTime%20desc",token);
  return (data.value??[]).map((m:any)=>({id:"outlook:"+m.id,threadId:m.conversationId,subject:m.subject,from:[{email:m.from?.emailAddress?.address??""}],snippet:m.bodyPreview??"",date:Math.floor(new Date(m.receivedDateTime).getTime()/1000)}));
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors(req)});
  if(req.method!=="POST") return json(req,{error:"Method not allowed"},405);
  const origin=req.headers.get("origin")??"";
  if(origin&&!ALLOWED.has(origin)) return json(req,{error:"Origin not allowed"},403);
  try {
    const user=await coach(req); const body=await req.json(); const action=String(body.action??"");
    if(action==="automation-status") {
      const rows=await db("coach_email_queue?coach_id=eq."+encodeURIComponent(user.id)+"&select=status");
      const counts:Record<string,number>={pending:0,sending:0,sent:0,failed:0,needs_review:0,cancelled:0};
      for(const row of rows??[]) counts[String(row.status)]=(counts[String(row.status)]??0)+1;
      return json(req,{ok:true,counts,interval_minutes:2});
    }
    if(action==="status") {
      const account=await getAccount(user.id);
      return json(req,{ok:true,connected:!!account&&account.grant_status==="valid",email:account?.email,provider:account?.provider,grant_status:account?.grant_status});
    }
    if(action==="connect-url") {
      const provider=String(body.provider??"") as Provider;
      if(provider!=="google"&&provider!=="microsoft") throw new Error("Choose Gmail or Outlook to connect.");
      const cfg=providerConfig(provider); const state=crypto.randomUUID()+crypto.randomUUID(); const verifier=crypto.randomUUID()+crypto.randomUUID()+crypto.randomUUID();
      const challenge=b64url(await sha256(verifier));
      await db("coach_email_oauth_states",{method:"POST",body:JSON.stringify({state_hash:await digest(state),code_verifier:verifier,provider,coach_id:user.id,expires_at:new Date(Date.now()+10*60*1000).toISOString()})});
      const u=new URL(cfg.authorize);
      u.searchParams.set("client_id",cfg.clientId); u.searchParams.set("redirect_uri",APP_URL); u.searchParams.set("response_type","code"); u.searchParams.set("response_mode","query"); u.searchParams.set("scope",cfg.scopes); u.searchParams.set("state",state); u.searchParams.set("code_challenge",challenge); u.searchParams.set("code_challenge_method","S256");
      if(provider==="google"){u.searchParams.set("access_type","offline");u.searchParams.set("prompt","consent");}
      return json(req,{ok:true,url:u.toString()});
    }
    if(action==="complete-connect") {
      const code=String(body.code??""); const state=String(body.state??"");
      if(!code||!state||state.length>200) throw new Error("This email connection link is invalid. Please try again.");
      const stateHash=await digest(state);
      const states=await db("coach_email_oauth_states?state_hash=eq."+stateHash+"&coach_id=eq."+encodeURIComponent(user.id)+"&used_at=is.null&expires_at=gt."+encodeURIComponent(new Date().toISOString())+"&select=state_hash,code_verifier,provider&limit=1");
      if(!states?.length) throw new Error("This email connection request expired or was already used.");
      await db("coach_email_oauth_states?state_hash=eq."+stateHash,{method:"PATCH",body:JSON.stringify({used_at:new Date().toISOString()})});
      const provider=states[0].provider as Provider; const cfg=providerConfig(provider);
      const tokens=await exchange(provider,{grant_type:"authorization_code",code,redirect_uri:APP_URL,code_verifier:states[0].code_verifier});
      if(!tokens.refresh_token) throw new Error("The provider did not return a refresh token. Disconnect the app in your provider account settings and connect again.");
      const bearer=String(tokens.access_token);
      const profile=provider==="google" ? await api("https://openidconnect.googleapis.com/v1/userinfo",bearer) : await api("https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName",bearer);
      const email=String(profile.email??profile.mail??profile.userPrincipalName??"");
      if(!email.includes("@")) throw new Error("The email provider did not return a valid mailbox address.");
      const existing=await getAccount(user.id);
      const row={coach_id:user.id,provider,email,refresh_token_encrypted:await seal(tokens.refresh_token),grant_status:"valid",token_expires_at:new Date(Date.now()+Number(tokens.expires_in??3600)*1000).toISOString(),updated_at:new Date().toISOString()};
      if(existing) await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(user.id),{method:"PATCH",body:JSON.stringify(row)});
      else await db("coach_email_accounts",{method:"POST",body:JSON.stringify(row)});
      return json(req,{ok:true,connected:true,email,provider});
    }
    if(action==="preferences") {
      if(body.update) {
        const allowed=["inquiry_followups","new_client_followups","session_reminders","checkin_reminders"]; const patch:Record<string,unknown>={updated_at:new Date().toISOString()};
        for(const key of allowed) if(typeof body.update[key]==="boolean") patch[key]=body.update[key];
        if(typeof body.update.timezone==="string") { try { new Intl.DateTimeFormat("en-US",{timeZone:body.update.timezone}); patch.timezone=body.update.timezone; } catch { throw new Error("Choose a valid time zone."); } }
        await db("coach_email_preferences?on_conflict=coach_id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({coach_id:user.id,...patch})});
      }
      const rows=await db("coach_email_preferences?coach_id=eq."+encodeURIComponent(user.id)+"&select=*&limit=1");
      return json(req,{ok:true,preferences:rows?.[0]??{inquiry_followups:false,new_client_followups:false,session_reminders:false,checkin_reminders:false,timezone:"America/New_York"}});
    }
    if(action==="queue-list") {
      const rows=await db("coach_email_queue?coach_id=eq."+encodeURIComponent(user.id)+"&status=in.(pending,needs_review,failed,sending)&select=id,event_type,recipient,subject,body,locale,status,scheduled_at,created_at,approved_at,approved_by,attempt_count,last_error,locked_at&order=scheduled_at.asc&limit=100");
      return json(req,{ok:true,items:rows??[]});
    }
    if(action==="inquiry-list") {
      const admins=await db("app_admins?user_id=eq."+encodeURIComponent(user.id)+"&select=user_id&limit=1");
      if(!Array.isArray(admins)||!admins.length) return json(req,{ok:true,isAdmin:false,inquiries:[],coaches:[]});
      const [inquiries,coaches]=await Promise.all([
        db("slg_inquiries?topic=eq.coach_desk&status=in.(new,contacted,in_progress)&last_response_at=is.null&select=id,email,full_name,status,locale,created_at,assigned_coach_id&order=created_at.asc&limit=100"),
        db("coach_email_accounts?grant_status=eq.valid&select=coach_id,email,provider&order=connected_at.asc")
      ]);
      return json(req,{ok:true,isAdmin:true,inquiries:inquiries??[],coaches:coaches??[]});
    }
    if(action==="inquiry-assign") {
      const admins=await db("app_admins?user_id=eq."+encodeURIComponent(user.id)+"&select=user_id&limit=1");
      if(!Array.isArray(admins)||!admins.length) return json(req,{error:"Only an administrator can assign inquiries."},403);
      const id=String(body.id??""),coachId=String(body.coachId??"");
      if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[0-9a-f-]{36}$/i.test(coachId)) throw new Error("Invalid inquiry or coach.");
      const coaches=await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(coachId)+"&grant_status=eq.valid&select=coach_id&limit=1");
      if(!Array.isArray(coaches)||!coaches.length) return json(req,{error:"The selected coach must connect Gmail or Outlook before receiving inquiries."},409);
      const rows=await db("slg_inquiries?id=eq."+encodeURIComponent(id)+"&topic=eq.coach_desk&select=id,assigned_coach_id",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({assigned_coach_id:coachId})});
      if(!Array.isArray(rows)||!rows.length) return json(req,{error:"Inquiry not found or could not be assigned."},404);
      return json(req,{ok:true,item:rows[0]});
    }
    if(action==="queue-update") {
      const id=String(body.id??""),recipient=String(body.recipient??"").trim().toLowerCase(),subject=String(body.subject??"").trim(),message=String(body.message??"").trim(),locale=body.locale==="es"?"es":"en";
      if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)||!subject||subject.length>200||!message||message.length>12000) throw new Error("Enter a valid recipient, subject and message.");
      const rows=await db("coach_email_queue?id=eq."+encodeURIComponent(id)+"&coach_id=eq."+encodeURIComponent(user.id)+"&locked_at=is.null&status=in.(pending,needs_review,failed)&select=id,status",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({recipient,subject,body:message,locale,status:"needs_review",approved_at:null,approved_by:null,last_error:"Draft edited. Explicit coach approval is required again."})});
      if(!Array.isArray(rows)||!rows.length) return json(req,{error:"This message is already processing or is no longer available."},409);
      return json(req,{ok:true,item:rows[0],requires_approval:true});
    }
    if(action==="queue-approve") {
      const id=String(body.id??"");
      if(!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid message.");
      const account=await getAccount(user.id);
      if(!account||account.grant_status!=="valid") return json(req,{error:"Connect Gmail or Outlook before approving delivery."},409);
      const now=new Date().toISOString();
      const rows=await db("coach_email_queue?id=eq."+encodeURIComponent(id)+"&coach_id=eq."+encodeURIComponent(user.id)+"&locked_at=is.null&status=in.(pending,needs_review,failed)&select=id,status,approved_at",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:"pending",approved_at:now,approved_by:user.id,last_error:null})});
      if(!Array.isArray(rows)||!rows.length) return json(req,{error:"This message is already processing or is no longer available."},409);
      return json(req,{ok:true,item:rows[0],approved:true});
    }
    if(action==="queue-cancel") {
      const id=String(body.id??"");
      if(!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid message.");
      const rows=await db("coach_email_queue?id=eq."+encodeURIComponent(id)+"&coach_id=eq."+encodeURIComponent(user.id)+"&locked_at=is.null&status=in.(pending,needs_review,failed)&select=id,status",{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({status:"cancelled",approved_at:null,approved_by:null,locked_at:null,last_error:"Cancelled by coach before delivery."})});
      if(!Array.isArray(rows)||!rows.length) return json(req,{error:"This message is already processing or is no longer available."},409);
      return json(req,{ok:true,item:rows[0],cancelled:true});
    }
    const account=await getAccount(user.id);
    if(!account||account.grant_status!=="valid") return json(req,{error:"Connect Gmail or Outlook first."},409);
    if(action==="disconnect") {
      await db("coach_email_accounts?coach_id=eq."+encodeURIComponent(user.id),{method:"DELETE"});
      return json(req,{ok:true,connected:false});
    }
    const token=await accessToken(account);
    if(action==="send") {
      const to=String(body.to??"").trim().toLowerCase(); const subject=String(body.subject??"").trim(); const message=String(body.body??"").trim();
      if(!(to.includes("@")&&to.lastIndexOf(".")>to.indexOf("@")+1&&!to.includes(" "))||!subject||!message||subject.length>200||message.length>12000) return json(req,{error:"Enter a valid recipient, subject and message."},400);
      const sent=account.provider==="google" ? await gmailSend(token,to,subject,message,body.replyToMessageId?String(body.replyToMessageId):undefined,body.locale==="es"?"es":"en") : await outlookSend(token,to,subject,message,body.replyToMessageId?String(body.replyToMessageId):undefined,body.locale==="es"?"es":"en");
      await db("coach_email_log",{method:"POST",body:JSON.stringify({coach_id:user.id,recipient:to,subject,provider_message_id:sent.id,thread_id:sent.threadId,event_key:body.eventKey??null,status:"sent"})});
      return json(req,{ok:true,id:sent.id,threadId:sent.threadId});
    }
    if(action==="inbox") {
      const limit=Math.max(1,Math.min(50,Number(body.limit)||25));
      return json(req,{ok:true,messages:await inbox(account,token,limit)});
    }
    return json(req,{error:"Unknown email action"},400);
  } catch(error) {
    const message=error instanceof Error?error.message:"Email request failed";
    const status=message==="Sign in required"?401:message==="Active Coach Desk access required"?403:503;
    return json(req,{error:message},status);
  }
});
