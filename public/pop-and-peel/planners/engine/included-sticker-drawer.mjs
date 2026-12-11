// Authorized editor integration only. Public review routes keep their demo samples.
// The caller supplies the existing verified purchase context; never read tokens from URL/storage.
import {createIncludedStickerClient} from './owned-sticker-client.mjs';
import {mountStickerDrawer} from './everyday-review/sticker-drawer.mjs';

export function mountIncludedStickerDrawer({edition,plannerToken,getState,getPage,apply,translate,fetcher=fetch,urlAPI=URL}){
 if(getState().edition!==edition||getState().version!=='2027.1')throw TypeError('Wrong planner context');
 const client=createIncludedStickerClient({edition,plannerToken,fetcher,urlAPI});
 plannerToken=null;
 let status='loading',closed=false,records=[],byId=new Map();
 const collection={get:id=>byId.get(id),items:()=>records,status:()=>status};
 const guardedApply=cmd=>!closed&&status==='ready'&&getState().edition===edition&&getState().version==='2027.1'&&cmd.page===getPage()&&(!cmd.element||byId.has(cmd.element.assetId))&&apply(cmd);
 const drawer=mountStickerDrawer({getState,getPage,apply:guardedApply,translate,collection});
 drawer.render();
 const ready=(async()=>{
  try{
   const {items}=await client.list();
   // At most four in-flight requests. Only show the complete authorized collection.
   const pending=new Array(items.length);
   let index=0;
   await Promise.all(Array.from({length:4},async()=>{while(!closed){const i=index++;if(i>=items.length)return;const item=items[i],url=await client.image(item.id);if(closed)return;pending[i]=Object.freeze({id:item.id,en:item.title,es:item.title,category:'included',url})}}));
   if(closed)return false;
   records=pending;byId=new Map(records.map(s=>[s.id,s]));status='ready';drawer.render();return true;
  }catch{
   if(!closed){client.close();records=[];byId.clear();status='unavailable';drawer.render()}
   return false;
  }
 })();
 function close(){if(closed)return;closed=true;client.close();records=[];byId.clear();status='unavailable';drawer.reset()}
 return Object.freeze({ready,render(){if(!closed)drawer.render()},reset(){if(!closed)drawer.reset()},close});
}
