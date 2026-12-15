import { useState, useRef, type FormEvent } from 'react';
import './creative-starter-kit.css';

type Language = 'en'|'es';
// This dedicated endpoint must be deployed and verified before enabling the form.
// Do not reuse the cleaning-lead-tracker endpoint: it delivers a different resource.
const ENDPOINT = String(import.meta.env.VITE_TLE_CREATIVE_KIT_ENDPOINT || '').trim();

export function CreativeStarterKit({lang='en'}:{lang?:Language}){
 const es=lang==='es';
 const [email,setEmail]=useState('');
 const [status,setStatus]=useState<'idle'|'sending'|'sent'|'error'>('idle');
 const busy=useRef(false);
 const enabled=ENDPOINT.startsWith('https://');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!enabled||busy.current||status==='sent')return;
  busy.current=true;setStatus('sending');
  const form=new FormData(e.currentTarget);
  try {
   const res=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),language:lang,resource:'creative_starter_kit',website:String(form.get('website')||''),marketing_opt_in:form.get('marketing')==='on'})});
   const data=await res.json().catch(()=>null);
   if(!res.ok||data?.ok!==true||data?.email_sent!==true)throw new Error('Delivery unconfirmed');
   setStatus('sent');
  }catch{setStatus('error')}finally{busy.current=false}
 }
 return <section id="freebies" className="tle-creative-kit" aria-labelledby="creative-kit-title">
  <div className="tle-creative-kit-inner">
   <div className="tle-creative-kit-intro"><p className="tle-creative-kit-kicker">{es?'RECURSOS GRATIS':'FREE RESOURCES'}</p>
    <h2 id="creative-kit-title">The Creative Starter Kit</h2>
    <p>{es?'Dos herramientas para presentar tus servicios y organizar contenido. Un solo correo, sin tarjeta de crédito.':'Two practical tools to pitch your services and organize your content. One email, no credit card.'}</p>
    <div className="tle-creative-kit-items">
     <div><span className="tle-creative-kit-number">01</span><div><h3>Content Proposal Template</h3><p>{es?'Propuesta original de 12 páginas, editable.':'Original 12-page editable proposal.'}</p></div></div>
     <div><span className="tle-creative-kit-number">02</span><div><h3>Notion Content Planner</h3><p>{es?'Planifica ideas, fechas y publicaciones.':'Plan ideas, key dates and upcoming posts.'}</p></div></div>
    </div>
   </div>
   <form className="tle-creative-kit-form" onSubmit={submit}>
    <h3>{es?'Recibe tus recursos':'Get your free resources'}</h3>
    <label htmlFor="creative-kit-email">{es?'Correo electrónico':'Email address'}</label>
    <input id="creative-kit-email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} required disabled={!enabled||status==='sent'}/>
    <div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
    <label className="tle-creative-kit-optin"><input name="marketing" type="checkbox" disabled={!enabled||status==='sent'}/><span>{es?'También quiero recibir novedades y recursos ocasionales.':'I would also like occasional news and resources.'}</span></label>
    <button disabled={!enabled||status==='sending'||status==='sent'}>{status==='sending'?(es?'Enviando…':'Sending…'):(es?'Envíame el kit':'Email me the kit')}</button>
    <p className="tle-creative-kit-status" role="status" aria-live="polite">{!enabled?(es?'Entrega en preparación.':'Delivery not available yet.'):status==='sent'?(es?'Tu correo fue aceptado para envío. Revisa tu bandeja y spam.':'Your email was accepted for sending. Check your inbox and spam.'):status==='error'?(es?'No se pudo confirmar el envío. Inténtalo de nuevo.':'We could not confirm delivery. Please try again.'):''}</p>
    <p className="tle-creative-kit-privacy">{es?'Usamos tu correo para entregar el kit.':'We use your email to deliver the kit.'} <a href={es?'/es/privacy.html':'/privacy.html'}>{es?'Privacidad':'Privacy'}</a>.</p>
   </form>
  </div>
 </section>
}
