(function(global){
'use strict';
const enc=new TextEncoder(),dec=new TextDecoder('latin1');
const sizes={letter:[792,612],a4:[841.89,595.28]};
const t=(lang,en,es)=>lang==='es'?es:en;
function extractFaces(bytes){
 const src=dec.decode(bytes),re=/\/Subtype \/Image \/Width 1500 \/Height 2100 \/ColorSpace \/DeviceRGB \/BitsPerComponent 8 \/Filter \/DCTDecode \/Length (\d+) >>\nstream\n/g;
 const faces=[];for(const m of src.matchAll(re)){const start=m.index+m[0].length,n=Number(m[1]),b=bytes.slice(start,start+n);if(n<4||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)throw Error('Invalid printable image');faces.push({bytes:b,w:1500,h:2100});}
 if(faces.length!==2)throw Error('Print face export changed');return faces;
}
function pdfText(x,y,size,text){return 'BT /F1 '+size+' Tf '+x+' '+y+' Td ('+text.replace(/[\\()]/g,'\\$&')+') Tj ET\n';}
function marks(x,y,w,h,fold){let s='0.45 G 0.45 w\n';const line=(x1,y1,x2,y2)=>x1+' '+y1+' m '+x2+' '+y2+' l S\n';for(const xx of [x,x+w])for(const yy of [y,y+h]){const dx=xx===x?-1:1,dy=yy===y?-1:1;s+=line(xx+dx*3,yy,xx+dx*12,yy)+line(xx,yy+dy*3,xx,yy+dy*12);}if(fold)s+='[3 3] 0 d\n'+line(x+w/2,y-12,x+w/2,y-2)+line(x+w/2,y+h+2,x+w/2,y+h+12)+'[] 0 d\n';return s;}
function makePDF(pages,images){
 const parts=[],offsets=[0];let len=0;
 const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length};
 const obj=(n,s)=>{offsets[n]=len;push(n+' 0 obj\n'+s+'\nendobj\n')};
 const stream=(n,dict,b)=>{offsets[n]=len;push(n+' 0 obj\n<< '+dict+' /Length '+b.length+' >>\nstream\n');push(b);push('\nendstream\nendobj\n')};
 const pageStart=4+images.length;
 push('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(pageStart+i*2)+' 0 R').join(' ')+'] >>');obj(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 images.forEach((im,i)=>stream(4+i,'/Type /XObject /Subtype /Image /Width '+im.w+' /Height '+im.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',im.bytes));
 pages.forEach((p,i)=>{const n=pageStart+i*2;obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+p.w+' '+p.h+'] /Resources << /Font << /F1 3 0 R >> /XObject << '+images.map((_,j)=>'/I'+j+' '+(4+j)+' 0 R').join(' ')+' >> >> /Contents '+(n+1)+' 0 R >>');stream(n+1,'',enc.encode(p.content));});
 const xref=len,count=pageStart+pages.length*2;push('xref\n0 '+count+'\n0000000000 65535 f \n');for(let i=1;i<count;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');push('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'});
}
const place=(i,x,y,w,h)=>'q '+w+' 0 0 '+h+' '+x+' '+y+' cm /I'+i+' Do Q\n';
function layouts(paper,style,lang){
 if(!sizes[paper]||!['flat','fold'].includes(style))throw Error('Invalid paper or layout');
 const fold=style==='fold',land=sizes[paper],w=fold?land[0]:land[1],h=fold?land[1]:land[0],cw=fold?720:360,ch=504,x=(w-cw)/2,y=(h-ch)/2;
 const footer=t(lang,'Actual size / 100% - cut at solid marks'+(fold?' - fold at dashed marks':''),'Tamano real / 100% - cortar por marcas'+(fold?' - doblar por marcas discontinuas':''));
 const guide=marks(x,y,cw,ch,fold)+'0.28 g\n'+pdfText(x,12,8,footer);
 // Outside: blank left/back, artwork right/front. Inside: blank left, message right.
 const page=(i)=>({w,h,content:place(i,x+(fold?360:0),y,360,504)+guide+pdfText(x,h-15,9,i===0?t(lang,fold?'OUTSIDE - cover on right':'FRONT','EXTERIOR - portada') : t(lang,fold?'INSIDE - message on right':'BACK','INTERIOR - mensaje'))});
 return [page(0),page(1)];
}
async function template(card,paper,style){
 if(card?.format!=='print'||!global.PopPeelCards?.valid(card))throw Error('Printable order required');
 const faces=extractFaces(new Uint8Array(await (await global.PopPeelCards.pdf(card)).arrayBuffer()));
 return makePDF(layouts(paper,style,card.lang),faces);
}
async function stickerImage(url){
 const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='ulmjngflopipcradglno.supabase.co'||!u.pathname.startsWith('/storage/v1/object/sign/'))throw Error('Invalid sticker URL');
 const r=await fetch(u.href,{referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw Error('Sticker unavailable');const blob=await r.blob();const img=new Image(),local=URL.createObjectURL(blob);
 try{img.src=local;await img.decode();const c=document.createElement('canvas');c.width=c.height=600;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,600,600);const scale=Math.min(560/img.naturalWidth,560/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale;ctx.drawImage(img,(600-w)/2,(600-h)/2,w,h);const jpg=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('Sticker export failed')),'image/jpeg',.96));return {bytes:new Uint8Array(await jpg.arrayBuffer()),w:600,h:600};}finally{URL.revokeObjectURL(local);}
}
async function stickerSheet({token,key,lang,paper='letter'}){
 if(!sizes[paper])throw Error('Invalid paper');
 const r=await fetch('https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-card-bonus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'claim',token,card_key:key})});
 const d=await r.json();if(!r.ok)throw Error('Sticker entitlement unavailable');if(d.choose||!Array.isArray(d.stickers)||d.stickers.length!==2)throw Error('CHOOSE_GIFTS');
 const images=await Promise.all(d.stickers.map(s=>stickerImage(s.url)));
 const [h,w]=sizes[paper],x=(w-324)/2,y=h-260;
 let content=pdfText(36,h-40,18,t(lang,'Your two sticker gifts','Tus dos stickers de regalo'))+pdfText(36,h-60,10,t(lang,'Print at 100%. Cut around each sticker and attach to your card.','Imprime al 100%. Recorta cada sticker y colocalo en tu tarjeta.'));
 for(let i=0;i<2;i++){const xx=x+i*180;content+=place(i,xx,y,144,144)+'0.65 G [3 3] 0 d '+xx+' '+y+' 144 144 re S [] 0 d\n';}
 return makePDF([{w,h,content}],images);
}
function el(tag,txt){const e=document.createElement(tag);if(txt)e.textContent=txt;return e;}
function details(root,lang,mode){root.replaceChildren();const h=el('summary',t(lang,'Print options & instructions','Opciones e instrucciones de impresion'));root.append(h);const intro=el('p',t(lang,'Includes a 5 x 7 in card, flat and folded Letter/A4 layouts, plus two printable gift stickers.','Incluye tarjeta de 5 x 7 pulgadas, plantillas planas y plegables Letter/A4, y dos stickers de regalo para imprimir.'));root.append(intro);const p=el('p',t(lang,'Print at actual size (100%), not Fit to page. Print pages 1 and 2 double-sided: long edge for flat portrait, short edge for folded landscape. Trim at crop marks; fold at dashed marks. Print stickers separately.','Imprime a tamano real (100%), sin ajustar a pagina. Imprime paginas 1 y 2 a doble cara: borde largo para plana vertical, borde corto para plegable horizontal. Corta por las marcas y dobla por las discontinuas. Imprime los stickers por separado.'));root.append(p);if(mode==='preview'){const label=el('label',t(lang,'Preview layout ','Vista previa de formato ')),select=el('select');for(const [v,en,es] of [['flat','Flat card','Tarjeta plana'],['fold','Folded card','Tarjeta plegable']]){const o=el('option',t(lang,en,es));o.value=v;select.append(o);}label.append(select);const board=el('div');board.style.cssText='display:flex;gap:10px;flex-wrap:wrap;margin-top:10px';const update=()=>{board.replaceChildren();for(const i of [0,1]){const frame=el('div');frame.style.cssText='display:flex;align-items:stretch;background:#fff;border:1px solid #ccb4b9;padding:5px;min-width:0;flex:1;min-height:80px';if(select.value==='fold'){const blank=el('div');blank.style.cssText='flex:1;background:#fff;border-right:1px dashed #9d828b';frame.append(blank);}const face=el('div',i?t(lang,'Message','Mensaje'):t(lang,'Cover','Portada'));face.style.cssText='flex:1;display:grid;place-items:center;min-height:70px;background:#f8e7e9;color:#653a49;font-size:11px;text-align:center';frame.append(face);board.append(frame);}};select.onchange=update;update();root.append(label,board,el('small',t(lang,'Layout guide. Your selected design is shown in the card preview above.','Guia de formato. Tu diseno seleccionado aparece en la vista previa superior.')));}}
function preview(root,lang,format,options={}){
 if(!root)return;
 root.hidden=format!=='print';
 if(root.hidden){root.open=false;return;}
 root.ppPrintOptions=options;
 if(root.dataset.lang!==lang||!root.firstChild||!root.querySelector('.pp-print-board')){
  const wasOpen=root.open,previous=root.querySelector('select')?.value||'flat';
  root.dataset.lang=lang;root.replaceChildren();
  const summary=el('summary',t(lang,'Print guide · 5 × 7 in','Guía de impresión · 5 × 7 pulg.'));root.append(summary);
  const intro=el('p',t(lang,'Letter & A4 · Flat or folded · 2 printable gift stickers','Letter y A4 · Plana o plegable · 2 stickers de regalo'));root.append(intro);
  const label=el('label',t(lang,'Layout','Formato')),select=el('select');
  for(const [v,en,es] of [['flat','Flat card','Tarjeta plana'],['fold','Folded card','Tarjeta plegable']]){const o=el('option',t(lang,en,es));o.value=v;select.append(o);}
  select.value=previous;label.append(select);root.append(label);
  const board=el('div');board.className='pp-print-board';root.append(board);
  const help=el('details');help.className='pp-print-help';help.append(el('summary',t(lang,'How to print','Cómo imprimir')),el('p',t(lang,'Print at actual size (100%). Print pages 1 and 2 double-sided: long edge for flat portrait, short edge for folded landscape. Trim at crop marks; fold at dashed marks. Print stickers separately.','Imprime al tamaño real (100%). Imprime las páginas 1 y 2 a doble cara: borde largo para plana vertical, borde corto para plegable horizontal. Recorta por las marcas y dobla por las discontinuas. Imprime los stickers por separado.')));root.append(help);
  const note=el('small',t(lang,'Layout preview · Final PDF provided after purchase.','Vista del formato · PDF final después de comprar.'));root.append(note);
  root.ppPrintRefresh=()=>{
   if(root.hidden||!root.open)return;
   const opts=root.ppPrintOptions||{},card=opts.getCard?.()||{},fold=select.value==='fold';
   const token=Symbol();root.ppPrintToken=token;board.replaceChildren();board.dataset.fold=String(fold);
   let cover;
   for(const i of [0,1]){
    const group=el('div');group.className='pp-print-sheet-group';const frame=el('div');frame.className='pp-print-sheet';
    if(fold){const blank=el('div');blank.className='pp-print-blank';blank.setAttribute('aria-hidden','true');frame.append(blank);}
    const face=el('div');face.className='pp-print-face';
    if(i){const msg=el('span',card.message||t(lang,'Your message','Tu mensaje'));msg.className='pp-print-message';face.append(msg);}else{cover=el('img');cover.alt=t(lang,'Selected card cover','Portada seleccionada');cover.hidden=true;face.append(cover);face.append(el('span',t(lang,'Loading cover…','Cargando portada…')));}
    frame.append(face);group.append(frame,el('small',i?t(lang,'Message','Mensaje'):t(lang,'Cover','Portada')));board.append(group);
   }
   Promise.resolve().then(()=>opts.artwork?.(card)).then(src=>{
    if(root.ppPrintToken!==token||root.hidden||!root.open||!cover?.isConnected)return;
    if(typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')){cover.src=src;cover.hidden=false;cover.nextSibling?.remove();}else if(cover.nextSibling)cover.nextSibling.textContent=t(lang,'See card preview above','Ver tarjeta arriba');
   }).catch(()=>{if(root.ppPrintToken===token&&cover?.nextSibling)cover.nextSibling.textContent=t(lang,'See card preview above','Ver tarjeta arriba');});
  };
  select.onchange=()=>root.ppPrintRefresh?.();
  root.ontoggle=()=>{if(root.open)root.ppPrintRefresh?.();};
  root.open=wasOpen;
 }
 if(root.open)root.ppPrintRefresh?.();
}
function mount(root,{lang,token,key,getCard,save}){
 const panel=el('details');panel.className='pp-print-options';details(panel,lang,'paid');const label=el('label',t(lang,'Paper size ','Tamano del papel ')),select=el('select');for(const [v,n] of [['letter','US Letter (8.5 x 11 in)'],['a4','A4 (210 x 297 mm)']]){const o=el('option',n);o.value=v;select.append(o);}label.append(select);panel.append(label);
 const status=el('p');status.setAttribute('role','status');const button=(title,fn)=>{const b=el('button',title);b.type='button';b.onclick=async()=>{b.disabled=true;status.textContent=t(lang,'Preparing PDF...','Preparando PDF...');try{await fn();status.textContent=t(lang,'PDF ready.','PDF listo.');}catch(e){status.textContent=e.message==='CHOOSE_GIFTS'?t(lang,'Choose your two free stickers below first.','Escoge primero tus dos stickers gratis abajo.'):t(lang,'Could not prepare PDF. Please try again.','No se pudo preparar el PDF. Intenta otra vez.');}finally{b.disabled=false;}};panel.append(b);};
 for(const style of ['flat','fold'])button(style==='flat'?t(lang,'Download flat PDF','Descargar PDF plano'):t(lang,'Download folded PDF','Descargar PDF plegable'),async()=>{const paper=select.value,c=await getCard();save(await template(c,paper,style),'pop-peel-'+c.id+'-'+style+'-'+paper+'.pdf');});
 button(t(lang,'Download two-sticker print sheet','Descargar hoja de dos stickers'),async()=>{const paper=select.value;save(await stickerSheet({token,key,lang,paper}),'pop-peel-stickers-'+paper+'.pdf');});panel.append(status);root.append(panel);
}
global.PopPeelPrint={template,stickerSheet,preview,mount,layouts,extractFaces,makePDF};
})(typeof window!=='undefined'?window:globalThis);
