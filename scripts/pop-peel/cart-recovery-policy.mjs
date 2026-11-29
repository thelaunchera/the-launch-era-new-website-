// Pure server-side building blocks. No sending, persistence or production activation.
// A worker must atomically claim a unique (cart_id, revision, step) before delivery,
// re-read consent/payment status and reconcile provider idempotency before retrying.
export const REMINDER_HOURS = Object.freeze([1,24,72]);
const HOUR=3600000;
export function nextReminder(cart, now=Date.now()) {
  if (!cart || cart.isTest !== false || cart.paid !== false || cart.closed !== false ||
      cart.paymentStateVerified !== true || cart.emailVerified !== true ||
      cart.reminderConsent !== true || cart.unsubscribed !== false ||
      cart.suppressed !== false || !cart.email || !cart.id ||
      !Array.isArray(cart.items) || !cart.items.length ||
      !Array.isArray(cart.sentSteps) || !Number.isSafeInteger(cart.revision) ||
      cart.revision < 1) return null;
  const last=Date.parse(cart.updatedAt);
  if (!Number.isFinite(last)||last>now||now-last>7*24*HOUR) return null;
  const step=REMINDER_HOURS.findIndex((_,i)=>!cart.sentSteps.includes(i+1));
  if(step<0||now-last<REMINDER_HOURS[step]*HOUR)return null;
  // Prevent back-to-back catch-up sends after a worker outage.
  if(step>0){
    const sent=Date.parse(cart.lastSentAt);
    if(!Number.isFinite(sent)||now-sent<(REMINDER_HOURS[step]-REMINDER_HOURS[step-1])*HOUR)return null;
  }
  return {step:step+1,idempotencyKey:'pop-peel-cart/'+cart.id+'/'+cart.revision+'/'+(step+1)};
}
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function trustedUrl(raw){
  const u=new URL(raw);
  if(u.origin!=='https://thelaunchera.com'||u.username||u.password||!u.pathname.startsWith('/pop-and-peel/'))throw Error('Invalid Pop & Peel link');
  return u.href;
}
export function reminderEmail({step,locale,items,recoveryUrl,unsubscribeUrl,postalAddress}){
  if(![1,2,3].includes(step)||!Array.isArray(items)||!items.length||!postalAddress?.trim())throw Error('Incomplete reminder');
  const recover=trustedUrl(recoveryUrl),unsubscribe=trustedUrl(unsubscribeUrl);
  if(recover===unsubscribe)throw Error('Links must be distinct');
  const es=locale==='es';
  const subjects=es?['Tus favoritos siguen aquí','Retoma tu carrito cuando quieras','Un último recordatorio de tus favoritos']:['Your favorites are waiting','Pick up where you left off','One last little reminder'];
  const heading=subjects[step-1],intro=es?'Guardamos tu selección para que puedas retomar tu compra cuando quieras.':'We saved your selection so you can pick up where you left off.';
  const cta=es?'Volver a mi carrito':'Return to my cart',stop=es?'Dejar de recibir recordatorios':'Unsubscribe from reminders';
  const products=items.map(i=>{if(typeof i.title!=='string'||!i.title.trim()||!Number.isSafeInteger(i.quantity)||i.quantity<1)throw Error('Invalid item');return i.title+' × '+i.quantity});
  return {subject:heading,text:[heading,intro,...products,cta+': '+recover,stop+': '+unsubscribe,'Pop & Peel Studio',postalAddress].join('\n'),html:`<div lang="${es?'es':'en'}" style="background:#faf8f3;padding:24px;font-family:Arial,sans-serif;color:#191919"><div style="max-width:540px;margin:auto;background:white;border-radius:20px;padding:28px"><p style="font-size:12px;letter-spacing:2px">POP &amp; PEEL STUDIO</p><h1 style="color:#a33968">${escapeHtml(heading)}</h1><p>${escapeHtml(intro)}</p><ul>${products.map(p=>'<li>'+escapeHtml(p)+'</li>').join('')}</ul><p><a style="display:inline-block;background:#191919;color:white;padding:14px 22px;border-radius:24px;text-decoration:none" href="${escapeHtml(recover)}">${cta}</a></p><hr><p style="font-size:12px">Pop &amp; Peel Studio · Powered by The Launch Era<br>${escapeHtml(postalAddress)}<br><a href="${escapeHtml(unsubscribe)}">${stop}</a></p></div></div>`};
}
