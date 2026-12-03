(() => {
  "use strict";
  const script=document.currentScript;
  const APP_ID=script?.dataset.appId||"";
  const APP_NAME=script?.dataset.appName||"Self Love Gym";
  const SUPABASE_URL="https://atrkarecooxkzmpkxrdu.supabase.co";
  const SUPABASE_KEY="sb_publishable_1gFrwfVfMlw1JkA1DRGb6g_eSLokc7H";
  const API=SUPABASE_URL+"/functions/v1/slg-app-email";
  const PENDING_KEY="slg-free-app-optin:"+APP_ID;
  const COOLDOWN_KEY="slg-free-app-auth-cooldown:"+APP_ID;
  const state={client:null,session:null,prefs:{marketingConsent:false},busy:false,email:"",verificationType:"",otpMode:false,cooldownUntil:Number(sessionStorage.getItem(COOLDOWN_KEY)||0),cooldownTimer:null,accountOpen:false,root:null,account:null,handledUser:"",paywall:false};
  const copy={
    en:{eyebrow:"A LITTLE SPACE, JUST FOR YOU",title:"Your free space starts here.",body:"Enter your email and we’ll send you a six-digit sign-in code. No password to remember.",email:"Email address",consent:"Yes, send me helpful tips, app updates and occasional follow-up emails. I can unsubscribe anytime.",button:"Send my sign-in code",sending:"Sending your code…",codeLabel:"Six-digit code",verify:"Verify and continue",verifying:"Verifying…",changeEmail:"Use a different email",resend:"Send a new code",codeSent:"We sent a six-digit code to your email. Enter it below to continue.",invalidCode:"Enter the six-digit code from your email.",wait:"Please wait before requesting another link.",rateLimited:"Too many links were requested. Please wait 15 minutes before trying again.",sent:"Check your inbox. Open the sign-in link on this device to continue.",note:"Email updates are optional. You can use the app without subscribing.",local:"Your workout history and meal plan stay on this device for now.",paidTitle:"Your account is ready.",paidBody:"This app now requires an active purchase or subscription. You can unlock access securely with Stripe.",unlock:"Unlock access",signoutGate:"Sign out",account:"Account",signed:"Signed in as",updates:"Helpful tips and follow-up emails",save:"Save preferences",saved:"Your preferences have been saved.",signout:"Sign out",close:"Close",error:"We couldn’t sign you in just now. Please try again.",required:"Enter a valid email address."},
    es:{eyebrow:"UN ESPACIO SOLO PARA TI",title:"Tu espacio gratuito empieza aquí.",body:"Escribe tu correo y te enviaremos un código de acceso de seis dígitos. No necesitas recordar una contraseña.",email:"Correo electrónico",consent:"Sí, quiero recibir consejos, novedades de la aplicación y algunos correos de seguimiento. Puedo cancelar cuando quiera.",button:"Enviarme un código",sending:"Enviando tu código…",codeLabel:"Código de seis dígitos",verify:"Verificar y continuar",verifying:"Verificando…",changeEmail:"Usar otro correo",resend:"Enviar otro código",codeSent:"Te enviamos un código de seis dígitos. Escríbelo aquí para continuar.",invalidCode:"Escribe los seis dígitos que recibiste por correo.",wait:"Espera un momento antes de solicitar otro enlace.",rateLimited:"Se solicitaron demasiados enlaces. Espera 15 minutos antes de intentarlo de nuevo.",sent:"Revisa tu correo. Abre el enlace de acceso en este dispositivo para continuar.",note:"Los correos son opcionales. Puedes usar la aplicación sin suscribirte.",local:"Por ahora, tu historial de entrenamientos y tu plan de comidas se guardan en este dispositivo.",paidTitle:"Tu cuenta está lista.",paidBody:"Esta aplicación ahora requiere una compra o suscripción activa. Puedes desbloquear el acceso de forma segura con Stripe.",unlock:"Desbloquear acceso",signoutGate:"Cerrar sesión",account:"Cuenta",signed:"Sesión iniciada como",updates:"Consejos y correos de seguimiento",save:"Guardar preferencias",saved:"Tus preferencias se guardaron.",signout:"Cerrar sesión",close:"Cerrar",error:"No pudimos iniciar tu sesión. Inténtalo de nuevo.",required:"Escribe un correo válido."}
  };
  const locale=()=>document.documentElement.lang==="es"||localStorage.getItem("better-eating-lang")==="es"||(()=>{try{return JSON.parse(localStorage.getItem("self-love-gym-v1")||"{}").lang==="es"}catch{return false}})()?"es":"en";
  const t=k=>copy[locale()][k]||copy.en[k]||k;
  const esc=s=>String(s??"").replace(/\D/g,""),msg=state.root.querySelector("#slg-auth-message");
    if(!/^\d{6}$/.test(token)){msg.textContent=t("invalidCode");return;}
    state.busy=true;renderGate();msg.textContent="";
    try{const {data,error}=await state.client.auth.verifyOtp({email:state.email,token,type:state.verificationType});if(error)throw error;if(!data?.session)throw new Error(t("error"));state.session=data.session;await handleSession(data.session);}
    catch(err){msg.textContent=err?.message||t("error");}
    finally{state.busy=false;renderGate();}
  }
  function changeEmail(){state.otpMode=false;state.email="";state.verificationType="";state.root.querySelector("#slg-auth-code").value="";state.root.querySelector("#slg-auth-message").textContent="";renderGate();}
  async function callBilling(payload){
    const {data}=await state.client.auth.getSession(),session=data?.session;if(!session?.access_token)throw new Error(t("error"));
    const r=await fetch(SUPABASE_URL+"/functions/v1/slg-app-billing",{method:"POST",headers:{"Content-Type":"application/json",apikey:SUPABASE_KEY,Authorization:"Bearer "+session.access_token},body:JSON.stringify({...payload,appId:APP_ID})});
    const result=await r.json().catch(()=>({}));if(!r.ok)throw new Error(result.error||t("error"));return result;
  }
  async function startCheckout(){
    const button=state.root.querySelector("#slg-auth-buy");button.disabled=true;button.textContent=t("sending");
    try{const result=await callBilling({action:"checkout"});if(!result.url)throw new Error(t("error"));location.assign(result.url);}
    catch(err){const message=state.root.querySelector("#slg-auth-message");message.textContent=err?.message||t("error");button.disabled=false;button.textContent=t("unlock");}
  }
  async function callApi(payload){
    const {data}=await state.client.auth.getSession(),session=data?.session;if(!session?.access_token)throw new Error(t("error"));
    const r=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json",apikey:SUPABASE_KEY,Authorization:"Bearer "+session.access_token},body:JSON.stringify({...payload,appId:APP_ID,locale:locale()})});
    const result=await r.json().catch(()=>({}));if(!r.ok)throw new Error(result.error||t("error"));return result;
  }
  async function handleSession(session){
    if(!session?.user){state.session=null;state.handledUser="";state.paywall=false;hideGate(false);return;}
    state.session=session;const uid=session.user.id;if(state.handledUser===uid){if(!state.paywall)hideGate(true);return;}state.handledUser=uid;
    try{
      const access=await callBilling({action:"access"});
      if(access.accessMode==="paid"&&!access.allowed){state.paywall=true;hideGate(false);renderGate();state.root.querySelector("#slg-auth-message").textContent=locale()==="es"?"Inicia el pago para activar tu acceso.":"Complete checkout to activate your access.";return;}
      state.paywall=false;
      const consent=sessionStorage.getItem(PENDING_KEY)==="1";sessionStorage.removeItem(PENDING_KEY);
      state.prefs=await callApi({action:"register",marketingConsent:consent});hideGate(true);renderAccount();
    }catch(err){state.handledUser="";const message=state.root?.querySelector("#slg-auth-message");if(message)message.textContent=err?.message||t("error");hideGate(false);}
  }
  function hideGate(signedIn){const overlay=state.root?.querySelector("#slg-auth-overlay");if(overlay)overlay.hidden=!!signedIn;if(signedIn)renderAccount();else removeAccount();}
  function removeAccount(){state.account?.remove();state.account=null;document.getElementById("slg-account-button")?.remove();document.getElementById("slg-account-panel")?.remove();}
  function renderAccount(){if(!state.session)return;if(!state.account){const btn=document.createElement("button");btn.id="slg-account-button";btn.type="button";btn.addEventListener("click",()=>togglePanel());document.body.append(btn);state.account=btn;}state.account.textContent=t("account");if(state.accountOpen)togglePanel(true);}
  function togglePanel(force){
    if(!state.session)return;const existing=document.getElementById("slg-account-panel");if(existing&&!force){existing.remove();state.accountOpen=false;return;}existing?.remove();state.accountOpen=true;
    const panel=document.createElement("section");panel.id="slg-account-panel";const checked=!!state.prefs.marketingConsent;
    panel.innerHTML='<button type="button" class="slg-close" aria-label="'+esc(t("close"))+'">×</button><p><strong>'+esc(t("signed"))+'</strong><br>'+esc(state.session.user.email)+'</p><label><input id="slg-account-optin" type="checkbox" '+(checked?"checked":"")+'><span>'+esc(t("updates"))+'</span></label><p id="slg-account-message" aria-live="polite"></p><button type="button" class="slg-save">'+esc(t("save"))+'</button><button type="button" class="slg-out">'+esc(t("signout"))+'</button>';
    document.body.append(panel);panel.querySelector(".slg-close").addEventListener("click",()=>togglePanel());
    panel.querySelector(".slg-save").addEventListener("click",async()=>{const enabled=panel.querySelector("#slg-account-optin").checked,msg=panel.querySelector("#slg-account-message"),save=panel.querySelector(".slg-save");save.disabled=true;try{state.prefs=await callApi({action:"preferences",marketingConsent:enabled});msg.textContent=t("saved");}catch(err){msg.textContent=err?.message||t("error");}finally{save.disabled=false;}});
    panel.querySelector(".slg-out").addEventListener("click",async()=>{await state.client.auth.signOut();});
  }
  async function start(){
    if(!APP_ID||!window.supabase?.createClient)return;makeRoot();
    if(state.cooldownUntil>Date.now()){state.cooldownTimer=setTimeout(()=>{state.cooldownUntil=0;sessionStorage.removeItem(COOLDOWN_KEY);renderGate();},state.cooldownUntil-Date.now()+100);}
    state.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});
    state.client.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"){state.session=null;state.handledUser="";state.paywall=false;hideGate(false);return;}if(session&&(event==="SIGNED_IN"||event==="INITIAL_SESSION"))setTimeout(()=>handleSession(session),0);});
    const {data}=await state.client.auth.getSession();if(data?.session)await handleSession(data.session);else hideGate(false);
    new MutationObserver(()=>{if(state.root&&!state.session)renderGate();if(state.account)state.account.textContent=t("account");}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();