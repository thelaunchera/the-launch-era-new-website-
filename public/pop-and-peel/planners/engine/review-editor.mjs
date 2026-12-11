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
export function mountReviewEditor({edition,getState,getPage,apply,translate,host=null}){
 if(!E.editions.includes(edition)||getState().edition!==edition)throw TypeError('Invalid review edition');
 if(host)mountGraphicsControls(host);
 const page=()=>{const root=document.documentElement;const id=root.dataset.nbSurface==='cover'?'notes:review-cover':root.dataset.nbView==='extras'&&edition==='everyday'?(document.getElementById('interiorBody')?.dataset.graphicsPage||getPage()):getPage();if(!E.validPage(id))throw Error('Invalid review page');return id};
 const checkedApply=cmd=>getState().edition===edition&&cmd.page===page()&&apply(cmd);
 const stickers=mountStickerDrawer({getState,getPage:page,apply:checkedApply,translate});
 const drawing=mountDrawing({getPage:page,translate,edition});
 const render=()=>{stickers.render();drawing.render()};document.addEventListener('pp:review-graphics-context',render);return Object.freeze({render,reset(){stickers.reset();drawing.reset()}});
}
