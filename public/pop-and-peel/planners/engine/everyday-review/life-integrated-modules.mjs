// Native dashboard modules reuse the existing validated planner models; one Everyday state, no additional accounts.
import {plannerEngine as E} from '../core.mjs';
import * as Creative from '../creative-review/creative-model.mjs';
import * as Wellness from '../wellness-review/wellness-model.mjs';
import * as Money from '../money-review/money-model.mjs';
// Daily tools share the canonical day page without mixing their internal fields with ordinary tasks.
export const moduleFieldPrefix=kind=>'life-'+kind+'-';
export function moduleState(state,kind){
 const prefix=moduleFieldPrefix(kind),pages={...state.pages};
 if(kind==='creative'||kind==='wellness')for(const [key,page] of Object.entries(state.pages))if(key.startsWith('day:'))pages[key]={...page,tasks:page.tasks.filter(task=>task.id.startsWith(prefix)).map(task=>({...task,id:task.id.slice(prefix.length)}))};
 return {...state,pages};
}
export function moduleCommand(state,kind,page,task){
 const actual=page.startsWith('day:')?{...task,id:moduleFieldPrefix(kind)+task.id}:task;
 const cmd={type:'task-upsert',page,task:actual};E.apply(state,cmd);return cmd;
}
export function createIntegratedModules({getState,change,pickDate,getDate,onComplete,onSave,onError,addContentToCalendar}){
 const selected={creative:'content',wellness:'overview',money:'savings'};
 const allowedMoney=new Set(['savings','debts','subscriptions','reflect']);
 const translate=(en,es)=>getState().preferences.language==='es'?es:en;
 function mount(kind,host,day=getDate()){
  const model=kind==='creative'?Creative:kind==='wellness'?Wellness:Money;
  const tabs=kind==='creative'?model.sections:kind==='money'?model.panels.filter(x=>allowedMoney.has(x[0])):model.panels;
  const shell=document.createElement('section');shell.className='life-integrated life-integrated-'+kind;
  const navigation=document.createElement('nav');navigation.className='life-module-tabs';navigation.setAttribute('aria-label',translate('Module sections','Secciones del módulo'));
  const content=document.createElement('section');content.className='life-module-body';
  shell.append(navigation,content);host.append(shell);
  const select=id=>{selected[kind]=id;draw()};
  function draw(){navigation.replaceChildren();for(const [id,en,es] of tabs){const button=document.createElement('button');button.type='button';button.textContent=translate(en,es);button.setAttribute('aria-pressed',String(selected[kind]===id));button.onclick=()=>select(id);navigation.append(button)}
   const context={kind,day,panel:selected[kind],content,getState,change,pickDate,draw,select,onComplete,onSave,onError,addContentToCalendar};
   if(kind==='creative')renderCreative(context);else if(kind==='wellness')renderWellness(context);else renderMoney(context);
  }
  draw();
 }
 return {mount};
}
function adapter(ctx){
 let state=moduleState(ctx.getState(),ctx.kind);
 const refresh=()=>state=moduleState(ctx.getState(),ctx.kind);
 const commitField=next=>{
  // Models return a single validated task mutation. Apply only that task to the actual Everyday state.
  const edits=[];for(const [page,value] of Object.entries(next.pages)){const before=state.pages[page];if(before===value)continue;for(const task of value.tasks||[]){const old=before?.tasks.find(t=>t.id===task.id);if(!old||old.text!==task.text||old.done!==task.done)edits.push([page,task]);}}
  if(edits.length===0)return;if(edits.length!==1)throw Error('Unexpected module change');
  if(!ctx.change(moduleCommand(ctx.getState(),ctx.kind,...edits[0])))throw Error('Not saved');refresh();
 };
 return {get state(){return state},commitField,refresh};
}
function renderCreative(ctx){
 const {statuses,channels,defaultColors,keys,read,done,notes,setField,mark,projectProgress,monthEntries}=Creative;
 const day=ctx.day,panel=ctx.panel,$=id=>id==='panel'?ctx.content:ctx.content.querySelector('#'+id);
 const io=adapter(ctx);let state=io.state;
 const t=(en,es)=>state.preferences.language==='es'?es:en;
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const btn=(txt,fn)=>{const b=el('button','',txt);b.type='button';b.onclick=fn;return b};
 const dateText=(v,opts)=>new Intl.DateTimeFormat(state.preferences.language,{...opts,timeZone:'UTC'}).format(E.parseDay(v));
 const usd=n=>new Intl.NumberFormat(state.preferences.language==='es'?'es-US':'en-US',{style:'currency',currency:'USD'}).format(n/100);
 const commitField=next=>{io.commitField(next);state=io.state};
 const persist=()=>{};
 const selectDate=v=>ctx.pickDate(v);
 const open=id=>ctx.select(id);
 const renderCalendar=()=>{};
 const applyCommand=cmd=>{if(!ctx.change(cmd))throw Error('Not saved');io.refresh();state=io.state};
 function change(p,id,v,kind='text'){try{commitField(setField(state,p,id,v,kind));return true}catch{ctx.onError?.();return false}}
function field(p,id,label,{multiline=false,type='text',kind='text',options=null,fallback='',onChange=()=>{}}={}){
 const l=el('label','field'),input=el(options?'select':multiline?'textarea':'input');const caption=el('span','',label);caption.id='creative-label-'+id;input.id='creative-field-'+id;l.htmlFor=input.id;input.setAttribute('aria-labelledby',caption.id);l.append(caption);if(options){for(const [v,en,es] of options){const o=el('option','',t(en,es));o.value=v;input.append(o)}}else if(multiline){input.rows=4;input.maxLength=500}else{input.type=type;input.maxLength=500;if(type==='date'){input.min='2027-01-01';input.max='2027-12-31'}}input.value=read(state,p,id,fallback);input.oninput=()=>{if(change(p,id,input.value,kind))onChange(input.value);else input.value=read(state,p,id,fallback)};l.append(input);return l
}
function journal(p,label){const l=el('label','field'),a=el('textarea');l.append(el('span','',label));a.rows=8;a.maxLength=20000;a.value=notes(state,p);a.oninput=()=>{try{applyCommand({type:'text',page:p,text:a.value});persist()}catch{ctx.onError?.()}};l.append(a);return l}
function check(p,id,label,onChange=()=>{}){const l=el('label','checkline'),c=el('input');c.type='checkbox';c.checked=done(state,p,id);c.onchange=()=>{try{commitField(mark(state,p,id,c.checked));persist();onChange();if(c.checked)ctx.onComplete?.()}catch{c.checked=!c.checked}};l.append(c,el('span','',label));return l}
function title(h,desc){$('panel').append(el('h3','',h),el('p','intro',desc))}
function grid(...children){const g=el('div','grid');g.append(...children);$('panel').append(g)}
function slots(p,prefix,count,label,fields){
 const list=el('div','slot-list');
 for(let i=1;i<=count;i++){const id=prefix+'-'+i,d=el('details'),heading=el('summary','',label+' '+i),update=v=>heading.textContent=label+' '+i+(v.trim()?' · '+v:'');update(read(state,p,id+'-title'));d.append(heading,field(p,id+'-title',label+' '+i,{onChange:update}));for(const [suffix,en,es,opts] of fields)d.append(field(p,id+'-'+suffix,t(en,es)+' '+i,opts));if(prefix==='project')d.append(check(p,id+'-complete',t('Project complete','Proyecto completado')+' '+i,updateProgress));list.append(d)}
 $('panel').append(list)
}
function updateProgress(){const p=projectProgress(state,day),e=$('projectProgress');if(e)e.textContent=t('Completed projects: ','Proyectos completados: ')+p.complete+' / '+p.total}
function contentList(){const list=$('monthEntries');if(!list)return;list.replaceChildren();for(const e of monthEntries(state,day)){const status=statuses.find(s=>s[0]===e.status);list.append(btn(dateText(e.date,{month:'short',day:'numeric'})+' · '+e.title+' · '+(status?t(status[1],status[2]):''),()=>selectDate(e.date)))}if(!list.childElementCount)list.append(el('p','intro',t('No planned posts this month.','No hay publicaciones planificadas este mes.')))}
function renderPanel(){
 const p=$('panel'),k=keys(day);p.replaceChildren();
 if(panel==='content'){title(t('Your content calendar','Tu calendario de contenido'),t('Plan one editorial entry per day. The calendar highlights dates with a title. Nothing is posted automatically.','Planifica una entrada editorial por día. El calendario marca las fechas con título. No publica automáticamente.'));p.append(field(k.daily,'content-title',t('Post title','Título de publicación'),{onChange:()=>{contentList();renderCalendar()}}));grid(field(k.daily,'content-channel',t('Channel','Canal'),{kind:'channel',options:channels,fallback:'instagram'}),field(k.daily,'content-status',t('Status','Estado'),{kind:'status',options:statuses,fallback:'idea',onChange:contentList}),field(k.daily,'content-format',t('Format','Formato')),field(k.daily,'content-time',t('Planned time','Hora prevista'),{type:'time'}));p.append(field(k.daily,'content-caption',t('Caption & copy','Caption y texto'),{multiline:true}),field(k.daily,'content-cta',t('Call to action','Llamada a la acción')),field(k.daily,'content-assets',t('Asset notes','Notas de recursos'),{multiline:true}),el('h4','',t('This month','Este mes')));const list=el('div','entry-list');list.id='monthEntries';p.append(list);contentList();p.append(btn(t('Add content to calendar','Añadir contenido al calendario'),()=>ctx.addContentToCalendar?.(day,read(state,k.daily,'content-title'),read(state,k.daily,'content-time','09:00'))));}
 if(panel==='projects'){title(t('Make it happen','Hazlo realidad'),t('Keep up to eight projects in one place.','Organiza hasta ocho proyectos.'));const progress=el('p','intro');progress.id='projectProgress';p.append(progress);slots(k.projects,'project',8,t('Project','Proyecto'),[['goal','Goal','Objetivo',{multiline:true}],['deadline','Deadline','Fecha límite',{type:'date',kind:'date'}],['next','Next action','Próxima acción',{multiline:true}]]);p.querySelectorAll('input').forEach(i=>i.addEventListener('input',updateProgress));updateProgress();}
 if(panel==='campaigns'){title(t('Campaign workspace','Espacio de campañas'),t('Plan four campaigns with a clear message and timeline.','Planifica cuatro campañas con mensaje y fechas.'));slots(k.campaigns,'campaign',4,t('Campaign','Campaña'),[['message','Key message','Mensaje clave',{multiline:true}],['audience','Audience','Audiencia',{}],['start','Start date','Inicio',{type:'date',kind:'date'}],['end','End date','Fin',{type:'date',kind:'date'}],['channel','Channel','Canal',{kind:'channel',options:channels,fallback:'instagram'}],['measure','Success criteria','Criterio de éxito',{multiline:true}]]);}
 if(panel==='ideas'){title(t('Idea bank','Banco de ideas'),t('Save the thoughts you want to return to.','Guarda las ideas a las que quieras volver.'));for(let i=1;i<=12;i++)p.append(field(k.ideas,'idea-'+i,t('Idea','Idea')+' '+i));p.append(journal(k.ideas,t('Free notes','Notas libres')));}
 if(panel==='moodboard'){title(t('Visual direction','Dirección visual'),t('Four editable moodboard cards. Image collage and private photo layers are not connected yet.','Cuatro tarjetas editables de inspiración. El collage de imágenes y las capas privadas todavía no están conectados.'));grid(...[['mood','Mood','Sensación'],['textures','Textures & patterns','Texturas y patrones'],['composition','Composition','Composición'],['references','Reference notes','Notas de referencias']].map(([id,en,es])=>{const tile=el('div','tile');tile.append(field(k.moodboard,id,t(en,es),{multiline:true}));return tile}));p.append(journal(k.moodboard,t('Creative direction notes','Notas de dirección creativa')));}
 if(panel==='brand'){title(t('Brand inspiration','Inspiración de marca'),t('A space for your own visual identity and voice.','Un espacio para tu identidad visual y tu voz.'));grid(field(k.brand,'brand-name',t('Brand name','Nombre de marca')),field(k.brand,'brand-audience',t('Ideal audience','Audiencia ideal')),field(k.brand,'brand-tone',t('Tone of voice','Tono de voz'),{multiline:true}),field(k.brand,'brand-values',t('Brand values','Valores'),{multiline:true}),field(k.brand,'brand-type',t('Typography notes','Notas tipográficas')),field(k.brand,'brand-elements',t('Visual elements','Elementos visuales')));p.append(journal(k.brand,t('Brand notes','Notas de marca')));}
 if(panel==='palette'){title(t('Your color story','Tu historia de color'),t('Six editable colors with HEX values, saved in this sample planner.','Seis colores editables con valores HEX, guardados en esta muestra.'));const g=el('div','palette-grid');for(let i=0;i<6;i++){const tile=el('div','tile'),id='color-'+(i+1),hex=el('output','palette-hex',read(state,k.palette,id,defaultColors[i]).toUpperCase());tile.append(field(k.palette,id,t('Color','Color')+' '+(i+1),{type:'color',kind:'color',fallback:defaultColors[i],onChange:v=>hex.textContent=v.toUpperCase()}),hex,field(k.palette,'color-name-'+i,t('Color name','Nombre')+' '+(i+1)));g.append(tile)}p.append(g,journal(k.palette,t('Palette notes','Notas de paleta')));}
 if(panel==='review'){title(t('Monthly creative reflection','Reflexión creativa mensual'),dateText(day,{month:'long',year:'numeric'}));grid(field(k.review,'wins',t('What worked?','¿Qué funcionó?'),{multiline:true}),field(k.review,'lessons',t('What did I learn?','¿Qué aprendí?'),{multiline:true}),field(k.review,'next',t('Next month’s focus','Enfoque del próximo mes'),{multiline:true}),field(k.review,'celebrate',t('Something to celebrate','Algo que celebrar'),{multiline:true}));}
}
renderPanel();
}
function renderWellness(ctx){
 const {moods,dayPage,read,done,write,mark,hydration}=Wellness;
 const day=ctx.day,panel=ctx.panel,$=id=>id==='panel'?ctx.content:ctx.content.querySelector('#'+id);
 const io=adapter(ctx);let state=io.state;
 const t=(en,es)=>state.preferences.language==='es'?es:en;
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const btn=(txt,fn)=>{const b=el('button','',txt);b.type='button';b.onclick=fn;return b};
 const dateText=(v,opts)=>new Intl.DateTimeFormat(state.preferences.language,{...opts,timeZone:'UTC'}).format(E.parseDay(v));
 const usd=n=>new Intl.NumberFormat(state.preferences.language==='es'?'es-US':'en-US',{style:'currency',currency:'USD'}).format(n/100);
 const commitField=next=>{io.commitField(next);state=io.state};
 const persist=()=>{};
 const selectDate=v=>ctx.pickDate(v);
 const open=id=>ctx.select(id);
 const renderCalendar=()=>{};
 const applyCommand=cmd=>{if(!ctx.change(cmd))throw Error('Not saved');io.refresh();state=io.state};
 const page=()=>dayPage(day);function change(id,v,kind='text'){try{commitField(write(state,page(),id,v,kind));return true}catch{ctx.onError?.();return false}}
function field(id,label,{placeholder='',type='text',multiline=false,kind='text',options=null}={}){
 const l=el('label','field'),input=el(options?'select':multiline?'textarea':'input');const caption=el('span','',label);caption.id='wellness-label-'+id;input.id='wellness-field-'+id;l.htmlFor=input.id;input.setAttribute('aria-labelledby',caption.id);l.append(caption);if(options){for(const [v,name] of options){const o=el('option','',name);o.value=v;input.append(o)}}else if(multiline){input.rows=4;input.maxLength=500}else{input.type=type;input.maxLength=500}input.value=read(state,page(),id);input.placeholder=placeholder;input.oninput=()=>{if(!change(id,input.value,kind))input.value=read(state,page(),id)};l.append(input);return l
}
function check(id,label){const l=el('label','checkline'),c=el('input');c.type='checkbox';c.checked=done(state,page(),id);c.onchange=()=>{try{commitField(mark(state,page(),id,c.checked));persist();if(c.checked)ctx.onComplete?.()}catch{c.checked=!c.checked}};l.append(c,el('span','',label));return l}
function title(h,desc){$('panel').append(el('h3','',h),el('p','intro',desc))}
function grid(...children){const g=el('div','panel-grid');g.append(...children);$('panel').append(g)}
function metric(label,value,fn){const b=btn('',fn);b.className='metric';b.append(el('span','',label),el('strong','',value));return b}
function renderPanel(){
 const p=$('panel');p.replaceChildren();
 if(panel==='overview'){title(t('A moment for yourself','Un momento para ti'),t('Notice how you feel today, without judging your progress.','Observa cómo te sientes hoy, sin juzgar tu progreso.'));const m=moods.find(m=>m[0]===read(state,page(),'mood')),h=hydration(state,day);grid(metric(t('Mood','Ánimo'),m?t(m[1],m[2]):'—',()=>open('mind')),metric(t('Sleep','Sueño'),read(state,page(),'sleep')?read(state,page(),'sleep')+' h':'—',()=>open('sleep')),metric(t('Water','Agua'),h.count+' / '+h.goal,()=>open('water')),metric(t('Movement','Movimiento'),read(state,page(),'movement')?t('Recorded','Registrado'):'—',()=>open('movement')));p.append(field('intention',t('Today’s intention','Intención de hoy'),{multiline:true}),field('reflection',t('One thing I noticed','Algo que observé'),{multiline:true}));}
 if(panel==='sleep'){title(t('Rest & restore','Descanso y recuperación'),t('A personal sleep journal, not a health assessment.','Un diario personal de sueño, no una evaluación de salud.'));const opts=[['',t('Not recorded','Sin registrar')],...Array.from({length:49},(_,i)=>[String(i/2),i/2+' h'])];grid(field('sleep',t('Hours slept','Horas de sueño'),{kind:'sleep',options:opts}),field('sleep-quality',t('How did you rest?','¿Cómo descansaste?'),{options:[['',t('Choose','Elegir')],['rested',t('Rested','Descansé')],['mixed',t('Mixed','Regular')],['tired',t('Tired','Cansancio')]]}));p.append(field('sleep-note',t('Sleep notes','Notas de sueño'),{multiline:true}));}
 if(panel==='water'){title(t('Hydration tracker','Registro de hidratación'),t('Set your own tracking target. This is a personal counter, not a hydration recommendation.','Define tu propia meta de registro. Es un contador personal, no una recomendación de hidratación.'));const h=hydration(state,day),goal=el('label','field'),select=el('select');const caption=el('span','',t('Daily tracking target','Meta diaria de registro'));caption.id='wellness-label-water-goal';select.id='wellness-field-water-goal';goal.htmlFor=select.id;select.setAttribute('aria-labelledby',caption.id);goal.append(caption);for(let i=1;i<=20;i++){const o=el('option','',String(i));o.value=String(i);select.append(o)}select.value=String(h.goal);select.onchange=()=>{change('water-goal',select.value,'goal');renderPanel()};goal.append(select);p.append(goal);const count=el('p','water-count',h.count+' / '+h.goal);count.id='waterCount';p.append(count);const track=el('div','water-track');track.setAttribute('aria-hidden','true');for(let i=0;i<h.goal;i++)track.append(el('span','water-unit'+(i<h.count?' filled':'')));p.append(track);const row=el('div','water-row'),minus=btn('−',()=>{change('water',String(h.count-1),'water');renderPanel()}),plus=btn('+',()=>{change('water',String(h.count+1),'water');renderPanel()});minus.setAttribute('aria-label',t('Remove water entry','Quitar registro de agua'));plus.setAttribute('aria-label',t('Add water entry','Añadir registro de agua'));minus.disabled=h.count===0;plus.disabled=h.count===20;row.append(minus,plus);p.append(row);}
 if(panel==='food'){title(t('Nourish your day','Nutre tu día'),t('Record meals and observations without calorie targets.','Registra comidas y observaciones sin metas calóricas.'));grid(...[['breakfast','Breakfast','Desayuno'],['lunch','Lunch','Almuerzo'],['dinner','Dinner','Cena'],['snacks','Snacks','Meriendas']].map(([id,en,es])=>field(id,t(en,es),{multiline:true})));p.append(field('food-note',t('How did I feel?','¿Cómo me sentí?'),{multiline:true}));}
 if(panel==='movement'){title(t('Move in your own way','Muévete a tu manera'),t('Log activity that feels right for you.','Registra la actividad que elijas.'));grid(field('movement',t('Activity','Actividad')),field('movement-time',t('Duration or distance','Duración o distancia')));p.append(field('movement-note',t('How did it feel?','¿Cómo se sintió?'),{multiline:true}));}
 if(panel==='care'){title(t('Little rituals','Pequeños rituales'),t('Choose the rituals you want to remember today.','Elige los rituales que quieras recordar hoy.'));for(const [id,en,es] of [['care-pause','Take a quiet moment','Tomar un momento de calma'],['care-rest','Make time for rest','Dedicar tiempo al descanso'],['care-outside','Spend time outside','Pasar tiempo al aire libre'],['care-kind','Do something kind for myself','Hacer algo amable por mí']])p.append(check(id,t(en,es)));p.append(field('care-custom',t('My own ritual','Mi propio ritual')),check('care-custom-done',t('My ritual completed','Mi ritual completado')));}
 if(panel==='mind'){title(t('Mind & emotions','Mente y emociones'),t('There is room for every feeling.','Hay espacio para cada emoción.'));const choices=el('div','choice-row');for(const [id,en,es] of moods){const b=btn(t(en,es),()=>{change('mood',id,'mood');renderPanel()});b.setAttribute('aria-pressed',String(read(state,page(),'mood')===id));choices.append(b)}p.append(choices,field('emotion-note',t('What am I feeling?','¿Qué estoy sintiendo?'),{multiline:true}),field('need',t('What do I need today?','¿Qué necesito hoy?'),{multiline:true}));}
 if(panel==='affirm'){title(t('Words to return to','Palabras a las que volver'),t('Write an affirmation in your own words.','Escribe una afirmación con tus propias palabras.'));p.append(field('affirmation',t('My affirmation','Mi afirmación'),{multiline:true}),field('gratitude',t('One thing I appreciate today','Algo que agradezco hoy'),{multiline:true}));}
}
renderPanel();
}
function renderMoney(ctx){
 const {categories,keys,read,checked,write,mark,slots,totals,byCategory,goalProgress,debtRemaining,subscriptionTotals}=Money;
 const day=ctx.day,panel=ctx.panel,$=id=>id==='panel'?ctx.content:ctx.content.querySelector('#'+id);
 const io=adapter(ctx);let state=io.state;
 const t=(en,es)=>state.preferences.language==='es'?es:en;
 const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
 const btn=(txt,fn)=>{const b=el('button','',txt);b.type='button';b.onclick=fn;return b};
 const dateText=(v,opts)=>new Intl.DateTimeFormat(state.preferences.language,{...opts,timeZone:'UTC'}).format(E.parseDay(v));
 const usd=n=>new Intl.NumberFormat(state.preferences.language==='es'?'es-US':'en-US',{style:'currency',currency:'USD'}).format(n/100);
 const commitField=next=>{io.commitField(next);state=io.state};
 const persist=()=>{};
 const selectDate=v=>ctx.pickDate(v);
 const open=id=>ctx.select(id);
 const renderCalendar=()=>{};
 const applyCommand=cmd=>{if(!ctx.change(cmd))throw Error('Not saved');io.refresh();state=io.state};
 function change(p,id,v,kind='text',month=null){try{commitField(write(state,p,id,v,kind,month));return true}catch{ctx.onError?.();return false}}
function field(p,id,label,{type='text',kind='text',options=null,multiline=false,fallback='',month=null,onChange=()=>{}}={}){
 const l=el('label','field'),input=el(options?'select':multiline?'textarea':'input'),caption=el('span','',label);caption.id='money-label-'+id;input.id='money-field-'+id;l.htmlFor=input.id;input.setAttribute('aria-labelledby',caption.id);l.append(caption);
 if(options){for(const [v,en,es] of options){const o=el('option','',t(en,es));o.value=v;input.append(o)}}else if(multiline){input.rows=4;input.maxLength=500}else{input.type=type;input.maxLength=500;if(type==='date'){input.min=month?month+'-01':'2027-01-01';input.max=month?new Date(Date.UTC(2027,Number(month.slice(5)),0)).toISOString().slice(0,10):'2027-12-31'}if(kind==='money'){input.inputMode='decimal';input.placeholder='0.00';input.maxLength=10;input.pattern='[0-9]{1,7}([.][0-9]{1,2})?'}}
 input.value=read(state,p,id,fallback);
 const commit=()=>{if(change(p,id,input.value,kind,month)){input.setCustomValidity('');onChange(input.value)}else{input.setCustomValidity(t('Enter a valid value.','Introduce un valor válido.'));input.reportValidity();input.value=read(state,p,id,fallback);input.setCustomValidity('')}};
 if(kind==='money'||type==='date')input.onchange=commit;else input.oninput=commit;l.append(input);return l
}
function check(p,id,label,onChange=()=>{}){const l=el('label','checkline'),c=el('input');c.type='checkbox';c.checked=checked(state,p,id);c.onchange=()=>{try{commitField(mark(state,p,id,c.checked));persist();onChange();if(c.checked)ctx.onComplete?.()}catch{c.checked=!c.checked}};l.append(c,el('span','',label));return l}
function title(h,d){$('panel').append(el('h3','',h),el('p','intro',d))}
function grid(...children){const g=el('div','grid');g.append(...children);$('panel').append(g)}
function tile(label,value,id){const x=el('div','tile'),v=el('p','money-value',value);if(id)v.id=id;x.append(el('span','money-metric',label),v);return x}
function amountField(p,id,label,onChange=()=>{}){return field(p,id,label,{kind:'money',onChange})}
function summary(){const z=totals(state,day);for(const [id,val] of Object.entries(z)){const n=$('total-'+id);if(n){n.textContent=usd(val);n.classList.toggle('negative',val<0)}}}
function detailSlots(p,prefix,count,label,build){const list=el('div','slot-list');for(const [i,id] of slots(prefix,count).entries()){const d=el('details'),h=el('summary');const title=label+' '+(i+1),set=v=>h.textContent=title+(v.trim()?' · '+v:'');set(read(state,p,id+'-name'));d.append(h,field(p,id+'-name',title,{onChange:set}));build(d,id,i+1);list.append(d)}$('panel').append(list)}
function renderPanel(){
 const p=$('panel'),k=keys(day),z=totals(state,day);p.replaceChildren();
 if(panel==='overview'){title(t('Your money, your goals','Tu dinero, tus metas'),t('Monthly totals from manually recorded entries. No bank connection or financial advice.','Totales mensuales de registros manuales. Sin conexión bancaria ni asesoría financiera.'));grid(tile(t('Income','Ingresos'),usd(z.income),'total-income'),tile(t('Expenses','Gastos'),usd(z.expenses),'total-expenses'),tile(t('Balance','Saldo'),usd(z.balance),'total-balance'),tile(t('Budget remaining','Presupuesto restante'),usd(z.remaining),'total-remaining'));const sub=subscriptionTotals(state,day);grid(tile(t('Estimated monthly subscriptions','Suscripciones mensuales estimadas'),usd(sub.monthly)),tile(t('Estimated annual subscriptions','Suscripciones anuales estimadas'),usd(sub.annual)));p.append(el('p','money-note',t('Subscription estimates and savings/debt trackers are separate; enter actual payments in Expenses to include them in the cash-flow total.','Las estimaciones de suscripciones y los registros de ahorro/deuda son independientes; registra los pagos reales en Gastos para incluirlos en el flujo de dinero.')));}
 if(panel==='budget'){title(t('Monthly budget','Presupuesto mensual'),t('Set amounts for each category and compare with your recorded expenses.','Define importes por categoría y compáralos con tus gastos registrados.'));grid(tile(t('Planned','Planificado'),usd(z.budget),'total-budget'),tile(t('Remaining','Restante'),usd(z.remaining),'total-remaining'));for(const c of byCategory(state,day)){const row=el('div','budget-line'),v=el('p','',t('Spent: ','Gastado: ')+usd(c.spent));row.append(amountField(k.budget,c.id,t(c.en,c.es),summary),v);p.append(row)}}
 if(panel==='income'||panel==='expenses'){const income=panel==='income',target=income?k.income:k.expenses,prefix=income?'income':'expense',label=income?t('Income entry','Ingreso'):t('Expense entry','Gasto');title(income?t('Income journal','Registro de ingresos'):t('Expense journal','Registro de gastos'),t('Sixteen editable entries for the selected month. Amounts in USD.','Dieciséis registros editables para el mes seleccionado. Importes en USD.'));p.append(tile(income?t('Total income','Ingresos totales'):t('Total expenses','Gastos totales'),usd(income?z.income:z.expenses),income?'total-income':'total-expenses'));detailSlots(target,prefix,16,label,(d,id,i)=>{d.append(field(target,id+'-date',t('Date','Fecha')+' '+i,{type:'date',kind:'date',month:k.month}),amountField(target,id+'-amount',t('Amount','Importe')+' '+i,summary));if(!income)d.append(field(target,id+'-category',t('Category','Categoría')+' '+i,{options:categories,kind:'category',fallback:'other'}))})}
 if(panel==='savings'){title(t('Savings goals','Metas de ahorro'),t('Track up to eight goals manually; progress is based on the amount you record.','Registra hasta ocho metas manualmente; el progreso se calcula con el importe registrado.'));detailSlots(k.savings,'goal',8,t('Goal','Meta'),(d,id,i)=>{const metric=el('p','money-note'),bar=el('progress','money-progress');bar.max=100;bar.setAttribute('aria-label',t('Goal progress ','Progreso de meta ')+i);const update=()=>{const g=goalProgress(state,k.savings,id);bar.value=g.percent;metric.textContent=g.percent+'% · '+t('Remaining: ','Restante: ')+usd(g.remaining)};d.append(amountField(k.savings,id+'-target',t('Target','Objetivo')+' '+i,update),amountField(k.savings,id+'-saved',t('Saved','Ahorrado')+' '+i,update),bar,metric);update()})}
 if(panel==='debts'){title(t('Debt tracker','Registro de deudas'),t('Track original principal and payments you allocate to principal. Interest and fees are not estimated.','Registra el principal original y los pagos que asignas al principal. No se estiman intereses ni comisiones.'));detailSlots(k.debts,'debt',8,t('Debt','Deuda'),(d,id,i)=>{const metric=el('p','money-value'),update=()=>metric.textContent=t('Remaining: ','Restante: ')+usd(debtRemaining(state,k.debts,id));d.append(amountField(k.debts,id+'-original',t('Original principal','Principal original')+' '+i,update),amountField(k.debts,id+'-paid',t('Principal paid','Principal pagado')+' '+i,update),metric);update()})}
 if(panel==='subscriptions'){title(t('Subscription tracker','Registro de suscripciones'),t('Estimate recurring costs from manually recorded monthly or annual amounts.','Estima costes recurrentes a partir de importes mensuales o anuales registrados manualmente.'));const sub=subscriptionTotals(state,day);grid(tile(t('Monthly estimate','Estimación mensual'),usd(sub.monthly),'subscription-monthly'),tile(t('Annual estimate','Estimación anual'),usd(sub.annual),'subscription-annual'));const update=()=>{const a=subscriptionTotals(state,day);$('subscription-monthly').textContent=usd(a.monthly);$('subscription-annual').textContent=usd(a.annual)};detailSlots(k.subscriptions,'sub',10,t('Subscription','Suscripción'),(d,id,i)=>d.append(amountField(k.subscriptions,id+'-amount',t('Amount','Importe')+' '+i,update),field(k.subscriptions,id+'-frequency',t('Frequency','Frecuencia')+' '+i,{options:[['monthly','Monthly','Mensual'],['annual','Annual','Anual']],kind:'frequency',fallback:'monthly',onChange:update}),field(k.subscriptions,id+'-renewal',t('Renewal date','Fecha de renovación')+' '+i,{type:'date',kind:'date'}),check(k.subscriptions,id+'-inactive',t('Inactive','Inactiva')+' '+i,update)))}
 if(panel==='reflect'){title(t('Monthly reflection','Reflexión mensual'),t('Reflect on the month and plan your next steps.','Reflexiona sobre el mes y planifica tus próximos pasos.'));grid(...[['wins','What went well?','¿Qué salió bien?'],['lessons','What did I learn?','¿Qué aprendí?'],['next','Next month’s focus','Enfoque del próximo mes'],['goals','My financial intentions','Mis intenciones financieras']].map(([id,en,es])=>field(k.reflect,id,t(en,es),{multiline:true})))}
}
renderPanel();
}
