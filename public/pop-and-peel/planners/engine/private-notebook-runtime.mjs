// Explicit commercial candidate mode; not linked from the storefront until certification.
import {plannerEngine as E} from './core.mjs';
import {createPrivatePlannerSession} from './private-planner-session.mjs';
import {createPrivateNotebookFields} from './private-notebook-fields.mjs';
import {mountIncludedStickerDrawer} from './included-sticker-drawer.mjs';
import {mountGraphicsControls} from './review-editor.mjs';
import {createPrivatePlannerMedia} from './private-planner-media-client.mjs';
import {mountDrawing} from './everyday-review/drawing-tools.mjs';
import {openPlannerDeviceSession,revokePlannerDeviceSession,openPlannerAdminSession} from './planner-device-session.mjs';
const proofPattern=/^[A-Za-z0-9_-]{43}$/;
let opening=null,activeEdition=null;
export function openPrivateNotebook(edition){
 if(activeEdition&&activeEdition!==edition)throw Error('Wrong notebook');
 if(!opening){activeEdition=edition;opening=initialize(edition)}
 return opening;
}
async function initialize(edition){
 const adminMode=new URLSearchParams(location.search).get('studio')==='neon';
 const main=document.querySelector('main');main.hidden=true;main.inert=true;main.style.display='none';
 const gate=document.createElement('section');gate.id='ppPrivateGate';gate.setAttribute('role','status');gate.setAttribute('aria-live','polite');gate.style.cssText='box-sizing:border-box;width:min(92%,468px);margin:clamp(28px,11vh,132px) auto;padding:clamp(30px,7vw,46px);font:15px/1.55 system-ui,-apple-system,sans-serif;text-align:center;background:radial-gradient(circle at 14% 10%,#fff 0 7%,transparent 33%),linear-gradient(145deg,#fffdf9,#fbf2ee 58%,#f4e8e7);color:#3c2b2f;border:1px solid #eaded8;border-radius:30px;box-shadow:0 28px 80px #6c455319,0 2px 8px #6c45530b';
 const title=document.createElement('h1'),message=document.createElement('p'),form=document.createElement('form'),input=document.createElement('input'),submit=document.createElement('button');
 const seal=document.createElement('span'),eyebrow=document.createElement('p'),reveal=document.createElement('button'),retry=document.createElement('button'),library=document.createElement('a'),hint=document.createElement('p');seal.textContent='P&P';seal.setAttribute('aria-hidden','true');seal.style.cssText='display:grid;place-items:center;width:52px;height:52px;margin:0 auto 16px;border-radius:17px;background:#fff8f3;color:#6c4553;border:1px solid #e6d3ce;box-shadow:0 10px 26px #6c455318;font:700 14px/1 system-ui;letter-spacing:.08em';eyebrow.textContent='POP & PEEL STUDIO';eyebrow.style.cssText='margin:0 0 7px;color:#99707c;font:700 11px/1.2 system-ui;letter-spacing:.18em';title.textContent='Your private planner';title.style.cssText='margin:0;font:650 clamp(25px,7vw,34px)/1.15 Georgia,serif;letter-spacing:-.025em';message.textContent='Opening your planner… / Abriendo tu agenda…';message.style.cssText='margin:14px auto 4px;max-width:340px;color:#735d62';input.type='password';input.autocomplete='off';input.required=true;input.maxLength=2048;input.placeholder='Private access link / Enlace de acceso privado';input.setAttribute('aria-label','Private purchase link or code / Enlace o código privado');submit.type='submit';submit.textContent='Open planner / Abrir agenda';form.append(input,submit);form.hidden=true;form.style.cssText='margin-top:12px';reveal.type='button';reveal.textContent='Use private access link / Usar enlace privado';reveal.hidden=true;reveal.onclick=()=>{reveal.hidden=true;form.hidden=false;input.focus()};retry.type='button';retry.textContent='Try again / Reintentar';retry.hidden=true;retry.onclick=()=>location.reload();library.href='/pop-and-peel/download/';library.textContent='Open my private library / Abrir mi biblioteca privada';library.style.cssText='display:block;box-sizing:border-box;min-height:50px;width:100%;margin-top:18px;border-radius:14px;background:#4a3239;color:#fffaf7;padding:14px 18px;text-decoration:none;font-weight:650;box-shadow:0 10px 24px #4a32391f';hint.style.cssText='margin:18px 0 0;font-size:12.5px;line-height:1.5;color:#876f73';hint.textContent='Your saved pages stay private on this device. / Tus páginas guardadas permanecen privadas en este dispositivo.';for(const button of [retry,submit])button.style.cssText='min-height:50px;width:100%;border:0;border-radius:14px;background:#4a3239;color:#fffaf7;padding:13px 16px;font:650 15px system-ui;margin-top:12px;box-shadow:0 10px 24px #4a32391f';reveal.style.cssText='min-height:42px;margin-top:10px;border:0;background:transparent;color:#765263;padding:8px;font:600 13px system-ui;text-decoration:underline;text-underline-offset:3px';input.style.cssText='box-sizing:border-box;width:100%;min-height:50px;border:1px solid #d9c5c1;border-radius:14px;padding:13px 14px;font:15px system-ui;background:#fff;color:#392a29;box-shadow:inset 0 1px 2px #392a2908';gate.append(seal,eyebrow,title,message,retry,library,reveal,form,hint);document.body.prepend(gate);
 const recovery=document.createElement('details');recovery.hidden=true;
 if(edition==='everyday'&&!adminMode){
  recovery.style.cssText='margin-top:16px;text-align:left';const summary=document.createElement('summary');summary.textContent='Recover access by email / Recuperar acceso por correo';summary.style.cssText='cursor:pointer;font-weight:650;padding:10px 0;color:#765263';
  const emailForm=document.createElement('form'),emailInput=document.createElement('input'),send=document.createElement('button'),notice=document.createElement('p');emailInput.type='email';emailInput.autocomplete='email';emailInput.maxLength=254;emailInput.required=true;emailInput.placeholder='Checkout email / Correo de compra';emailInput.setAttribute('aria-label',emailInput.placeholder);emailInput.style.cssText=input.style.cssText;send.type='submit';send.textContent='Send my link / Enviar mi enlace';send.style.cssText=submit.style.cssText;notice.setAttribute('role','status');notice.style.cssText='font-size:13px;color:#735d62';emailForm.append(emailInput,send,notice);recovery.append(summary,emailForm);gate.insertBefore(recovery,hint);
  emailForm.onsubmit=async e=>{e.preventDefault();if(send.disabled)return;send.disabled=true;notice.textContent='Requesting access… / Solicitando acceso…';try{const locale=document.documentElement.lang==='es'||(navigator.language||'').startsWith('es')?'es':'en';const response=await fetch('https://downloads.thelaunchera.com/commerce/everyday/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:emailInput.value.trim(),locale}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!response.ok||(await response.json()).received!==true)throw Error();notice.textContent='If this email has an eligible purchase, check your inbox for a private link. / Si este correo tiene una compra válida, revisa tu bandeja para recibir el enlace privado.';emailInput.value=''}catch{notice.textContent='Recovery is temporarily unavailable. Use your original purchase email or contact support. / Recuperación temporalmente no disponible. Usa tu correo original o contacta soporte.'}finally{send.disabled=false}};
 }
 if(adminMode){title.textContent='Studio · Private workspace';library.href='/pop-peel-studio/';library.textContent='Back to Studio / Volver al Studio';hint.textContent='Independent Studio workspace. No customer pages. / Espacio independiente, sin páginas de clientes.';form.hidden=true;reveal.hidden=true}
 const contextKey='ppPlanner2027';
 const fragment=location.hash.match(/^#purchase=([A-Za-z0-9_-]{43})$/)?.[1],stored=history.state?.[contextKey];
 let bootstrapProof=adminMode?'':fragment||(stored?.edition===edition&&proofPattern.test(stored.proof)?stored.proof:'');
 function clearHistory(){const h={...history.state};delete h[contextKey];history.replaceState(h,'',location.pathname+location.search)}
 clearHistory();
 // Retry the exchange in this document, never by reloading a stripped purchase link.
 let session=null,drawer=null,media=null,drawing=null,resolveController;const controllerReady=new Promise(r=>{resolveController=r});
 let proof='',deviceOpened=false;
 function fail({denied=false}={}){clearHistory();drawer?.close();media?.close();session?.close();main.hidden=true;main.inert=true;main.style.display='none';gate.hidden=false;const recoverable=!denied;proof='';title.textContent=recoverable?'Let’s reconnect / Reconectemos':'Your private planner / Tu agenda privada';message.textContent=recoverable?'The connection paused. Your pages are safe—try again. / La conexión se interrumpió. Tus páginas están seguras; reintenta.':'Open this planner from your private library. We will remember this device securely. / Abre esta agenda desde tu biblioteca privada. Recordaremos este dispositivo de forma segura.';retry.hidden=!recoverable;reveal.hidden=recoverable;form.hidden=true;recovery.hidden=recoverable||adminMode||edition!=='everyday';if(adminMode){title.textContent='Studio · Private workspace';message.textContent=denied?'Open your authenticated Studio and try again. / Abre tu Studio y vuelve a intentar.':'Studio connection paused. / Conexión de Studio interrumpida.';retry.hidden=false;reveal.hidden=true}if(denied&&deviceOpened&&!adminMode)void revokePlannerDeviceSession({edition}).catch(()=>{})}

 const device=await new Promise(resolve=>{
  let busy=false,finished=false;
  async function exchange(){
   if(busy||finished)return;busy=true;retry.disabled=true;submit.disabled=true;retry.hidden=true;reveal.hidden=true;form.hidden=true;recovery.hidden=true;
   message.textContent='Securing this device… / Protegiendo este dispositivo…';
   try{
    const result=adminMode?await openPlannerAdminSession({edition}):await openPlannerDeviceSession({edition,purchaseProof:bootstrapProof});
    bootstrapProof='';finished=true;retry.onclick=()=>location.reload();form.onsubmit=e=>e.preventDefault();resolve(result);
   }catch(error){
    const denied=error?.code==='planner_session_denied';
    if(denied)bootstrapProof='';
    fail({denied});
    if(!denied){reveal.hidden=adminMode;retry.hidden=false}
   }finally{busy=false;retry.disabled=false;submit.disabled=false}
  }
  retry.onclick=()=>void exchange();
  form.onsubmit=e=>{
   e.preventDefault();if(adminMode||busy||finished)return;
   let v=input.value.trim();input.value='';
   if(!proofPattern.test(v)){
    try{const u=new URL(v);if(u.origin!==location.origin&&!['https://thelaunchera.com','https://www.thelaunchera.com'].includes(u.origin))throw Error();v=u.hash.match(/^#(?:purchase=)?([A-Za-z0-9_-]{43})$/)?.[1]||''}catch{v=''}
   }
   if(!proofPattern.test(v)){message.textContent='Open the private link from your library. / Abre el enlace privado desde tu biblioteca.';return}
   bootstrapProof=v;void exchange();
  };
  void exchange();
 });
 proof=device.accessToken;deviceOpened=true;
 const listeners=new Set();let lastStatus={status:'loading',dirty:false};
 function statusText(){const ms=media?.summary(),s=ms?.status==='conflict'||ms?.status==='error'?ms.status:ms?.dirty?ms.status:lastStatus.status,es=document.documentElement.lang==='es';const texts={ready:['Private planner ready','Agenda privada lista'],saved:['Saved','Guardado'],pending:['Saving…','Guardando…'],saving:['Saving…','Guardando…'],error:['Changes not confirmed. Keep this page open.','Cambios sin confirmar. Mantén esta página abierta.'],conflict:['Another session changed this planner. Keep this page open.','Otra sesión modificó esta agenda. Mantén esta página abierta.']};const n=document.getElementById('status');if(n)n.textContent=(texts[s]||texts.ready)[es?1:0]}
 try{
  session=createPrivatePlannerSession({edition,plannerToken:proof,onStatus:s=>{lastStatus=s;statusText()},onChange:s=>{for(const fn of listeners)fn(s)}});
  await session.open();media=createPrivatePlannerMedia({edition,plannerToken:proof,onStatus:statusText});
  const fields=createPrivateNotebookFields({edition,getState:session.getState,apply:session.apply,applyBatch:session.applyBatch});
  // Validate restored cover before rendering anything.
  fields.getCover();
  const status=()=>statusText();
  function commitField(next){
   const current=session.getState();if(!current||next.edition!==edition||next.revision!==current.revision+1)return false;
   const cmds=[];
   if(JSON.stringify(next.preferences)!==JSON.stringify(current.preferences))cmds.push({type:'preferences',patch:next.preferences});
   const empty={text:'',tasks:[],elements:[]};
   for(const [id,p] of Object.entries(next.pages)){
    const old=current.pages[id]||empty;if(id==='notes:review-cover-settings'&&JSON.stringify(p)!==JSON.stringify(old))return false;
    if(JSON.stringify(p.elements)!==JSON.stringify(old.elements))return false;
    if(p.text!==old.text)cmds.push({type:'text',page:id,text:p.text});
    for(const t of p.tasks){const prev=old.tasks.find(x=>x.id===t.id);if(!prev||JSON.stringify(prev)!==JSON.stringify(t))cmds.push({type:'task-upsert',page:id,task:t})}
    for(const t of old.tasks)if(!p.tasks.some(x=>x.id===t.id))cmds.push({type:'task-remove',page:id,id:t.id});
   }
   if(Object.keys(current.pages).some(id=>!Object.hasOwn(next.pages,id)))return false;
   return cmds.length===0||session.applyBatch(cmds);
  }
  function mountGraphics({host,getPage,getCalendar,getDate,translate,apply}){
   if(host)mountGraphicsControls(host);
   const page=(side)=>{
    const root=document.documentElement;let id=getPage();
    if(root.dataset.nbSurface==='cover')id='notes:review-cover';
    else if(['everyday','wellness','creative','money'].includes(edition)&&root.dataset.nbView==='page'&&(side==='left'||(side===undefined&&document.getElementById('inkBoard')?.parentElement?.classList.contains('pp-motion-left-graphics'))))id=E.pageId('notes','motion-left-'+document.getElementById('date').value);
    else if(edition==='everyday'&&root.dataset.nbView==='extras')id=document.getElementById('interiorBody')?.dataset.graphicsPage||id;
    else if(edition==='everyday'&&/^(year|month|week):/.test(id)&&document.querySelector('.paper')?.dataset.nbSheet==='writing')id=E.pageId('notes','review-writing-'+id.replace(':','-'));
    else if(edition!=='everyday'&&getCalendar&&getDate&&getCalendar()!=='month'){
     const mode=getCalendar(),date=getDate(),period=mode==='year'?'2027':mode==='week'?E.monday(date):date;
     if(!['year','week','day'].includes(mode))throw Error('Invalid view');
     id=E.pageId('notes','review-'+mode+'-'+id.replace(':','-')+'-'+period);
    }
    if(!E.validPage(id))throw Error('Invalid planner page');return id;
   };
   drawer=mountIncludedStickerDrawer({edition,plannerToken:proof,getState:session.getState,getPage:page,getPassivePage:()=>{const root=document.documentElement;if(root.dataset.nbSurface!=='page'||root.dataset.nbView!=='page')return null;const activeLeft=document.getElementById('inkBoard')?.parentElement?.classList.contains('pp-motion-left-graphics');return page(activeLeft?'right':'left')},apply:cmd=>cmd.page===page()&&apply(cmd),translate});
   drawing=mountDrawing({getPage:page,translate,edition,storage:media});
   const render=()=>{drawer.render();drawing.render()};document.addEventListener('pp:review-graphics-context',render);
   return {render,reset:()=>{}};
  }
  async function show(){await controllerReady;if(!drawer||!drawing){fail();return false}proof='';main.hidden=false;main.inert=false;main.style.removeProperty('display');status();document.documentElement.removeAttribute('data-pp-buyer-boot');gate.remove();void Promise.allSettled([drawer.ready,drawing.ready()]).then(results=>{if(results.some(r=>r.status==='rejected'||r.value===false)){const n=document.getElementById('status');if(n)n.textContent=document.documentElement.lang==='es'?'Algunos accesorios no están disponibles. Tus páginas siguen accesibles.':'Some accessories are unavailable. Your pages remain accessible.'}});return true}
  window.addEventListener('beforeunload',e=>{if(session.getStatus().dirty||media.summary().dirty){e.preventDefault();e.returnValue=''}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){void session.flush();void media.flushAll()}});
  window.addEventListener('pagehide',e=>{if(!e.persisted){if(session.getStatus().dirty||media.summary().dirty){void Promise.allSettled([session.flush(),media.flushAll()]);return}drawer?.close();media.close();session.close();proof=''}});
  async function flushBeforeNavigation(){await Promise.all([session.flush(),media.flushAll()]);const s=session.getStatus(),m=media.summary();return !s.dirty&&!m.dirty&&!s.sessionError&&!['error','conflict'].includes(s.status)&&!['error','conflict'].includes(m.status)}
  return Object.freeze({getState:session.getState,apply:session.apply,commitField,fields,flushBeforeNavigation,subscribe:fn=>listeners.add(fn),status,mountGraphics,controllerReady:()=>resolveController(),show,waitController:()=>controllerReady});
 }catch(e){fail({denied:e?.code==='planner_access_denied'});return null}
}
