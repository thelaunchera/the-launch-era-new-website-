// Motion presentation only. Existing notebook owns all data, date navigation and editing.
export function mountMotionBook({edition='everyday',layout,paper,dateInput,previous,next,isEditing,translate,notesStore,onGraphicsTarget,onSide,onNotesTool}){
 const root=document.documentElement;
 let localeKey='',formatter=null;
 const wide=matchMedia('(min-width: 900px) and (orientation: landscape)');
 const tabletPortrait=matchMedia('(min-width: 600px) and (orientation: portrait)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const make=(tag,cls)=>{const node=document.createElement(tag);node.className=cls;return node};
 const orientation=make('aside','pp-motion-orientation');orientation.hidden=true;orientation.setAttribute('role','status');
 const orientationIcon=make('span','pp-motion-orientation-icon');orientationIcon.setAttribute('aria-hidden','true');
 const orientationText=make('span','pp-motion-orientation-text');orientation.append(orientationIcon,orientationText);layout.before(orientation);
 const facing=make('section','pp-motion-facing'),label=make('p','pp-motion-kicker'),heading=make('h2','pp-motion-title'),date=make('p','pp-motion-date'),description=make('p','pp-motion-description'),binding=make('div','pp-motion-binding');
 binding.setAttribute('aria-hidden','true');
 for(let i=0;i<10;i++){const ring=make('span','pp-motion-ring');ring.style.setProperty('--pp-ring-index',String(i));binding.append(ring)}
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
 function chooseSide(value){side=value;onSide?.(value);leftSide.setAttribute('aria-pressed',String(value==='left'));rightSide.setAttribute('aria-pressed',String(value==='right'))}
 leftSide.onclick=()=>chooseSide('left');rightSide.onclick=()=>chooseSide('right');
 notesStickers.onclick=()=>{chooseSide('left');onNotesTool?.('stickers')};
 notesDraw.onclick=()=>{chooseSide('left');onNotesTool?.('draw')};
 const swipeHint=make('p','pp-motion-swipe-hint');
 const clasp=make('button','pp-motion-clasp');clasp.type='button';clasp.hidden=true;layout.append(clasp);
 clasp.addEventListener('click',()=>{if(busy||isEditing())return;customize.open=false;document.getElementById('nbBack')?.click()});
 const accessoryKey='notes:motion-book-style';
 const choices={cover:[['blush','Blush','Rosa'],['lavender','Lavender','Lavanda'],['sage','Sage','Salvia'],['ivory','Ivory','Marfil']],metal:[['rose','Rose gold','Oro rosa'],['gold','Gold','Oro'],['silver','Silver','Plata']],ribbon:[['ivory','Ivory ribbon','Cinta marfil'],['bow','Blush bow','Lazo rosa'],['none','None','Sin cinta']],corner:[['gold','Gold corner','Esquina dorada'],['none','None','Sin esquina']],clasp:[['none','None','Sin cierre'],['leather','Leather clasp','Cierre de cuero']],clip:[['none','None','Sin clip'],['heart','Heart clip','Clip de corazón']]};
 const names={cover:['Cover','Portada'],metal:['Binding','Muelles'],ribbon:['Ribbon','Cinta'],corner:['Corner','Esquina'],clasp:['Clasp','Cierre'],clip:['Clip','Clip']};
 const defaults={cover:edition==='money'?'ivory':edition==='creative'?'lavender':edition==='wellness'?'sage':'blush',metal:edition==='creative'?'silver':['wellness','money'].includes(edition)?'gold':'rose',ribbon:'ivory',corner:'gold',clasp:'none',clip:'none'};
 let style={...defaults};try{const saved=JSON.parse(notesStore?.read(accessoryKey)||'{}');for(const k of Object.keys(choices))if(choices[k].some(([v])=>v===saved?.[k]))style[k]=saved[k]}catch{}
 const customize=make('details','pp-motion-customize'),summary=make('summary',''),fields=make('div','pp-motion-customize-fields'),styleStatus=make('p','pp-motion-note-status'),selects=new Map();styleStatus.setAttribute('role','status');customize.append(summary,fields,styleStatus);
 function paintStyle(){for(const [k,v] of Object.entries(style))layout.dataset['motion'+k[0].toUpperCase()+k.slice(1)]=v}
 for(const [k,options] of Object.entries(choices)){const fieldLabel=make('label',''),caption=make('span',''),select=make('select','');for(const [v] of options){const option=make('option','');option.value=v;select.append(option)}select.value=style[k];select.disabled=!notesStore;select.onchange=()=>{const changed={...style,[k]:select.value};if(!options.some(([v])=>v===select.value)||!notesStore?.write(accessoryKey,JSON.stringify(changed))){select.value=style[k];styleStatus.textContent=translate('Changes not saved','Cambios sin guardar');return}style=changed;paintStyle();refresh();styleStatus.textContent=''};fieldLabel.append(caption,select);fields.append(fieldLabel);selects.set(k,{caption,select})}
 function localizeStyle(){summary.textContent=translate('Customize accessories','Personalizar accesorios');for(const [k,{caption,select}] of selects){caption.textContent=translate(...names[k]);choices[k].forEach(([,en,es],i)=>{select.options[i].textContent=translate(en,es)})}}
 paintStyle();
 const toolDock=make('div','pp-motion-tool-dock');toolDock.append(noteTools,sideControls,controls);facing.append(label,heading,date,description,notesCanvas,noteStatus,toolDock,swipeHint,customize);layout.insertBefore(facing,paper);layout.insertBefore(binding,paper);paper.append(leaf);
 let busy=false,animation=null,start=null;
 function refresh(){
  const language=root.lang||'en';if(language!==localeKey){localeKey=language;localizeStyle();formatter=new Intl.DateTimeFormat(language,{dateStyle:'long',timeZone:'UTC'})}
  const enabled=wide.matches;const opened=root.dataset.nbSurface==='page';clasp.hidden=!(enabled&&opened&&style.clasp==='leather');clasp.disabled=busy||isEditing();clasp.setAttribute('aria-label',translate('Close planner','Cerrar planner'));clasp.title=translate('Close planner','Cerrar planner');orientation.hidden=!(tabletPortrait.matches&&opened);orientationText.textContent=translate('Turn your tablet sideways to see the full 3D planner and metal binding.','Gira tu tablet de lado para ver el planner 3D completo y sus muelles.');
  leftSide.textContent=translate('Notes page','Página de notas');rightSide.textContent=translate('Planner page','Página del planner');leftSide.setAttribute('aria-pressed',String(side==='left'));rightSide.setAttribute('aria-pressed',String(side==='right'));layout.classList.toggle('pp-motion-spread',enabled);facing.hidden=binding.hidden=!enabled;
  label.textContent=translate('POP & PEEL / 2027','POP & PEEL / 2027');
  heading.textContent=translate('A little space for you','Un espacio para ti');
  description.textContent=translate('Your notes for this date','Tus notas para esta fecha');notes.placeholder=translate('Write here…','Escribe aquí…');notes.setAttribute('aria-label',translate('Left page notes','Notas de la página izquierda'));const key=/^2027-\d{2}-\d{2}$/.test(dateInput.value)?'notes:motion-left-'+dateInput.value:null;if(key!==noteKey){noteKey=key;notes.value=key?(notesStore?.read(key)||''):'';noteStatus.textContent=''}notes.disabled=!key||!notesStore;
  const value=dateInput.value;if(/^\d{4}-\d{2}-\d{2}$/.test(value))date.textContent=formatter.format(new Date(value+'T12:00:00Z'));
  notesStickers.textContent=translate('Stickers on notes','Stickers en notas');notesDraw.textContent=translate('Draw on notes','Dibujar en notas');
  back.textContent=translate('Previous page','Página anterior');forward.textContent=translate('Next page','Página siguiente');swipeHint.textContent=translate('Swipe the notes page or use the page buttons.','Desliza la página de notas o usa los botones.');
  back.disabled=busy||isEditing()||previous.disabled;forward.disabled=busy||isEditing()||next.disabled;
 }
 function turn(direction){
  if(busy||isEditing()||!wide.matches)return;
  const action=direction>0?next:previous;if(action.disabled)return;
  if(reduced.matches||!leaf.animate){action.click();queueMicrotask(refresh);return}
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
 wide.addEventListener('change',()=>{animation?.cancel();chooseSide('right');refresh()});tabletPortrait.addEventListener('change',refresh);dateInput.addEventListener('change',refresh);
 new MutationObserver(refresh).observe(dateInput,{attributes:true,attributeFilter:['value']});
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['lang','class','data-nb-surface']});
 new MutationObserver(refresh).observe(previous,{attributes:true,attributeFilter:['disabled']});new MutationObserver(refresh).observe(next,{attributes:true,attributeFilter:['disabled']});
 refresh();requestAnimationFrame(refresh);return Object.freeze({refresh});
}
