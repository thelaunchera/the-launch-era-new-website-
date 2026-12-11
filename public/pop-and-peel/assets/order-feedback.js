/* Pop & Peel Studio — accessible, bilingual purchase outcome. No raw provider messages. */
(()=>{"use strict";
 if(window.PPOrderFeedback)return;
 const copy={
 en:{
 confirmed:["A little joy, just for you.","Order confirmed!","Thank you for shopping with Pop & Peel. Your order is ready to enjoy. Check your email for your private order link.","Open my order","success"],
 emailPending:["A little joy, just for you.","Order confirmed!","Your order is ready. Your confirmation email may take a little longer, but you can open your items right now.","Open my order","success"],
 library:["Made for your happy moments.","Your order is ready!","Thank you for choosing Pop & Peel. Enjoy your digital goodies and keep your private order link for later.","View my items","success"],
 pending:["Thank you for shopping with us.","We're confirming your order.","Once your payment is confirmed, look for your private order link in your email. Check your spam folder if needed.","Got it","pending"],
 promo:["A little hiccup.","That code didn't work.","Check your code and make sure it applies to the items in your bag. Your selection is still here.","Try again","error"],
 email:["One little detail.","Check your email address.","Enter a valid email so we can send your private order link.","Back to checkout","error"],
 uncertain:["A little hiccup.","We couldn't confirm your order yet.","Check your email before trying again. Your selection is still here. If you need help, contact us.","Back to my bag","error"],
 payment:["A little hiccup.","We couldn't open checkout.","Your selection is still here. Check your connection and try again.","Back to my bag","error"],
 bag:["One little detail.","Let's review your bag.","Your selection has changed. Check your items and total before continuing.","Review my bag","error"],
 libraryError:["A little hiccup.","We couldn't open your order.","Try the original private link from your email. If you need help, contact us.","Back to my order","error"]},
 es:{
 confirmed:["Un poquito de alegría para ti.","¡Pedido confirmado!","Gracias por comprar en Pop & Peel. Tu pedido está listo para disfrutar. Revisa tu correo para encontrar tu enlace privado.","Abrir mi pedido","success"],
 emailPending:["Un poquito de alegría para ti.","¡Pedido confirmado!","Tu pedido está listo. El correo de confirmación puede tardar un poquito más, pero ya puedes abrir tus productos.","Abrir mi pedido","success"],
 library:["Para tus momentos felices.","¡Tu pedido está listo!","Gracias por elegir Pop & Peel. Disfruta tus productos digitales y guarda tu enlace privado para más adelante.","Ver mis productos","success"],
 pending:["Gracias por comprar con nosotros.","Estamos confirmando tu pedido.","Cuando se confirme el pago, busca el enlace privado de tu pedido en tu correo. Revisa también spam si hace falta.","Entendido","pending"],
 promo:["Un pequeño contratiempo.","Este código no se pudo aplicar.","Revisa tu código y comprueba que sea válido para los productos del carrito. Tu selección sigue aquí.","Intentar de nuevo","error"],
 email:["Un pequeño detalle.","Revisa tu correo electrónico.","Introduce un correo válido para que podamos enviarte tu enlace privado.","Volver a la compra","error"],
 uncertain:["Un pequeño contratiempo.","Aún no pudimos confirmar tu pedido.","Revisa tu correo antes de intentarlo de nuevo. Tu selección sigue aquí. Si necesitas ayuda, contáctanos.","Volver al carrito","error"],
 payment:["Un pequeño contratiempo.","No pudimos abrir la compra.","Tu selección sigue aquí. Comprueba tu conexión e inténtalo de nuevo.","Volver al carrito","error"],
 bag:["Un pequeño detalle.","Revisa tu carrito.","Tu selección ha cambiado. Comprueba tus productos y el total antes de continuar.","Revisar carrito","error"],
 libraryError:["Un pequeño contratiempo.","No pudimos abrir tu pedido.","Prueba el enlace privado original de tu correo. Si necesitas ayuda, contáctanos.","Volver a mi pedido","error"]}};
 let active=null;
 const css=`#pp-order-feedback{box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:calc(100dvh - 32px);padding:0;border:1px solid #e4c9cc;border-radius:24px;background:#fffaf5;color:#29221e;text-align:center;overflow:auto;box-shadow:0 24px 90px #392c3b40;font:15px/1.55 system-ui,-apple-system,sans-serif}#pp-order-feedback::backdrop{background:#352a34a0;backdrop-filter:blur(4px)}#pp-order-feedback *{box-sizing:border-box}#pp-order-feedback .pp-order-top{padding:22px 24px 16px;background:#f9d5e5;border-bottom:1px solid #edd2d8}#pp-order-feedback[data-kind=error] .pp-order-top{background:#fae5db}#pp-order-feedback[data-kind=pending] .pp-order-top{background:#f8ebc9}#pp-order-feedback .pp-order-logo{display:block;width:140px;height:auto;margin:0 auto 18px}#pp-order-feedback .pp-order-seal{width:56px;height:56px;margin:auto;display:grid;place-items:center;background:#fffaf5;border:1px solid #a66d85;border-radius:50%;color:#79425c}#pp-order-feedback .pp-order-seal svg{width:30px;height:30px}#pp-order-feedback .pp-order-copy{padding:22px 24px 26px}#pp-order-feedback .pp-order-kicker{font-size:12px;letter-spacing:.035em;color:#79425c;margin:0 0 7px;font-weight:700}#pp-order-feedback h2{font:800 clamp(24px,6vw,32px)/1.13 system-ui,-apple-system,sans-serif;letter-spacing:-.045em;margin:0 0 12px;color:#29221e}#pp-order-feedback p{margin:0 0 20px;color:#66544f;font-size:14px}#pp-order-feedback button{width:100%;min-height:48px;background:#f2accb;color:#29221e;border:1px solid #8c526b;border-radius:99px;font:750 14px/1.2 system-ui,sans-serif;box-shadow:none;padding:12px 18px;cursor:pointer;touch-action:manipulation}#pp-order-feedback button:focus-visible,#pp-order-feedback a:focus-visible{outline:3px solid #79425c;outline-offset:3px}#pp-order-feedback .pp-order-help{display:inline-block;margin-top:15px;color:#79425c;font-size:12px;text-decoration:underline}#pp-order-feedback[open]{animation:pp-order-in .22s ease-out}@keyframes pp-order-in{from{opacity:0;transform:translateY(9px)}to{opacity:1;transform:translateY(0)}}@media(prefers-reduced-motion:reduce){#pp-order-feedback[open]{animation:none}}`;
 function show(key,language){
  const lng=language==="es"?"es":"en",c=copy[lng][key];if(!c)return Promise.resolve();
  if(active)return active.promise;
  let resolve;const promise=new Promise(r=>resolve=r);active={promise};
  let modal=document.getElementById("pp-order-feedback");
  if(!modal){const style=document.createElement("style");style.textContent=css;document.head.append(style);modal=document.createElement("dialog");modal.id="pp-order-feedback";modal.setAttribute("aria-labelledby","pp-order-heading");modal.setAttribute("aria-describedby","pp-order-description");document.body.append(modal);}
  modal.dataset.kind=c[4];modal.lang=lng;
  const path=c[4]==="success"?'M5 12l4 4L19 6':c[4]==="pending"?'M12 5v7l4 2':'M12 5v8m0 4v2';
  modal.innerHTML='<div class="pp-order-top"><img class="pp-order-logo" src="/pop-and-peel/assets/logo.svg" alt="Pop &amp; Peel Studio"><div class="pp-order-seal" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></div></div><div class="pp-order-copy"><p class="pp-order-kicker"></p><h2 id="pp-order-heading"></h2><p id="pp-order-description"></p><button type="button" autofocus></button><a class="pp-order-help" href="mailto:hello@thelaunchera.com"></a></div>';
  modal.querySelector(".pp-order-kicker").textContent=c[0];modal.querySelector("h2").textContent=c[1];modal.querySelector("#pp-order-description").textContent=c[2];modal.querySelector("button").textContent=c[3];const help=modal.querySelector("a");help.textContent=lng==="es"?"¿Necesitas ayuda?":"Need help?";help.hidden=c[4]==="success";
  const close=()=>{if(modal.open)modal.close();};modal.querySelector("button").onclick=close;
  modal.addEventListener("close",()=>{active=null;resolve();},{once:true});
  try{modal.showModal()}catch{modal.setAttribute("open","");modal.querySelector("button").onclick=()=>{modal.removeAttribute("open");active=null;resolve()}}
  return promise;
 }
 window.PPOrderFeedback=Object.freeze({show});
})();