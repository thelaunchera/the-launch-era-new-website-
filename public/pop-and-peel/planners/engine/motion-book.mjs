// Motion presentation only. Existing notebook owns all data, date navigation and editing.
export function mountMotionBook({edition='everyday',layout,paper,dateInput,previous,next,isEditing,translate,notesStore,onGraphicsTarget,onSide,onNotesTool}){
 const root=document.documentElement;
 let localeKey='',formatter=null;
 const wide=matchMedia('(min-width: 650px) and (orientation: landscape)');
 const tabletPortrait=matchMedia('(min-width: 600px) and (orientation: portrait)');
 const compact=()=>!wide.matches;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const make=(tag,cls)=>{const node=document.createElement(tag);node.className=cls;return node};
 const orientation=make('aside','pp-motion-orientation');orientation.hidden=true;orientation.setAttribute('role','status');
 const orientationIcon=make('span','pp-motion-orientation-icon');orientationIcon.setAttribute('aria-hidden','true');
 const orientationText=make('span','pp-motion-orientation-text');orientation.append(orientationIcon,orientationText);layout.before(orientation);
 const facing=make('section','pp-motion-facing'),label=make('p','pp-motion-kicker'),heading=make('h2','pp-motion-title'),date=make('p','pp-motion-date'),description=make('p','pp-motion-description'),binding=make('div','pp-motion-binding');
 binding.setAttribute('aria-hidden','true');
 for(let i=0;i<10;i++){const ring=make('span','pp-motion-ring');ring.style.setProperty('--pp-ring-index',String(i));for(const edge of ['left','right']){const hole=make('span','pp-motion-hole');hole.dataset.edge=edge;ring.append(hole)}binding.append(ring)}
 const leaf=make('div','pp-motion-leaf');leaf.setAttribute('aria-hidden','true');
 const controls=make('div','pp-motion-controls pp-motion-page-controls'),back=make('button','pp-motion-turn'),forward=make('button','pp-motion-turn');
 back.type=forward.type='button';controls.append(back,forward);
 const notesCanvas=make('div','pp-motion-note-canvas'),notes=make('textarea','pp-motion-notes'),noteStatus=make('p','pp-motion-note-status');notes.maxLength=20000;notes.rows=9;noteStatus.setAttribute('role','status');let noteKey=null;
 notes.addEventListener('input',()=>{if(!noteKey)return;const ok=notesStore?.write(noteKey,notes.value);noteStatus.textContent=ok?translate('',''):translate('Changes not saved','Cambios sin guardar')});
 const graphics=make('div','pp-motion-left-graphics');notesCanvas.append(notes,graphics);onGraphicsTarget?.(graphics);
 const noteTools=make('div','pp-motion-controls pp-motion-note-tools'),notesStickers=make('button','pp-motion-turn'),notesDraw=make('button','pp-motion-turn');
 notesStickers.type=notesDraw.type='button';noteTools.append(notesStickers,notesDraw);
 const sideControls=make('div','pp-motion-controls pp-motion-side-controls'),leftSide=make('button','pp-motion-turn'),rightSide=make('button','pp-motion-turn');leftSide.type=rightSide.type='button';sideControls.append(leftSide,rightSide);
 let side='right';
 function chooseSide(value){side=value;layout.dataset.motionSide=value;onSide?.(value);refresh();leftSide.setAttribute('aria-pressed',String(value==='left'));rightSide.setAttribute('aria-pressed',String(value==='right'))}
 leftSide.onclick=()=>chooseSide('left');rightSide.onclick=()=>chooseSide('right');
 notesStickers.onclick=()=>{chooseSide('left');onNotesTool?.('stickers')};
 notesDraw.onclick=()=>{chooseSide('left');onNotesTool?.('draw')};
 const swipeHint=make('p','pp-motion-swipe-hint');
 const clasp=make('button','pp-motion-clasp');clasp.type='button';clasp.hidden=true;layout.append(clasp);for(const corner of ['tl','tr','bl','br']){const node=make('span','pp-motion-corner');node.dataset.corner=corner;node.setAttribute('aria-hidden','true');layout.append(node)}
 clasp.addEventListener('click',()=>{if(busy||isEditing())return;customize.open=false;document.getElementById('nbBack')?.click()});
 const extraArt=make('span','pp-motion-extra-art');extraArt.setAttribute('aria-hidden','true');layout.append(extraArt);
 const accessoryKey='notes:motion-book-style';
 const choices={cover:[['blush','Blush','Rosa','cover-blush'],['lavender','Lavender','Lavanda','cover-lavender'],['sage','Sage','Salvia','cover-sage'],['ivory','Ivory','Marfil'],['blue','Powder blue','Azul suave'],['cocoa','Cocoa','Cacao'],['black','Black','Negro']],metal:[['rose','Rose gold','Oro rosa','binding-rose'],['gold','Gold','Oro','binding-gold'],['silver','Silver','Plata','binding-silver']],ribbon:[['ivory','Ivory ribbon','Cinta marfil','bookmark-ivory'],['bow','Blush bow','Lazo rosa','bow-blush'],['sage-bow','Sage bow','Lazo salvia','bow-sage'],['sage-ivory','Double ribbon','Cinta doble','bookmark-sage-ivory'],['burgundy','Burgundy','Borgoña','bookmark-burgundy'],['blush-flower','Flower ribbon','Cinta floral','bookmark-blush-flower'],['pink-heart','Pink heart','Corazón rosa','bookmark-pink-heart'],['none','None','Sin cinta']],corner:[['gold','Gold','Dorado','corner-gold'],['rose-floral','Rose floral','Rosa floral','corner-rose-floral'],['gold-heart','Gold heart','Corazón dorado','corner-gold-heart'],['mint-star','Mint star','Estrella menta','corner-mint-star'],['none','None','Sin esquina']],clasp:[['none','None','Sin cierre'],['leather','Leather','Cuero','clasp-leather'],['sage','Sage','Salvia','clasp-sage'],['blush-floral','Blush floral','Rosa floral','clasp-blush-floral'],['blush-buckle','Blush buckle','Hebilla rosa','clasp-blush-buckle'],['blue','Blue','Azul','clasp-blue'],['elastic','Elastic','Elástico','elastic-blush']],clip:[['none','None','Sin clip'],['heart','Gold heart','Corazón dorado','clip-heart'],['silver-bow','Silver bow','Lazo plata','clip-silver-bow'],['pearl-leaf','Pearl leaf','Hoja perla','clip-pearl-leaf'],['silver-sage','Sage binder','Pinza salvia','clip-silver-sage'],['lavender-heart','Lavender heart','Corazón lavanda','clip-lavender-heart'],['gold-pink','Pink binder','Pinza rosa','clip-gold-pink']],extra:[['none','None','Ninguno'],['pen','Pen loop','Portalápiz','pen-loop-sage'],['washi','Daisy tape','Cinta floral','washi-peach-daisy']]};
 choices.texture=[['pebbled','Pebbled leather','Cuero granulado'],['linen','Soft linen','Lino','texture-linen.webp'],['quilted','Quilted leather','Cuero acolchado','texture-quilted.webp'],['botanical','Botanical embossed','Relieve botánico','texture-botanical.webp'],['tweed','Woven tweed','Tejido','texture-tweed.webp'],['croc','Croc embossed','Relieve croco','texture-croc.webp']];
 choices.tabs=[['match','Match cover','Combinar portada'],['pastel','Pastel','Pastel'],['neutral','Soft neutrals','Neutros'],['botanical','Vintage botanical','Botánico vintage','tabs-botanical.webp'],['romantic','Romantic blush','Rosa romántico','tabs-romantic.webp'],['meadow','Pastel meadow','Flores pastel','tabs-meadow.webp']];
 choices.metal.forEach(x=>x[3]='ring-'+x[0]+'.webp');
 const names={texture:['Texture','Textura'],tabs:['Month tabs','Meses'],cover:['Cover','Portada'],metal:['Binding','Muelles'],ribbon:['Ribbon','Cinta'],corner:['Corner','Esquina'],clasp:['Clasp','Cierre'],clip:['Clip','Clip'],extra:['Extras','Extras']};
 const defaults={cover:edition==='money'?'ivory':edition==='creative'?'lavender':edition==='wellness'?'sage':'blush',metal:edition==='creative'?'silver':['wellness','money'].includes(edition)?'gold':'rose',ribbon:'ivory',corner:'gold',clasp:'none',clip:'none',extra:'none',texture:'pebbled',tabs:'match'};
 let style={...defaults};try{const saved=JSON.parse(notesStore?.read(accessoryKey)||'{}');for(const k of Object.keys(choices))if(choices[k].some(([v])=>v===saved?.[k]))style[k]=saved[k]}catch{}
 const customize=make('details','pp-motion-customize'),summary=make('summary',''),fields=make('div','pp-motion-customize-fields'),styleStatus=make('p','pp-motion-note-status'),selects=new Map(),categoryBar=make('div','pp-motion-category-bar');let category='cover';styleStatus.setAttribute('role','status');customize.append(summary,categoryBar,fields,styleStatus);
 const art=(k,v)=>choices[k].find(x=>x[0]===v)?.[3];
 const artUrl=file=>new URL('./motion-art/'+file+(file.endsWith('.webp')?'':'.png'),import.meta.url).href;
 function paintStyle(){for(const [k,v] of Object.entries(style)){layout.dataset['motion'+k[0].toUpperCase()+k.slice(1)]=v;const file=art(k,v);layout.style.setProperty('--pp-art-'+k,file?'url("'+artUrl(file)+'")':'none')}for(const [k,{tiles}] of selects)for(const tile of tiles.children)tile.setAttribute('aria-pressed',String(tile.dataset.value===style[k]))}
 function showCategory(k){category=k;for(const [key,{fieldLabel,tab}] of selects){fieldLabel.hidden=key!==k;tab.setAttribute('aria-pressed',String(key===k))}}
 for(const [k,options] of Object.entries(choices)){const fieldLabel=make('div','pp-motion-accessory-field'),caption=make('label',''),select=make('select',''),tiles=make('div','pp-motion-accessory-tiles'),tab=make('button','pp-motion-category');tab.type='button';tab.onclick=()=>showCategory(k);categoryBar.append(tab);caption.append(select);for(const [v,en,es,file] of options){const option=make('option','');option.value=v;select.append(option);const tile=make('button','pp-motion-accessory-tile');tile.type='button';tile.dataset.value=v;tile.disabled=!notesStore;const img=make('span','pp-motion-accessory-thumb');if(file)img.style.backgroundImage='url("'+artUrl(file)+'")';else img.dataset.swatch=v;const title=make('span','pp-motion-accessory-name');tile.append(img,title);tile.onclick=()=>{select.value=v;select.dispatchEvent(new Event('change'))};tiles.append(tile)}select.value=style[k];select.disabled=!notesStore;select.onchange=()=>{const changed={...style,[k]:select.value};if(!options.some(([v])=>v===select.value)||!notesStore?.write(accessoryKey,JSON.stringify(changed))){select.value=style[k];styleStatus.textContent=translate('Changes not saved','Cambios sin guardar');return}style=changed;paintStyle();refresh();styleStatus.textContent=''};fieldLabel.append(caption,tiles);fields.append(fieldLabel);selects.set(k,{caption,select,tiles,tab,fieldLabel})}
 function localizeStyle(){summary.textContent=translate('Customize accessories','Personalizar accesorios');for(const [k,{select,tiles,tab}] of selects){tab.textContent=translate(...names[k]);select.setAttribute('aria-label',translate(...names[k]));choices[k].forEach(([,en,es],i)=>{const name=translate(en,es);select.options[i].textContent=name;tiles.children[i].lastElementChild.textContent=name;tiles.children[i].setAttribute('aria-label',name)})}}
 showCategory(category);paintStyle();
 const toolDock=make('div','pp-motion-tool-dock');toolDock.append(noteTools,sideControls,controls);facing.append(label,heading,date,description,notesCanvas,noteStatus,swipeHint);layout.insertBefore(facing,paper);layout.append(toolDock,customize);layout.insertBefore(binding,paper);paper.append(leaf);
 let busy=false,animation=null,start=null;
 function refresh(){
  const language=root.lang||'en';if(language!==localeKey){localeKey=language;localizeStyle();formatter=new Intl.DateTimeFormat(language,{dateStyle:'long',timeZone:'UTC'})}
  const enabled=wide.matches;if(enabled&&toolDock.parentElement!==facing){facing.insertBefore(toolDock,swipeHint);facing.append(customize)}else if(!enabled&&toolDock.parentElement!==layout){layout.append(toolDock,customize)}const opened=root.dataset.nbSurface==='page';clasp.hidden=!(opened&&style.clasp!=='none');clasp.disabled=busy||isEditing();clasp.setAttribute('aria-label',translate('Close planner','Cerrar planner'));clasp.title=translate('Close planner','Cerrar planner');orientation.hidden=!(tabletPortrait.matches&&opened);orientationText.textContent=translate('Turn your tablet sideways to see the full 3D planner and metal binding.','Gira tu tablet de lado para ver el planner 3D completo y sus muelles.');
  leftSide.textContent=translate('Notes page','Página de notas');rightSide.textContent=translate('Planner page','Página del planner');leftSide.setAttribute('aria-pressed',String(side==='left'));rightSide.setAttribute('aria-pressed',String(side==='right'));layout.classList.toggle('pp-motion-spread',enabled);layout.classList.toggle('pp-motion-compact',!enabled);layout.dataset.motionSide=side;facing.hidden=!enabled&&side!=='left';binding.hidden=false;toolDock.hidden=!opened;customize.hidden=!opened;
  label.textContent=translate('POP & PEEL / 2027','POP & PEEL / 2027');
  heading.textContent=translate('A little space for you','Un espacio para ti');
  description.textContent=translate('Your notes for this date','Tus notas para esta fecha');notes.placeholder=translate('Write here…','Escribe aquí…');notes.setAttribute('aria-label',translate('Left page notes','Notas de la página izquierda'));const key=/^2027-\d{2}-\d{2}$/.test(dateInput.value)?'notes:motion-left-'+dateInput.value:null;if(key!==noteKey){noteKey=key;notes.value=key?(notesStore?.read(key)||''):'';noteStatus.textContent=''}notes.disabled=!key||!notesStore;
  const value=dateInput.value;if(/^\d{4}-\d{2}-\d{2}$/.test(value))date.textContent=formatter.format(new Date(value+'T12:00:00Z'));
  notesStickers.textContent=translate('Stickers on notes','Stickers en notas');notesDraw.textContent=translate('Draw on notes','Dibujar en notas');
  back.textContent=translate('Previous page','Página anterior');forward.textContent=translate('Next page','Página siguiente');swipeHint.textContent=translate('Swipe the notes page or use the page buttons.','Desliza la página de notas o usa los botones.');
  back.disabled=busy||isEditing()||previous.disabled;forward.disabled=busy||isEditing()||next.disabled;
 }
 function turn(direction){
  if(busy||isEditing())return;
  const action=direction>0?next:previous;if(action.disabled)return;
  if(compact()||reduced.matches||!leaf.animate){action.click();queueMicrotask(refresh);return}
  busy=true;refresh();layout.dataset.motionTurning='true';leaf.dataset.direction=direction>0?'next':'previous';leaf.classList.add('pp-motion-turning');
  const sign=direction>0?-1:1;
  try{animation=leaf.animate([{transform:'rotateY(0deg) translateZ(1px)',opacity:1,filter:'brightness(1)',borderRadius:'0 6px 6px 0'},{transform:'rotateY('+sign*32+'deg) translateZ(12px) skewY(1deg)',opacity:1,filter:'brightness(.97)',borderRadius:'0 28px 38px 0',offset:.24},{transform:'rotateY('+sign*91+'deg) translateZ(22px) skewY(2deg)',opacity:1,filter:'brightness(.78)',borderRadius:'0 48px 60px 0',offset:.53},{transform:'rotateY('+sign*143+'deg) translateZ(8px)',opacity:.94,filter:'brightness(.92)',borderRadius:'0 18px 24px 0',offset:.82},{transform:'rotateY('+sign*178+'deg) translateZ(1px)',opacity:0,filter:'brightness(1)',borderRadius:'0 6px 6px 0'}],{duration:1600,easing:'cubic-bezier(.35,.12,.25,1)'})}catch{busy=false;delete layout.dataset.motionTurning;leaf.classList.remove('pp-motion-turning');action.click();queueMicrotask(refresh);return}
  animation.finished.then(()=>{if(!isEditing()&&wide.matches)action.click()}).catch(()=>{}).finally(()=>{busy=false;animation=null;delete layout.dataset.motionTurning;leaf.classList.remove('pp-motion-turning');queueMicrotask(refresh)});
 }
 back.onclick=()=>turn(-1);forward.onclick=()=>turn(1);
 // Gestures belong only to the companion page; never intercept a pen, field or sticker.
 facing.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||busy||e.target.closest('button,textarea,input,select,summary,details,[contenteditable],.pp-motion-left-graphics')||e.pointerType==='pen'||isEditing()||!wide.matches)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};try{facing.setPointerCapture(e.pointerId)}catch{}});
 facing.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>58&&Math.abs(dx)>Math.abs(dy)*1.45)turn(dx<0?1:-1)});
 facing.addEventListener('pointercancel',()=>{start=null});facing.addEventListener('lostpointercapture',()=>{start=null});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){start=null;animation?.cancel()}});window.addEventListener('pagehide',()=>{start=null;animation?.cancel()});reduced.addEventListener('change',()=>{if(reduced.matches)animation?.cancel()});
 wide.addEventListener('change',()=>{animation?.cancel();refresh()});tabletPortrait.addEventListener('change',refresh);dateInput.addEventListener('change',refresh);
 new MutationObserver(refresh).observe(dateInput,{attributes:true,attributeFilter:['value']});
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['lang','class','data-nb-surface']});
 new MutationObserver(refresh).observe(previous,{attributes:true,attributeFilter:['disabled']});new MutationObserver(refresh).observe(next,{attributes:true,attributeFilter:['disabled']});
 refresh();requestAnimationFrame(refresh);return Object.freeze({refresh});
}
