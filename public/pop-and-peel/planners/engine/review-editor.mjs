// Single review editor for all four editions. No commercial authorization or upload.
import {plannerEngine as E} from './core.mjs';
import {mountStickerDrawer} from './everyday-review/sticker-drawer.mjs';
import {mountDrawing} from './everyday-review/drawing-tools.mjs';
const markup="<section class=\"sticker-section\"><h3 id=\"stickerTitle\">Sticker Drawer</h3><p id=\"stickerHint\"></p><div id=\"stickerCategories\" class=\"sticker-categories\"></div><div id=\"stickerChoices\" class=\"sticker-choices\"></div><div id=\"stickerBoard\" class=\"sticker-board\" role=\"group\"></div><p id=\"stickerStatus\" role=\"status\"></p><div id=\"stickerTools\" class=\"sticker-tools\"></div></section><section class=\"ink-section\"><h3 id=\"inkTitle\">Writing &amp; drawing</h3><p id=\"inkHint\"></p><div id=\"inkTools\" class=\"ink-controls\"></div><div id=\"inkPalette\" class=\"ink-controls\" aria-label=\"Ink colors\"></div><div id=\"inkWidths\" class=\"ink-controls\" aria-label=\"Stroke widths\"></div><div class=\"ink-controls\"><button id=\"inkUndo\" type=\"button\"></button><button id=\"inkRedo\" type=\"button\"></button><button id=\"inkClear\" type=\"button\"></button></div><svg id=\"inkBoard\" class=\"ink-board\" viewBox=\"0 0 1000 500\" role=\"img\" xmlns=\"http://www.w3.org/2000/svg\"></svg><div class=\"ink-photo\"><label for=\"inkPhoto\" id=\"inkPhotoLabel\"></label><input id=\"inkPhoto\" type=\"file\" accept=\"image/png,image/jpeg\"><button id=\"inkRemovePhoto\" type=\"button\"></button></div><p id=\"inkStatus\" role=\"status\"></p></section>";
// Private editor reuses only sticker controls. Ink/photos remain review-only until authorized storage exists.
export function mountGraphicsControls(host,{includeDrawing=true}={}){
 if(!host||host.childElementCount||document.getElementById('stickerBoard')||document.getElementById('inkBoard'))throw Error('Editor already mounted');
 const template=document.createElement('template');template.innerHTML=markup;
 if(!includeDrawing)template.content.querySelector('.ink-section')?.remove();
 host.append(template.content.cloneNode(true));
}
export function mountReviewEditor({edition,getState,getPage,apply,translate,host=null,getCalendar=null,getDate=null}){
 if(!E.editions.includes(edition)||getState().edition!==edition)throw TypeError('Invalid review edition');
 if(host)mountGraphicsControls(host);
 // Stable logical sheet identity: never infer placement from a reused DOM board.
 // Preserve existing page IDs for the original/default layout; no silent migration or duplication.
 const page=()=>{
  const root=document.documentElement;
  let id=getPage();
  if(root.dataset.nbSurface==='cover')id='notes:review-cover';
  else if(edition==='everyday'&&root.dataset.nbView==='extras')id=document.getElementById('interiorBody')?.dataset.graphicsPage||id;
  else if(edition==='everyday'&&/^(year|month|week):/.test(id)&&document.querySelector('.paper')?.dataset.nbSheet==='writing')id=E.pageId('notes','review-writing-'+id.replace(':','-'));
  else if(edition!=='everyday'&&getCalendar&&getDate){
   const mode=getCalendar(),date=getDate();
   // These editions show a section plus its calendar on one sheet.
   // Changing the calendar layout creates a distinct decoration layer, not a new text/field record.
   if(mode!=='month'){
    const period=mode==='year'?'2027':mode==='week'?E.monday(date):date;
    if(!['year','week','day'].includes(mode))throw Error('Invalid calendar view');
    id=E.pageId('notes','review-'+mode+'-'+id.replace(':','-')+'-'+period);
   }
  }
  if(!E.validPage(id))throw Error('Invalid review page');return id;
 };
 const checkedApply=cmd=>getState().edition===edition&&cmd.page===page()&&apply(cmd);
 const stickers=mountStickerDrawer({getState,getPage:page,apply:checkedApply,translate});
 const drawing=mountDrawing({getPage:page,translate,edition});
 const render=()=>{stickers.render();drawing.render()};document.addEventListener('pp:review-graphics-context',render);return Object.freeze({render,reset(){stickers.reset();drawing.reset()}});
}
