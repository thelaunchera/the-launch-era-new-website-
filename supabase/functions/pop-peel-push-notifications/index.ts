const SERVICE="pop-peel-push-notifications";const ORIGINS=["https://thelaunchera.com","https://gym.thelaunchera.com"];
import {createClient} from "npm:@supabase/supabase-js@2.49.4";
Deno.serve(async(req)=>{
 const origin=req.headers.get("origin")||"";
 const allowed=ORIGINS.includes(origin);
 const headers={"Content-Type":"application/json","Vary":"Origin",...(allowed?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"}:{})};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!allowed)return reply({error:"origin_not_allowed"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 try{
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
 const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply({error:"unauthorized"},401);
 const {data:{user},error}=await db.auth.getUser(token);
 if(error||!user)return reply({error:"unauthorized"},401);
 const b=await req.json();
 if(b.action==="status"){if(user.email?.toLowerCase()!=="dailinsegura17@gmail.com"||!user.email_confirmed_at||user.id!=="743319f9-e5d5-4eb1-b6e1-41bed9972eaf")return reply({error:"forbidden"},403);return reply(await vapidStatus());}
 if(b.action==="unsubscribe"){
 if(typeof b.device_id!=="string")return reply({error:"invalid_device"},400);
 const {error:e}=await db.from("web_push_devices").delete().eq("id",b.device_id).eq("user_id",user.id);
 return e?reply({error:"database_error"},500):reply({ok:true});
 }

 if(b.action==="subscribe"||b.action==="test_push"){
 if(user.id!=="743319f9-e5d5-4eb1-b6e1-41bed9972eaf"||user.email?.toLowerCase()!=="dailinsegura17@gmail.com"||!user.email_confirmed_at)return reply({error:"forbidden"},403);
 const app="pop-peel-studio";
 if(b.action==="subscribe"){
 const sub=b.subscription;
 if(!validSubscription(sub))return reply({error:"invalid_subscription"},400);
 const row={user_id:user.id,app_id:app,endpoint:sub.endpoint,p256dh:sub.keys.p256dh,auth_key:sub.keys.auth};
 const {data:existing,error:lookup}=await db.from("web_push_devices").select("id,user_id,app_id").eq("endpoint",row.endpoint).maybeSingle();
 if(lookup)return reply({error:"database_error"},500);
 if(existing&&(existing.user_id!==user.id||existing.app_id!==app))return reply({error:"endpoint_conflict"},409);
 const q=existing?db.from("web_push_devices").update({p256dh:row.p256dh,auth_key:row.auth_key}).eq("id",existing.id).eq("user_id",user.id).eq("app_id",app):db.from("web_push_devices").insert(row);
 const {data,error:e}=await q.select("id").single();
 return e?reply({error:"registration_failed"},409):reply({ok:true,device_id:data.id});
 }
 if(typeof b.device_id!=="string"||!/^[0-9a-f-]{36}$/i.test(b.device_id))return reply({error:"invalid_device"},400);
 const {data:d,error:e}=await db.from("web_push_devices").select("id,endpoint,p256dh,auth_key").eq("id",b.device_id).eq("user_id",user.id).eq("app_id",app).maybeSingle();
 if(e||!d)return reply({error:"device_not_found"},404);
 if(!validSubscription({endpoint:d.endpoint,keys:{p256dh:d.p256dh,auth:d.auth_key}}))return reply({error:"invalid_subscription"},400);
 const event="test:"+Math.floor(Date.now()/60000);
 const {data:job,error:claim}=await db.from("web_push_queue").insert({device_id:d.id,user_id:user.id,app_id:app,event_key:event,due_at:new Date().toISOString(),status:"processing"}).select("id").single();
 if(claim)return reply({error:claim.code==="23505"?"test_already_requested":"database_error"},claim.code==="23505"?429:500);
 let accepted=false;let providerStatus=0;
 try{
 const wp=(await import("npm:web-push@3.6.7")).default;
 const result=await wp.sendNotification({endpoint:d.endpoint,keys:{p256dh:d.p256dh,auth:d.auth_key}},JSON.stringify({title:"Pop & Peel",body:"Push notification test / Prueba de notificación",tag:event}),{TTL:60,timeout:10000,vapidDetails:{subject:Deno.env.get("WEB_PUSH_VAPID_SUBJECT")!,publicKey:Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY")!,privateKey:Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY")!}});
 providerStatus=result.statusCode;accepted=providerStatus>=200&&providerStatus<300;
 }catch(err){providerStatus=Number((err as {statusCode?:number})?.statusCode)||0;}
 const {error:save}=await db.from("web_push_queue").update({status:accepted?"sent":"failed"}).eq("id",job.id).eq("status","processing");
 if(save)return reply({error:"delivery_state_unknown",providerAccepted:accepted},500);
 if(providerStatus===404||providerStatus===410)await db.from("web_push_devices").delete().eq("id",d.id).eq("user_id",user.id);
 return reply({ok:accepted,providerStatus,delivery:accepted?"accepted_by_provider":"not_confirmed"},accepted?200:502);
 }
 return reply({error:"dispatch_not_enabled"},503);
 }catch{return reply({error:"invalid_request"},400);}
});
async function vapidStatus(){
 const pub=Deno.env.get("WEB_PUSH_VAPID_PUBLIC_KEY")||"";
 const priv=Deno.env.get("WEB_PUSH_VAPID_PRIVATE_KEY")||"";
 const subject=Deno.env.get("WEB_PUSH_VAPID_SUBJECT")||"";
 const decode=(s:string)=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("encoding");return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));};
 const encode=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 let publicValid=false,privateValid=false,pairValid=false;
 let raw:Uint8Array|undefined;let publicKey:CryptoKey|undefined;
 try{raw=decode(pub);if(raw.length!==65||raw[0]!==4)throw Error("format");publicKey=await crypto.subtle.importKey("raw",raw,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);publicValid=true;}catch{}
 try{const d=decode(priv);privateValid=d.length===32&&d.some(v=>v!==0);if(privateValid&&raw&&publicKey){const key=await crypto.subtle.importKey("jwk",{kty:"EC",crv:"P-256",x:encode(raw.slice(1,33)),y:encode(raw.slice(33)),d:encode(d),ext:false},{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);const challenge=crypto.getRandomValues(new Uint8Array(32));const signature=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,challenge);pairValid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},publicKey,signature,challenge);}}catch{}
 let subjectValid=false;try{const u=new URL(subject);subjectValid=(u.protocol==="mailto:"&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.pathname)&&!u.search&&!u.hash)||(u.protocol==="https:"&&!!u.hostname&&!u.username&&!u.password);}catch{}
 return {service:SERVICE,ready:false,reason:"dispatch_not_enabled",publicKey:publicValid?pub:null,vapid:{publicPresent:!!pub,privatePresent:!!priv,subjectPresent:!!subject,publicValid,privateFormatValid:privateValid,pairValid,subjectValid,configured:pairValid&&subjectValid}};
}

function validSubscription(s:any){
 try{
 if(typeof s?.endpoint!=="string"||s.endpoint.length>2048)return false;
 const u=new URL(s.endpoint);
 if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash)return false;
 if(!(u.hostname==="web.push.apple.com"||u.hostname.endsWith(".push.apple.com")||u.hostname==="fcm.googleapis.com"||u.hostname==="updates.push.services.mozilla.com"))return false;
 if(typeof s.keys?.p256dh!=="string"||typeof s.keys?.auth!=="string")return false;
 return /^B[A-Za-z0-9_-]{86}$/.test(s.keys.p256dh)&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth);
 }catch{return false;}
}
