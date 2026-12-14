// Explicit commercial candidate mode; not linked from the storefront until certification.
import {plannerEngine as E} from './core.mjs';
import {createPrivatePlannerSession} from './private-planner-session.mjs';
import {createPrivateNotebookFields} from './private-notebook-fields.mjs';
import {mountIncludedStickerDrawer} from './included-sticker-drawer.mjs';
import {mountGraphicsControls} from './review-editor.mjs';
import {createPrivatePlannerMedia} from './private-planner-media-client.mjs';
import {mountDrawing} from './everyday-review/drawing-tools.mjs';
const proofPattern=/^[A-Za-z0-9_-]{43}$/;
let opening=null,activeEdition=null;
export function openPrivateNotebook(edition){
 if(activeEdition&&activeEdition!==edition)throw Error('Wrong notebook');
 if(!opening){activeEdition=edition;opening=initialize(edition)}
 return opening;
}
async function initialize(edition){
 const main=document.querySelector('main');main.hidden=true;main.inert=true;main.style.display='none';
 const gate=document.createElement('section');gate.id='ppPrivateGate';gate.setAttribute('role','status');gate.style.cssText='box-sizing:border-box;width:min(92%,460px);margin:clamp(32px,12vh,140px) auto;padding:36px 24px;font:15px system-ui;text-align:center;background:#fffaf5;color:#392a29;border:1px solid #e4d9d1;border-radius:24px;box-shadow:0 16px 50px #392a2910';
 const title=document.createElement('h1'),message=document.createElement('p'),form=document.createElement('form'),input=document.createElement('input'),submit=document.createElement('button');
 title.textContent='Pop & Peel • 2027';message.textContent='Opening your private planner… / Abriendo tu agenda privada…';input.type='password';input.autocomplete='off';input.required=true;input.maxLength=2048;input.setAttribute('aria-label','Private purchase link or code / Enlace o código privado');submit.type='submit';submit.textContent='Open planner / Abrir agenda';form.append(input,submit);form.hidden=true;const retry=document.createElement('button'),library=document.createElement('a'),hint=document.createElement('p');retry.type='button';retry.textContent='Try again / Reintentar';retry.hidden=true;retry.onclick=()=>location.reload();library.href='/pop-and-peel/download/';library.textContent='My library / Mi biblioteca';library.style.cssText='display:block;margin-top:18px;color:#765263;text-decoration:underline';hint.style.cssText='font-size:13px;line-height:1.5;color:#765e60';hint.textContent='Your saved pages stay private. / Tus páginas guardadas permanecen privadas.';for(const button of [retry,submit])button.style.cssText='min-height:48px;width:100%;border:0;border-radius:12px;background:#392a29;color:#fffaf5;padding:12px;font:inherit;margin-top:12px';input.style.cssText='box-sizing:border-box;width:100%;min-height:48px;border:1px solid #d8c4bb;border-radius:12px;padding:12px;font:inherit;background:#fff;color:#392a29';gate.append(title,message,retry,form,library,hint);document.body.prepend(gate);
 const contextKey='ppPlanner2027';const samePath=location.pathname;
 const fragment=location.hash.match(/^#purchase=([A-Za-z0-9_-]{43})$/)?.[1],stored=history.state?.[contextKey];
 let proof=fragment||(stored?.edition===edition&&stored.path===samePath?stored.proof:'');
 function clearHistory(){const h={...history.state};delete h[contextKey];history.replaceState(h,'',location.pathname+location.search)}
 clearHistory();
 function rememberProof(){if(proofPattern.test(proof))history.replaceState({...history.state,[contextKey]:{edition,path:samePath,proof}},'',location.pathname+location.search)}
 rememberProof();
 form.onsubmit=e=>{e.preventDefault();let v=input.value.trim();input.value='';if(!proofPattern.test(v)){try{const u=new URL(v);if(u.origin!==location.origin)throw Error();v=u.hash.match(/^#(?:purchase=)?([A-Za-z0-9_-]{43})$/)?.[1]||''}catch{v=''}}if(!proofPattern.test(v)){message.textContent='Use the private link from your order / Usa el enlace privado de tu pedido';return}history.replaceState({...history.state,[contextKey]:{edition,path:samePath,proof:v}},'',location.pathname+location.search);location.reload()};
 let session=null,drawer=null,media=null,drawing=null,resolveController;const controllerReady=new Promise(r=>{resolveController=r});
 function fail({denied=false}={}){if(denied)clearHistory();else rememberProof();drawer?.close();media?.close();session?.close();main.hidden=true;main.inert=true;main.style.display='none';gate.hidden=false;const recoverable=!denied&&proofPattern.test(proof);proof='';title.textContent=recoverable?'Let’s reconnect / Reconectar agenda':'Your private planner / Tu agenda privada';message.textContent=recoverable?'Your planner could not connect. Try again without entering your purchase link. / No pudimos conectar tu agenda. Reintenta sin introducir tu enlace de compra.':'Open your planner from your private library. / Abre tu agenda desde tu biblioteca privada.';retry.hidden=!recoverable;form.hidden=recoverable}
 if(!proofPattern.test(proof)){fail({denied:true});return null}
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
   const page=()=>{
    const root=document.documentElement;let id=getPage();
    if(root.dataset.nbSurface==='cover')id='notes:review-cover';
    else if(['everyday','wellness','creative','money'].includes(edition)&&root.dataset.nbView==='page'&&document.getElementById('inkBoard')?.parentElement?.classList.contains('pp-motion-left-graphics'))id=E.pageId('notes','motion-left-'+document.getElementById('date').value);
    else if(edition==='everyday'&&root.dataset.nbView==='extras')id=document.getElementById('interiorBody')?.dataset.graphicsPage||id;
    else if(edition==='everyday'&&/^(year|month|week):/.test(id)&&document.querySelector('.paper')?.dataset.nbSheet==='writing')id=E.pageId('notes','review-writing-'+id.replace(':','-'));
    else if(edition!=='everyday'&&getCalendar&&getDate&&getCalendar()!=='month'){
     const mode=getCalendar(),date=getDate(),period=mode==='year'?'2027':mode==='week'?E.monday(date):date;
     if(!['year','week','day'].includes(mode))throw Error('Invalid view');
     id=E.pageId('notes','review-'+mode+'-'+id.replace(':','-')+'-'+period);
    }
    if(!E.validPage(id))throw Error('Invalid planner page');return id;
   };
   drawer=mountIncludedStickerDrawer({edition,plannerToken:proof,getState:session.getState,getPage:page,apply:cmd=>cmd.page===page()&&apply(cmd),translate});
   drawing=mountDrawing({getPage:page,translate,edition,storage:media});
   const render=()=>{drawer.render();drawing.render()};document.addEventListener('pp:review-graphics-context',render);
   return {render,reset:()=>{}};
  }
  async function show(){await controllerReady;if(!drawer||!drawing){fail();return false}rememberProof();proof='';main.hidden=false;main.inert=false;main.style.removeProperty('display');status();document.documentElement.removeAttribute('data-pp-buyer-boot');gate.remove();void Promise.allSettled([drawer.ready,drawing.ready()]).then(results=>{if(results.some(r=>r.status==='rejected'||r.value===false)){const n=document.getElementById('status');if(n)n.textContent=document.documentElement.lang==='es'?'Algunos accesorios no están disponibles. Tus páginas siguen accesibles.':'Some accessories are unavailable. Your pages remain accessible.'}});return true}
  window.addEventListener('beforeunload',e=>{if(session.getStatus().dirty||media.summary().dirty){e.preventDefault();e.returnValue=''}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){void session.flush();void media.flushAll()}});
  window.addEventListener('pagehide',e=>{if(!e.persisted){drawer?.close();media.close();session.close();proof=''}});
  return Object.freeze({getState:session.getState,apply:session.apply,commitField,fields,subscribe:fn=>listeners.add(fn),status,mountGraphics,controllerReady:()=>resolveController(),show,waitController:()=>controllerReady});
 }catch(e){fail({denied:e?.code==='planner_access_denied'});return null}
}
