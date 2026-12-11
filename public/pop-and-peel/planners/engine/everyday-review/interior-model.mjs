import {plannerEngine as E} from '../core.mjs';
export const sections=Object.freeze([
 ['routines','Routines','Rutinas'],['habits','Habit tracker','Hábitos'],['priorities','Top priorities','Prioridades'],
 ['vision','Vision board','Tablero de visión'],['brain','Brain dump','Ideas y pendientes'],['gratitude','Gratitude','Gratitud'],['reflection','Reflections','Reflexiones']
].map(Object.freeze));
export const routineSlots=Object.freeze(['am-1','am-2','am-3','am-4','am-5','pm-1','pm-2','pm-3','pm-4','pm-5']);
export const habitSlots=Object.freeze(Array.from({length:8},(_,i)=>'habit-'+(i+1)));
export function weekDays(day){E.pageId('day',day);const d=E.parseDay(E.monday(day));return Array.from({length:7},(_,i)=>{const v=new Date(d.getTime()+i*86400000).toISOString().slice(0,10);return {date:v,index:i,enabled:v.startsWith('2027-')}})}
export function interiorKeys(day){
 E.pageId('day',day);const week=E.monday(day),month=day.slice(0,7),notes=v=>E.pageId('notes','everyday-'+v);
 return {routineTemplate:notes('routine-template'),habitTemplate:notes('habit-template'),routines:notes('routines-'+week),habits:notes('habits-'+week),priorities:E.pageId('day',day),vision:notes('vision'),brain:notes('brain'),gratitude:notes('gratitude-'+month),reflection:notes('reflection-'+month)};
}
export const getPage=(state,id)=>state.pages[id]||{text:'',tasks:[],elements:[]};
export const getTask=(state,page,id)=>getPage(state,page).tasks.find(t=>t.id===id)||{id,text:'',done:false};
export function fieldCommand(state,page,id,text){const prior=getTask(state,page,id);return {type:'task-upsert',page,task:{id,text,done:prior.done}}}
export function checkCommand(state,page,id,text,done){return {type:'task-upsert',page,task:{id,text,done:!!done}}}
export function habitProgress(state,day){
 const k=interiorKeys(day),days=weekDays(day).filter(d=>d.enabled),active=habitSlots.filter(id=>getTask(state,k.habitTemplate,id).text.trim());
 const completed=active.reduce((n,id)=>n+days.filter(d=>getTask(state,k.habits,id+'-'+d.index).done).length,0);
 return {completed,total:active.length*days.length};
}
