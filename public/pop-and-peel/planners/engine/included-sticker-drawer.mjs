// Authorized editor integration only. Public review routes keep their demo samples.
// The caller supplies the existing verified purchase context; never read tokens from URL/storage.
import {createIncludedStickerClient} from './owned-sticker-client.mjs';
import {createPersonalStickerClient} from './personal-sticker-client.mjs';
import {mountStickerDrawer} from './everyday-review/sticker-drawer.mjs';

export function mountIncludedStickerDrawer({edition,plannerToken,getState,getPage,getPassivePage,apply,translate,fetcher=fetch,urlAPI=URL}){
 if(getState().edition!==edition||getState().version!=='2027.1')throw TypeError('Wrong planner context');
 const client=createIncludedStickerClient({edition,plannerToken,fetcher,urlAPI});
 const personal=createPersonalStickerClient({edition,plannerToken,fetcher,urlAPI});
 plannerToken=null;
 let status='loading',closed=false,records=[],personalRecords=[],byId=new Map(),personalStatus='loading';
 const reindex=()=>{byId=new Map([...records,...personalRecords].map(s=>[s.id,s]))};
 async function refreshPersonal(){
  try{const items=await personal.list();if(closed)return;if(items===null){personalStatus='unavailable';return}const old=new Map(personalRecords.map(s=>[s.id,s]));const next=[];try{for(const item of items){if(closed)return;next.push(old.get(item.id)||Object.freeze({id:item.id,en:item.title,es:item.title,category:'personal',url:await personal.image(item.id)}))}}catch(e){for(const s of next)if(!old.has(s.id))personal.release(s.url);throw e}if(closed)return;for(const s of personalRecords)if(!next.some(n=>n.id===s.id))personal.release(s.url);personalRecords=next;reindex();personalStatus='ready'}catch{personalStatus='unavailable'}finally{if(!closed)drawer.render()}
 }
 const collection={get:id=>byId.get(id),items:()=>[...records,...personalRecords],status:()=>status,personalStatus:()=>personalStatus,async upload(file){if(closed||personalStatus!=='ready')throw Error('Unavailable');await personal.upload(file);await refreshPersonal();if(personalStatus!=='ready')throw Error('Refresh unavailable')}};
 const guardedApply=cmd=>!closed&&status==='ready'&&getState().edition===edition&&getState().version==='2027.1'&&cmd.page===getPage()&&(!cmd.element||byId.has(cmd.element.assetId))&&apply(cmd);
 const drawer=mountStickerDrawer({getState,getPage,getPassivePage,apply:guardedApply,translate,collection});
 drawer.render();
 const ready=(async()=>{
  try{
   const {items}=await client.list();
   // At most four in-flight requests. Only show the complete authorized collection.
   const pending=new Array(items.length);
   let index=0;
   await Promise.all(Array.from({length:4},async()=>{while(!closed){const i=index++;if(i>=items.length)return;const item=items[i],url=await client.image(item.id);if(closed)return;pending[i]=Object.freeze({id:item.id,en:item.title,es:item.title,category:'included',url})}}));
   if(closed)return false;
   records=pending;reindex();status='ready';drawer.render();void refreshPersonal();return true;
  }catch{
   if(!closed){client.close();records=[];byId.clear();status='unavailable';drawer.render()}
   return false;
  }
 })();
 function close(){if(closed)return;closed=true;client.close();personal.close();records=[];personalRecords=[];byId.clear();status='unavailable';personalStatus='unavailable';drawer.reset()}
 return Object.freeze({ready,render(){if(!closed)drawer.render()},reset(){if(!closed)drawer.reset()},close});
}
