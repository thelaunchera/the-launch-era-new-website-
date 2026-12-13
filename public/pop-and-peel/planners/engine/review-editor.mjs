// Single review editor for all four editions. No commercial authorization or upload.
import {plannerEngine as E} from './core.mjs';
import {mountStickerDrawer} from './everyday-review/sticker-drawer.mjs';
import {mountDrawing} from './everyday-review/drawing-tools.mjs';
const markup="<section class=\"sticker-section\"><h3 id=\"stickerTitle\">Sticker Drawer</h3><p id=\"stickerHint\"></p><div id=\"stickerCategories\" class=\"sticker-categories\"></div><div id=\"stickerChoices\" class=\"sticker-choices\"></div><div id=\"stickerBoard\" class=\"sticker-board\" role=\"group\"></div><p id=\"stickerStatus\" role=\"status\"></p><div id=\"stickerTools\" class=\"sticker-tools\"></div></section><section class=\"ink-section\"><h3 id=\"inkTitle\">Writing &amp; drawing</h3><p id=\"inkHint\"></p><div id=\"inkTools\" class=\"ink-controls\"></div><div id=\"inkPalette\" class=\"ink-controls\" aria-label=\"Ink colors\"></div><div id=\"inkWidths\" class=\"ink-controls\" aria-label=\"Stroke widths\"></div><div class=\"ink-controls\"><button id=\"inkUndo\" type=\"button\"></button><button id=\"inkRedo\" type=\"button\"></button><button id=\"inkClear\" type=\"button\"></button></div><svg id=\"inkBoard\" class=\"ink-board\" viewBox=\"0 0 1000 500\" role=\"img\" xmlns=\"http://www.w3.org/2000/svg\"></svg><div class=\"ink-photo\"><label for=\"inkPhoto\" id=\"inkPhotoLabel\"></label><input id=\"inkPhoto\" type=\"file\" accept=\"image/png,image/jpeg\"><button id=\"inkRemovePhoto\" type=\"button\"></button></div><p id=\"inkStatus\" role=\"status\"></p></section>";
// Private editor reuses only sticker controls. Ink/photos remain review-only until authorized storage exists.
export function mountGraphicsControls(host,{includeDrawing=true}={}){
 if(!host||host.childElementCount||document.getElementById('stickerBoard')||document.getElementById('inkBoard'))throw Error('Editor already mounted');
 const template=document.createElement('template');template.innerHTML=markup;
 if(!includeDrawing)template.content.querySelector('.ink-section')?.remove();
 host.append(template.content.cloneNode(true));
}
export function mountReviewEditor({edition,getState,getPage,apply,translate,host=null,getCalendar=null,getDate=null}){
 if(!E.editions.includes(edition)||getState().edition!==edition)throw TypeError('Invalid review edition');
 if(host)mountGraphicsControls(host);
 // Stable logical sheet identity: never infer placement from a reused DOM board.
 // Preserve existing page IDs for the original/default layout; no silent migration or duplication.
 const page=()=>{
  const root=document.documentElement;
  let id=getPage();
  if(root.dataset.nbSurface==='cover')id='notes:review-cover';
  else if(['everyday','wellness','creative','money'].includes(edition)&&root.dataset.nbView==='page'&&document.getElementById('inkBoard')?.parentElement?.classList.contains('pp-motion-left-graphics'))id=E.pageId('notes','motion-left-'+document.getElementById('date').value);
  else if(edition==='everyday'&&root.dataset.nbView==='extras')id=document.getElementById('interiorBody')?.dataset.graphicsPage||id;
  else if(edition==='everyday'&&/^(year|month|week):/.test(id)&&document.querySelector('.paper')?.dataset.nbSheet==='writing')id=E.pageId('notes','review-writing-'+id.replace(':','-'));
  else if(edition!=='everyday'&&getCalendar&&getDate){
   const mode=getCalendar(),date=getDate();
   // These editions show a section plus its calendar on one sheet.
   // Changing the calendar layout creates a distinct decoration layer, not a new text/field record.
   if(mode!=='month'){
    const period=mode==='year'?'2027':mode==='week'?E.monday(date):date;
    if(!['year','week','day'].includes(mode))throw Error('Invalid calendar view');
    id=E.pageId('notes','review-'+mode+'-'+id.replace(':','-')+'-'+period);
   }
  }
  if(!E.validPage(id))throw Error('Invalid review page');return id;
 };
 const checkedApply=cmd=>getState().edition===edition&&cmd.page===page()&&apply(cmd);
 const privateMode=new URLSearchParams(location.search).get('included')==='1';
 const studioMode=privateMode&&new URLSearchParams(location.search).get('studio')==='neon';
 const stickers=studioMode?mountStudioStickerReview({edition,page,translate}):privateMode?mountAuthorizedStickerReview({edition,page,translate}):mountStickerDrawer({getState,getPage:page,apply:checkedApply,translate});
 const drawing=mountDrawing({getPage:page,translate,edition});
 const render=()=>{stickers.render();drawing.render()};document.addEventListener('pp:review-graphics-context',render);return Object.freeze({render,reset(){stickers.reset();drawing.reset()}});
}

