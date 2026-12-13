// Motion presentation only. Existing notebook owns all data, date navigation and editing.
export function mountMotionBook({layout,paper,dateInput,previous,next,isEditing,translate,notesStore,onGraphicsTarget,onSide}){
 const root=document.documentElement;
 const wide=matchMedia('(min-width: 900px) and (orientation: landscape)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const make=(tag,cls)=>{const node=document.createElement(tag);node.className=cls;return node};
 const facing=make('section','pp-motion-facing'),label=make('p','pp-motion-kicker'),heading=make('h2','pp-motion-title'),date=make('p','pp-motion-date'),description=make('p','pp-motion-description'),binding=make('div','pp-motion-binding');
 binding.setAttribute('aria-hidden','true');
 for(let i=0;i<10;i++){const ring=make('span','pp-motion-ring');ring.style.setProperty('--pp-ring-index',String(i));binding.append(ring);}
 const leaf=make('div','pp-motion-leaf');leaf.setAttribute('aria-hidden','true');
 const controls=make('div','pp-motion-controls'),back=make('button','pp-motion-turn'),forward=make('button','pp-motion-turn');
 back.type=forward.type='button';controls.append(back,forward);
 const notes=make('textarea','pp-motion-notes'),noteStatus=make('p','pp-motion-note-status');notes.maxLength=20000;notes.rows=9;noteStatus.setAttribute('role','status');let noteKey=null;
 notes.addEventListener('input',()=>{if(!noteKey)return;const ok=notesStore?.write(noteKey,notes.value);noteStatus.textContent=ok?translate('',''):translate('Changes not saved','Cambios sin guardar')});
 const graphics=make('div','pp-motion-left-graphics');const sideControls=make('div','pp-motion-controls'),leftSide=make('button','pp-motion-turn'),rightSide=make('button','pp-motion-turn');leftSide.type=rightSide.type='button';sideControls.append(leftSide,rightSide);let side='right';function chooseSide(value){side=value;onSide?.(value);leftSide.setAttribute('aria-pressed',String(value==='left'));rightSide.setAttribute('aria-pressed',String(value==='right'))}leftSide.onclick=()=>chooseSide('left');rightSide.onclick=()=>chooseSide('right');onGraphicsTarget?.(graphics);
 facing.append(label,heading,date,description,notes,noteStatus,graphics,sideControls,controls);layout.insertBefore(facing,paper);layout.insertBefore(binding,paper);paper.append(leaf);
 let busy=false,animation=null,start=null;
 function refresh(){
  const enabled=wide.matches;leftSide.textContent=translate('Edit left page','Editar izquierda');rightSide.textContent=translate('Edit right page','Editar derecha');leftSide.setAttribute('aria-pressed',String(side==='left'));rightSide.setAttribute('aria-pressed',String(side==='right'));layout.classList.toggle('pp-motion-spread',enabled);facing.hidden=binding.hidden=!enabled;
  label.textContent=translate('POP & PEEL / 2027','POP & PEEL / 2027');
  heading.textContent=translate('A little space for you','Un espacio para ti');
  description.textContent=translate('Your notes for this date','Tus notas para esta fecha');notes.placeholder=translate('Write here…','Escribe aquí…');notes.setAttribute('aria-label',translate('Left page notes','Notas de la página izquierda'));const key=/^2027-\d{2}-\d{2}$/.test(dateInput.value)?'notes:motion-left-'+dateInput.value:null;if(key!==noteKey){noteKey=key;notes.value=key?(notesStore?.read(key)||''):'';noteStatus.textContent=''}notes.disabled=!key||!notesStore;
  const value=dateInput.value;if(/^\d{4}-\d{2}-\d{2}$/.test(value))date.textContent=new Intl.DateTimeFormat(root.lang||'en',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  back.textContent=translate('Previous page','Página anterior');forward.textContent=translate('Next page','Página siguiente');
  back.disabled=busy||isEditing()||previous.disabled;forward.disabled=busy||isEditing()||next.disabled;
 }
 function turn(direction){
  if(busy||isEditing()||!wide.matches)return;
  const action=direction>0?next:previous;if(action.disabled)return;
  if(reduced.matches||!leaf.animate){action.click();refresh();return}
  busy=true;refresh();leaf.dataset.direction=direction>0?'next':'previous';leaf.classList.add('pp-motion-turning');
  animation=leaf.animate([{transform:'rotateY(0deg)',opacity:1},{transform:'rotateY('+(direction>0?-85:85)+'deg)',opacity:1},{transform:'rotateY('+(direction>0?-175:175)+'deg)',opacity:0}],{duration:580,easing:'cubic-bezier(.4,.1,.2,1)'});
  animation.finished.then(()=>{if(!isEditing()&&wide.matches)action.click()}).catch(()=>{}).finally(()=>{busy=false;animation=null;leaf.classList.remove('pp-motion-turning');refresh()});
 }
 back.onclick=()=>turn(-1);forward.onclick=()=>turn(1);
 // Gestures belong only to the companion page; never intercept a pen, field or sticker.
 facing.addEventListener('pointerdown',e=>{if(e.target.closest('button,textarea,input,[contenteditable],.pp-motion-left-graphics')||e.pointerType==='pen'||isEditing()||!wide.matches)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};facing.setPointerCapture(e.pointerId)});
 facing.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1)});
 facing.addEventListener('pointercancel',()=>{start=null});
 wide.addEventListener('change',()=>{animation?.cancel();chooseSide('right');refresh()});dateInput.addEventListener('change',refresh);
 new MutationObserver(refresh).observe(dateInput,{attributes:true,attributeFilter:['value']});
 new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['lang','class']});
 refresh();return Object.freeze({refresh});
}
