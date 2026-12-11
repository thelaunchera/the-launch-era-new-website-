import {plannerEngine as E} from '../core.mjs';
export const sections=Object.freeze([['content','Content calendar','Calendario de contenido'],['projects','Projects','Proyectos'],['campaigns','Campaigns','Campañas'],['ideas','Idea bank','Banco de ideas'],['moodboard','Moodboard','Moodboard'],['brand','Brand inspiration','Inspiración de marca'],['palette','Color palette','Paleta de colores'],['review','Creative review','Revisión creativa']].map(Object.freeze));
export const statuses=Object.freeze([['idea','Idea','Idea'],['planned','Planned','Planificado'],['working','In progress','En proceso'],['ready','Ready','Listo'],['published','Published','Publicado']].map(Object.freeze));
export const channels=Object.freeze([['instagram','Instagram','Instagram'],['tiktok','TikTok','TikTok'],['youtube','YouTube','YouTube'],['pinterest','Pinterest','Pinterest'],['email','Email','Correo'],['other','Other','Otro']].map(Object.freeze));
export const defaultColors=Object.freeze(['#e4d9f1','#b5c4df','#f3eee6','#d6adbc','#51476b','#272532']);
export function keys(day){const daily=E.pageId('day',day),notes=id=>E.pageId('notes','creative-'+id);return {daily,projects:notes('projects'),campaigns:notes('campaigns'),ideas:notes('ideas'),moodboard:notes('moodboard'),brand:notes('brand'),palette:notes('palette'),review:notes('review-'+day.slice(0,7))}}
export const read=(state,page,id,fallback='')=>state.pages[page]?.tasks.find(t=>t.id===id)?.text??fallback;
export const done=(state,page,id)=>state.pages[page]?.tasks.find(t=>t.id===id)?.done===true;
export const notes=(state,page)=>state.pages[page]?.text||'';
export function setField(state,page,id,value,kind='text'){
 const valid=typeof value==='string'&&value.length<=500&&(kind==='text'||kind==='status'&&statuses.some(x=>x[0]===value)||kind==='channel'&&channels.some(x=>x[0]===value)||kind==='date'&&(value===''||E.validPage('day:'+value))||kind==='color'&&/^#[0-9a-fA-F]{6}$/.test(value));
 if(!valid)throw TypeError('Invalid creative field');
 return E.apply(state,{type:'task-upsert',page,task:{id,text:value,done:done(state,page,id)}});
}
export function mark(state,page,id,value){return E.apply(state,{type:'task-upsert',page,task:{id,text:read(state,page,id),done:!!value}})}
export function projectProgress(state,day){const k=keys(day).projects,ids=Array.from({length:8},(_,i)=>'project-'+(i+1)).filter(id=>read(state,k,id+'-title').trim());return {total:ids.length,complete:ids.filter(id=>done(state,k,id+'-complete')).length}}
export function monthEntries(state,day){const month=day.slice(0,7);E.pageId('month',month);return Object.keys(state.pages).filter(k=>k.startsWith('day:'+month+'-')&&E.validPage(k)&&read(state,k,'content-title').trim()).sort().map(k=>({date:k.slice(4),title:read(state,k,'content-title'),status:read(state,k,'content-status','idea')}))}
export function restore(raw){try{if(raw?.edition!=='creative'||raw?.version!==E.VERSION)return E.createState('creative');const next=E.apply(raw,{type:'preferences',patch:{}});return {...next,revision:raw.revision}}catch{return E.createState('creative')}}
