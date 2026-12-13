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
 const gate=document.createElement('section');gate.id='ppPrivateGate';gate.setAttribute('role','status');gate.style.cssText='max-width:480px;margin:12vh auto;padding:24px;font:16px system-ui;text-align:center';
 const title=document.createElement('h1'),message=document.createElement('p'),form=document.createElement('form'),input=document.createElement('input'),submit=document.createElement('button');
 title.textContent='Pop & Peel • 2027';message.textContent='Opening your private planner… / Abriendo tu agenda privada…';input.type='password';input.autocomplete='off';input.required=true;input.maxLength=2048;input.setAttribute('aria-label','Private purchase link or code / Enlace o código privado');submit.type='submit';submit.textContent='Open planner / Abrir agenda';form.append(input,submit);form.hidden=true;gate.append(title,message,form);document.body.prepend(gate);
 const contextKey='ppPlanner2027';const samePath=location.pathname;
 const fragment=location.hash.match(/^#purchase=([A-Za-z0-9_-]{43})$/)?.[1],stored=history.state?.[contextKey];
 let proof=fragment||(stored?.edition===edition&&stored.path===samePath?stored.proof:'');
 function clearHistory(){const h={...history.state};delete h[contextKey];history.replaceState(h,'',location.pathname+location.search)}
 clearHistory();
 form.onsubmit=e=>{e.preventDefault();let v=input.value.trim();input.value='';if(!proofPattern.test(v)){try{const u=new URL(v);if(u.origin!==location.origin)throw Error();v=u.hash.match(/^#(?:purchase=)?([A-Za-z0-9_-]{43})$/)?.[1]||''}catch{v=''}}if(!proofPattern.test(v)){message.textContent='Use the private link from your order / Usa el enlace privado de tu pedido';return}history.replaceState({...history.state,[contextKey]:{edition,path:samePath,proof:v}},'',location.pathname+location.search);location.reload()};
 let session=null,drawer=null,media=null,drawing=null,resolveController;const controllerReady=new Promise(r=>{resolveController=r});
 function fail(){clearHistory();drawer?.close();media?.close();session?.close();proof='';main.hidden=true;main.inert=true;main.style.display='none';gate.hidden=false;message.textContent='We could not open your planner. Use your private order link or try again. / No pudimos abrir tu agenda. Usa tu enlace privado o inténtalo nuevamente.';form.hidden=false}
 if(!proofPattern.test(proof)){fail();return null}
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
  async function show(){await controllerReady;if(!drawer||!await drawer.ready||!drawing||!await drawing.ready()){fail();return false}history.replaceState({...history.state,[contextKey]:{edition,path:samePath,proof}},'',location.pathname+location.search);proof='';main.hidden=false;main.inert=false;main.style.removeProperty('display');status();document.documentElement.removeAttribute('data-pp-buyer-boot');gate.remove();return true}
  window.addEventListener('beforeunload',e=>{if(session.getStatus().dirty||media.summary().dirty){e.preventDefault();e.returnValue=''}});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){void session.flush();void media.flushAll()}});
  window.addEventListener('pagehide',e=>{if(!e.persisted){drawer?.close();media.close();session.close();proof=''}});
  return Object.freeze({getState:session.getState,apply:session.apply,commitField,fields,subscribe:fn=>listeners.add(fn),status,mountGraphics,controllerReady:()=>resolveController(),show,waitController:()=>controllerReady});
 }catch{fail();return null}
}
