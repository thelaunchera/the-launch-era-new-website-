import {sampleStickers,getSticker,moveSticker,rotateSticker,scaleSticker,createSticker,clamp} from './stickers.mjs';
const $=id=>document.getElementById(id);
export function mountStickerDrawer({getState,getPage,getPassivePage,apply,translate,rerender,collection=null}){
 const t=translate,board=$('stickerBoard'),grid=$('stickerChoices'),cats=$('stickerCategories'),tools=$('stickerTools'),status=$('stickerStatus');
 let selected=null,selectedPage=null,category='all',favorites=new Set(),recent=[],drag=null,uploading=false,uploadMessage='';
 const floating=document.createElement('div');floating.className='pp-sticker-quick';floating.hidden=true;floating.style.cssText='position:fixed;z-index:50;display:none;gap:1px;padding:2px;background:#fffaf5;border:1px solid #ded4c8;border-radius:8px;box-shadow:0 2px 8px #50352d20;touch-action:manipulation';document.body.append(floating);
 const css=document.createElement('style');css.textContent='.placed-sticker{width:64px!important;height:64px!important;min-width:0!important;min-height:0!important;padding:0!important;background:transparent!important;box-shadow:none!important;border:0!important;touch-action:none!important;transition:none!important;animation:none!important}.placed-sticker .sticker-art,.placed-sticker img{background:transparent!important;box-shadow:none!important;border:0!important;padding:0!important;filter:none!important}.placed-sticker[aria-pressed=true]{outline:1px dashed #9b526d;outline-offset:3px}.pp-sticker-quick button{width:26px;height:28px;min-width:26px;min-height:28px;padding:0;border:0;border-radius:5px;background:transparent;color:#493d35;font:500 15px system-ui;touch-action:manipulation}.pp-sticker-quick button:focus-visible{outline:2px solid #9b526d;outline-offset:-2px}.pp-sticker-quick button:hover{background:#eee5dc}';css.textContent+=' .sticker-tile{position:relative}.sticker-tile .pp-sticker-favorite{position:absolute;right:4px;top:4px;min-width:28px;width:28px;height:28px;padding:0;border:0;background:#fffaf5;color:#a34e70;border-radius:50%;font:18px system-ui;z-index:1}.sticker-tile .pp-sticker-favorite[aria-pressed=true]{color:#a34e70}';css.textContent+=' #stickerChoices,#stickerCategories{position:relative;z-index:5;isolation:isolate} #stickerChoices .sticker-tile>button:first-child{position:relative;touch-action:manipulation} #stickerChoices .sticker-tile>button:first-child .sticker-art{pointer-events:none} #stickerBoard .placed-sticker .sticker-art{pointer-events:none}';document.head.append(css);
 function hideQuick(){floating.hidden=true;floating.style.display='none'}
 let expanded=false;
 function quick(){if(!board.isConnected||!board.getClientRects().length){hideQuick();return}const e=current(),n=e&&[...board.querySelectorAll('[data-id]')].find(n=>n.dataset.id===e.id);if(!n||drag){hideQuick();return}const r=n.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight){hideQuick();return}floating.replaceChildren();const valid=()=>current()?.id===e.id&&selectedPage===getPage();const actions=expanded?[['−','Smaller','Reducir',()=>update(scaleSticker(e,-.1))],['+','Larger','Ampliar',()=>update(scaleSticker(e,.1))],['↶','Rotate left','Girar izquierda',()=>update(rotateSticker(e,-15))],['↷','Rotate right','Girar derecha',()=>update(rotateSticker(e,15))],['✓','Done','Listo',()=>{expanded=false;quick()}]]:[['⧉','Duplicate','Duplicar',()=>{const v={...e,id:makeId(),x:clamp(e.x+.04,0,1),y:clamp(e.y+.025,0,1)};if(cmd(v)){selected=v.id;render()}}],['↔','Adjust size and rotation','Ajustar tamaño y giro',()=>{expanded=true;quick()}],['×','Remove','Eliminar',()=>{if(apply({type:'element-remove',page:getPage(),id:e.id})){selected=null;expanded=false;render()}}]];for(const [symbol,en,es,action] of actions){const b=button(symbol,()=>{if(valid())action()});b.setAttribute('aria-label',t(en,es)+' · '+t('on page','en página'));b.title=t(en,es);floating.append(b)}floating.hidden=false;floating.style.display='flex';const w=floating.offsetWidth,h=floating.offsetHeight;floating.style.left=Math.max(6,Math.min(innerWidth-w-6,r.left+(r.width-w)/2))+'px';floating.style.top=Math.max(6,Math.min(innerHeight-h-6,r.top>=h+12?r.top-h-7:r.bottom+7))+'px'}

 document.addEventListener('pointerdown',ev=>{if(!tools.contains(ev.target)&&!grid.contains(ev.target)&&!cats.contains(ev.target)&&!ev.target.closest('.placed-sticker,.pp-sticker-quick,.sticker-section,#nbView-stickers,#nbCloseStickers,#nbCoverStickers')){selected=null;expanded=false;hideQuick();for(const n of board.querySelectorAll('[data-id]'))n.setAttribute('aria-pressed','false')}},true);window.addEventListener('scroll',hideQuick,{passive:true});window.addEventListener('resize',hideQuick);
 const lookup=id=>collection?collection.get(id):getSticker(id);
 const choices=()=>collection?collection.items():sampleStickers;
 const getElements=()=>getState().pages[getPage()]?.elements||[];
 const current=()=>selectedPage===getPage()?getElements().find(e=>e.id===selected&&e.kind==='sticker'&&lookup(e.assetId)):undefined;
 const makeId=()=>crypto.randomUUID();
 const cmd=(element,page=getPage())=>page===getPage()&&apply({type:'element-upsert',page,element});
 const button=(label,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=handler;return b};
 const label=s=>t(s.en,s.es);
 const shapes={'demo-heart':'M12 21 3 12C-1 4 7 0 12 7 17 0 25 4 21 12Z','demo-ribbon':'M12 12 3 4 2 16 12 12 22 4 23 16 12 12 8 23 12 19 16 23Z','demo-flower':'M12 7C6-4 0 5 7 12-4 18 6 25 12 17 18 25 28 18 17 12 24 5 18-4 12 7Z','demo-spark':'M12 0 15 8 24 12 15 15 12 24 9 15 0 12 9 8Z','demo-check':'M2 12 9 19 22 5','demo-dot':'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3'};
 function art(s){
  const v=document.createElement('span');v.className='sticker-art';v.style.backgroundColor=s.bg;v.style.color=s.ink;
  if(collection){
   v.classList.add('sticker-original');v.style.background='transparent';v.style.padding='0';v.style.borderRadius='0';
   const img=document.createElement('img');img.src=s.url;img.alt='';img.draggable=false;img.style.cssText='display:block;width:100%;height:100%;object-fit:contain;pointer-events:none';v.append(img);return v;
  }
  if(shapes[s.id]){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',shapes[s.id]);path.setAttribute('fill',s.id==='demo-check'?'none':'currentColor');if(s.id==='demo-check'){path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','3')}svg.append(path);v.append(svg)}
  else v.textContent=label(s);return v;
 }
 function update(e){if(e&&cmd(e)){render();return true}return false}
 function select(id){if(selected!==id)expanded=false;selected=id;selectedPage=getPage();renderTools();for(const n of board.querySelectorAll('button[data-id]'))n.setAttribute('aria-pressed',String(n.dataset.id===selected));quick()}
 function add(s){const el=collection?{id:makeId(),kind:'sticker',assetId:s.id,x:.5,y:.5,scale:1,rotation:0}:createSticker(s.id,makeId());if(cmd(el)){recent=[s.id,...recent.filter(id=>id!==s.id)].slice(0,15);selected=el.id;selectedPage=getPage();render()}}
 // Keep the visual anchor in memory across layout changes, without rewriting legacy saved coordinates.
 const anchors=new Map();
 const anchorKey=(page,e)=>page+'|'+e.id;
 const blocks=target=>Array.from(target.querySelectorAll('.metric,.panel-field,.interior-field,textarea,input:not([type=hidden]),#calendar button,.writing h3')).filter(n=>!n.closest('.pp-passive-sticker-board,#stickerBoard')&&n.getClientRects().length&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0);
 function captureAnchor(target,e,page){
  const rect=target.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const x=rect.left+e.x*rect.width,y=rect.top+e.y*rect.height;
  const nodes=blocks(target);let best=null,dist=Infinity;
  for(let i=0;i<nodes.length;i++){const b=nodes[i].getBoundingClientRect();if(x<b.left||x>b.right||y<b.top||y>b.bottom)continue;const area=b.width*b.height;if(area<dist){best={index:i,u:(x-b.left)/b.width,v:(y-b.top)/b.height,x:e.x,y:e.y};dist=area}}
  if(best)anchors.set(anchorKey(page,e),best);else anchors.delete(anchorKey(page,e));
 }
 function transformStyle(n,e,target=board.parentElement,page=getPage()){
  let x=e.x,y=e.y;const rect=target?.getBoundingClientRect();const key=anchorKey(page,e);let anchor=anchors.get(key);
  if(anchor&&(anchor.x!==e.x||anchor.y!==e.y)){anchors.delete(key);anchor=null}
  if(!anchor&&target&&rect?.width&&rect?.height){captureAnchor(target,e,page);anchor=anchors.get(key)}
  if(anchor&&rect?.width&&rect?.height){const block=blocks(target)[anchor.index];if(block){const b=block.getBoundingClientRect();x=clamp((b.left+anchor.u*b.width-rect.left)/rect.width,0,1);y=clamp((b.top+anchor.v*b.height-rect.top)/rect.height,0,1)}}
  n.style.left=(x*100)+'%';n.style.top=(y*100)+'%';n.style.transform='translate(-50%,-50%) rotate('+e.rotation+'deg) scale('+e.scale+')'
 }
 let frame=0;
 function refreshAnchors(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!drag){renderBoard();renderPassive();quick()}})}
 window.addEventListener('resize',refreshAnchors,{passive:true});

 function renderTools(){const context=getPage(),e=current();tools.replaceChildren();status.textContent=e?t('Selected: ','Seleccionado: ')+label(lookup(e.assetId)):t('Choose a sticker to edit it.','Elige un sticker para editarlo.');
  const actions=[
   ['Size +','Tamaño +',()=>update(scaleSticker(e,.1))],['Size −','Tamaño −',()=>update(scaleSticker(e,-.1))],
   ['Rotate left','Girar izq.',()=>update(rotateSticker(e,-15))],['Rotate right','Girar der.',()=>update(rotateSticker(e,15))],
   ['Forward','Adelante',()=>{const i=getElements().findIndex(x=>x.id===e.id);if(i<getElements().length-1&&apply({type:'element-layer',page:getPage(),id:e.id,index:i+1}))render()}],
   ['Backward','Atrás',()=>{const i=getElements().findIndex(x=>x.id===e.id);if(i>0&&apply({type:'element-layer',page:getPage(),id:e.id,index:i-1}))render()}],
   ['Duplicate','Duplicar',()=>{const v={...e,id:makeId(),x:clamp(e.x+.06,0,1),y:clamp(e.y+.06,0,1)};if(cmd(v)){selected=v.id;render()}}],
   ['Remove','Eliminar',()=>{if(apply({type:'element-remove',page:getPage(),id:e.id})){selected=null;render()}}]
  ];for(const [en,es,fn] of actions){const b=button(t(en,es),()=>{if(context===getPage()&&selectedPage===context&&current()?.id===e?.id&&e)fn()});b.disabled=!e;tools.append(b)}
 }
 function renderPassive(){
  document.querySelectorAll('.pp-passive-sticker-board').forEach(n=>n.remove());
  if(!getPassivePage||document.documentElement.dataset.nbSurface!=='page'||document.documentElement.dataset.nbView!=='page')return;
  const activeLeft=board.parentElement?.classList.contains('pp-motion-left-graphics');
  const target=activeLeft?(document.querySelector('.paper')?.dataset.nbSheet==='writing'?document.getElementById('notes')?.parentElement:document.getElementById('nbPageSurface')):document.querySelector('.pp-motion-left-graphics');
  if(!target||target===board.parentElement)return;
  const page=getPassivePage();if(!page||page===getPage())return;
  const passive=document.createElement('div');passive.className='pp-passive-sticker-board';passive.setAttribute('aria-hidden','true');passive.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:6;overflow:hidden';
  for(const e of getState().pages[page]?.elements||[]){const item=e.kind==='sticker'&&lookup(e.assetId);if(!item)continue;const n=document.createElement('span');n.className='placed-sticker';n.style.cssText='position:absolute;display:grid;place-items:center;pointer-events:none';n.dataset.passiveId=e.id;n.append(art(item));transformStyle(n,e,target,page);passive.append(n)}
  if(passive.childElementCount){if(getComputedStyle(target).position==='static')target.style.position='relative';target.append(passive)}
 }
 function renderBoard(){const context=getPage();if(drag){const d=drag;drag=null;try{if(d.node.hasPointerCapture(d.id))d.node.releasePointerCapture(d.id)}catch{}}board.replaceChildren();for(const e of getElements()){
  const s=e.kind==='sticker'&&lookup(e.assetId);if(!s)continue;
  const n=button(label(s),()=>{if(context===getPage())select(e.id)});n.textContent='';n.className='placed-sticker';n.dataset.id=e.id;n.setAttribute('aria-label',label(s));n.setAttribute('aria-pressed',String(e.id===selected));n.append(art(s));transformStyle(n,e);
  n.onpointerdown=ev=>{if(ev.button!==0||drag||context!==getPage())return;ev.preventDefault();select(e.id);n.focus({preventScroll:true});n.setPointerCapture(ev.pointerId);const rect=board.getBoundingClientRect();drag={id:ev.pointerId,node:n,startX:ev.clientX,startY:ev.clientY,element:{...e,x:parseFloat(n.style.left)/100,y:parseFloat(n.style.top)/100},width:rect.width,height:rect.height,page:getPage(),next:e};hideQuick()};
  n.onpointermove=ev=>{if(drag?.id!==ev.pointerId||drag.node!==n||drag.page!==getPage())return;drag.next=moveSticker(drag.element,ev.clientX-drag.startX,ev.clientY-drag.startY,drag.width,drag.height);n.style.left=(drag.next.x*100)+'%';n.style.top=(drag.next.y*100)+'%'};
  n.onpointerup=ev=>{if(drag?.id!==ev.pointerId||drag.node!==n)return;const d=drag;drag=null;if(d.page===getPage()&&(d.next.x!==d.element.x||d.next.y!==d.element.y)){captureAnchor(board.parentElement,d.next,d.page);cmd(d.next,d.page)}render()};
  const cancel=ev=>{if(drag?.id===ev.pointerId&&drag.node===n){drag=null;transformStyle(n,e)}};
  n.onpointercancel=cancel;n.onlostpointercapture=cancel;
  n.onkeydown=ev=>{if(context!==getPage())return;const v={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];if(!v)return;ev.preventDefault();selected=e.id;selectedPage=context;const rect=board.getBoundingClientRect();if(update(moveSticker(e,v[0]*10,v[1]*10,rect.width,rect.height)))board.querySelector('[data-id="'+e.id+'"]')?.focus()};
  board.append(n);
 }}
 function renderChoices(){const context=getPage();const categories=collection?[['all','Included','Incluidos'],...(collection.upload&&collection.personalStatus?.()==='ready'?[['personal','My Stickers','Mis stickers']]:[]),['favorites','Favorites','Favoritos'],['recent','Recent','Recientes']]:[['all','All samples','Todos'],['functional','Functional','Funcionales'],['decorative','Decorative','Decorativos'],['labels','Labels','Etiquetas'],['washi','Washi','Cintas'],['icons','Icons','Iconos'],['favorites','Favorites','Favoritos'],['recent','Recent','Recientes']];
  cats.replaceChildren(...categories.map(([id,en,es])=>{const b=button(t(en,es),()=>{category=id;renderChoices()});b.setAttribute('aria-pressed',String(category===id));return b}));
  const items=category==='recent'?recent.map(lookup).filter(Boolean):choices().filter(s=>(category==='all'&&(!collection||s.category==='included'))||category===s.category||category==='favorites'&&favorites.has(s.id));grid.replaceChildren();
  if(collection?.upload&&collection.personalStatus?.()==='ready'&&category==='personal'){
   const area=document.createElement('div');area.className='pp-personal-upload';area.style.cssText='grid-column:1/-1;display:flex;flex-direction:column;gap:6px;padding:4px 0';
   const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp,image/heic,image/heif,.png,.jpg,.jpeg,.webp,.heic,.heif';input.hidden=true;input.setAttribute('aria-label',t('Choose sticker image','Seleccionar imagen del sticker'));
   const upload=button(t('＋ Upload sticker','＋ Subir sticker'),()=>input.click());upload.disabled=uploading;upload.style.cssText='min-height:44px;border:1px dashed #c9a7b3;border-radius:12px;background:transparent;font-size:13px';
   const note=document.createElement('small');note.setAttribute('role','status');note.textContent=uploadMessage||t('PNG, JPG or phone photo · automatically optimized','PNG, JPG o foto del teléfono · optimización automática');
   input.onchange=async()=>{const file=input.files?.[0];if(!file||uploading)return;uploading=true;uploadMessage=t('Uploading…','Subiendo…');renderChoices();try{await collection.upload(file);uploadMessage=t('Sticker saved','Sticker guardado')}catch(e){uploadMessage=e.message==='image_format'?t('This image could not be opened. Try PNG or JPG.','No se pudo abrir esta imagen. Prueba PNG o JPG.'):e.message==='image_size'?t('This image is too large. Try a smaller image.','Esta imagen es demasiado grande. Prueba una más pequeña.'):e.message==='library_limit'?t('Your sticker library is full.','Tu biblioteca de stickers está llena.'):t('Could not save your sticker. Please try again.','No se pudo guardar el sticker. Inténtalo de nuevo.')}finally{uploading=false;renderChoices()}};
   area.append(upload,input,note);grid.append(area);
  }
  if(!items.length){const p=document.createElement('p');p.textContent=collection&&collection.status()!=='ready'?(collection.status()==='loading'?t('Loading your stickers…','Cargando tus stickers…'):t('Private collection unavailable.','Colección privada no disponible.')):t('Nothing here yet.','Todavía no hay elementos.');grid.append(p)}
  for(const s of items){const tile=document.createElement('div');tile.className='sticker-tile';const addButton=button('',()=>{if(context===getPage())add(s)});addButton.setAttribute('aria-label',t('Add ','Añadir ')+label(s));addButton.append(art(s));const fav=button(favorites.has(s.id)?'♥':'♡',()=>{favorites.has(s.id)?favorites.delete(s.id):favorites.add(s.id);renderChoices()});fav.className='pp-sticker-favorite';fav.setAttribute('aria-pressed',String(favorites.has(s.id)));fav.setAttribute('aria-label',t('Favorite ','Favorito ')+label(s));tile.append(addButton,fav);grid.append(tile)}
 }
 function render(){if(selectedPage!==getPage()){selected=null;expanded=false;selectedPage=getPage()}if(!current())selected=null;$('stickerTitle').textContent=t('Sticker Drawer','Cajón de stickers');$('stickerHint').textContent=collection?t('Choose a sticker, then drag it on the page.','Elige un sticker y arrástralo sobre la página.'):t('15 original review samples. Drag a sticker on the page or use its arrow keys. Purchased collections are not connected yet.','15 muestras originales de revisión. Arrastra un sticker o utiliza las flechas del teclado. Las colecciones compradas aún no están conectadas.');board.setAttribute('aria-label',t('Sticker placement area','Área de stickers'));renderChoices();renderBoard();renderPassive();renderTools();quick()}
 return {render,reset(){selected=null;favorites.clear();recent=[];category='all';render()}};
}
