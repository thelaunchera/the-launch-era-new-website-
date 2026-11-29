// Isolated module for the shared bag. No auto-mount: wire only after commerce QA.
const ORIGIN='https://thelaunchera.com';
const BAG_KEY='popPeelSessionCartV2';
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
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