// Explicit, opt-in owner/buyer collection review. The rest of the notebook remains
// sample-only. Do not import or persist a purchase credential in the public demo.
function mountAuthorizedStickerReview({edition,page,translate:t}){
 const $=id=>document.getElementById(id);
 const create=(tag,id)=>{const n=document.createElement(tag);if(id)n.id=id;return n};
 const panel=create('section','nbIncludedAccess');panel.className='nb-included-access';
 const form=create('form','nbIncludedForm'),label=create('label'),input=create('input','nbIncludedProof'),unlock=create('button','nbIncludedUnlock'),disconnect=create('button','nbIncludedDisconnect'),message=create('p','nbIncludedStatus'),help=create('p');
 label.htmlFor=input.id;input.type='password';input.autocomplete='off';input.spellcheck=false;input.required=true;input.minLength=43;input.maxLength=43;input.pattern='[A-Za-z0-9_-]{43}';input.autocapitalize='none';unlock.type='submit';disconnect.type='button';disconnect.hidden=true;message.setAttribute('role','status');message.setAttribute('aria-live','polite');form.append(label,input,unlock);panel.append(help,form,disconnect,message);$('stickerCategories').before(panel);
 let session=null,drawer=null,busy=false,connected=false,lastPage=null,epoch=0,status='locked';
 const empty=E.createState(edition);
 const emptyCollection={get:()=>undefined,items:()=>[],status:()=>status==='loading'?'loading':'unavailable'};
 const locked=mountStickerDrawer({getState:()=>empty,getPage:page,apply:()=>false,translate:t,collection:emptyCollection});
 const messages={locked:['Enter your private order access code.','Introduce tu código de acceso privado del pedido.'],loading:['Opening your included collection…','Abriendo tu colección incluida…'],ready:['Included stickers unlocked.','Stickers incluidos desbloqueados.'],pending:['Saving sticker changes…','Guardando cambios de stickers…'],saving:['Saving sticker changes…','Guardando cambios de stickers…'],saved:['Sticker changes saved.','Cambios de stickers guardados.'],error:['Private collection or save unavailable. Your changes are not confirmed.','Colección privada o guardado no disponible. Tus cambios no están confirmados.'],conflict:['Your planner changed in another session. Unsaved edits remain here.','Tu planner cambió en otra sesión. Los cambios sin guardar permanecen aquí.']};
 function labels(){label.textContent=t('Private order access code','Código privado del pedido');unlock.textContent=t('Open included stickers','Abrir stickers incluidos');disconnect.textContent=t('Disconnect private stickers','Desconectar stickers privados');help.textContent=t('Authorized sticker review only. Other notebook features remain sample-only and are not synced.','Revisión autorizada de stickers. Las demás funciones siguen siendo de muestra y no se sincronizan.');message.textContent=t(...(messages[status]||messages.locked));form.hidden=connected;disconnect.hidden=!connected;input.disabled=unlock.disabled=busy;disconnect.disabled=busy}
 function report(next){status=next;labels()}
 function clear(){epoch++;connected=false;drawer?.close();drawer=null;session?.close();session=null;busy=false;lastPage=null;locked.render()}
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||connected)return;
  let proof=input.value.trim();input.value='';
  if(!/^[A-Za-z0-9_-]{43}$/.test(proof)){proof='';report('error');return}
  busy=true;const requestEpoch=++epoch;report('loading');locked.render();
  try{
   const [{createPrivatePlannerSession},{mountIncludedStickerDrawer}]=await Promise.all([import('./private-planner-session.mjs'),import('./included-sticker-drawer.mjs')]);
   if(epoch!==requestEpoch)return;
   session=createPrivatePlannerSession({edition,plannerToken:proof,delay:0,onStatus:s=>{if(epoch===requestEpoch&&connected)report(s.status)}});
   await session.open();if(epoch!==requestEpoch)return;
   drawer=mountIncludedStickerDrawer({edition,plannerToken:proof,getState:session.getState,getPage:page,apply:cmd=>connected&&cmd.page===page()&&session.apply(cmd),translate:t});
   proof='';
   if(!await drawer.ready||epoch!==requestEpoch)throw Error('Unavailable');
   connected=true;busy=false;lastPage=page();drawer.render();report('ready');
  }catch{if(epoch===requestEpoch){clear();report('error')}}finally{proof=''}
 });
 disconnect.onclick=async()=>{
  if(!connected||busy)return;busy=true;labels();
  const s=await session.flush();if(session.getStatus().dirty&&s!=='saved'){busy=false;report(s==='conflict'?'conflict':'error');return}
  clear();report('locked');
 };
 function render(){if(connected){const next=page();if(lastPage!==next){lastPage=next;void session.flush()}drawer.render()}else if(!busy)locked.render();labels()}
 // No silent discard during navigation or refresh if a private write is unconfirmed.
 window.addEventListener('beforeunload',e=>{if(session?.getStatus().dirty){e.preventDefault();e.returnValue=''}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&connected)void session.flush()});
 window.addEventListener('pagehide',e=>{if(!e.persisted)clear()});
 locked.render();labels();
 return {render,reset(){render()}};
}

