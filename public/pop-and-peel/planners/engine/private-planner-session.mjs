// Private editor state binding. The caller must supply a verified purchase context.
import {plannerEngine as E} from './core.mjs';
import {createPlannerAutosave} from './planner-autosave.mjs';
const counts={everyday:30,wellness:35,creative:30,money:32};
const copy=v=>JSON.parse(JSON.stringify(v));
const own=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function authorizedAsset(edition,id){
 return typeof id==='string'&&(/^personal-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)||/^planner-2027-(everyday|wellness|creative|money)-[0-9]{2}$/.test(id)&&id.startsWith('planner-2027-'+edition+'-')&&Number(id.slice(-2))>=1&&Number(id.slice(-2))<=counts[edition]+50);
}
function validateAndRestore(edition,payload){
 let state=E.createState(edition);
 if(payload===null)return state;
 if(!own(payload,['preferences','pages'])||!own(payload.preferences,['theme','cover','language','weekStart'])||!payload.pages||typeof payload.pages!=='object'||Array.isArray(payload.pages)||Object.keys(payload.pages).length>600)throw TypeError('Invalid saved planner');
 state=E.apply(state,{type:'preferences',patch:payload.preferences});
 for(const [page,p] of Object.entries(payload.pages)){
  if(!E.validPage(page)||!own(p,['text','tasks','elements'])||!Array.isArray(p.tasks)||p.tasks.length>100||!Array.isArray(p.elements)||p.elements.length>100)throw TypeError('Invalid saved page');
  state=E.apply(state,{type:'text',page,text:p.text});
  const taskIds=new Set(),elementIds=new Set();
  for(const task of p.tasks){
   if(!own(task,['id','text','done'])||taskIds.has(task.id))throw TypeError('Invalid saved task');
   taskIds.add(task.id);state=E.apply(state,{type:'task-upsert',page,task});
  }
  for(const element of p.elements){
   if(!own(element,['id','kind','assetId','x','y','scale','rotation'])||element.kind!=='sticker'||!authorizedAsset(edition,element.assetId)||elementIds.has(element.id))throw TypeError('Invalid saved sticker');
   elementIds.add(element.id);state=E.apply(state,{type:'element-upsert',page,element});
  }
 }
 return {...state,revision:0};
}
export function createPrivatePlannerSession({edition,plannerToken,fetcher=fetch,delay=600,onStatus=()=>{},onChange=()=>{}}){
 let state=null,closed=false,loading=false,failed=false;
 const notify=()=>{try{onChange(state?copy(state):null)}catch{}};
 const cloud=createPlannerAutosave({edition,plannerToken,fetcher,delay,onStatus});
 plannerToken=null;
 async function open({discard=false}={}){
  if(closed||loading)throw Error('Session unavailable');
  loading=true;
  try{
   const loaded=await cloud.load({discard});
   const restored=validateAndRestore(edition,loaded.payload);
   if(closed)throw Error('Session closed');
   state=restored;failed=false;notify();return copy(state);
  }catch(e){failed=true;throw e}finally{loading=false}
 }
 function applyBatch(commands){
  if(closed||loading||failed||!state||!Array.isArray(commands)||commands.length<1||commands.length>100)return false;
  try{
   let next=state;
   for(const command of commands){
    if(!command||!['preferences','text','task-upsert','task-remove','element-upsert','element-remove','element-layer'].includes(command.type))return false;
    if(command.type==='element-upsert'&&(command.element?.kind!=='sticker'||!authorizedAsset(edition,command.element.assetId)))return false;
    next=E.apply(next,command);
   }
   // One immutable snapshot: a rejected command never leaves a partial update.
   cloud.schedule({preferences:next.preferences,pages:next.pages});
   state=next;notify();return true;
  }catch{return false}
 }
 const apply=command=>applyBatch([command]);
 return Object.freeze({open,apply,applyBatch,getState:()=>state?copy(state):null,flush:()=>cloud.flush(),getStatus:()=>({...cloud.getStatus(),sessionError:failed}),getUnsaved:()=>cloud.getUnsaved(),close(){if(closed)return;closed=true;state=null;cloud.close();notify()}});
}
