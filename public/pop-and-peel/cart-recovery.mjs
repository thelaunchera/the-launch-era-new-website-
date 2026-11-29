// Shared bag recovery. Hidden unless the dedicated backend reports enabled.
const ORIGIN='https://thelaunchera.com';
const BAG_KEY='popPeelSessionCartV2';
const TOKEN=/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/i;
const CONTROL_KEY='ppCartRecoveryControlV1';
const ENDPOINT='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-cart-recovery';
export function readRecoveryBag(storage=sessionStorage){
  const bag=JSON.parse(storage.getItem(BAG_KEY)||'{}');
  const keys=['singles','packs','cards','planners'];
  if(keys.some(k=>!Array.isArray(bag[k]??[])))throw Error('Invalid bag');
  return Object.fromEntries(keys.map(k=>[k,bag[k]??[]]));
}
const count=bag=>Object.values(bag).reduce((n,a)=>n+a.length,0);
async function request(action,payload,fetcher=fetch){
  const res=await fetcher(ENDPOINT+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error('Cart recovery unavailable');
  return res.json();
}
export async function saveCart({email,consent,locale,storage=sessionStorage,fetcher=fetch}){
  email=String(email||'').trim();
  if(consent!==true||!/^\S+@\S+\.\S+$/.test(email)||email.length>254)throw Error('Consent and valid email required');
  const selection=readRecoveryBag(storage);
  if(!count(selection))throw Error('Empty cart');
  const reply=await request('save',{email,consent:true,locale:locale==='es'?'es':'en',selection},fetcher);
  if(reply?.verification_required!==true)throw Error('Verification not confirmed');
  if(!TOKEN.test(reply.control_token||''))throw Error('Invalid recovery response');
  storage.setItem(CONTROL_KEY,reply.control_token);
  return reply;
}
// Use a URL fragment so the token is not sent with page requests or Referer.
export function readRecoveryLink(url=location.href){
  const u=new URL(url);
  if(u.origin!==ORIGIN||u.pathname!=='/pop-and-peel/')return null;
  const p=new URLSearchParams(u.hash.slice(1)),token=p.get('recover');
  return TOKEN.test(token||'')?token:null;
}
export async function restoreCart({token,storage=sessionStorage,fetcher=fetch,replace=false}){
  if(!TOKEN.test(token||''))throw Error('Invalid recovery link');
  const current=readRecoveryBag(storage);
  if(count(current)&&replace!==true)return {status:'confirm_replace'};
  const reply=await request('restore',{token},fetcher);
  if(reply?.status!=='ready'||!reply.selection||!['singles','packs','cards','planners'].every(k=>Array.isArray(reply.selection[k])))throw Error('Invalid saved cart');
  const next=Object.fromEntries(['singles','packs','cards','planners'].map(k=>[k,reply.selection[k]]));
  if(!count(next))throw Error('Empty saved cart');
  // Never trust stored totals; existing bag and server checkout must revalidate.
  storage.setItem(BAG_KEY,JSON.stringify(next));
  if(TOKEN.test(reply.control_token||''))storage.setItem(CONTROL_KEY,reply.control_token);
  return {status:'restored',selection:next};
}
export function mountSaveCart(root,{locale='en',onSave=saveCart}={}){
  if(!root||root.querySelector('[data-pp-recovery]'))return;
  const es=locale==='es',form=document.createElement('form');form.dataset.ppRecovery='';form.style.cssText='display:grid;gap:8px;padding:12px;border:1px solid #e7ccd8;border-radius:14px;background:#fff9fb';
  const title=document.createElement('strong');title.textContent=es?'Guarda tu carrito':'Save your cart';
  const email=document.createElement('input');email.type='email';email.autocomplete='email';email.required=true;email.maxLength=254;email.placeholder=es?'Tu correo electrónico':'Your email address';email.setAttribute('aria-label',email.placeholder);email.style.cssText='font-size:16px;min-height:44px;width:100%;box-sizing:border-box';
  const label=document.createElement('label'),consent=document.createElement('input');consent.type='checkbox';consent.required=true;label.append(consent,document.createTextNode(es?' Quiero recibir hasta tres recordatorios sobre mi carrito.':' Email me up to three reminders about my cart.'));
  const button=document.createElement('button');button.type='submit';button.textContent=es?'Guardar mi carrito':'Save my cart';button.style.cssText='min-height:44px;border-radius:999px;border:0;background:#191919;color:white;font:inherit';
  const status=document.createElement('p');status.setAttribute('role','status');status.style.cssText='margin:0;font-size:13px';
  form.append(title,email,label,button,status);
  form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;try{await onSave({email:email.value,consent:consent.checked,locale});status.textContent=es?'Revisa tu correo para confirmar.':'Check your inbox to confirm.'}catch{status.textContent=es?'No se pudo guardar. Puedes continuar comprando.':'Could not save. You can keep shopping.'}finally{button.disabled=false}});
  root.append(form);
}

