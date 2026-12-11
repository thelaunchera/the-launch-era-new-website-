// Authorized buyer-only integration. Never mounted by public review entry points.
import {createPrivatePlannerSession} from './private-planner-session.mjs';
import {mountIncludedStickerDrawer} from './included-sticker-drawer.mjs';
import {mountGraphicsControls} from './review-editor.mjs';
import {plannerEngine as E} from './core.mjs';
export function mountPrivatePlannerEditor({host,edition,plannerToken,getPage,translate,fetcher=fetch,delay=600,onStatus=()=>{},onChange=()=>{}}){
 if(!host||host.childElementCount||document.getElementById('stickerBoard')||document.getElementById('inkBoard')||typeof getPage!=='function'||typeof translate!=='function')throw TypeError('Invalid private editor host');
 let drawer=null,closed=false,controls=false,initialized=false;
 const session=createPrivatePlannerSession({edition,plannerToken,fetcher,delay,onStatus,onChange});
 const page=()=>{const id=getPage();if(!E.validPage(id))throw TypeError('Invalid planner page');return id};
 const apply=cmd=>!closed&&initialized&&session.apply(cmd);
 const cleanup=()=>{drawer?.close();drawer=null;if(controls){host.replaceChildren();controls=false}session.close();plannerToken=null};
 const ready=(async()=>{
  try{
   await session.open();if(closed)return false;
   page();mountGraphicsControls(host,{includeDrawing:false});controls=true;
   drawer=mountIncludedStickerDrawer({edition,plannerToken,getState:session.getState,getPage:page,apply,translate,fetcher});
   plannerToken=null;
   if(!await drawer.ready||closed)throw Error('Private collection unavailable');
   initialized=true;drawer.render();return true;
  }catch{closed=true;initialized=false;cleanup();return false}
 })();
 return Object.freeze({ready,apply,getState:session.getState,getStatus:session.getStatus,getUnsaved:session.getUnsaved,flush:session.flush,
  render(){if(!closed&&initialized)drawer.render()},
  async reload({discard=false}={}){
   if(closed||!initialized)throw Error('Private editor unavailable');
   await session.open({discard});drawer.render();return session.getState();
  },
  close(){if(closed)return;closed=true;initialized=false;cleanup()}
 });
}
