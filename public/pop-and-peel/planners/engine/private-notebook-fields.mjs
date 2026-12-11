// Shared commercial field adapter. No browser storage, public demo migration, or proof in DOM.
import {plannerEngine as E} from './core.mjs';
import {write as wellnessWrite,mark as wellnessMark} from './wellness-review/wellness-model.mjs';
import {setField as creativeWrite,mark as creativeMark} from './creative-review/creative-model.mjs';
import {write as moneyWrite,mark as moneyMark} from './money-review/money-model.mjs';
import {fieldCommand,checkCommand,getTask} from './everyday-review/interior-model.mjs';
const coverPage='notes:review-cover-settings';
const enums=Object.freeze({font:['serif','sans','italic'],color:['#392a29','#6b3549','#334c40','#223f62','#fffaf3','#171717'],size:['small','medium','large'],position:['upper','center','lower']});
const defaults=edition=>({design:edition==='wellness'?8:edition==='creative'?11:edition==='money'?6:0,title:'My planner',name:'',year:'2027',phrase:'',font:'serif',color:'#392a29',size:'medium',position:'center'});
function validateCover(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||!Object.keys(p).every(k=>Object.hasOwn(defaults('everyday'),k)))throw TypeError('Invalid cover settings');
 for(const [k,v] of Object.entries(p)){
  if(k==='design'){if(!Number.isInteger(v)||v<0||v>11)throw TypeError('Invalid design')}
  else if(Object.hasOwn(enums,k)){if(!enums[k].includes(v))throw TypeError('Invalid cover style')}
  else if(typeof v!=='string'||v.length>(k==='year'?8:80))throw TypeError('Invalid cover text');
 }
 return p;
}
const fieldModel={wellness:{write:wellnessWrite,mark:wellnessMark},creative:{write:creativeWrite,mark:creativeMark},money:{write:moneyWrite,mark:moneyMark}};
export function createPrivateNotebookFields({edition,getState,apply,applyBatch}){
 if(!E.editions.includes(edition)||typeof getState!=='function'||typeof apply!=='function'||typeof applyBatch!=='function')throw TypeError('Invalid private notebook binding');
 const state=()=>{const s=getState();if(!s||s.edition!==edition||s.version!==E.VERSION)throw Error('Notebook unavailable');return s};
 const pageCheck=id=>E.validPage(id)&&id!==coverPage;
 function write(page,id,value,kind='text',month=null){
  if(!pageCheck(page))return false;
  try{
   const s=state();
   if(edition==='everyday'){if(kind!=='text')return false;return apply(fieldCommand(s,page,id,value))}
   // Reuse the existing edition-specific validator, but submit only its exact changed task.
   const next=fieldModel[edition].write(s,page,id,value,kind,month),task=next.pages[page].tasks.find(t=>t.id===id);
   return !!task&&apply({type:'task-upsert',page,task});
  }catch{return false}
 }
 function mark(page,id,checked){
  if(!pageCheck(page)||typeof checked!=='boolean')return false;
  try{const s=state();if(edition==='everyday')return apply(checkCommand(s,page,id,getTask(s,page,id).text,checked));const n=fieldModel[edition].mark(s,page,id,checked),task=n.pages[page].tasks.find(t=>t.id===id);return !!task&&apply({type:'task-upsert',page,task})}catch{return false}
 }
 function note(page,text){if(!pageCheck(page))return false;try{state();return apply({type:'text',page,text})}catch{return false}}
 function getCover(){const s=state(),raw=s.pages[coverPage]?.text;if(!raw)return defaults(edition);try{return {...defaults(edition),...validateCover(JSON.parse(raw))}}catch{throw Error('Invalid saved cover settings')}}
 function saveCover(patch){try{const value={...getCover(),...validateCover(patch)};return apply({type:'text',page:coverPage,text:JSON.stringify(value)})}catch{return false}}
 function commit(commands){try{state();if(!Array.isArray(commands)||commands.some(c=>!c||c.page===coverPage||!['preferences','text','task-upsert','task-remove'].includes(c.type)))return false;return applyBatch(commands)}catch{return false}}
 return Object.freeze({write,mark,note,getCover,saveCover,commit,preferences:patch=>{try{state();return apply({type:'preferences',patch})}catch{return false}},getState:()=>state()});
}
