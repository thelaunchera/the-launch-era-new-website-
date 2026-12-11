// Authorized buyer-only integration. Never mounted by public review entry points.
import {createPrivatePlannerSession} from './private-planner-session.mjs';
import {mountIncludedStickerDrawer} from './included-sticker-drawer.mjs';
import {mountGraphicsControls} from './review-editor.mjs';
import {plannerEngine as E} from './core.mjs';
import {createPrivateNotebookFields} from './private-notebook-fields.mjs';
export function mountPrivatePlannerEditor({host,edition,plannerToken,getPage,translate,getSurface=null,fetcher=fetch,delay=600,onStatus=()=>{},onChange=()=>{}}){
 if(!host||host.childElementCount||document.getElementById('stickerBoard')||document.getElementById('inkBoard')||typeof getPage!=='function'||typeof translate!=='function'||getSurface!==null&&typeof getSurface!=='function')throw TypeError('Invalid private editor host');
 let drawer=null,closed=false,controls=false,initialized=false,placement=null;
 const session=createPrivatePlannerSession({edition,plannerToken,fetcher,delay,onStatus,onChange});
 const page=()=>{const id=getPage();if(!E.validPage(id))throw TypeError('Invalid planner page');return id};
 const apply=cmd=>!closed&&initialized&&session.apply(cmd);
 const fields=createPrivateNotebookFields({edition,getState:()=>!closed&&initialized?session.getState():null,apply,applyBatch:commands=>!closed&&initialized&&session.applyBatch(commands)});
 const cleanup=()=>{drawer?.close();drawer=null;placement?.close();placement=null;if(controls){host.replaceChildren();controls=false}session.close();plannerToken=null};
 const ready=(async()=>{
  try{
   await session.open();if(closed)return false;
   page();mountGraphicsControls(host,{includeDrawing:false});controls=true;
   if(getSurface)placement=mountPrivateStickerPicker({host,getSurface,translate,onOpen:()=>drawer?.render()});
   drawer=mountIncludedStickerDrawer({edition,plannerToken,getState:session.getState,getPage:page,apply,translate,fetcher});
   plannerToken=null;
   if(!await drawer.ready||closed)throw Error('Private collection unavailable');
   initialized=true;drawer.render();return true;
  }catch{closed=true;initialized=false;cleanup();return false}
 })();
 return Object.freeze({ready,apply,fields,getState:session.getState,getStatus:session.getStatus,getUnsaved:session.getUnsaved,flush:session.flush,
  render(){if(!closed&&initialized){placement?.sync();drawer.render()}},
  async reload({discard=false}={}){
   if(closed||!initialized)throw Error('Private editor unavailable');
   await session.open({discard});placement?.sync();drawer.render();return session.getState();
  },
  close(){if(closed)return;closed=true;initialized=false;cleanup()}
 });
}

// A single authorized drawer follows the active sheet. The host is independent of
// the surface, so hiding the picker never hides the placed stickers.
function mountPrivateStickerPicker({host,getSurface,translate,onOpen}){
 const board=host.querySelector('#stickerBoard'),panel=host.querySelector('.sticker-section');
 if(!board||!panel)throw Error('Sticker controls unavailable');
 const create=(id,label,action)=>{const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;b.onclick=action;return b};
 let surface=null,ownedClass=false,opened=false,closed=false;
 const open=create('privateStickerOpen',translate('Stickers','Stickers'),()=>setOpen(!opened));
 const dismiss=create('privateStickerClose',translate('Close stickers','Cerrar stickers'),()=>setOpen(false));
 panel.id='privateStickerPicker';panel.classList.add('private-sticker-picker');panel.setAttribute('role','region');panel.setAttribute('aria-label',translate('Sticker picker','Selector de stickers'));
 open.setAttribute('aria-controls',panel.id);panel.prepend(dismiss);host.prepend(open);board.classList.add('private-sticker-overlay');
 function setOpen(value){if(closed)return;opened=value;panel.hidden=!value;open.setAttribute('aria-expanded',String(value));if(value)onOpen();else if(panel.contains(document.activeElement))open.focus({preventScroll:true})}
 function detach(){if(surface&&ownedClass)surface.classList.remove('private-sticker-surface');surface=null;ownedClass=false}
 function sync(){
  if(closed)return;
  const next=getSurface();
  if(!(next instanceof HTMLElement)||!next.isConnected||next===host||host.contains(next)||next.contains(host)||next.contains(panel)||board.contains(next))throw TypeError('Invalid notebook surface');
  if(next===surface)return;
  setOpen(false);detach();surface=next;ownedClass=!surface.classList.contains('private-sticker-surface');surface.classList.add('private-sticker-surface');surface.append(board);
 }
 const escape=e=>{if(e.key==='Escape'&&opened)setOpen(false)};
 function close(){if(closed)return;closed=true;document.removeEventListener('keydown',escape);board.remove();detach();open.remove();panel.remove()}
 try{sync();setOpen(false);document.addEventListener('keydown',escape);return {sync,close}}catch(e){close();throw e}
}
