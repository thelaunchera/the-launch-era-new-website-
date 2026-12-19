import {sections,routineSlots,habitSlots,weekDays,interiorKeys,getPage,getTask,fieldCommand,checkCommand,habitProgress} from './interior-model.mjs';
export function mountInterior({getState,getDate,apply,translate,refreshPriorities,onCompletion=()=>{}}){
 const $=id=>document.getElementById(id),t=translate,body=$('interiorBody'),tabs=$('interiorTabs');
 let section='routines';
 const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
 const button=(text,fn)=>{const b=element('button','',text);b.type='button';b.onclick=fn;return b};
 const state=()=>getState(),keys=()=>interiorKeys(getDate());
 function heading(title,desc){body.append(element('h4','',title),element('p','interior-note',desc))}
 function labelField(page,id,label,{multiline=false,placeholder='',onChange=null}={}){
  const l=element('label','interior-field'),title=element('span','',label),input=element(multiline?'textarea':'input');
  input.value=getTask(state(),page,id).text;input.maxLength=500;input.placeholder=placeholder;if(multiline)input.rows=3;
  input.oninput=()=>{if(apply(fieldCommand(state(),page,id,input.value))&&onChange)onChange(input.value)};
  l.append(title,input);return l;
 }
 function applyTick(page,id,text,input){const done=input.checked;if(!apply(checkCommand(state(),page,id,text,done))){input.checked=!done;return false}if(done)onCompletion();return true}
 function tick(page,id,label,text,disabled=false,onChange=()=>{}){
  const input=element('input');input.type='checkbox';input.setAttribute('aria-label',label);input.checked=getTask(state(),page,id).done;input.disabled=disabled;
  input.onchange=()=>{applyTick(page,id,text,input);onChange()};
  return input;
 }
 function textArea(page,label,placeholder){const l=element('label','interior-field'),input=element('textarea');input.rows=7;input.maxLength=20000;input.value=getPage(state(),page).text;input.placeholder=placeholder;input.oninput=()=>apply({type:'text',page,text:input.value});l.append(element('span','',label),input);body.append(l)}
 function dateText(day,options={dateStyle:'long'}){return new Intl.DateTimeFormat(state().preferences.language,{...options,timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'))}
 function routines(k,day){
  heading(t('Morning & evening','Mañana y noche'),t('Create a reusable routine. Mark your steps for the selected day; names are shared across days.','Crea una rutina reutilizable. Marca los pasos del día seleccionado; los nombres se comparten entre días.'));
  const idx=weekDays(day).find(d=>d.date===day).index;
  const columns=element('div','interior-two');
  for(const [prefix,en,es] of [['am','Morning','Mañana'],['pm','Evening','Noche']]){
   const card=element('section','interior-card');card.append(element('h5','',t(en,es)));
   for(const [i,id] of routineSlots.filter(s=>s.startsWith(prefix)).entries()){
    const row=element('div','routine-row'),record=id+'-'+idx,old=getTask(state(),k.routineTemplate,id).text;
    const c=tick(k.routines,record,t(en,es)+' '+(i+1)+' '+t('complete','completado'),old,!old.trim());
    const field=labelField(k.routineTemplate,id,t('Step ','Paso ')+(i+1),{placeholder:t('Add a routine step','Añade un paso'),onChange:v=>{c.disabled=!v.trim();c.onchange=()=>{applyTick(k.routines,record,v,c)}}});
    row.append(c,field);card.append(row);
   }
   columns.append(card);
  }
  body.append(columns);
 }
 function habits(k,day){
  heading(t('Weekly habit tracker','Registro semanal de hábitos'),t('Name up to eight habits, then mark each day. Renaming a slot keeps its recorded checks.','Define hasta ocho hábitos y marca cada día. Cambiar el nombre conserva las marcas del espacio.'));
  const progress=element('p','habit-progress');progress.id='habitProgress';const meter=element('progress','habit-meter');meter.setAttribute('aria-label',t('Weekly habit completion','Progreso semanal de hábitos'));const updateProgress=()=>{const p=habitProgress(state(),day);progress.textContent=t('Completed: ','Completados: ')+p.completed+' / '+p.total+' · '+(p.total?Math.round(p.completed/p.total*100):0)+'%';meter.max=Math.max(1,p.total);meter.value=p.completed};
  body.append(progress,meter);
  const days=weekDays(day),table=element('table','habit-table'),head=element('thead'),header=element('tr');header.append(element('th','',t('Habit','Hábito')));
  for(const d of days){const th=element('th','',dateText(d.date,{weekday:'short'}));th.title=dateText(d.date);th.scope='col';header.append(th)}
  head.append(header);table.append(head);const rows=element('tbody');
  for(const [i,id] of habitSlots.entries()){
   const row=element('tr'),name=getTask(state(),k.habitTemplate,id).text,checks=[],th=element('th');th.scope='row';
   th.append(labelField(k.habitTemplate,id,t('Habit ','Hábito ')+(i+1),{placeholder:t('Habit name','Nombre'),onChange:v=>{for(const [c,d] of checks){c.disabled=!v.trim()||!d.enabled;c.onchange=()=>{applyTick(k.habits,id+'-'+d.index,v,c);updateProgress()}}updateProgress()}}));row.append(th);
   for(const d of days){const td=element('td'),c=tick(k.habits,id+'-'+d.index,t('Habit ','Hábito ')+(i+1)+' '+d.date,name,!name.trim()||!d.enabled,updateProgress);checks.push([c,d]);td.append(c);row.append(td)}
   rows.append(row);
  }
  table.append(rows);const wrap=element('div','habit-wrap');wrap.append(table);body.append(wrap);updateProgress();
 }
 function priorities(k){
  heading(t('Today’s top priorities','Prioridades del día'),t('Add up to three priorities. They also appear in your daily checklist.','Añade hasta tres prioridades. También aparecen en tu lista diaria.'));
  for(let i=1;i<=3;i++){const id='everyday-priority-'+i,row=element('div','routine-row'),name=getTask(state(),k.priorities,id).text,c=tick(k.priorities,id,t('Priority ','Prioridad ')+i+' '+t('complete','completada'),name,!name.trim(),()=>refreshPriorities?.());
   row.append(c,labelField(k.priorities,id,t('Priority ','Prioridad ')+i,{placeholder:t('What matters most?','¿Qué importa más?'),onChange:v=>{c.disabled=!v.trim();c.onchange=()=>{applyTick(k.priorities,id,v,c);refreshPriorities?.()};refreshPriorities?.()}}));body.append(row)}
 }
 function prompts(page,pairs,dayPrefix=''){const grid=element('div','interior-two');for(const [id,en,es] of pairs)grid.append(labelField(page,dayPrefix+id,t(en,es),{multiline:true}));body.append(grid)}
 function render(){
  const day=getDate(),k=keys();body.dataset.graphicsPage=section==='priorities'?'notes:everyday-priorities-'+day:section==='gratitude'||section==='reflection'?'notes:everyday-'+section+'-'+day:k[section];$('interiorTitle').textContent=t('Make space for you','Un espacio para ti');$('interiorDate').textContent=dateText(day);
  tabs.replaceChildren(...sections.map(([id,en,es])=>{const b=button(t(en,es),()=>{section=id;render()});b.setAttribute('aria-pressed',String(section===id));return b}));
  // Keep live graphics nodes mounted; rebuilding section fields must not detach the canvas or sticker board.
  for(const child of [...body.children])if(child.id!=='inkBoard'&&child.id!=='stickerBoard')child.remove();
  if(section==='routines')routines(k,day);
  if(section==='habits')habits(k,day);
  if(section==='priorities')priorities(k);
  if(section==='vision'){heading(t('My 2027 vision','Mi visión 2027'),t('Four editable intention cards for the year. Photo collage integration is a separate step.','Cuatro tarjetas de intenciones editables para el año. El collage de fotos es una fase aparte.'));prompts(k.vision,[['self','How I want to feel','Cómo quiero sentirme'],['work','What I want to create','Qué quiero crear'],['home','What I want to nurture','Qué quiero cuidar'],['joy','What I want to experience','Qué quiero vivir']]);textArea(k.vision,t('My word for the year & intentions','Mi palabra del año e intenciones'),t('Give yourself room to dream.','Date espacio para soñar.'))}
  if(section==='brain'){heading(t('Brain dump','Descarga mental'),t('A continuous space for loose ideas, reminders and thoughts.','Un espacio continuo para ideas, recordatorios y pensamientos.'));textArea(k.brain,t('Everything on my mind','Todo lo que tengo en mente'),t('Start anywhere…','Empieza donde quieras…'))}
  if(section==='gratitude'){heading(t('Three little things','Tres pequeñas cosas'),t('Your gratitude entries are saved separately for each day.','Tus entradas de gratitud se guardan por separado para cada día.'));prompts(k.gratitude,[['1','I’m grateful for…','Agradezco…'],['2','Something that made me smile','Algo que me hizo sonreír'],['3','A small win','Un pequeño logro']],day+'-')}
  if(section==='reflection'){heading(t('End-of-day reflection','Reflexión al final del día'),t('Look back gently, then decide what to carry forward.','Mira atrás con calma y decide qué llevar contigo.'));prompts(k.reflection,[['1','What went well?','¿Qué salió bien?'],['2','What would I change tomorrow?','¿Qué cambiaría mañana?']],day+'-')}
  document.dispatchEvent(new Event('pp:review-graphics-context'));
 }
 return {render,reset(){section='routines';render()}};
}
