// Pop & Peel Planner Engine 2027 — pure, non-authoritative client model.
// No customer data, paid templates, credentials, network calls or storage.
// Server must independently authorize every asset and validate all commands.
function makePlannerEngine(){
 const editions=Object.freeze(["everyday","wellness","creative","money"]);
 const themes=Object.freeze(["light","dark"]);
 const covers=Object.freeze(["linen","stripe","gingham","dot","ribbon","classic"]);
 const YEAR=2027,VERSION="2027.1",SCHEMA=1,DAY=86400000;
 const fail=(msg)=>{throw new TypeError(msg)};
 const check=(ok,msg)=>{if(!ok)fail(msg)};
 const safeId=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(v)&&!["__proto__","constructor","prototype"].includes(v);
 const boundedText=(v,n)=>typeof v==="string"&&v.length<=n;
 const date=(y,m,d)=>new Date(Date.UTC(y,m-1,d));
 const iso=d=>d.toISOString().slice(0,10);
 function parseDay(value){
  check(typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value),"Invalid date");
  const d=new Date(value+"T00:00:00Z");
  check(Number.isFinite(d.getTime())&&iso(d)===value,"Invalid date");
  return d;
 }
 function monday(value){
  const d=parseDay(value);return iso(new Date(d.getTime()-((d.getUTCDay()+6)%7)*DAY));
 }
 function pageId(kind,value){
  if(kind==="year"){check(value===YEAR,"Invalid year");return "year:2027"}
  if(kind==="month"){check(typeof value==="string"&&/^2027-(0[1-9]|1[0-2])$/.test(value),"Invalid month");return "month:"+value}
  if(kind==="day"){const d=parseDay(value);check(d.getUTCFullYear()===YEAR,"Invalid year");return "day:"+value}
  if(kind==="week"){const d=parseDay(value);check(d.getUTCFullYear()===YEAR,"Invalid year");return "week:"+monday(value)}
  if(kind==="notes"){check(safeId(value),"Invalid notes id");return "notes:"+value}
  fail("Unsupported page");
 }
 function validPage(id){
  if(typeof id!=="string")return false;
  if(id==="year:2027")return true;
  const [kind,v,...rest]=id.split(":");if(rest.length)return false;
  try{
   if(kind==="week"){
    const start=parseDay(v);
    return monday(v)===v&&start.getTime()<=date(YEAR,12,31).getTime()&&start.getTime()+6*DAY>=date(YEAR,1,1).getTime();
   }
   return pageId(kind,v)===id;
  }catch{return false}
 }
 function monthGrid(month,weekStart=1){
  check(Number.isInteger(month)&&month>=1&&month<=12,"Invalid month");
  check(weekStart===0||weekStart===1,"Invalid week start");
  const first=date(YEAR,month,1),offset=(first.getUTCDay()-weekStart+7)%7;
  const start=first.getTime()-offset*DAY;
  return Array.from({length:42},(_,i)=>{const d=new Date(start+i*DAY);return {date:iso(d),day:d.getUTCDate(),inMonth:d.getUTCMonth()+1===month,inYear:d.getUTCFullYear()===YEAR}});
 }
 function createState(edition){
  check(editions.includes(edition),"Unsupported edition");
  return {schema:SCHEMA,edition,version:VERSION,revision:0,preferences:{theme:"light",cover:"linen",language:"en",weekStart:1},pages:{}};
 }
 function validateEnvelope(state){
  check(state&&state.schema===SCHEMA&&state.version===VERSION&&editions.includes(state.edition)&&Number.isSafeInteger(state.revision)&&state.revision>=0&&state.revision<Number.MAX_SAFE_INTEGER,"Invalid state");
  check(state.preferences&&themes.includes(state.preferences.theme)&&covers.includes(state.preferences.cover)&&["en","es"].includes(state.preferences.language)&&[0,1].includes(state.preferences.weekStart),"Invalid preferences");
  check(state.pages&&typeof state.pages==="object"&&!Array.isArray(state.pages)&&Object.keys(state.pages).length<=600,"Invalid pages");
 }
 const emptyPage=()=>({text:"",tasks:[],elements:[]});
 const finiteRange=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 function element(raw){
  check(raw&&safeId(raw.id)&&["text","sticker","photo"].includes(raw.kind),"Invalid element");
  const {id,kind,x,y,scale,rotation}=raw;
  check(finiteRange(x,0,1)&&finiteRange(y,0,1)&&finiteRange(scale,.1,4)&&finiteRange(rotation,-180,180),"Invalid transform");
  if(kind==="text"){check(boundedText(raw.text,2000),"Invalid text");return {id,kind,x,y,scale,rotation,text:raw.text}}
  check(safeId(raw.assetId),"Invalid asset reference");
  return {id,kind,x,y,scale,rotation,assetId:raw.assetId};
 }
 function apply(state,command){
  validateEnvelope(state);
  check(command&&typeof command==="object","Invalid command");
  let next={...state,revision:state.revision+1};
  if(command.type==="preferences"){
   const patch=command.patch;
   check(patch&&typeof patch==="object"&&!Array.isArray(patch)&&Object.keys(patch).every(k=>["theme","cover","language","weekStart"].includes(k)),"Invalid preference patch");
   next.preferences={...state.preferences,...patch};validateEnvelope(next);return next;
  }
  const id=command.page;
  check(validPage(id),"Invalid page");
  const old=Object.hasOwn(state.pages,id)?state.pages[id]:emptyPage();
  check(old&&boundedText(old.text,20000)&&Array.isArray(old.tasks)&&old.tasks.length<=100&&Array.isArray(old.elements)&&old.elements.length<=100,"Invalid page state");
  const p={...old};
  switch(command.type){
   case "text": check(boundedText(command.text,20000),"Invalid text");p.text=command.text;break;
   case "task-upsert":{
    const t=command.task;
    check(t&&safeId(t.id)&&boundedText(t.text,500)&&typeof t.done==="boolean","Invalid task");
    const tasks=old.tasks.filter(x=>x.id!==t.id);
    check(tasks.length<100,"Too many tasks");
    p.tasks=old.tasks.some(x=>x.id===t.id)?old.tasks.map(x=>x.id===t.id?{id:t.id,text:t.text,done:t.done}:x):[...tasks,{id:t.id,text:t.text,done:t.done}];break;
   }
   case "task-remove": check(safeId(command.id),"Invalid task id");p.tasks=old.tasks.filter(x=>x.id!==command.id);break;
   case "element-upsert":{
    const e=element(command.element),exists=old.elements.some(x=>x.id===e.id);
    check(exists||old.elements.length<100,"Too many elements");
    p.elements=exists?old.elements.map(x=>x.id===e.id?e:x):[...old.elements,e];break;
   }
   case "element-remove":check(safeId(command.id),"Invalid element id");p.elements=old.elements.filter(x=>x.id!==command.id);break;
   case "element-layer":{
    check(safeId(command.id)&&Number.isInteger(command.index)&&command.index>=0&&command.index<old.elements.length,"Invalid layer");
    const e=old.elements.find(x=>x.id===command.id);check(e,"Unknown element");
    p.elements=old.elements.filter(x=>x.id!==command.id);p.elements.splice(command.index,0,e);break;
   }
   default:fail("Unknown command");
  }
  next.pages={...state.pages,[id]:p};validateEnvelope(next);return next;
 }
 return Object.freeze({editions,themes,covers,YEAR,VERSION,SCHEMA,parseDay,monday,pageId,validPage,monthGrid,createState,apply});
}
export const plannerEngine = makePlannerEngine();
