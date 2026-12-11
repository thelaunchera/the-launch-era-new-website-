import {collectionFor} from '../edition-sticker-collections.mjs';
// Original review-only typographic stickers. No commercial R2 asset URLs or customer data.
export const sampleStickers=Object.freeze([
 ['demo-today','functional','Today','Hoy','#eed2b9','#58372b'],
 ['demo-focus','functional','Focus','Enfoque','#e6becb','#602b47'],
 ['demo-done','functional','Done','Hecho','#d8dfc8','#31452e'],
 ['demo-rest','functional','Rest','Descanso','#ded3e8','#4b355e'],
 ['demo-plan','labels','Make a plan','Haz un plan','#f1d9bd','#653d2b'],
 ['demo-love','labels','Little joys','Pequeñas alegrías','#eed3d9','#7d3b50'],
 ['demo-note','labels','Remember','Recuerda','#f3e6c4','#66501d'],
 ['demo-me','labels','Me time','Mi tiempo','#e9c8d7','#66304b'],
 ['demo-ribbon','decorative','Ribbon','Lazo','#d99cae','#754056'],
 ['demo-heart','decorative','Heart','Corazón','#d98b9b','#754056'],
 ['demo-flower','decorative','Flower','Flor','#e1c4d8','#754056'],
 ['demo-spark','decorative','Star','Estrella','#e8c47a','#68491e'],
 ['demo-washi','washi','Rose tape','Cinta rosa','#e6b8bf','#754056'],
 ['demo-check','icons','Check','Marca','#d2ddc3','#31452e'],
 ['demo-dot','icons','Dot','Punto','#e8bcb4','#6e3a35']
].map(([id,category,en,es,bg,ink])=>Object.freeze({id,category,en,es,bg,ink})));
export const stickersFor=edition=>[...sampleStickers,...collectionFor(edition)];
export const getSticker=(id,edition='everyday')=>stickersFor(edition).find(s=>s.id===id);
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const moveSticker=(element,dx,dy,width,height)=>width>0&&height>0?{...element,x:clamp(element.x+dx/width,0,1),y:clamp(element.y+dy/height,0,1)}:element;
export const rotateSticker=(element,degrees)=>({...element,rotation:((element.rotation+degrees+180)%360+360)%360-180});
export const scaleSticker=(element,amount)=>({...element,scale:clamp(Math.round((element.scale+amount)*100)/100,.1,4)});
export const createSticker=(assetId,id,edition='everyday')=>{if(!getSticker(assetId,edition))throw new TypeError('Unknown sample sticker');return {id,kind:'sticker',assetId,x:.5,y:.5,scale:1,rotation:0}};
