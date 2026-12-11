import {plannerEngine as E} from '../core.mjs';
export const moods=Object.freeze([['bright','Bright','Radiante'],['calm','Calm','En calma'],['mixed','Mixed','Cambiante'],['low','Low','Bajo ánimo'],['tense','Tense','Tensión']].map(Object.freeze));
export const panels=Object.freeze([['overview','Daily check-in','Registro diario'],['sleep','Sleep','Sueño'],['water','Hydration','Hidratación'],['food','Meals','Alimentación'],['movement','Movement','Movimiento'],['care','Self-care','Autocuidado'],['mind','Mind & emotions','Mente y emociones'],['affirm','Affirmations','Afirmaciones']].map(Object.freeze));
export const fields=Object.freeze({
 mood:v=>moods.some(m=>m[0]===v)||v==='',
 sleep:v=>v===''||/^(?:[0-9]|1[0-9]|2[0-4])(?:\.[05])?$/.test(v)&&Number(v)<=24,
 water:v=>/^(?:[0-9]|1[0-9]|20)$/.test(v),
 goal:v=>/^(?:[1-9]|1[0-9]|20)$/.test(v),
 text:v=>typeof v==='string'&&v.length<=500
});
export function dayPage(day){return E.pageId('day',day)}
export function read(state,page,id,fallback=''){return state.pages[page]?.tasks.find(t=>t.id===id)?.text??fallback}
export function done(state,page,id){return state.pages[page]?.tasks.find(t=>t.id===id)?.done===true}
export function write(state,page,id,value,kind='text'){
 if(!fields[kind]?.(value))throw TypeError('Invalid wellness field');
 return E.apply(state,{type:'task-upsert',page,task:{id,text:value,done:done(state,page,id)}});
}
export function mark(state,page,id,value){return E.apply(state,{type:'task-upsert',page,task:{id,text:read(state,page,id),done:!!value}})}
export function hydration(state,day){const page=dayPage(day),n=read(state,page,'water','0'),g=read(state,page,'water-goal','8');return {count:fields.water(n)?Number(n):0,goal:fields.goal(g)?Number(g):8}}
export function weekDays(day){dayPage(day);const start=E.parseDay(E.monday(day));return Array.from({length:7},(_,i)=>new Date(start.getTime()+86400000*i).toISOString().slice(0,10)).filter(x=>x.startsWith('2027-'))}
export function restore(raw){try{if(raw?.edition!=='wellness'||raw?.version!==E.VERSION)return E.createState('wellness');const next=E.apply(raw,{type:'preferences',patch:{}});return {...next,revision:raw.revision}}catch{return E.createState('wellness')}}