// Owner design review: the existing authenticated Studio original endpoint verifies
// each requested PNG against Neon/R2. This is separate from commercial entitlements.
function mountStudioStickerReview({edition,page,translate:t}){
 const $=id=>document.getElementById(id),origin='https://downloads.thelaunchera.com';
 const count={everyday:30,wellness:35,creative:30,money:32}[edition];
 const expected=Array.from({length:count},(_,i)=>'planner-2027-'+edition+'-'+String(i+1).padStart(2,'0'));
 const ids=new Set(expected),key='pp-2027-'+edition+'-studio-graphics-review-v1';
 const panel=document.createElement('section');panel.className='nb-included-access';panel.id='nbStudioStickerAccess';
 const help=document.createElement('p'),status=document.createElement('p'),open=document.createElement('button'),close=document.createElement('button');
 open.type=close.type='button';open.id='nbStudioStickerOpen';close.id='nbStudioStickerClose';status.id='nbStudioStickerStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 panel.append(help,open,close,status);$('stickerCategories').before(panel);
 let phase='locked',epoch=0,controller=null,state=E.createState(edition),records=[],urls=new Set(),byId=new Map(),saved=true;
 const collection={get:id=>phase==='ready'?byId.get(id):undefined,items:()=>phase==='ready'?records:[],status:()=>phase==='ready'?'ready':phase==='loading'?'loading':'unavailable'};
 const drawer=mountStickerDrawer({getState:()=>phase==='ready'?state:E.createState(edition),getPage:page,collection,translate:t,apply:cmd=>{
  if(phase!=='ready'||cmd.page!==page()||cmd.element&&(cmd.element.kind!=='sticker'||!ids.has(cmd.element.assetId)))return false;
  try{state=E.apply(state,cmd);persist();return true}catch{return false}
 }});
 function persist(){try{sessionStorage.setItem(key,JSON.stringify(state.pages));saved=true}catch{saved=false}labels()}
 function restore(){state=E.createState(edition);try{const raw=JSON.parse(sessionStorage.getItem(key)||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>600)return;let next=state;for(const [id,p] of Object.entries(raw)){if(!E.validPage(id)||!Array.isArray(p?.elements)||p.elements.length>100)throw Error('Invalid review data');for(const e of p.elements){if(e.kind!=='sticker'||!ids.has(e.assetId))throw Error('Invalid asset');next=E.apply(next,{type:'element-upsert',page:id,element:e})}}state=next}catch{saved=false}}
 function labels(){
  help.textContent=t('Private Studio review. Sign in to Studio in this browser first. Sticker positions are saved in this tab only.','Revisión privada del Studio. Inicia sesión en Studio en este navegador primero. Las posiciones se guardan solo en esta pestaña.');
  open.textContent=t('Load original stickers','Cargar stickers originales');close.textContent=t('Disconnect originals','Desconectar originales');open.hidden=phase==='ready';open.disabled=phase==='loading';close.hidden=phase==='locked'||phase==='error';
  status.textContent=phase==='ready'?(saved?t(count+' original stickers loaded.',count+' stickers originales cargados.'):t('Originals loaded. Changes are in memory only.','Originales cargados. Cambios solo en memoria.')):phase==='loading'?t('Verifying original collection…','Verificando colección original…'):phase==='error'?t('Could not verify Studio access or the complete collection. Open Studio and retry.','No se pudo verificar el acceso al Studio o la colección completa. Abre Studio e inténtalo nuevamente.'):t('Originals are locked.','Originales protegidos.');
 }
 function clear(next='locked'){epoch++;controller?.abort();controller=null;for(const u of urls)URL.revokeObjectURL(u);urls.clear();records=[];byId.clear();state=E.createState(edition);phase=next;drawer.reset();labels()}
 open.onclick=async()=>{
  if(phase==='loading'||phase==='ready')return;clear('loading');const generation=epoch;controller=new AbortController();const signal=controller.signal;let jwt='';
  try{
   const session=await fetch(origin+'/studio/pricing-auth/get-session',{credentials:'include',cache:'no-store',redirect:'error',signal});
   if(!session.ok)throw Error('Session');jwt=session.headers.get('set-auth-jwt')||'';const details=await session.json();if(!jwt||jwt.length>8192||!details?.session||details.user?.emailVerified!==true||generation!==epoch)throw Error('Session');
   const pending=new Array(count);let cursor=0;
   await Promise.all(Array.from({length:4},async()=>{while(generation===epoch){
    const i=cursor++;if(i>=count)return;const id=expected[i];
    const r=await fetch(origin+'/studio/api/v1/private-original?storage_path='+encodeURIComponent('catalog/'+id+'.png'),{headers:{Authorization:'Bearer '+jwt},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal});
    if(!r.ok||r.headers.get('Content-Type')!=='image/png')throw Error('Original');
    const blob=await r.blob();if(blob.size<33||blob.size>1048576||generation!==epoch)throw Error('Original');
    const signature=new Uint8Array(await blob.slice(0,8).arrayBuffer());if(![137,80,78,71,13,10,26,10].every((v,n)=>signature[n]===v))throw Error('PNG');
    if(generation!==epoch)return;const url=URL.createObjectURL(blob);urls.add(url);
    const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||generation!==epoch)throw Error('PNG');
    pending[i]=Object.freeze({id,en:'Original '+(i+1),es:'Original '+(i+1),category:'included',url});
   }}));
   if(generation!==epoch)return;if(pending.filter(Boolean).length!==count)throw Error('Collection');
   records=pending;byId=new Map(records.map(s=>[s.id,s]));saved=true;restore();phase='ready';drawer.render();labels();
  }catch{if(generation===epoch)clear('error')}finally{jwt=''}
 };
 close.onclick=()=>clear();
 window.addEventListener('pagehide',()=>clear());
 drawer.render();labels();
 return {render(){drawer.render();labels()},reset(){drawer.render();labels()}};
}
