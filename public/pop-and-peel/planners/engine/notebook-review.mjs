// Shared notebook presentation for the four sample-only review editions.
const designs=Object.freeze(["01-blush-lavender","02-rose-gold","03-watercolor-blossom","04-blush-leather","05-botanical-ribbon","06-colorful-daisies","07-terracotta-arch","08-burgundy-bloom","09-sage-garden","10-blue-serenity","11-peach-botanical","12-lavender-moon","13-editorial-lavender-heart","14-editorial-blush-peony","15-editorial-sage-magnolia","16-editorial-lilac-charms","17-editorial-ivory-sage","18-editorial-botanical-ivory"]);
const editions=['everyday','wellness','creative','money'];
const edition=document.documentElement.dataset.notebookEdition;
if(!editions.includes(edition))throw Error('Invalid notebook edition');
const buyerMode=new URLSearchParams(location.search).get('buyer')==='2027.1';
function startNotebook(runtime){
const $=id=>document.getElementById(id),main=document.querySelector('main'),layout=main.querySelector('.book,.layout'),paper=layout.querySelector('.paper,article'),aside=layout.querySelector('aside');
const key='pp-2027-'+edition+'-cover-review-v2';
const defaults={design:edition==='wellness'?8:edition==='creative'?11:edition==='money'?6:0,title:'My planner',name:'',year:'2027',phrase:'',font:'serif',color:'#392a29',size:'medium',position:'center',opened:false,view:'page',sheet:'auto'};
const enums={font:['serif','sans','italic'],color:['#392a29','#6b3549','#334c40','#223f62','#fffaf3','#171717'],size:['small','medium','large'],position:['upper','center','lower'],view:['page','extras'],sheet:['auto','writing','calendar']};
let state={...defaults,...(runtime?runtime.fields.getCover():{})};if(!runtime)try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved&&typeof saved==='object'){for(const k of ['title','name','phrase','year'])if(typeof saved[k]==='string')state[k]=saved[k].slice(0,k==='year'?8:80);if(Number.isInteger(saved.design)&&saved.design>=0&&saved.design<designs.length)state.design=saved.design;for(const [k,values] of Object.entries(enums))if(values.includes(saved[k]))state[k]=saved[k];state.opened=saved.opened===true}}catch{}
const t=(en,es)=>document.documentElement.lang==='es'?es:en;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const btn=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b};
const asset=i=>new URL('./cover-previews/'+designs[i]+'.webp',import.meta.url).href;
if(runtime){try{const v=JSON.parse(runtime.getState().pages['notes:review-editor-location']?.text||'null');if(v&&typeof v.opened==='boolean'&&enums.view.includes(v.view)&&enums.sheet.includes(v.sheet)){state.opened=v.opened;state.view=v.view;state.sheet=v.sheet}}catch{}}
let lastLocation=JSON.stringify({opened:state.opened,view:state.view,sheet:state.sheet});
let lastCover=runtime?JSON.stringify(runtime.fields.getCover()):'';
function save(){if(runtime){const {opened,view,sheet,...cover}=state;{const loc=JSON.stringify({opened,view,sheet});if(loc!==lastLocation&&runtime.fields.note('notes:review-editor-location',loc))lastLocation=loc}const next=JSON.stringify(cover);if(next!==lastCover){if(runtime.fields.saveCover(cover))lastCover=next;else{Object.assign(state,runtime.fields.getCover());for(const k of Object.keys(cover)){const input=$('nb-'+k);if(input)input.value=state[k]}renderCover();runtime.status()}}return}try{sessionStorage.setItem(key,JSON.stringify(state))}catch{}}
const cover=el('section','nb-cover');cover.id='nbCover';cover.setAttribute('aria-label','Cover');
const stage=el('div','nb-cover-art');stage.id='nbCoverArt';const image=el('img','nb-cover-image');image.alt='';const overlay=el('div','nb-cover-text');const year=el('div','nb-year'),title=el('div','nb-title'),name=el('div','nb-name'),phrase=el('div','nb-phrase');overlay.append(year,title,name,phrase);stage.append(image,overlay);
const actions=el('div','nb-cover-actions'),open=btn('',()=>animateBook(true));open.id='nbOpen';const edit=btn('',()=>openCoverEditor());edit.id='nbEdit';edit.setAttribute('aria-controls','nbSettings');edit.setAttribute('aria-expanded','false');actions.append(open,edit);
const coverLatch=btn('',()=>animateBook(true));coverLatch.className='pp-cover-latch';coverLatch.setAttribute('aria-label','Open planner clasp');stage.append(coverLatch);
const settings=el('dialog','nb-settings');settings.id='nbSettings';settings.hidden=true;settings.setAttribute('aria-labelledby','nbEditHeading');const grid=el('div','nb-cover-grid');grid.id='nbDesigns';const designButtons=designs.map((d,i)=>{const b=btn('',()=>{state.design=i;renderCover();save()});b.setAttribute('aria-label','Cover '+(i+1));const img=el('img');img.src=asset(i);img.alt='';img.loading='lazy';b.append(img);grid.append(b);return b});
const labels=[],fields=el('div','nb-fields'),styleFields=el('div','nb-fields nb-style-fields');function field(id,en,es,options){const label=el('label'),span=el('span');labels.push([span,en,es]);const input=el(options?'select':'input');input.id='nb-'+id;label.htmlFor=input.id;label.append(span,input);if(options){for(const [v,enLabel,esLabel] of options){const opt=el('option','',enLabel);opt.value=v;input.append(opt);labels.push([opt,enLabel,esLabel])}}else{input.type='text';input.maxLength=id==='year'?8:80;input.autocomplete='off'}input.value=state[id];input.oninput=()=>{state[id]=input.value;renderCover();save()};(['font','color','size','position'].includes(id)?styleFields:fields).append(label);return input}
field('title','Title','Título');field('name','Name','Nombre');field('year','Cover year','Año de portada');field('phrase','Personal phrase','Frase personal');
field('font','Typeface','Tipografía',[['serif','Editorial','Editorial'],['sans','Modern','Moderna'],['italic','Italic','Cursiva']]);field('color','Text color','Color del texto',enums.color.map((v,i)=>[v,['Espresso','Berry','Forest','Navy','Ivory','Black'][i],['Café','Vino','Bosque','Azul','Marfil','Negro'][i]]));field('size','Text size','Tamaño del texto',[['small','Small','Pequeño'],['medium','Medium','Mediano'],['large','Large','Grande']]);field('position','Text position','Posición del texto',[['upper','Upper','Arriba'],['center','Center','Centro'],['lower','Lower','Abajo']]);
// Cover customization is a native modal sheet, never another page in the document.
const sheetGrip=el('div','nb-sheet-grip');sheetGrip.setAttribute('aria-hidden','true');
const sheetHeader=el('div','nb-sheet-header'),sheetIntro=el('div','nb-sheet-intro'),sheetHeading=el('h2');sheetHeading.id='nbEditHeading';const sheetSubtitle=el('p','nb-sheet-subtitle');sheetIntro.append(sheetHeading,sheetSubtitle);
const sheetDone=btn('',()=>closeCoverEditor());sheetDone.id='nbEditDone';sheetHeader.append(sheetIntro,sheetDone);
const sheetTabs=el('div','nb-edit-tabs');sheetTabs.setAttribute('role','group');
const panes={covers:grid,text:fields,style:styleFields};const editTabButtons=new Map();
for(const k of Object.keys(panes)){const b=btn('',()=>setCoverPane(k));b.id='nbEditTab-'+k;panes[k].id=panes[k].id||'nbEditPane-'+k;b.setAttribute('aria-controls',panes[k].id);sheetTabs.append(b);editTabButtons.set(k,b)}
const sheetContent=el('div','nb-sheet-content');sheetContent.append(grid,fields,styleFields);settings.append(sheetGrip,sheetHeader,sheetTabs,sheetContent);
function setCoverPane(k){for(const [id,pane] of Object.entries(panes)){pane.hidden=id!==k;editTabButtons.get(id).setAttribute('aria-pressed',String(id===k))}sheetContent.scrollTop=0}
function openCoverEditor(){if(settings.open)return;backdropPressed=false;setMenu(false);setPicker(false);if(drawing)setDrawing(false);settings.hidden=false;setCoverPane('covers');settings.showModal();edit.setAttribute('aria-expanded','true');editTabButtons.get('covers').focus({preventScroll:true})}
function closeCoverEditor(){if(settings.open)settings.close();settings.hidden=true;edit.setAttribute('aria-expanded','false')}
settings.addEventListener('cancel',e=>{e.preventDefault();closeCoverEditor();edit.focus({preventScroll:true})});
// A click opening a native modal can be retargeted to its backdrop in WebKit.
settings.addEventListener('close',()=>{if(settings.open)return;settings.hidden=true;edit.setAttribute('aria-expanded','false')});
let backdropPressed=false;
const outsideModal=e=>{const r=settings.getBoundingClientRect();return e.target===settings&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};
settings.addEventListener('pointerdown',e=>{backdropPressed=settings.open&&outsideModal(e)});
settings.addEventListener('pointercancel',()=>{backdropPressed=false});
settings.addEventListener('click',e=>{const close=backdropPressed&&settings.open&&outsideModal(e);backdropPressed=false;if(close)closeCoverEditor()});
cover.append(actions,stage);main.insertBefore(cover,layout);document.body.append(settings);setCoverPane('covers');
const toolbar=el('div','nb-toolbar'),back=btn('',()=>animateBook(false));back.id='nbBack';toolbar.append(back);const tabs=el('div','nb-tabs');tabs.setAttribute('role','group');toolbar.append(tabs);main.insertBefore(toolbar,layout);
// Move the existing editing layers onto the active notebook sheet.
const groups={page:[...paper.querySelectorAll(':scope > #calendar,:scope > #calendarNav,:scope > #panel,:scope > .writing')],extras:[...paper.querySelectorAll(':scope > .interior-section,:scope > .audio-note')]};
const surface=el('div','nb-page-surface');surface.id='nbPageSurface';paper.insertBefore(surface,groups.page[0]);for(const nodes of Object.values(groups))for(const node of nodes)surface.append(node);
const stickerBoard=$('stickerBoard'),inkBoard=$('inkBoard'),stickerSection=stickerBoard.closest('.sticker-section'),inkSection=inkBoard.closest('.ink-section');
let drawing=false,picker=false;
const stickerClose=btn('',()=>setPicker(false));stickerClose.id='nbCloseStickers';stickerSection.prepend(stickerClose);stickerSection.id='nbStickerPicker';stickerSection.classList.add('nb-sticker-popover');stickerSection.setAttribute('role','region');
inkSection.classList.add('nb-ink-toolbar');inkBoard.setAttribute('preserveAspectRatio','none');main.append(stickerSection);
const inkMenus=[];
for(const [id,en,es] of [['inkPalette','Color','Color'],['inkWidths','Stroke width','Grosor'],['inkPhoto','Photo','Foto']]){
 const control=$(id),target=id==='inkPhoto'?control?.closest('.ink-photo'):control;if(!target)continue;
 const details=el('details','nb-tool-popover'),summary=el('summary','',t(en,es)),panel=el('div','nb-tool-panel');
 details.append(summary,panel);target.before(details);panel.append(target);inkMenus.push({details,summary,en,es});
 details.addEventListener('toggle',()=>{if(details.open)for(const m of inkMenus)if(m.details!==details)m.details.open=false});
 if(id!=='inkPhoto')target.addEventListener('click',e=>{if(e.target.closest('button'))details.open=false});
}
document.addEventListener('click',e=>{for(const m of inkMenus)if(m.details.open&&!m.details.contains(e.target))m.details.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const m of inkMenus)m.details.open=false});