export async function recoveryStatus(fetcher=fetch){
  try{const res=await fetcher(ENDPOINT+'/status',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});return res.ok&&(await res.json()).enabled===true}catch{return false}
}
export function recoveryAction(url=location.href){
  const u=new URL(url);if(u.origin!==ORIGIN||u.pathname!=='/pop-and-peel/')return null;
  const hash=new URLSearchParams(u.hash.slice(1));for(const action of ['verify','recover','unsubscribe']){const token=hash.get(action);if(TOKEN.test(token||''))return {action,token}}return null;
}
export async function confirmCart({token,storage=sessionStorage,fetcher=fetch}){
  if(!TOKEN.test(token||''))throw Error('Invalid confirmation link');
  const r=await request('confirm',{token},fetcher);
  if(r.status!=='confirmed'||!TOKEN.test(r.recovery_token||'')||!TOKEN.test(r.control_token||''))throw Error('Confirmation unavailable');
  storage.setItem(CONTROL_KEY,r.control_token);return r;
}
export async function unsubscribeCart({token,fetcher=fetch}){
  if(!TOKEN.test(token||''))throw Error('Invalid unsubscribe link');
  const r=await request('unsubscribe',{token},fetcher);if(r.status!=='unsubscribed')throw Error('Unsubscribe unavailable');return r;
}
// Checkout handler must pass this to the trusted commerce backend, which links it to
// the server-owned checkout request before creating a payment session.
export function checkoutRecoveryControl(storage=sessionStorage){
  try{const t=storage.getItem(CONTROL_KEY);return TOKEN.test(t||'')?t:null}catch{return null}
}

export async function connectRecoveryUI({root,onRestored,locale=()=>document.documentElement.lang,fetcher=fetch,storage=sessionStorage}){
  if(!root)return null;
  if(!await recoveryStatus(fetcher))return null;
  const label=root.querySelector('summary'),host=root.querySelector('[data-recovery-form]');
  const t=(en,es)=>locale()==='es'?es:en;
  let mountedLocale='',busy=false;
  function refresh(){
    try{
      root.hidden=!count(readRecoveryBag(storage));
      if(label)label.textContent=t('Save your cart for later','Guarda tu carrito para después');
      if(!root.hidden&&host&&mountedLocale!==locale()){
        host.replaceChildren();mountedLocale=locale();
        mountSaveCart(host,{locale:mountedLocale,onSave:args=>saveCart({...args,fetcher,storage})});
      }
    }catch{root.hidden=true}
  }
  async function linkCheckout(requestId){
    const token=checkoutRecoveryControl(storage);
    if(!token)return true;
    const bounded=(url,options)=>fetcher(url,{...options,signal:AbortSignal.timeout(2500)});
    try{
      const result=await request('link',{token,request_id:requestId,selection:readRecoveryBag(storage)},bounded);
      if(result.status==='linked')return true;
    }catch{}
    // Do not block ordinary checkout. Cancel stale recovery when correlation fails.
    try{await request('cancel',{token},bounded);storage.removeItem(CONTROL_KEY)}catch{}
    return false;
  }
  refresh();
  const action=recoveryAction();
  if(action){
    // GET/preview bots must never confirm or unsubscribe. Wait for explicit click.
    const panel=document.createElement('section');panel.setAttribute('aria-label',t('Cart recovery','Recuperación del carrito'));
    panel.style.cssText='margin:12px auto;max-width:640px;padding:16px;border:1px solid #e7ccd8;background:#fff9fb;border-radius:16px;text-align:center';
    const heading=document.createElement('strong'),button=document.createElement('button'),status=document.createElement('p');
    status.setAttribute('role','status');status.style.cssText='margin:8px 0 0';
    button.type='button';button.style.cssText='display:block;min-height:44px;margin:12px auto 0;padding:10px 18px;background:#191919;color:white;border:0;border-radius:999px;font:inherit';
    panel.append(heading,button,status);(document.querySelector('main')||document.body).prepend(panel);
    let mode=action.action,token=action.token,replace=false;
    function draw(){
      heading.textContent=mode==='verify'?t('Confirm your saved cart','Confirma tu carrito guardado'):mode==='unsubscribe'?t('Stop cart reminders','Cancelar recordatorios del carrito'):t('Your saved cart is ready','Tu carrito guardado está listo');
      button.textContent=mode==='verify'?t('Confirm my email','Confirmar mi correo'):mode==='unsubscribe'?t('Unsubscribe','Cancelar suscripción'):replace?t('Replace current cart','Reemplazar carrito actual'):t('Restore my cart','Recuperar mi carrito');
    }
    draw();
    button.onclick=async()=>{
      if(busy)return;busy=true;button.disabled=true;status.textContent='';
      try{
        if(mode==='verify'){
          const r=await confirmCart({token,fetcher,storage});mode='recover';token=r.recovery_token;draw();status.textContent=t('Email confirmed.','Correo confirmado.');
          history.replaceState(history.state,'',location.pathname+location.search+'#recover='+token);
        }else if(mode==='unsubscribe'){
          await unsubscribeCart({token,fetcher});status.textContent=t('You will no longer receive these reminders.','Ya no recibirás estos recordatorios.');button.hidden=true;history.replaceState(history.state,'',location.pathname+location.search);
        }else{
          const r=await restoreCart({token,fetcher,storage,replace});
          if(r.status==='confirm_replace'){replace=true;draw();status.textContent=t('You have another cart on this device. Replace it only if you want to restore the saved one.','Tienes otro carrito en este dispositivo. Reemplázalo solo si deseas recuperar el guardado.');}
          else{history.replaceState(history.state,'',location.pathname+location.search);status.textContent=t('Cart restored. Review availability and current prices.','Carrito recuperado. Revisa disponibilidad y precios actuales.');button.hidden=true;await onRestored?.(r.selection);refresh();}
        }
      }catch{status.textContent=t('This link is unavailable. Your existing cart has not been changed by this request.','El enlace no está disponible. Esta solicitud no ha cambiado tu carrito actual.')}
      finally{busy=false;button.disabled=false}
    };
  }
  return {refresh,linkCheckout};
}