const coverStickers=btn('',()=>setPicker(!picker));coverStickers.id='nbCoverStickers';coverStickers.setAttribute('aria-controls','nbStickerPicker');
const coverDraw=btn('',()=>setDrawing(!drawing));coverDraw.id='nbCoverDraw';actions.append(coverStickers,coverDraw);
const available=Object.keys(groups).filter(k=>groups[k].length);if(!available.includes(state.view))state.view='page';
const views={page:['Page','Página'],stickers:['Stickers','Stickers'],draw:['Draw','Dibujar'],extras:['More','Más']};
const tabButtons=new Map();
for(const k of ['page','stickers','draw',...(available.includes('extras')?['extras']:[])]){const b=btn('',()=>k==='stickers'?setPicker(!picker):k==='draw'?setDrawing(!drawing):select(k));b.id='nbView-'+k;if(k==='stickers')b.setAttribute('aria-controls','nbStickerPicker');tabs.append(b);tabButtons.set(k,b)}
const nav=aside.querySelector('#nav'),calendarNav=$('calendarNav'),dateInput=$('date'),header=document.querySelector('body>header');
const preferences=header.querySelector('.tools,.actions');
const menu=el('section','nb-menu');menu.id='nbMenu';menu.hidden=true;menu.setAttribute('role','region');
const menuClose=btn('',()=>setMenu(false));menuClose.id='nbMenuClose';menu.append(menuClose,preferences);
if(edition==='everyday'&&runtime){const dashboardButton=btn(t('Back to dashboard','Volver al dashboard'),async()=>{dashboardButton.disabled=true;try{if(!await runtime.flushBeforeNavigation())throw Error('Unsaved changes');const url=new URL(location.href);url.searchParams.set('layout','dashboard');url.searchParams.set('section','home');url.hash='';location.assign(url.href)}catch{dashboardButton.disabled=false;dashboardButton.textContent=t('Changes not confirmed. Try again.','Cambios sin confirmar. Reintenta.')}});dashboardButton.id='nbDashboard';menu.append(dashboardButton)}
const menuPages=el('div','nb-menu-pages');menuPages.append(nav);if(calendarNav)menuPages.append(calendarNav);
const monthSelect=el('select','nb-month-select');monthSelect.id='nbMonthSelect';const monthLabel=el('label','nb-month-label');monthLabel.htmlFor=monthSelect.id;menuPages.append(monthLabel,monthSelect);menu.append(menuPages);const footer=paper.querySelector('footer');if(footer){footer.classList.add('nb-menu-footer');menuPages.append(footer)}main.append(menu);header.hidden=true;aside.hidden=true;
const pageMenu=btn('',()=>setMenu(menu.hidden));pageMenu.id='nbMenuOpen';pageMenu.setAttribute('aria-controls',menu.id);toolbar.prepend(pageMenu);
const coverMenu=btn('',()=>setMenu(menu.hidden));coverMenu.id='nbCoverMenu';coverMenu.setAttribute('aria-controls',menu.id);actions.append(coverMenu);
const rail=el('nav','nb-month-rail');rail.id='nbMonthRail';layout.append(rail);const monthButtons=[];for(let m=1;m<=12;m++){const b=btn('',()=>jumpMonth(m));b.dataset.month=String(m);rail.append(b);monthButtons.push(b);const opt=el('option');opt.value=String(m);monthSelect.append(opt)}
monthSelect.onchange=()=>jumpMonth(Number(monthSelect.value));
function jumpMonth(m){if(!Number.isInteger(m)||m<1||m>12)return;setMenu(false);select('page');(edition==='everyday'?nav:calendarNav)?.querySelectorAll('button')[1]?.click();dateInput.value='2027-'+String(m).padStart(2,'0')+'-01';dateInput.dispatchEvent(new Event('change',{bubbles:true}));syncSheet()}
function setMenu(value){menu.hidden=!value;menuPages.hidden=!state.opened;for(const b of [pageMenu,coverMenu])b.setAttribute('aria-expanded',String(value));if(value){drawing=false;setPicker(false);menuClose.focus({preventScroll:true})}else if(menu.contains(document.activeElement))(state.opened?pageMenu:coverMenu).focus({preventScroll:true})}
const head=paper.querySelector('.paperhead,.article-head'),datebar=paper.querySelector('.datebar');datebar.append($('today'));head.append(datebar);
// Independent ornamental artwork never participates in the interactive writing surface.
const ornaments=el('div','nb-page-ornaments');ornaments.setAttribute('aria-hidden','true');
for(const side of ['left','right']){const img=el('img','nb-ornament nb-ornament-'+side);img.src=new URL('./notebook-art/'+edition+'-'+side+'.svg',import.meta.url).href;img.alt='';img.draggable=false;ornaments.append(img)}
head.prepend(ornaments);
let sheet=state.sheet;const calendar=$('calendar'),writing=paper.querySelector('.writing');
const sheetButton=edition==='everyday'?btn('',()=>{sheet=writing.hidden?'writing':'calendar';state.sheet=sheet;setPicker(false);setDrawing(false);syncSheet();save()}):null;
if(sheetButton){sheetButton.id='nbSheet';tabs.append(sheetButton)}
const icons={book:'M4 4h14a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2V4Zm0 12h16M8 4v12',pages:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',sticker:'M5 3h14a2 2 0 0 1 2 2v8l-8 8H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 18v-6a2 2 0 0 1 2-2h6',pen:'m4 20 4-1 12-12-4-4L4 15v5Zm10-15 4 4',more:'M5 12h.01M12 12h.01M19 12h.01',menu:'M4 6h16M4 12h16M4 18h16',edit:'M4 4h16v16H4zM8 9h8M12 9v7',open:'M4 12h15m-6-6 6 6-6 6',notes:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',calendar:'M3 6h18v15H3zM3 10h18M8 3v5M16 3v5'};
function decorate(b,id,label){b.setAttribute('aria-label',label);b.title=label;b.classList.add('nb-icon-button');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';}
function syncSheet(){const m=Number(dateInput.value.slice(5,7))||1;monthSelect.value=String(m);monthButtons.forEach((b,i)=>b.setAttribute('aria-current',i+1===m?'date':'false'));if(!sheetButton)return;const active=Array.from(nav.querySelectorAll('button')).findIndex(b=>b.getAttribute('aria-current')==='page');paper.dataset.nbPeriod=active===1?'month':active===0?'year':active===2?'week':'day';const calendarKind=active>=0&&active<=2;const useWriting=sheet==='writing'||sheet==='auto'&&!calendarKind||!calendarKind;sheetButton.hidden=state.view!=='page'||!calendarKind;calendar.hidden=state.view!=='page'||useWriting;writing.hidden=state.view!=='page'||!useWriting;decorate(sheetButton,useWriting?'calendar':'notes',useWriting?t('Show calendar','Ver calendario'):t('Planning notes','Notas de planificación'));paper.dataset.nbSheet=useWriting?'writing':'calendar';renderGraphics()}
new MutationObserver(syncSheet).observe(calendar,{childList:true});
let leftGraphics=null,graphicsSide='right';const motionWide=matchMedia('(min-width: 650px) and (orientation: landscape)');
function renderGraphics(){if(state.opened&&['everyday','wellness','creative','money'].includes(edition)){const target=state.view==='page'&&graphicsSide==='left'&&leftGraphics?leftGraphics:state.view==='extras'?$('interiorBody'):paper.dataset.nbSheet==='writing'?$('notes')?.parentElement:surface;if(target&&inkBoard.parentElement!==target){inkBoard.parentElement?.classList.remove('nb-annotation-target');target.classList.add('nb-annotation-target');target.append(inkBoard,stickerBoard)}}document.dispatchEvent(new Event('pp:review-graphics-context'))}
function refreshTools(){if(!drawing)for(const m of inkMenus)m.details.open=false;stickerSection.hidden=!picker;inkSection.hidden=!drawing;document.documentElement.classList.toggle('nb-drawing',drawing&&!picker);document.documentElement.classList.toggle('nb-sticker-editing',picker);for(const b of [coverStickers,tabButtons.get('stickers')])b.setAttribute('aria-expanded',String(picker));for(const b of [coverDraw,tabButtons.get('draw')])b.setAttribute('aria-pressed',String(drawing));for(const k of available)tabButtons.get(k)?.setAttribute('aria-pressed',String(state.view===k))}
function setPicker(value){if(value)drawing=false;picker=value;refreshTools();renderGraphics()}
function setDrawing(value){drawing=value;picker=false;if(state.opened&&graphicsSide==='left'&&leftGraphics){const facing=leftGraphics.closest('.pp-motion-facing');if(facing&&inkSection.parentElement!==facing)facing.insertBefore(inkSection,leftGraphics.parentElement)}else if(state.opened&&inkSection.parentElement!==paper){paper.insertBefore(inkSection,surface)}refreshTools();renderGraphics()}
function select(k,keepSheet=false){graphicsSide='right';layout.dispatchEvent(new Event('pp:editorial-main'));if(!available.includes(k))return;state.view=k;if(!keepSheet){sheet='auto';state.sheet=sheet}document.documentElement.dataset.nbView=k;drawing=false;picker=false;for(const [v,nodes] of Object.entries(groups))for(const n of nodes){n.hidden=v!==k;n.classList.add('nb-page-part')}refreshTools();syncSheet();renderGraphics();save()}
let bookGhost=null,finishBookMotion=null;
function animateBook(opened){
 if(state.opened===opened)return;
 finishBookMotion?.();
 {showBook(opened);document.documentElement.dataset.nbMotion=opened?'open':'closed';return}
 const before=(opened?stage:paper).getBoundingClientRect();
 const closedBefore=stage.getBoundingClientRect();
 const latchVisible=!coverLatch.hidden;
 const latchArt=getComputedStyle(coverLatch).backgroundImage;
 const coverTone=getComputedStyle(layout).getPropertyValue('--pp-cover-pale').trim()||'#e8c9d3';
 const root=document.documentElement;
 // Commit the accessible destination first. Animation is decorative, never an access gate.
 showBook(opened);
 root.dataset.nbMotion=opened?'open':'closed';
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!before.width||!before.height)return;
 let ghost,timeout,animations=[];
 const cleanup=()=>{
  clearTimeout(timeout);
  for(const animation of animations)animation.cancel();
  ghost?.remove();
  if(bookGhost===ghost){bookGhost=null;finishBookMotion=null;stage.style.removeProperty('visibility');root.dataset.nbMotion=state.opened?'open':'closed'}
 };
 try{
  const after=(opened?paper:stage).getBoundingClientRect();
  const closed=opened?closedBefore:after;
  const page=opened?after:before;
  if(!closed.width||!page.width)return;
  const wide=matchMedia('(min-width:650px) and (orientation:landscape)').matches;
  const travel=wide?-180:-100;
  ghost=el('div','pp-book-transition');const leaf=el('div','pp-book-transition-leaf'),front=el('div','pp-book-transition-front'),inside=el('div','pp-book-transition-inside');
  ghost.setAttribute('aria-hidden','true');
  ghost.style.cssText='position:fixed;pointer-events:none;z-index:9999;perspective:1800px;transform-style:preserve-3d;left:'+closed.left+'px;top:'+closed.top+'px;width:'+closed.width+'px;height:'+closed.height+'px';
  leaf.style.cssText='position:absolute;inset:0;transform-origin:left center;transform-style:preserve-3d;pointer-events:none';
  front.style.cssText='position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:10px;background:'+coverTone+';box-shadow:3px 5px 0 #b9a594,6px 9px 16px #241b1644;overflow:hidden';
  const snapshot=stage.cloneNode(true);
  snapshot.removeAttribute('id');snapshot.removeAttribute('style');snapshot.classList.add('pp-motion-cover-snapshot');
  for(const node of snapshot.querySelectorAll('[id]'))node.removeAttribute('id');
  for(const node of snapshot.querySelectorAll('button'))node.remove();
  // Decorative snapshots must not duplicate live editor selectors or interactive surfaces.
  for(const node of snapshot.querySelectorAll('.nb-annotation-target,canvas,svg,input,textarea,select,[contenteditable]'))node.remove();
  const snapshotImage=snapshot.querySelector('.nb-cover-image');if(snapshotImage){snapshotImage.className='pp-transition-artwork';snapshotImage.style.cssText='width:100%;height:100%;object-fit:contain;display:block'}
  const snapshotText=snapshot.querySelector('.nb-cover-text');if(snapshotText){snapshotText.className='pp-transition-lettering';snapshotText.style.cssText='position:absolute;inset:0;display:grid;place-content:center;text-align:center;font-family:Georgia,serif;color:'+state.color;for(const child of snapshotText.children){const original=overlay.children[Array.from(snapshotText.children).indexOf(child)];const computed=getComputedStyle(original);child.className='pp-transition-text';child.style.fontSize=computed.fontSize;child.style.fontWeight=computed.fontWeight;child.style.fontFamily=computed.fontFamily}}
  snapshot.className='pp-motion-cover-snapshot';snapshot.inert=true;
  snapshot.style.cssText='position:relative;width:100%;height:100%;max-width:none;aspect-ratio:auto;margin:0;transform:none;pointer-events:none;overflow:hidden';
  front.append(snapshot);
  inside.style.cssText='position:absolute;inset:0;transform:rotateY(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden;background:linear-gradient(110deg,#e8ddca,#fff7e7 35%,#f1e6d5);border:8px solid '+coverTone+';border-radius:10px;box-shadow:inset 0 0 0 1px #a58e7955,inset 6px 0 15px #624b3426;box-sizing:border-box';
  const stitch=el('span','pp-transition-stitch');stitch.style.cssText='position:absolute;inset:4px;border:1px dashed #a58e7988;border-radius:7px';inside.append(stitch);
  let latch;
  if(latchVisible&&latchArt!=='none'){latch=el('span','pp-transition-latch');latch.style.cssText='position:absolute;right:0;top:50%;width:25%;height:18%;background:'+latchArt+' right center/contain no-repeat;transform-origin:right center;transform:translateY(-50%);backface-visibility:hidden';front.append(latch)}
  leaf.append(front,inside);ghost.append(leaf);document.body.append(ghost);bookGhost=ghost;finishBookMotion=cleanup;
  root.dataset.nbMotion=opened?'opening':'closing';
  // Keep the destination operable during the decorative transition.
  const frame=(angle,moved,offset)=>({transform:'translate('+((page.left-closed.left)*moved)+'px,'+((page.top-closed.top)*moved)+'px) scale('+(1+(page.width/closed.width-1)*moved)+','+(1+(page.height/closed.height-1)*moved)+') rotateY('+angle+'deg)',offset});
  const frames=opened?[frame(0,0,0),frame(0,0,.16),frame(travel*.55,.5,.55),frame(travel,1,1)]:[frame(travel,1,0),frame(travel*.55,.5,.45),frame(0,0,.84),frame(0,0,1)];
  const timing={duration:1600,easing:'ease-in-out',fill:'both'};
  const a=leaf.animate(frames,timing);animations.push(a);
  if(latch)animations.push(latch.animate(opened?[{transform:'translateY(-50%) rotateY(0deg)'},{transform:'translateY(-50%) rotateY(110deg)'}]:[{transform:'translateY(-50%) rotateY(110deg)'},{transform:'translateY(-50%) rotateY(0deg)'}],{duration:256,delay:opened?0:1344,fill:'both',easing:'ease-in-out'}));
  timeout=setTimeout(cleanup,1750);
  a.finished.then(cleanup,cleanup);
 }catch{cleanup();stage.style.removeProperty('visibility');root.dataset.nbMotion=state.opened?'open':'closed'}
}
function showBook(opened){graphicsSide='right';setMenu(false);state.opened=opened;document.documentElement.dataset.nbSurface=opened?'page':'cover';cover.hidden=opened;layout.hidden=!opened;toolbar.hidden=!opened;closeCoverEditor();drawing=false;picker=false;const target=opened?surface:stage;target.append(inkBoard,stickerBoard);if(opened){paper.insertBefore(inkSection,surface);select(state.view,true)}else{cover.insertBefore(inkSection,stage);refreshTools();renderGraphics()}save();window.scrollTo(0,0)}
function renderCover(){stage.dataset.design=String(state.design+1);stage.dataset.font=state.font;stage.dataset.size=state.size;stage.dataset.position=state.position;overlay.style.color=state.color;const src=asset(state.design);if(image.src!==src)image.src=src;year.textContent=state.year;title.textContent=state.title;name.textContent=state.name;phrase.textContent=state.phrase;designButtons.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===state.design));b.setAttribute('aria-label',t('Cover ','Portada ')+(i+1))})}
function locale(){coverLatch.setAttribute('aria-label',t('Open planner clasp','Abrir cierre del planner'));for(const m of inkMenus)m.summary.textContent=t(m.en,m.es);coverStickers.textContent=t('Stickers','Stickers');coverDraw.textContent=t('Draw','Dibujar');stickerClose.textContent=t('Close stickers','Cerrar stickers');stickerSection.setAttribute('aria-label',t('Sticker picker','Selector de stickers'));open.textContent=t('Open planner','Abrir agenda');edit.textContent=t('Customize cover','Personalizar portada');back.textContent=t('Cover','Portada');for(const [k,b] of tabButtons)decorate(b,{page:'pages',stickers:'sticker',draw:'pen',extras:'more'}[k],t(...views[k]));decorate(back,'book',t('Cover','Portada'));decorate(open,'open',t('Open planner','Abrir agenda'));decorate(edit,'edit',t('Customize cover','Personalizar portada'));decorate(coverStickers,'sticker',t('Stickers','Stickers'));decorate(coverDraw,'pen',t('Draw','Dibujar'));decorate(pageMenu,'menu',t('Pages and settings','Páginas y ajustes'));decorate(coverMenu,'menu',t('Settings','Ajustes'));for(const [b,label] of [[open,t('Open','Abrir')],[edit,t('Edit cover','Editar portada')]]){b.classList.add('nb-labeled-tool');b.append(el('span','nb-tool-label',label))}sheetHeading.textContent=t('Make it yours','Hazla tuya');sheetSubtitle.textContent=t('Personalize your cover','Personaliza tu portada');sheetDone.textContent=t('Done','Listo');sheetTabs.setAttribute('aria-label',t('Cover editing options','Opciones de portada'));for(const [k,b] of editTabButtons)b.textContent=t(...{covers:['Covers','Portadas'],text:['Text','Texto'],style:['Style','Estilo']}[k]);menuClose.textContent=t('Close','Cerrar');menu.setAttribute('aria-label',t('Pages and settings','Páginas y ajustes'));rail.setAttribute('aria-label',t('Months','Meses'));monthLabel.textContent=t('Jump to month','Ir al mes');for(let i=0;i<12;i++){const d=new Date(Date.UTC(2027,i,1)),full=new Intl.DateTimeFormat(document.documentElement.lang,{month:'long',timeZone:'UTC'}).format(d);monthButtons[i].textContent=new Intl.DateTimeFormat(document.documentElement.lang,{month:'short',timeZone:'UTC'}).format(d);monthButtons[i].setAttribute('aria-label',t('Go to ','Ir a ')+full);monthSelect.options[i].textContent=full}syncSheet();for(const [node,en,es] of labels)node.textContent=t(en,es);renderCover()}
nav.addEventListener('click',e=>{if(e.target.closest('button')){select('page');setMenu(false)}});calendarNav?.addEventListener('click',e=>{if(e.target.closest('button')){select('page');setMenu(false)}});preferences.addEventListener('click',e=>{if(e.target.closest('button'))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!menu.hidden)setMenu(false);else if(picker)setPicker(false)}});
document.documentElement.classList.add('nb-ready');new MutationObserver(locale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});locale();showBook(state.opened);
// Every Motion Book edition uses the authenticated field adapter for purchased notebooks.
if(['everyday','wellness','creative','money'].includes(edition)){
 const previous=document.getElementById('prev'),next=document.getElementById('next');
 const motionBoot=document.documentElement;motionBoot.classList.add('pp-motion-boot');
 if(previous&&next){
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./motion-book.css',import.meta.url).href;
  const motionReady=new Promise(resolve=>{style.addEventListener('error',resolve,{once:true});style.addEventListener('load',()=>{void import('./motion-book.mjs').then(({mountMotionBook})=>mountMotionBook({edition,layout,paper,dateInput,previous,next,onCloseBook:()=>animateBook(false),isEditing:()=>drawing||picker||settings.open||!state.opened||!menu.hidden||state.view!=='page',translate:t,onGraphicsTarget:node=>{leftGraphics=node},onSide:side=>{graphicsSide=side;setPicker(false);setDrawing(false);renderGraphics()},onNotesTool:tool=>{graphicsSide='left';if(tool==='stickers')setPicker(true);else if(tool==='draw')setDrawing(true)},notesStore:runtime?{read:key=>runtime.fields.getState().pages[key]?.text||'',write:(key,value)=>runtime.fields.note(key,value)}:{read:key=>{try{return sessionStorage.getItem((edition==='everyday'?'pp-motion-review:':'pp-motion-review:'+edition+':')+key)||''}catch{return ''}},write:(key,value)=>{try{sessionStorage.setItem((edition==='everyday'?'pp-motion-review:':'pp-motion-review:'+edition+':')+key,value);return true}catch{return false}}}})).catch(()=>{}).finally(resolve)},{once:true})});
  document.head.append(style);motionReady.finally(()=>{motionBoot.classList.remove('pp-motion-boot');if(runtime)void runtime.show()});return;
 }
 motionBoot.classList.remove('pp-motion-boot');
}

if(runtime)void runtime.show()
}
if(buyerMode){void import('./private-notebook-runtime.mjs').then(m=>m.openPrivateNotebook(edition)).then(async runtime=>{if(runtime){await runtime.waitController();startNotebook(runtime)}})}else startNotebook(null);
