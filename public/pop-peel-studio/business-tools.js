let auditRefreshTimer=null;

function peelAnswerMarkdown(value){
 const root=el('div','peel-answer');const lines=String(value||'').replace(/\r\n?/g,'\n').split('\n');
 function inline(node,str){const re=/(\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|\x60([^\x60]+)\x60)/g;let pos=0;for(const m of str.matchAll(re)){node.append(document.createTextNode(str.slice(pos,m.index)));node.append(el(m[2]||m[3]?'strong':m[4]?'em':'code','',m[2]||m[3]||m[4]||m[5]));pos=m.index+m[0].length}node.append(document.createTextNode(str.slice(pos)))}
 const cells=l=>l.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
 const separator=l=>/^\s*\|?[\s:|-]+\|?\s*$/.test(l)&&l.includes('-')&&l.includes('|');
 for(let i=0;i<lines.length;){const l=lines[i].trim();if(!l){i++;continue}
 if(l.includes('|')&&i+1<lines.length&&separator(lines[i+1])){const heads=cells(l),wrap=el('div','peel-table-wrap'),table=el('table','peel-table'),thead=el('thead'),tr=el('tr');heads.forEach(h=>{const th=el('th');th.scope='col';inline(th,h);tr.append(th)});thead.append(tr);table.append(thead);const tbody=el('tbody');i+=2;while(i<lines.length&&lines[i].trim().includes('|')){const row=el('tr');cells(lines[i]).forEach((v,k)=>{const td=el('td');td.dataset.label=heads[k]||'';inline(td,v);row.append(td)});tbody.append(row);i++}table.append(tbody);wrap.append(table);root.append(wrap);continue}
 const h=l.match(/^(#{1,6})\s+(.*)$/);if(h){const n=el(h[1].length<=2?'h3':'h4');inline(n,h[2]);root.append(n);i++;continue}
 if(/^[-*_]{3,}$/.test(l)){root.append(el('hr'));i++;continue}
 const item=l.match(/^([-*+]|\d+[.)])\s+(.*)$/);if(item){const ordered=/^\d/.test(item[1]),list=el(ordered?'ol':'ul');while(i<lines.length){const m=lines[i].trim().match(/^([-*+]|\d+[.)])\s+(.*)$/);if(!m||/^\d/.test(m[1])!==ordered)break;const li=el('li');inline(li,m[2]);list.append(li);i++}root.append(list);continue}
 const p=el('p');inline(p,l);root.append(p);i++}
 return root;
}

'use strict';
async function peelRows(key){const v=await studioSetting(key);return Array.isArray(v)?v:[]}
function peelInput(parent,label,type='text',value=''){const l=el('label','',label),i=el('input');i.type=type;i.value=value;l.append(i);parent.append(l);return i}
function peelSelect(parent,label,opts){const l=el('label','',label),i=el('select');for(const v of opts){const o=el('option','',v);o.value=v;i.append(o)}l.append(i);parent.append(l);return i}
async function renderPeelAgent(run){
const [catalog,orders,assets,attempts,carts,plan,progress,roadmap,expenses,inquiries]=await Promise.all([catalogRows('shop_catalog','public_id'),read('orders'),orderRead('shop_order_assets','order_id,public_id,title,quantity','public_id'),orderRead('shop_checkout_attempts','order_id,checkout_request_id,payment_confirmed_at,stripe_session_id,analytics_traffic_class','order_id'),read('shop_cart_activity'),studioSetting('pop_peel_instagram_calendar'),studioSetting('pop_peel_content_progress'),peelRows('pop_peel_product_roadmap'),peelRows('pop_peel_expenses'),count('inquiries',['status','new'])]);
if(run!==epoch||tab!=='agent')return;view.replaceChildren();header('Peel Assistant','Asistente operativo privado de Pop & Peel.');
view.append(el('p','studio-note','Consultas por reglas y opción IA con clave de servidor. No ejecuta acciones autónomas.'));
const valid=catalog.filter(studioSellable),pending=catalog.filter(x=>x.review_state==='pending'),commercial=studioCommercialOrders(orders,attempts),paid=commercial.visitor,ids=new Set(paid.map(x=>x.id)),linked=new Set(attempts.map(x=>x.checkout_request_id).filter(Boolean)),active=carts.filter(c=>Date.now()-Date.parse(c.updated_at)<1800000&&!linked.has(c.request_id)&&((c.singles||[]).length||(c.packs||[]).length)),unpaid=orders.filter(x=>x.status==='pending');
const by=new Map(),top=new Map();for(const x of valid)by.set(x.category,(by.get(x.category)||0)+1);for(const x of assets)if(ids.has(x.order_id)){const v=top.get(x.public_id)||{name:x.title,n:0};v.n+=Number(x.quantity||1);top.set(x.public_id,v)}
const today=easternDay(Date.now()),posts=(plan?.posts||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)).filter(p=>(progress?.[p.url]?.state||'Planificado')!=='Publicado'),due=posts.filter(x=>x.date<=today),next=posts.find(x=>x.date>today),gross=paid.filter(x=>String(x.currency).toUpperCase()==='USD').reduce((n,x)=>n+Number(x.total_cents||0),0),spent=expenses.filter(x=>!x.voided).reduce((n,x)=>n+Number(x.cents||0),0);
studioMetrics([[valid.length,'Disponibles'],[pending.length,'Por revisar'],[active.length,'Carritos activos'],[paid.length,'Pedidos de visitantes']]);
function priority(){const a=[];if(inquiries)a.push('Responder '+inquiries+' mensajes nuevos.');if(pending.length)a.push('Revisar '+pending.length+' diseños pendientes.');if(due.length)a.push('Contenido pendiente: '+due.map(x=>x.title).join(', '));else if(next)a.push('Próximo contenido: '+next.title+' · '+studioDate(next.date));if(unpaid.length)a.push('Revisar '+unpaid.length+' pedidos pendientes.');if(!paid.length)a.push('Priorizar lanzamiento, tutoriales y freebie; todavía no hay ventas de visitantes verificadas.');return a.join('\n')||'Sin alertas prioritarias.'}
function answer(q){const x=q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(/ganan|finanz|beneficio|dinero|ingreso/.test(x))return 'Ventas brutas de visitantes USD: '+money(gross)+'; gastos anotados: '+money(spent)+'; diferencia provisional: '+money(gross-spent)+'. No es beneficio neto.';if(/vendid|vende|ventas|best/.test(x))return top.size?'Más vendidos: '+[...top.values()].sort((a,b)=>b.n-a.n).slice(0,5).map(x=>x.name+' ('+x.n+')').join(', '):'Todavía no hay ventas de diseños a visitantes verificadas.';if(/categoria|coleccion|diseno|sticker/.test(x))return 'Categorías activas con menos diseños: '+[...by].sort((a,b)=>a[1]-b[1]).slice(0,5).map(([k,n])=>k+' ('+n+')').join(', ')+'. Menos diseños no demuestra demanda.';if(/contenido|post|reel|instagram|public/.test(x))return due.length?'Contenido pendiente: '+due.map(p=>p.title).join(', '):next?'Próxima publicación: '+next.title+' · '+studioDate(next.date):'No hay próximas publicaciones.';if(/carrito|checkout|pedido/.test(x))return active.length+' carritos activos en 30 min y '+unpaid.length+' pedidos pendientes. Pendiente no significa abandonado.';if(/producto|roadmap|ampli/.test(x))return 'Ideas digitales: '+roadmap.filter(x=>x.kind==='Digital'&&x.status!=='En catálogo').map(x=>x.name).join(', ');if(/hoy|prioridad|hacer|recomienda/.test(x))return priority();return 'Consulta prioridades, ventas, catálogo, contenido, carritos, finanzas o roadmap.'}
const p=section('Consulta al asistente'),quick=el('div','bar'),chat=el('div'),bar=el('div','bar'),input=el('input');input.placeholder='¿Qué debo hacer hoy?';input.setAttribute('aria-label','Pregunta');p.append(quick,chat,bar);function say(q){if(!q.trim())return;const c=card(q);c.append(el('p','studio-copy',answer(q)));chat.append(c);input.value=''}for(const q of ['¿Qué debo hacer hoy?','¿Qué categorías necesitan diseños?','¿Qué contenido toca publicar?','¿Qué se vende más?','¿Cuánto estoy ganando?','¿Qué pasa con los carritos?','¿Qué productos crear?'])quick.append(button(q,()=>say(q)));bar.append(input,button('Consultar',()=>say(input.value),true));input.onkeydown=e=>{if(e.key==='Enter')say(input.value)};const ai=button('Consultar con IA',async()=>{const q=input.value.trim();if(!q)return;ai.disabled=true;const c=card(q);c.append(el('p','muted','Consultando IA…'));chat.append(c);try{const {data,error}=await sb.functions.invoke('pop-peel-assistant',{body:{question:q}});if(error)throw Error(await peelAIError(error));if(!data?.answer)throw Error(data?.error||'La IA no devolvió respuesta.');if(run!==epoch)return;c.replaceChildren(el('h3','',q),peelAnswerMarkdown(data.answer));const actions=el('div','bar');actions.append(studioCopy('Copiar respuesta',data.answer));if(data.truncated){const note=el('p','studio-note','La respuesta alcanzó el límite de longitud. Puedes continuar sin repetir la pregunta.');const more=button('Continuar respuesta',()=>{input.value='Continúa sin repetir. Pregunta: '+q.slice(0,220)+'\nÚltimo fragmento: '+data.answer.slice(-650);ai.click()},true);actions.append(more);c.append(note)}c.append(actions);input.value='';c.scrollIntoView({block:'start',behavior:'smooth'})}catch(e){if(run===epoch)c.replaceChildren(el('h3','',q),el('p','muted',e.message))}finally{ai.disabled=false}},true);bar.append(ai);const first=card('Prioridades actuales');first.append(el('p','studio-copy',priority()));chat.append(first);studioQuick(section('Acciones rápidas'),[['Calendario','instagram'],['Calidad','quality'],['Ventas','analytics'],['Recuperación','recovery'],['Finanzas','finance'],['Roadmap','roadmap']]);
}


const validPeelMarketingImage=u=>/^https:\/\/pop-peel-previews\.thelaunchera\.workers\.dev\/marketing\/email\/[a-f0-9]{64}\.png$/.test(u||'');
async function uploadPeelMarketingImage(file){
 if(file.size>20*1024*1024)throw Error('Imagen demasiado grande');
 const bitmap=await createImageBitmap(file);const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('No se pudo preparar la imagen');
 const {data:sessionData}=await sb.auth.getSession();const token=sessionData?.session?.access_token;if(!token)throw Error('Inicia sesión nuevamente');
 const response=await fetch('https://pop-peel-previews.thelaunchera.workers.dev/marketing/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'image/png'},body:blob});const data=await response.json();
 if(!response.ok||!data?.r2_verified||!validPeelMarketingImage(data.image_url))throw Error('No se confirmó la subida a R2');
 return data.image_url;
}

async function renderExistingResendTemplateArt(run){
 const panel=section('Resend · imágenes de plantillas publicadas');
 panel.append(el('p','muted','Usa las cuatro plantillas originales de seguimiento de compra. Sube una foto, se verifica en R2 y se actualiza la plantilla publicada en Resend. No se envía ningún correo al sincronizar.'));
 const aliases=[
  ['pop-peel-postpurchase-day1-en','Compra · Día 1 · EN'],
  ['pop-peel-postpurchase-day1-es','Compra · Día 1 · ES'],
  ['pop-peel-postpurchase-day7-en','Compra · Día 7 · EN'],
  ['pop-peel-postpurchase-day7-es','Compra · Día 7 · ES']
 ];
 const stored=await Promise.all(aliases.map(([alias])=>studioSetting('pop_peel_resend_template_art_'+alias).catch(()=>null)));
 if(run!==epoch||tab!=='email-marketing')return;
 for(let i=0;i<aliases.length;i++){
  const [alias,label]=aliases[i],last=stored[i];
  let imageUrl=validPeelMarketingImage(last?.image_url)?last.image_url:'';
  const item=el('details','item');
  item.append(el('summary','',label));
  const state=el('p','studio-note',imageUrl?'Imagen R2 sincronizada con Resend':'Falta vincular una foto R2 a esta plantilla');
  state.setAttribute('role','status');state.setAttribute('aria-live','polite');
  const preview=el('img');
  preview.alt='Imagen para '+label;preview.loading='lazy';preview.referrerPolicy='no-referrer';
  preview.style.cssText='max-width:100%;width:320px;height:auto;border-radius:12px';
  const show=()=>{preview.hidden=!imageUrl;if(imageUrl)preview.src=imageUrl;else preview.removeAttribute('src')};
  show();
  const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
  const upload=button('Subir foto y conectar con Resend',()=>file.click(),true);
  const retry=button('Reintentar conexión con Resend',async()=>{setBusy(true);try{await sync()}catch(e){state.textContent='No se sincronizó: '+(e?.message||'error');studioFeedback(state.textContent,'error')}finally{setBusy(false)}},false);retry.hidden=true;
  const setBusy=v=>{upload.disabled=retry.disabled=v};
  const sync=async()=>{
   if(!validPeelMarketingImage(imageUrl))throw Error('Sube primero una imagen a R2');
   state.textContent='Verificando foto y actualizando la plantilla existente…';
   const data=await neonMarketingSettingsRequest(null,{action:'sync_resend_template_image',alias,image_url:imageUrl});
   if(!data?.ok||data?.published!==true||data?.image_url!==imageUrl)throw Error(data?.error||'Resend no confirmó la publicación');
   state.textContent='Imagen R2 verificada · Plantilla publicada y conectada en Resend';
   retry.hidden=true;studioFeedback(state.textContent,'ok');
  };
  file.onchange=async()=>{const selected=file.files?.[0];if(!selected)return;setBusy(true);try{state.textContent='Subiendo fotografía a R2…';imageUrl=await uploadPeelMarketingImage(selected);show();await sync()}catch(e){state.textContent='No se sincronizó: '+(e?.message||'error');retry.hidden=!imageUrl;studioFeedback(state.textContent,'error')}finally{file.value='';setBusy(false)}};
  const open=link('Ver plantilla en Resend','https://resend.com/templates');
  item.append(state,preview,file,upload,retry,open);panel.append(item);
 }
 panel.append(el('p','muted','Las cinco plantillas de freebies en Resend conservan su imagen dinámica COVER_URL; no se reemplazan las portadas de cada producto. Las campañas de descuentos y nuevas colecciones conservan sus imágenes propias R2 desde el editor existente.'));
}
async function renderStickerDropEditor(panel,run){
 const key='pop_peel_sticker_drop_campaign';
 const initial=await studioSetting(key)||{};
 if(run!==epoch||tab!=='discounts')return;
 const defaults={en:{subject:'New stickers just dropped!',body:'Discover the newest additions to Pop & Peel Studio and find a little something to brighten your digital planners.',cta:'Explore New Arrivals'},es:{subject:'¡Llegaron nuevos stickers!',body:'Descubre las novedades de Pop & Peel Studio y dale un toque especial a tus planners digitales.',cta:'Explorar novedades'}};
 panel.append(el('p','muted','Una campaña reutilizable para anunciar nuevos stickers. No aplica descuentos ni modifica el catálogo.'));
 const status=el('p','studio-note',initial.send_enabled?'Activa · Máximo un envío cada siete días':'Pausada · Sin envíos automáticos');status.setAttribute('role','status');panel.append(status);
 const fields={};
 for(const lang of ['en','es']){
  const group=el('details','item');group.open=lang==='en';group.append(el('summary','',lang==='en'?'English':'Español'));fields[lang]={};
  for(const [k,label] of [['subject','Asunto'],['body','Mensaje'],['cta','Texto del botón']]){
   const l=el('label','',label),f=el(k==='body'?'textarea':'input');f.value=initial[lang]?.[k]||defaults[lang][k];f.maxLength=k==='body'?6000:200;if(k==='body')f.rows=5;l.append(f);group.append(l);fields[lang][k]=f;
  }panel.append(group);
 }
 const allPacks=await catalogRows('shop_packs','slug');
 if(run!==epoch||tab!=='discounts')return;
 const livePacks=allPacks.filter(p=>p.published===true&&p.sale_enabled===true).sort((a,b)=>(Date.parse(b.published_at||'')||0)-(Date.parse(a.published_at||'')||0)||a.slug.localeCompare(b.slug));
 const recentPack=livePacks.find(p=>{const age=Date.now()-Date.parse(p.published_at||'');return age>=0&&age<7*86400000;});
 const featureField=el('label','field'),featureSelect=el('select');
 featureField.append(el('span','','Destino del botón del correo'));
 featureSelect.append(new Option('Automático: pack nuevo de esta semana (si existe)','auto'),new Option('New Arrivals · stickers individuales','new-arrivals'));
 for(const p of livePacks)featureSelect.append(new Option((p.name_en||p.name_es||p.slug)+' · '+p.slug,'slug:'+p.slug));
 featureSelect.value=initial.featured_pack_mode==='specific'&&livePacks.some(p=>p.slug===initial.featured_pack)?'slug:'+initial.featured_pack:initial.featured_pack_mode==='new-arrivals'?'new-arrivals':'auto';
 featureField.append(featureSelect);panel.append(featureField);
 const destination=el('a','', 'Ver destino real del botón');
 destination.target='_blank';destination.rel='noopener noreferrer';
 const resolvedFeaturedPack=()=>featureSelect.value==='auto'?(recentPack?.slug||''):featureSelect.value==='new-arrivals'?'':featureSelect.value.startsWith('slug:')?featureSelect.value.slice(5):'';
 const refreshDestination=()=>{const slug=resolvedFeaturedPack();destination.href=slug?'https://thelaunchera.com/pop-and-peel/?featured_pack='+encodeURIComponent(slug)+'#books':'https://thelaunchera.com/pop-and-peel/?view=new#all';destination.textContent=slug?'Ver pack: '+(livePacks.find(p=>p.slug===slug)?.name_en||slug):'Ver New Arrivals'};
 featureSelect.onchange=refreshDestination;refreshDestination();panel.append(destination,el('p','muted','El modo automático elige el pack publicado más recientemente durante los últimos siete días. Si no hay uno, abre New Arrivals. El destino se fija para cada edición del correo.'));
 const canonicalImage=u=>/^https:\/\/downloads\.thelaunchera\.com\/email-visuals\/file\/[a-f0-9]{64}\.png$/.test(u||'');
 const visualCall=async(path='',options={})=>{const token=await requirePricingToken();const r=await fetch('https://downloads.thelaunchera.com/email-visuals/admin'+path,{...options,cache:'no-store',credentials:'omit',redirect:'error',headers:{Authorization:'Bearer '+token,...options.headers}});const d=await r.json();if(!r.ok)throw Error('No se pudo verificar la imagen.');return d};
 const imageSlots=await visualCall();if(run!==epoch||tab!=='discounts')return;
 const images={},uploads=[];
 const readSlot=(l,data)=>data.items?.find(x=>x.id==='sticker-drop-'+l)?.hero;
 for(const l of ['en','es']){
  const slot=el('div','item'),caption=el('p','muted'),preview=el('img'),file=el('input');slot.append(el('h3','',l==='en'?'Imagen · English':'Imagen · Español'));preview.alt='Imagen de campaña '+l;preview.style.cssText='width:100%;max-width:480px;height:auto;border-radius:12px';file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true;
  const stored=readSlot(l,imageSlots);images[l]=canonicalImage(stored)?stored:canonicalImage(initial[l]?.image_url)?initial[l].image_url:'';
  const refresh=()=>{preview.hidden=!images[l]&&!validPeelMarketingImage(initial.image_url);preview.src=images[l]||initial.image_url||'';caption.textContent=images[l]?'Imagen propia guardada en R2':'Falta imagen individual · la imagen anterior era compartida';};refresh();preview.onerror=()=>{caption.textContent='No se pudo mostrar la imagen guardada.'};
  const upload=button('Subir foto '+l.toUpperCase(),()=>file.click());uploads.push(upload);slot.append(preview,caption,file,upload);panel.append(slot);
  file.onchange=async()=>{const f=file.files?.[0];if(!f)return;setBusy(true);try{
    if(f.size>20*1024*1024)throw Error('Imagen demasiado grande.');
    let bitmap,release=()=>{};try{bitmap=await createImageBitmap(f);release=()=>bitmap.close()}catch{const url=URL.createObjectURL(f);bitmap=new Image();release=()=>URL.revokeObjectURL(url);try{bitmap.src=url;await bitmap.decode()}catch(e){release();throw e}}
    let blob;try{const w=bitmap.width||bitmap.naturalWidth,h=bitmap.height||bitmap.naturalHeight,scale=Math.min(1,1200/Math.max(w,h)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))}finally{release()}
    if(!blob)throw Error('No se pudo preparar la imagen.');
    const d=await visualCall('/sticker-drop-'+l+'/hero',{method:'POST',headers:{'Content-Type':'image/png'},body:blob});if(d.ok!==true||!canonicalImage(d.url))throw Error('No se confirmó la subida.');
    const confirmed=await visualCall();if(readSlot(l,confirmed)!==d.url)throw Error('No se confirmó la persistencia.');images[l]=d.url;refresh();status.textContent='Imagen '+l.toUpperCase()+' guardada. Guarda la campaña para registrar la nueva edición.';studioFeedback('Imagen '+l.toUpperCase()+' guardada y verificada.','ok');
   }catch(e){status.textContent=e.message;studioFeedback(e.message,'error')}finally{file.value='';setBusy(false)}};
 }
 const setBusy=v=>{for(const upload of uploads)upload.disabled=v;save.disabled=test.disabled=toggle.disabled=v};
 const mode=()=>featureSelect.value==='auto'?'auto':featureSelect.value==='new-arrivals'?'new-arrivals':'specific';
 const pack=()=>mode()==='specific'?featureSelect.value.slice(5):mode()==='auto'?resolvedFeaturedPack():'';
 const values=()=>Object.fromEntries(['en','es'].map(l=>[l,{...Object.fromEntries(Object.entries(fields[l]).map(([k,f])=>[k,f.value.trim()])),image_url:images[l]}]));
 const savedMatches=async()=>{const stored=await studioSetting(key);const next=values();if(!stored||!['en','es'].every(l=>canonicalImage(images[l])&&Object.entries(next[l]).every(([k,v])=>stored[l]?.[k]===v))||stored.featured_pack_mode!==mode()||String(stored.featured_pack||'')!==pack())throw Error('Guarda primero las dos imágenes y la campaña.');return stored};
 const save=button('Guardar campaña',async()=>{setBusy(true);try{
  const next=values();if(!['en','es'].every(l=>canonicalImage(images[l])&&Object.values(next[l]).every(Boolean)))throw Error('Completa ambos idiomas y sube una imagen para cada uno.');
  const stored=await visualCall();if(!['en','es'].every(l=>readSlot(l,stored)===images[l]))throw Error('Las imágenes cambiaron. Actualiza el Studio.');
  const latest=await studioSetting(key)||null;const value={...(latest||{}),...next,image_url:images.en,featured_pack_mode:mode(),featured_pack:pack(),updated_at:new Date().toISOString()};
  if(!latest?.status){value.status='draft';value.send_enabled=false}
  const result=await neonMarketingSettingsRequest(null,{action:'write',key,expected:latest,value});if(!result?.ok)throw Error('No se confirmó el guardado.');
  await savedMatches();const verified=await studioSetting(key);if(verified.updated_at!==value.updated_at)throw Error('La campaña cambió. Actualiza.');
  status.textContent='Campaña guardada y verificada · '+(verified.send_enabled?'Configurada para envío automático':'Pausada');studioFeedback('Campaña bilingüe guardada.','ok');
 }catch(e){status.textContent=e.message;studioFeedback(e.message,'error')}finally{setBusy(false)}},true);panel.append(save);
 const lang=peelSelect(panel,'Idioma de prueba',['en','es']);let previewBatch=null;
 const test=button('Enviar prueba a mi Gmail',async()=>{setBusy(true);try{await savedMatches();const token=await requirePricingToken();previewBatch=previewBatch||crypto.randomUUID();const r=await fetch('https://downloads.thelaunchera.com/marketing/owner-preview',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({family:'drop',language:lang.value,step:'sticker_drop',batch:previewBatch}),credentials:'omit',cache:'no-store',redirect:'error'});const d=await r.json();if(!r.ok||!d.accepted)throw Error('No se confirmó la prueba. Revisa tu correo antes de reintentar.');previewBatch=null;status.textContent='Prueba aceptada por Resend.';studioFeedback(status.textContent,'ok')}catch(e){status.textContent=e.message;studioFeedback(e.message,'error')}finally{setBusy(false)}});
 const toggle=button(initial.send_enabled?'Pausar campaña':'Activar campaña',async()=>{setBusy(true);try{const latest=await studioSetting(key);if(!latest)throw Error('Guarda la campaña primero.');const enable=!latest.send_enabled;if(enable){await savedMatches();if(!confirm('¿Habilitar el envío automático a suscriptores autorizados?'))return}const value={...latest,send_enabled:enable,status:enable?'active':'paused'};const r=await neonMarketingSettingsRequest(null,{action:'write',key,expected:latest,value});if(!r.ok)throw Error('No se confirmó el cambio.');toggle.textContent=enable?'Pausar campaña':'Activar campaña';status.textContent=enable?'Campaña habilitada en configuración. El procesador debe estar operativo.':'Campaña pausada.';studioFeedback(status.textContent,'ok')}catch(e){status.textContent=e.message;studioFeedback(e.message,'error')}finally{setBusy(false)}});
 panel.append(test,toggle,el('p','muted','Guarda la campaña después de publicar los stickers. Las dos imágenes quedan fijadas en cada nueva edición; no se envía ningún correo al guardar. El límite de siete días se mantiene.'));
}

async function renderPromotionDesk(run){
 const key='pop_peel_discount_plans';
 const [rows,catalog,packs,members,sizes]=await Promise.all([peelRows(key),catalogRows('shop_catalog','public_id'),catalogRows('shop_packs','slug'),catalogRows('shop_pack_members','pack_slug'),catalogRows('shop_size_prices','size')]);
 if(run!==epoch||tab!=='discounts')return;
 const sellable=catalog.filter(studioSellable),ready=packs.filter(p=>packAvailability(p,members,catalog).ready),availableSizes=sizes.filter(s=>s.sale_enabled&&s.size>1);
 const categories=[...new Set(sellable.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const scopes={all:'Toda la tienda',packs:'Todos los packs prediseñados',singles:'Todos los stickers individuales',category:'Colecciones específicas · stickers individuales',selected_packs:'Packs seleccionados',selected_stickers:'Stickers seleccionados',mix_sizes:'Packs personalizados · Mix & Match',singles_over_50:'Solo stickers individuales adicionales después de 50'};
 const opts={category:categories.map(x=>({id:x,title:x})),selected_packs:ready.map(x=>({id:x.slug,title:x.name_es||x.name_en||x.slug,price:x.price_cents})),selected_stickers:sellable.map(x=>({id:x.public_id,title:'#'+String(x.display_number||'')+' · '+x.title+' · '+x.category})),mix_sizes:availableSizes.map(x=>({id:String(x.size),title:x.size+' diseños',price:x.price_cents}))};
 view.replaceChildren();header('Promociones','Decide qué productos tendrán descuento y prepara el código.');
 studioMetrics([[rows.filter(x=>!x.voided).length,'Borradores'],[ready.length,'Packs disponibles'],[sellable.length,'Stickers disponibles']]);
 view.append(el('p','studio-note','Activa o pausa códigos desde aquí. El checkout valida cada código en Supabase y aplica el importe final antes de crear el pago en Stripe. Los precios originales permanecen intactos.'));
 const dropPanel=section('New Sticker Drops');await renderStickerDropEditor(dropPanel,run);if(run!==epoch||tab!=='discounts')return;const dropDetails=el('details','workspace-disclosure');dropDetails.append(el('summary','','New Sticker Drops · editar campaña'));dropPanel.querySelector('h2')?.remove();dropPanel.before(dropDetails);dropDetails.append(dropPanel);
 const p=section('Crear promoción'),form=el('div','grid');p.append(form);
 const name=peelInput(form,'Código promocional');name.placeholder='Ej. CAFECITO20';name.maxLength=30;name.autocapitalize='characters';
 const kind=peelSelect(form,'Tipo de descuento',['Porcentaje','USD fijo']),amount=peelInput(form,'Valor del descuento','number');amount.min='0.01';amount.step='0.01';amount.placeholder='Ej. 20';
 const scopeLabel=el('label','','Aplicar a'),scope=el('select');const blank=el('option','','Elige productos…');blank.value='';scope.append(blank);for(const [id,label] of Object.entries(scopes)){const o=el('option','',label);o.value=id;scope.append(o)}scopeLabel.append(scope);form.append(scopeLabel);
 const start=peelInput(form,'Inicio','date',easternDay(Date.now())),end=peelInput(form,'Fin','date');const limit=peelInput(form,'Límite de usos (opcional)','number');limit.min='1';limit.step='1';limit.placeholder='Sin límite';
 const details=el('div');p.append(details);const selected=new Set();let search='',editingId=null;const preview=el('p','studio-note');p.append(preview);
 function eligible(){return scope.value==='all'?sellable.length+ready.length+availableSizes.length:scope.value==='packs'?ready.length:scope.value==='singles'?sellable.length:scope.value==='category'?sellable.filter(x=>selected.has(x.category)).length:scope.value==='singles_over_50'?sellable.length:selected.size;}
 function describe(){const n=Number(amount.value),count=eligible(),text=kind.value==='Porcentaje'?n+'%':money(Math.round(n*100));preview.textContent=scope.value?'Vista previa: '+(n>0?text+' de descuento · ':'')+scopes[scope.value]+' · '+count+' '+(scope.value==='category'?'stickers incluidos':'opciones incluidas')+'. '+(kind.value==='USD fijo'?'Importe fijo sobre el subtotal elegible, una vez por pedido. ':'')+'Sin acumulación con otro código.':'Selecciona el alcance antes de guardar.';if(scope.value==='all')preview.textContent+=' Incluye packs personalizados y prediseñados.';if(scope.value==='singles_over_50')preview.textContent='Regla especial: 20% solo sobre stickers individuales a partir de la unidad 51. Las primeras 50 unidades conservan su precio normal. Los packs y bundles quedan excluidos. Sin fecha de vencimiento.';}
 function renderPicker(){details.replaceChildren();if(!opts[scope.value]){describe();return;}const input=el('input');input.placeholder='Buscar productos o colecciones';input.value=search;input.setAttribute('aria-label','Buscar productos');const tally=el('p','muted'),list=el('div');list.style.cssText='max-height:320px;overflow:auto;border:1px solid #dedbd5;border-radius:14px;padding:8px;';details.append(input,tally,list);
 function draw(){list.replaceChildren();const matches=opts[scope.value].filter(x=>x.title.toLowerCase().includes(search.toLowerCase()));const cap=matches.slice(0,100);for(const x of cap){const l=el('label');l.style.cssText='display:flex;align-items:center;gap:10px;padding:9px 4px;';const cb=el('input');cb.type='checkbox';cb.style.cssText='width:20px;height:20px;flex:none;margin:0;';cb.checked=selected.has(x.id);cb.onchange=()=>{cb.checked?selected.add(x.id):selected.delete(x.id);tally.textContent=selected.size+' seleccionados';describe()};l.append(cb,el('span','',x.title+(x.price!=null?' · '+money(x.price):'')));list.append(l)}if(matches.length>100)list.append(el('p','muted','Mostrando 100. Busca por nombre o número para encontrar más.'));if(!matches.length)list.append(el('p','muted','Sin resultados.'));tally.textContent=selected.size+' seleccionados';describe();}
 input.oninput=()=>{search=input.value;draw()};draw();
 }
 scope.onchange=()=>{selected.clear();search='';renderPicker();};kind.onchange=describe;amount.oninput=describe;describe();
 const save=button('Guardar borrador',async()=>{const code=name.value.trim().toUpperCase(),n=Number(amount.value),max=limit.value?Number(limit.value):null;if(!/^[A-Z0-9_-]{3,30}$/.test(code)||!Number.isFinite(n)||n<=0||(kind.value==='Porcentaje'&&n>100)||!start.value||(end.value&&end.value<start.value)||!scope.value||eligible()===0||(max!==null&&(!Number.isInteger(max)||max<1))){message('#notice','Revisa código, valor, alcance, selección, fechas y límite.');return;}save.disabled=true;try{const latest=await peelRows(key),current=editingId?latest.find(x=>x.id===editingId):null;if(latest.some(x=>x.code===code&&!x.voided&&x.id!==editingId))throw Error('Código duplicado');const item={...(current||{}),id:editingId||crypto.randomUUID(),code,kind:kind.value,amount:n,start:start.value,end:end.value||null,scope:scope.value,target_ids:[...selected],eligible_count:eligible(),max_uses:max,stackable:false,voided:false,status:'draft'};await saveStudioSetting(key,current?latest.map(x=>x.id===editingId?item:x):[...latest,item]);editingId=null;await load()}catch(e){message('#notice',e.message)}finally{save.disabled=false}},true);p.append(save);
 const history=section('Tus promociones');for(const x of rows.slice().reverse()){const state=x.voided?'Archivado':x.status==='active'?'Activo':x.status==='paused'?'Pausado':'Borrador · no activo';const c=card(x.code,(x.start||'Desde ahora')+' – '+(x.end||'Sin vencimiento')+' · '+(x.kind==='Porcentaje'?x.amount+'%':money(x.amount*100)),state);c.append(el('p','',x.scope?scopes[x.scope]||'Alcance pendiente':'Alcance sin configurar · borrador anterior'));if(x.target_ids?.length){const labels=new Map((opts[x.scope]||[]).map(t=>[t.id,t.title]));const d=el('details');d.append(el('summary','',x.target_ids.length+' seleccionados'));for(const id of x.target_ids)d.append(el('p','muted',labels.get(id)||id));c.append(d)}if(x.max_uses)c.append(el('p','muted','Límite de usos: '+x.max_uses));c.append(studioCopy('Copiar código',x.code));c.append(button('Editar condiciones',async()=>{editingId=x.id;name.value=x.code;amount.value=x.amount;kind.value=x.kind;scope.value=x.scope||'';start.value=x.start||easternDay(Date.now());end.value=x.end||'';limit.value=x.max_uses||'';selected.clear();for(const id of x.target_ids||[])selected.add(id);search='';renderPicker();save.textContent='Guardar cambios';p.scrollIntoView({behavior:'smooth',block:'start'})}));if(!x.voided)c.append(button(x.status==='active'?'Pausar código':'Activar código',async()=>{try{const latest=await peelRows(key);await saveStudioSetting(key,latest.map(y=>y.id===x.id?{...y,status:x.status==='active'?'paused':'active'}:y));await load()}catch(e){message('#notice',e.message)}}));if(!x.voided)c.append(button('Archivar',async()=>{if(!confirm('¿Archivar este código? Podrás reactivarlo después.'))return;try{const latest=await peelRows(key);await saveStudioSetting(key,latest.map(y=>y.id===x.id?{...y,voided:true,status:'archived'}:y));await load()}catch(e){message('#notice',e.message)}}));else c.append(button('Reactivar y reutilizar',async()=>{try{const latest=await peelRows(key);if(latest.some(y=>y.id!==x.id&&y.code===x.code&&!y.voided))throw Error('Ya existe otro código activo con ese nombre.');await saveStudioSetting(key,latest.map(y=>y.id===x.id?{...y,voided:false,status:'active'}:y));await load()}catch(e){message('#notice',e.message)}}));history.append(c)}if(!rows.length)history.append(empty('Todavía no hay promociones guardadas.'));
}

async function renderGrowthDesk(run,mode){
if(mode==='discounts')return renderPromotionDesk(run);
const finance=mode==='finance',key=finance?'pop_peel_expenses':'pop_peel_discount_plans';const [rows,orders,attempts]=await Promise.all([peelRows(key),finance?read('orders'):Promise.resolve([]),finance?orderRead('shop_checkout_attempts','order_id,payment_confirmed_at,stripe_session_id,analytics_traffic_class','order_id'):Promise.resolve([])]);if(run!==epoch||tab!==mode)return;view.replaceChildren();header(finance?'Finanzas del negocio':'Promociones',finance?'Registro de gastos y ventas brutas en USD.':'Planificador de códigos promocionales.');
if(finance){const commercial=studioCommercialOrders(orders,attempts),paid=commercial.visitor.filter(x=>String(x.currency).toUpperCase()==='USD'),gross=paid.reduce((n,x)=>n+Number(x.total_cents||0),0),cost=rows.filter(x=>!x.voided).reduce((n,x)=>n+Number(x.cents||0),0);studioMetrics([[money(gross),'Ventas de visitantes USD'],[money(cost),'Gastos anotados'],[money(gross-cost),'Diferencia comercial provisional'],[commercial.unclassified.length,'Pagos sin origen clasificado']]);view.append(el('p','studio-note','No es beneficio neto: faltan comisiones, impuestos y gastos no registrados. Los pagos internos, de prueba, bots y sin origen clasificado no se incluyen en ventas de visitantes. Consulta Pedidos para todos los pagos.'))}else view.append(el('p','studio-note','Borradores privados; no modifican precios ni aplican descuentos en Stripe.'));
const p=section(finance?'Registrar gasto':'Crear borrador'),form=el('div','grid');p.append(form);const name=peelInput(form,finance?'Concepto':'Código'),kind=peelSelect(form,finance?'Categoría':'Tipo',finance?['Herramientas','Comisiones Stripe','Publicidad','Materiales','Otros']:['Porcentaje','USD fijo']),amount=peelInput(form,finance?'Importe USD':'Valor','number'),start=peelInput(form,finance?'Fecha':'Inicio','date',easternDay(Date.now())),end=finance?null:peelInput(form,'Fin','date');amount.min='0.01';amount.step='0.01';const save=button('Guardar',async()=>{const n=Number(amount.value),title=name.value.trim(),code=title.toUpperCase();if(!title||!Number.isFinite(n)||n<=0||!start.value||(!finance&&(!/^[A-Z0-9_-]{3,30}$/.test(code)||!end.value||end.value<start.value||(kind.value==='Porcentaje'&&n>100)))){message('#notice','Comprueba todos los campos.');return}save.disabled=true;try{const latest=await peelRows(key);if(!finance&&latest.some(x=>x.code===code&&!x.voided))throw Error('Código duplicado');const item=finance?{id:crypto.randomUUID(),date:start.value,label:title,kind:kind.value,cents:Math.round(n*100),voided:false}:{id:crypto.randomUUID(),code,kind:kind.value,amount:n,start:start.value,end:end.value,voided:false};await saveStudioSetting(key,[...latest,item]);const verified=await studioSettingFresh(key);if(!Array.isArray(verified)||!verified.some(y=>y.id===item.id&&y.cents===item.cents&&y.label===item.label))throw Error('No se confirmó el registro.');await load();message('#notice','Registro guardado y verificado.','ok')}catch(e){message('#notice',e.message)}finally{save.disabled=false}},true);p.append(save);const l=section('Registros guardados');for(const x of rows.slice().reverse()){const c=card(finance?x.label:x.code,finance?x.date+' · '+money(x.cents)+' · '+x.kind:x.start+' – '+x.end+' · '+(x.kind==='Porcentaje'?x.amount+'%':money(x.amount*100)),x.voided?'Archivado':finance?'Registrado':'Borrador');if(!finance)c.append(studioCopy('Copiar código',x.code));if(!x.voided)c.append(button(finance?'Anular':'Archivar',async()=>{if(!confirm('¿Archivar este registro?'))return;try{const latest=await peelRows(key);await saveStudioSetting(key,latest.map(y=>y.id===x.id?{...y,voided:true}:y));const verified=await studioSettingFresh(key);if(!Array.isArray(verified)||!verified.some(y=>y.id===x.id&&y.voided===true))throw Error('No se confirmó la anulación.');await load();message('#notice','Registro anulado y verificado.','ok')}catch(e){message('#notice',e.message)}}));l.append(c)}if(!rows.length)l.append(empty('Todavía no hay registros.'))}

async function renderRecovery(run){
 const now=Date.now(),cutoff=new Date(now-30*86400000).toISOString();
 async function recentCarts(){const rows=[];for(let i=0;;i+=500){const {data,error}=await sb.from('shop_cart_activity').select('*').gte('updated_at',cutoff).order('updated_at',{ascending:false}).order('id').range(i,i+499);if(error)throw error;rows.push(...data);if(data.length<500)return rows}}
 const [orders,attempts,subs,history,carts,assets,packs]=await Promise.all([read('orders'),orderRead('shop_checkout_attempts','order_id,checkout_request_id,checkout_email,stripe_session_id,payment_confirmed_at,access_revoked_at','order_id'),read('shop_subscribers','*','consent_at'),peelRows('pop_peel_recovery_history'),recentCarts(),orderRead('shop_order_assets','order_id,public_id,title,quantity','public_id'),catalogRows('shop_packs','slug')]);if(run!==epoch||tab!=='recovery')return;
 const consent=new Map(subs.filter(x=>x.consent_at&&x.email_verified_at&&!x.unsubscribed_at).map(x=>[String(x.email||'').trim().toLowerCase(),x]));
 const by=new Map(attempts.map(x=>[x.order_id,x])),requests=new Set(attempts.map(x=>x.checkout_request_id).filter(Boolean)),reviewed=new Set(history.map(x=>x.order_id)),packNames=new Map(packs.map(x=>[x.slug,x.name_es])),assetMap=new Map();
 for(const x of assets){if(!assetMap.has(x.order_id))assetMap.set(x.order_id,[]);assetMap.get(x.order_id).push(x.title+' ×'+(x.quantity||1))}
 const entries=[];for(const o of orders){const a=by.get(o.id);if(!a||!a.stripe_session_id||Date.parse(o.created_at)<Date.parse(cutoff))continue;const age=now-Date.parse(o.created_at),email=String(a.checkout_email||'').trim().toLowerCase(),sub=consent.get(email),paid=['paid','fulfilled'].includes(o.status)&&!!a.payment_confirmed_at;
 const state=paid?'paid':o.status==='refunded'||a.access_revoked_at?'closed':o.status==='pending'&&!a.payment_confirmed_at?(age>=86400000?'stale':'checkout'):'closed';
 entries.push({id:o.id,type:'order',state,time:o.created_at,total:Number(o.total_cents||0),currency:o.currency,email,sub,items:assetMap.get(o.id)||[],reviewed:reviewed.has(o.id)})}
 for(const c of carts){if(c.request_id&&requests.has(c.request_id))continue;const singles=c.singles||[],ps=c.packs||[];if(!singles.length&&!ps.length)continue;const age=now-Date.parse(c.updated_at);entries.push({id:c.id,type:'cart',state:age<1800000?'active':age>=86400000?'idle':'paused',time:c.updated_at,total:Number(c.total_cents||0),currency:'USD',email:'',items:[...singles.map(x=>'Sticker · '+x),...ps.map(x=>'Pack · '+(packNames.get(x)||x))]})}
 entries.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));view.replaceChildren();header('Recuperación de ventas','Observa la actividad, identifica oportunidades y prepara seguimientos seguros.');
 const labels={active:'Carrito activo',paused:'Carrito en pausa',idle:'Carrito sin actividad ≥24 h',checkout:'Checkout reciente',stale:'Checkout sin pago registrado ≥24 h',paid:'Compra confirmada',closed:'Cerrado / otro estado'};
 const sum=rows=>rows.filter(x=>String(x.currency).toUpperCase()==='USD').reduce((n,x)=>n+x.total,0);
 const pending=entries.filter(x=>['checkout','stale'].includes(x.state)),ready=entries.filter(x=>x.state==='stale'&&x.sub&&!x.reviewed),anonymous=entries.filter(x=>x.type==='cart'),paid=entries.filter(x=>x.state==='paid');
 const top=el('section','panel recovery-overview');top.append(el('div','eyebrow','POP & PEEL · SALES RECOVERY'),el('h2','','Oportunidades de venta'),el('p','muted','Últimos 30 días · '+new Date(now).toLocaleString('es-US',{timeZone:'America/New_York'})+' ET'));studioMetrics([[money(sum(pending)),'Importe de checkouts sin pago registrado'],[pending.length,'Checkouts pendientes'],[ready.length,'Seguimientos por revisar'],[anonymous.length,'Carritos sin checkout']],top);top.append(el('p','muted','Importes potenciales, no ingresos ni ventas perdidas confirmadas. La edad del registro no confirma la expiración en Stripe.'));view.append(top);
 const funnel=section('Actividad del proceso de compra'),bars=el('div','recovery-bars'),den=Math.max(1,anonymous.length+pending.length+paid.length);
 for(const [label,rows] of [['Carritos sin checkout',anonymous],['Checkout sin pago registrado',pending],['Compras confirmadas',paid]]){const line=el('div','recovery-bar-row'),head=el('div','recovery-bar-label'),track=el('div','recovery-track'),fill=el('div','recovery-fill');head.append(el('span','',label),el('strong','',String(rows.length)));fill.style.width=(100*rows.length/den)+'%';track.append(fill);line.append(head,track);bars.append(line)}funnel.append(bars,el('p','muted','Estados registrados, no un embudo de visitantes únicos. No se mide tráfico sin carrito.'));
 const queue=section('Centro de seguimiento'),toolbar=el('div','bar'),filter=el('select'),search=el('input'),holder=el('div','recovery-list');search.type='search';search.placeholder='Buscar pedido, correo o diseño';for(const [v,t] of [['all','Toda la actividad'],['ready','Listos para revisar'],['stale','Checkout ≥24 h'],['checkout','Checkout reciente'],['active','Carritos activos'],['paused','Carritos en pausa'],['idle','Carritos ≥24 h'],['reviewed','Revisados'],['paid','Compras confirmadas']]){const o=el('option','',t);o.value=v;filter.append(o)}toolbar.append(filter,search,button('Actualizar',()=>load()));queue.append(toolbar,holder);
 const shop='https://thelaunchera.com/pop-and-peel/';
 async function verifyDraft(r){const [o,a,ss]=await Promise.all([sb.from('orders').select('status,is_test').eq('id',r.id).maybeSingle(),sb.from('shop_checkout_attempts').select('checkout_email,payment_confirmed_at,access_revoked_at,stripe_session_id').eq('order_id',r.id).maybeSingle(),read('shop_subscribers','*','consent_at')]);if(o.error||a.error||!o.data||!a.data||o.data.is_test||o.data.status!=='pending'||a.data.payment_confirmed_at||a.data.access_revoked_at||!a.data.stripe_session_id||String(a.data.checkout_email||'').trim().toLowerCase()!==r.email||!ss.some(x=>String(x.email||'').trim().toLowerCase()===r.email&&x.consent_at&&x.email_verified_at&&!x.unsubscribed_at))throw Error('El estado o consentimiento cambió. Actualiza antes de preparar un seguimiento.')}
 function draw(){const q=search.value.trim().toLowerCase(),v=filter.value;const rows=entries.filter(r=>(v==='all'||v==='ready'&&r.state==='stale'&&r.sub&&!r.reviewed||v==='reviewed'&&r.reviewed||r.state===v)&&(!q||[r.id,r.email,...r.items].join(' ').toLowerCase().includes(q)));holder.replaceChildren();for(const r of rows.slice(0,100)){const c=card((r.type==='cart'?'Carrito ':'Checkout ')+r.id.slice(0,8),money(r.total,r.currency)+' · '+date(r.time),labels[r.state]);c.classList.add('recovery-entry');const eligible=r.state==='stale'&&r.sub;
 c.append(el('p','muted',r.email||'Sin correo registrado · no se puede contactar'),el('p','',r.reviewed?'Seguimiento revisado (no enviado desde Studio)':eligible?'Consentimiento y correo verificados':r.type==='order'&&r.state==='stale'?'Sin consentimiento verificado · no enviar marketing':''));
 const d=el('details');d.append(el('summary','','Ver selección · '+r.items.length+' referencias'));for(const t of r.items)d.append(el('p','muted',t));c.append(d);
 if(eligible){const draft=r.sub.language==='es'?'Hola, ¿te quedaste con ganas de decorar algo bonito? Si necesitas ayuda para elegir tus stickers, estamos aquí. Puedes volver a explorar la tienda cuando quieras: '+shop:'Hi! Still dreaming up something cute? If you need a little help choosing your stickers, we’re here. Explore the shop whenever you’re ready: '+shop;const open=button('Preparar borrador',async()=>{open.disabled=true;try{await verifyDraft(r);if(run!==epoch)return;const box=el('div','recovery-draft'),ta=el('textarea');ta.rows=5;ta.value=draft;box.append(el('p','muted','Borrador manual · enlace a la tienda, no al carrito original. Verifica el pago en Stripe antes de enviar.'),ta,button('Copiar borrador',async()=>{try{await verifyDraft(r);await navigator.clipboard.writeText(ta.value);message('#notice','Borrador copiado. No se envió ningún email.','ok')}catch(e){message('#notice',e.message)}}));c.append(box)}catch(e){message('#notice',e.message)}finally{open.disabled=false}});c.append(open);if(!r.reviewed)c.append(button('Marcar revisado',async()=>{try{const latest=await peelRows('pop_peel_recovery_history');if(!latest.some(x=>x.order_id===r.id))await saveStudioSetting('pop_peel_recovery_history',[...latest,{id:crypto.randomUUID(),order_id:r.id,reviewed_at:new Date().toISOString()}]);await load()}catch(e){message('#notice',e.message)}}))}
 holder.append(c)}if(!rows.length){const e=el('div','recovery-empty');e.append(el('strong','','No hay registros en este filtro'),el('p','muted','Cuando haya actividad real aparecerá aquí. No se crean clientes ni pedidos ficticios.'));holder.append(e)}if(rows.length>100)holder.append(el('p','muted','100 de '+rows.length+' resultados · utiliza el buscador.'))}filter.onchange=search.oninput=draw;draw();
 const rules=section('Reglas de recuperación');rules.append(el('p','','30 minutos: actividad reciente. 24 horas: registro sin actividad o pago registrado. Solo se permite preparar borradores con correo y consentimiento verificados.'),el('p','muted','No se capturan correos de carritos anónimos. No hay envíos automáticos ni enlace individual de recuperación. Una sesión abierta o pendiente en la base no prueba que el cliente no haya pagado.'));studioQuick(rules,[['Ver actividad completa','activity'],['Pedidos y entregas','orders'],['Email marketing','email-marketing']]);
}
async function neonIntegrationSnapshots(){
 const unavailable=()=>Object.fromEntries(['instagram','resend','approvals','posts'].map(k=>[k,{data:null,error:true}]));
 try{
  const owner=user?.id,token=await requirePricingToken();
  if(!owner||user?.id!==owner||!token)return unavailable();
  const response=await fetch('https://downloads.thelaunchera.com/studio/api/v1/library?kind=integration_snapshots',{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  const data=await response.json().catch(()=>null);
  if(!response.ok||user?.id!==owner||!data||!['instagram','resend','approvals','posts'].every(k=>data[k]&&typeof data[k].error==='boolean'))return unavailable();
  return data;
 }catch{return unavailable();}
}
async function neonStorageRead(){
 const owner=user?.id,token=await requirePricingToken();
 if(!owner||user?.id!==owner||!token)throw Error('Sesión no disponible.');
 const response=await fetch('https://downloads.thelaunchera.com/studio/api/v1/library?kind=storage_read',{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
 const data=await response.json().catch(()=>null);
 if(!response.ok||user?.id!==owner||!Array.isArray(data?.inventory)||!Array.isArray(data?.events)||typeof data.r2_readable!=='boolean')throw Error('Inventario privado no disponible.');
 return data;
}
async function renderIntegrations(run){
 const legacySetting=fn=>Promise.resolve().then(fn).catch(()=>null);
 const [plan,welcome,promo,drop,snapshot,ops]=await Promise.all([legacySetting(()=>studioSettingFresh('pop_peel_instagram_calendar')),legacySetting(()=>studioSetting('pop_peel_email_campaign')),legacySetting(()=>studioSetting('pop_peel_promo_email_campaign')),legacySetting(()=>studioSetting('pop_peel_sticker_drop_campaign')),neonIntegrationSnapshots(),legacySetting(()=>studioSettingFresh('pop_peel_operations_snapshot'))]);
 const {approvals:queue,instagram:ig,resend:email,posts:postSnapshot}=snapshot;
 const stamp=at=>!at?'Sin fecha de captura':'Captura en Neon: '+date(at)+(Date.now()-Date.parse(at)>86400000?' · histórica (más de 24 h)':'');
 const flag=(setting,on,off)=>typeof setting?.send_enabled!=='boolean'?'sin confirmar':setting.send_enabled?on:off;
 if(run!==epoch||tab!=='integrations')return;
 view.replaceChildren();header('Integraciones','Conexiones y estado de funciones.');
 const summary=section('Estado operativo');const summaryGrid=el('div','grid');summary.append(summaryGrid);
 const tile=(name,description,items)=>{const c=card(name,description);for(const [label,fn] of items)c.append(button(label,fn));summaryGrid.append(c);};
 tile('Resend','Configuración registrada · bienvenida: '+flag(welcome,'activa','pausada')+' · promociones: '+flag(promo,'activas','pausadas')+' · novedades: '+flag(drop,'activas','sin activar')+'; no confirma envíos',[['Emails',()=>goStudio('email-marketing')],['Promociones',()=>goStudio('discounts')]]);
 tile('Notion · aprobaciones',queue.error||!queue.data?'Cola no disponible':queue.data.total+' aprobaciones registradas en Neon · '+queue.data.queued+' solicitudes en cola; no confirma escritura en Notion',[['Calendario',()=>goStudio('instagram')]]);
 tile('Instagram · @popandpeelstudio',ig.error||!ig.data?'Sin estadísticas verificadas':stamp(ig.data.synced_at),[['Estadísticas',()=>goStudio('analytics')]]);
 tile('Ventas y Stripe','Consulta el estado comercial en el panel de ventas.',[['Pedidos',()=>goStudio('orders')],['Finanzas',()=>goStudio('finance')]]);
 tile('Google Drive y R2','Originales, imágenes y transferencias privadas. Verifica cada operación antes de retirar archivos.',[['Biblioteca',()=>goStudio('stickers')],['Colecciones',()=>goStudio('collections')]]);
 tile('Correo · métricas',email.error||!email.data?'Sin caché disponible':stamp(email.data.synced_at),[['Estadísticas',()=>goStudio('analytics')]]);
 const posts=postSnapshot.data;
 tile('Metricool · publicaciones',postSnapshot.error||!posts?'Captura no disponible':posts.total+' publicaciones vinculadas · '+posts.scheduled+' programadas · '+posts.published+' publicadas · '+stamp(posts.synced_at),[['Ver publicaciones',()=>goStudio('instagram')]]);
 const operational=section('Programadores y transferencias');
 operational.append(el('p','muted',ops?.checked_at?'Última comprobación externa: '+date(ops.checked_at)+' · Captura puntual, no conexión en directo.':'Todavía no hay comprobación externa guardada.'));
 if(ops?.checked_at&&Date.now()-Date.parse(ops.checked_at)>86400000)operational.append(el('p','studio-note','Comprobación anterior a 24 horas; consulta el proveedor para el estado actual.'));
 const jobGrid=el('div','grid');operational.append(jobGrid);
 for(const job of Array.isArray(ops?.scenarios)?ops.scenarios:[]){const item=card(job.name,job.trigger==='instant'?'Por evento':job.trigger==='on-demand'?'Bajo demanda':'Programado',job.active?'Activo en última revisión':'Inactivo en última revisión');item.append(el('p','muted','Incidencias pendientes: '+job.incomplete));if(Number.isInteger(job.id))item.append(link('Abrir escenario en Make','https://us2.make.com/2964061/scenarios/'+job.id+'/edit'));jobGrid.append(item)}
 for(const job of Array.isArray(ops?.cron)?ops.cron:[]){const item=card(job.name,job.interval,job.active?'Activo en última revisión':'Pausado en última revisión');jobGrid.append(item)}
 const scope=section('Publicación en redes');
 scope.append(el('p','studio-note','La aprobación de Notion no programa automáticamente en Metricool. La cuenta verificada de Instagram es @popandpeelstudio. No se utilizan las demás redes de la marca de Metricool sin comprobar su identidad.'),el('p','muted','Crowdfire y PinPilot: no se confirmó un escenario de Make para estas conexiones; no se presentan como activos.'),link('Abrir Metricool','https://app.metricool.com/'),button('Ver calendario y aprobaciones',()=>goStudio('instagram')));


 {
  const inventorySection=section('Cloudflare R2 · Inventario registrado');
  const inventoryStatus=el('p','muted','Consultando Neon y acceso al bucket…'),inventoryRows=el('div','studio-list');
  const refresh=button('Actualizar inventario',loadInventory);
  async function loadInventory(){
   refresh.disabled=true;
   try{
    const data=await neonStorageRead();if(run!==epoch||tab!=='integrations')return;
    inventoryStatus.textContent=(data.r2_readable?'Acceso de listado R2 confirmado.':'No se pudo confirmar acceso de listado R2.')+' Inventario de Neon · no es facturación ni auditoría física de todos los objetos.';
    inventoryRows.replaceChildren();
    const labels={'pop-peel-originals':'Originales','pop-peel-previews':'Previews','pop-peel-card-delivery':'Tarjetas','pop-peel-games':'Juegos','pop-peel-planner-delivery':'Planners'};
    for(const x of data.inventory){const item=card(labels[x.bucket]||x.bucket,x.verified+' / '+x.total+' registros verificados · '+(x.verified_bytes/1048576).toFixed(2)+' MiB registrados');item.append(el('p','muted','Pendientes: '+x.pending+' · Copiados: '+x.copied+' · Fallidos: '+x.failed));inventoryRows.append(item);}
    if(!data.inventory.length)inventoryRows.append(el('p','muted','No hay registros disponibles.'));
   }catch(e){if(run===epoch&&tab==='integrations'){inventoryRows.replaceChildren();inventoryStatus.textContent=e.message||'Inventario no disponible.';}}
   finally{refresh.disabled=false;}
  }
  inventorySection.append(inventoryStatus,refresh,inventoryRows);loadInventory();
  const a=section('Reconciliación de transferencias históricas');
  const status=el('p','muted','Comprobando credenciales y acceso de lectura…');
  const progress=el('div','studio-note','La sincronización mostrará el avance de cada lote aquí. Puedes salir de esta pestaña; el proceso de esta pantalla se detendrá si se cierra o recarga.');
  a.append(el('p','','Conexión de archivos originales y previews. Las claves no se muestran; esta prueba no mueve ni elimina diseños.'),status,progress);
  const auditDetails=el('div','studio-list');a.append(auditDetails);
  const auto=el('p','ok','La reconciliación de stickers consulta Neon. Los audios de Natalia se comprueban directamente en R2. Ninguna de estas acciones inicia copias; la reproducción privada de planners aún requiere migración.');
  a.append(auto);
  let syncActive=false,syncFinished=false;
  const check=button('Verificar acceso de lectura R2',async()=>{
   if(syncActive||auditActive)return;
   check.disabled=true;status.textContent='Comprobando listado privado de R2…';
   try{const data=await neonStorageRead();if(run!==epoch||tab!=='integrations')return;status.textContent=data.r2_readable?'Acceso de listado R2 confirmado · sin escritura.':'No se pudo confirmar acceso R2.';message('#notice',status.textContent,data.r2_readable?'ok':'pending');}
   catch(e){status.textContent=e.message||'No se pudo verificar R2.'}
   finally{check.disabled=false}
  });
  a.append(check);
  const nataliaStatus=el('p','muted','Cuatro MP3 históricos · pendientes de comparar con sus originales.');
  const nataliaDetails=el('div','studio-list');
  const nataliaImport=button('Comprobar los audios de Natalia en R2',async()=>{
   if(syncActive||auditActive||check.disabled)return;
   syncActive=true;nataliaImport.disabled=true;retry.disabled=true;check.disabled=true;auditR2.disabled=true;
   const owner=user?.id;
   nataliaStatus.textContent='Leyendo los cuatro MP3 existentes, sin copiar ni generar archivos…';
   nataliaDetails.replaceChildren();
   try{
    const token=await requirePricingToken();
    if(!owner||user?.id!==owner||!token)throw Error('Sesión no disponible.');
    const response=await fetch('https://downloads.thelaunchera.com/studio/api/v1/library?kind=natalia_audio_inventory',{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
    const data=await response.json().catch(()=>null);
    if(run!==epoch||tab!=='integrations'||user?.id!==owner)return;
    const names=['softer-day-es.mp3','softer-day-en.mp3','close-day-es.mp3','close-day-en.mp3'];
    const labels={readback_confirmed:'Lectura confirmada',missing_object:'Archivo ausente',invalid_metadata:'Metadatos inválidos',changed_during_read:'Cambio durante lectura',invalid_mp3:'Cabecera MP3 inválida',read_error:'Error de lectura'};
    if(!response.ok||data?.source_comparison!=='not_performed'||!Array.isArray(data.rows)||data.rows.length!==4||data.rows.some((x,i)=>x?.name!==names[i]||!Object.hasOwn(labels,x.status)||(x.status==='readback_confirmed'?(!Number.isSafeInteger(x.bytes)||x.bytes<4||!/^[a-f0-9]{64}$/.test(x.sha256||'')):(x.bytes!==null||x.sha256!==null)))||data.confirmed!==data.rows.filter(x=>x.status==='readback_confirmed').length)throw Error('Inventario de audio no confirmado.');
    nataliaStatus.textContent=data.confirmed+'/4 audios leídos · huellas actuales calculadas · comparación con originales pendiente.';
    for(const x of data.rows){const row=el('div','studio-row');row.append(el('strong','',x.name),el('p','muted',labels[x.status]+(x.bytes?' · '+x.bytes+' bytes':'')));nataliaDetails.append(row);}
    const confirmed=data.rows.filter(x=>x.status==='readback_confirmed');
    if(confirmed.length)nataliaDetails.append(studioCopy('Copiar huellas SHA-256 actuales',confirmed.map(x=>x.name+' · '+x.bytes+' bytes · '+x.sha256).join('\n')));
    message('#notice',nataliaStatus.textContent,'pending');
   }catch(e){if(run===epoch&&tab==='integrations'&&user?.id===owner)nataliaStatus.textContent='Comprobación detenida · '+(e.message||'error desconocido');}
   finally{syncActive=false;nataliaImport.disabled=false;retry.disabled=false;check.disabled=false;auditR2.disabled=false;}
  });
  a.append(nataliaStatus,nataliaDetails);
  a.append(nataliaImport);
  const reconciliationStatus=el('p','muted','Consulta los pendientes registrados en Neon antes de considerar cualquier recuperación.');
  const retry=button('Comprobar transferencias pendientes',async()=>{
   if(syncActive||auditActive||check.disabled)return;
   syncActive=true;syncFinished=false;retry.disabled=true;check.disabled=true;nataliaImport.disabled=true;
   const owner=user?.id;
   reconciliationStatus.textContent='Reconciliando originales y previews registrados en Neon…';
   try{
    const data=await neonStorageRead();
    if(run!==epoch||tab!=='integrations'||!owner||user?.id!==owner)return;
    const buckets=['pop-peel-originals','pop-peel-previews'];
    const rows=buckets.map(bucket=>data.inventory.filter(x=>x.bucket===bucket));
    if(rows.some(x=>x.length!==1))throw Error('Inventario de stickers incompleto.');
    const entries=rows.map(x=>x[0]);
    if(entries.some(x=>!['total','verified','pending','copied','failed'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)||x.total!==x.verified+x.pending+x.copied+x.failed))throw Error('Conteos de reconciliación inconsistentes.');
    const total=entries.reduce((n,x)=>n+x.total,0),verified=entries.reduce((n,x)=>n+x.verified,0),pending=entries.reduce((n,x)=>n+x.pending+x.copied+x.failed,0);
    syncFinished=true;
    if(!total||!data.r2_readable){reconciliationStatus.textContent='No se pudo confirmar el inventario y acceso R2; no se inició ninguna transferencia.';message('#notice',reconciliationStatus.textContent,'pending');return;}
    reconciliationStatus.textContent=verified+'/'+total+' registros verificados · '+pending+' pendientes de reconciliación. '+(pending?'Requieren revisión de sus fuentes y hashes antes de transferir. No se iniciará una copia automática.':'No hay transferencias pendientes en el inventario registrado. No se inició ninguna copia.');
    message('#notice',reconciliationStatus.textContent,pending?'pending':'ok');
   }catch(e){if(run===epoch&&tab==='integrations'&&user?.id===owner)reconciliationStatus.textContent='Reconciliación no confirmada · '+(e.message||'error');}
   finally{syncActive=false;retry.disabled=false;check.disabled=false;nataliaImport.disabled=false;}
  });
  a.append(reconciliationStatus);
  a.append(retry);
  let auditActive=false;
  const auditR2=button('Auditar stickers con previews pendientes de migración',async()=>{
   if(auditActive||syncActive||check.disabled)return;
   auditActive=true;auditR2.disabled=true;retry.disabled=true;check.disabled=true;nataliaImport.disabled=true;
   const owner=user?.id,issues=[],labels={missing_ledger:'Sin registro de integridad',missing_object:'Objeto ausente en R2',integrity_mismatch:'Tamaño, formato o SHA-256 distinto',invalid_ledger:'Registro inconsistente',audit_error:'Error de lectura'};
   let checked=0,verified=0,legacyVerified=0,total=null,revision=null,offset=0,batches=0;
   auditDetails.replaceChildren();
   status.textContent='Auditoría física de R2 · solo lectura';
   progress.textContent='Comprobando originales y previews registrados (v5 o v4 verificado); no se modifica ningún archivo.';
   try{
    const token=await requirePricingToken();if(!owner||user?.id!==owner||!token)throw Error('Sesión no disponible.');
    while(true){
     if(run!==epoch||tab!=='integrations'||user?.id!==owner)return;
     const response=await fetch('https://downloads.thelaunchera.com/studio/api/v1/library?kind=storage_physical_audit&offset='+offset,{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
     const data=await response.json().catch(()=>null);
     if(run!==epoch||tab!=='integrations'||user?.id!==owner)return;
     if(!response.ok||!Number.isSafeInteger(data?.total)||data.total<0||data.total>100000||data.offset!==offset||!/^[a-f0-9]{32}$/.test(data.revision||'')||!Array.isArray(data.results)||data.checked!==data.results.length||data.checked!==2*Math.min(5,Math.max(0,data.total-offset))||data.next!==(offset+5<data.total?offset+5:null))throw Error('Página de auditoría no confirmada.');
     if(total!==null&&(total!==data.total||revision!==data.revision))throw Error('El catálogo cambió; vuelve a iniciar la auditoría.');
     total=data.total;revision=data.revision;batches++;
     for(const item of data.results){if(typeof item.id!=='string'||!['original','preview'].includes(item.kind)||!(item.status==='verified_physical'||item.status==='verified_legacy_v4'&&item.kind==='preview'||Object.hasOwn(labels,item.status)))throw Error('Resultado de auditoría inválido.');checked++;if(item.status==='verified_physical')verified++;else if(item.status==='verified_legacy_v4'){verified++;legacyVerified++;}else issues.push(item);}
     progress.textContent='Comprobados: '+checked+'/'+(total*2)+' · SHA-256 confirmado: '+verified+' · Previews v4 verificados: '+legacyVerified+' · Incidencias: '+issues.length;
     if(data.next===null)break;offset=data.next;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    }
    if(checked!==total*2)throw Error('Auditoría incompleta.');
    status.textContent='Auditoría terminada · '+verified+' objetos confirmados (incluye '+legacyVerified+' previews v4 verificados físicamente) · '+issues.length+' incidencias.';
    message('#notice',status.textContent,issues.length?'pending':'ok');
    if(issues.length){const details=el('details','studio-audit-issues');details.open=true;details.append(el('summary','','Ver '+issues.length+' incidencias'));for(const item of issues){const row=el('div','studio-row');row.append(el('strong','',item.id),el('p','muted',(item.kind==='original'?'Original':'Preview registrado')+' · '+labels[item.status]));details.append(row);}auditDetails.append(details,studioCopy('Copiar incidencias',issues.map(x=>x.id+' / '+x.kind+' · '+x.status).join('\n')));}
    else auditDetails.append(el('p','ok','No hay incidencias en el filtro auditado.'));
   }catch(e){status.textContent='Auditoría detenida · '+(e.message||'error');progress.textContent='Avance parcial: '+checked+' objetos · '+batches+' lotes. No se modificaron archivos.';}
   finally{auditActive=false;auditR2.disabled=false;retry.disabled=false;check.disabled=false;nataliaImport.disabled=false;}
  });
  inventorySection.append(auditR2,status,progress,auditDetails);
  neonStorageRead().then(data=>{if(run===epoch&&!syncActive&&!syncFinished&&!auditActive&&!check.disabled)status.textContent=data.r2_readable?'Acceso de listado R2 confirmado.':'Conexión R2 no confirmada.';}).catch(()=>{if(run===epoch&&!syncActive&&!syncFinished&&!auditActive)status.textContent='No se pudo consultar R2.';});
 }
 {
  const auditSection=section('Trazabilidad de archivos · origen real');
  auditSection.append(el('p','studio-note','Historial compacto: agrupa las entregas repetidas por archivo y conserva cada registro dentro de su detalle. Se actualiza automáticamente cada 12 horas.'));
  const auditMeta=el('p','muted','Cargando historial…');
  const auditList=el('div','studio-list audit-compact-list');
  const refreshAudit=button('Actualizar ahora',loadAudit);
  if(auditRefreshTimer)clearInterval(auditRefreshTimer);
  async function loadAudit(){
   refreshAudit.disabled=true;
   if(!auditList.childElementCount)auditList.replaceChildren(el('p','muted','Consultando entregas…'));
   try{
    const snapshot=await neonStorageRead(),data=snapshot.events;
    if(run!==epoch||tab!=='integrations')return;
    auditList.replaceChildren();
    if(!data?.length){auditList.append(el('p','muted','Todavía no hay entregas registradas por los endpoints instrumentados.'));auditMeta.textContent='Sin registros · próxima actualización en 12 horas';return}
    const groups=new Map();
    for(const item of data){
     const key=[item.asset_path,item.consumer].join('::');
     if(!groups.has(key))groups.set(key,[]);
     groups.get(key).push(item);
    }
    for(const items of groups.values()){
     const latest=items[0],when=new Date(latest.created_at).toLocaleString('es-US');
     const row=el('div','studio-row audit-compact-row');
     row.append(el('strong','',latest.asset_path+' · '+latest.consumer));
     row.append(el('p','muted','Última entrega: '+latest.source+(latest.input_source?' · Entrada: '+latest.input_source:'')+' · '+latest.outcome+' · '+(latest.bytes??'—')+' bytes · '+when+(items.length>1?' · '+items.length+' registros agrupados':'')));
     if(items.length>1||latest.trace_id){
      const details=document.createElement('details');details.className='audit-record-details';
      const summary=document.createElement('summary');summary.textContent='Ver '+items.length+' registro'+(items.length===1?'':'s')+' de este archivo';details.append(summary);
      for(const item of items){
       const record=el('p','studio-note',''+new Date(item.created_at).toLocaleString('es-US')+' · '+item.source+(item.input_source?' · Entrada: '+item.input_source:'')+' · '+item.outcome+' · '+(item.bytes??'—')+' bytes · ID: '+(item.trace_id||'—'));
       details.append(record);
      }
      row.append(details);
     }
     auditList.append(row);
    }
    auditMeta.textContent=groups.size+' archivos · '+data.length+' eventos mostrados de '+snapshot.event_count+' registrados en Neon · Último evento: '+(snapshot.latest_event?date(snapshot.latest_event):'sin fecha')+' · Historial registrado, no actividad en directo';
   }catch(e){auditList.replaceChildren(el('p','error','No se pudo cargar el historial: '+(e.message||'error')));auditMeta.textContent='No se pudo actualizar. Puedes volver a intentarlo.'}
   finally{refreshAudit.disabled=false}
  }
  if(!document.getElementById('pp-audit-compact-style')){
   const style=el('style');style.id='pp-audit-compact-style';style.textContent='.audit-compact-list{gap:8px}.audit-compact-row{padding:10px 12px!important;gap:4px!important}.audit-compact-row>strong{font-size:13px;line-height:1.35;overflow-wrap:anywhere}.audit-compact-row>p{font-size:12px;line-height:1.4;margin:0}.audit-record-details{margin-top:3px;font-size:12px}.audit-record-details summary{cursor:pointer;color:var(--muted,#777);padding:4px 0}.audit-record-details .studio-note{margin:4px 0;overflow-wrap:anywhere}';document.head.append(style);
  }
  auditSection.append(auditMeta,refreshAudit,auditList);view.append(auditSection);
  loadAudit();
  auditRefreshTimer=setInterval(()=>{if(run===epoch&&tab==='integrations')loadAudit()},12*60*60*1000);
 }
 for(const [name,desc,url] of [['Notion','Plan importado: '+(plan?.posts?.length||0)+' publicaciones. Aprobaciones en cola privada con estado de entrega a Make; la escritura en Notion necesita confirmación independiente.',plan?.calendar_url],['Metricool','Usa exclusivamente la cuenta Instagram @popandpeelstudio; verifica la red conectada antes de programar. El ID de la cola no implica publicación.','https://app.metricool.com/'],['Stripe','Checkout existente. Los códigos promocionales se validan en Supabase y el total final llega a Stripe. Las comisiones se revisan por separado.','https://dashboard.stripe.com/'],['Tráfico y búsquedas','Consulta Estadísticas para visitas, fuentes, búsquedas y ventas disponibles; los datos parciales se identifican allí.',''],['Peel Assistant','Motor por reglas y backend privado compatible con Groq y OpenAI.','https://supabase.com/dashboard/project/ulmjngflopipcradglno/functions/secrets']]){
  const p=section(name);p.append(el('p','',desc));if(url)p.append(link('Abrir '+name,url));
  if(name==='Tráfico y búsquedas')p.append(button('Ver estadísticas',()=>goStudio('analytics')));if(name==='Notion')p.append(button('Ver aprobaciones',()=>goStudio('instagram')));if(name==='Peel Assistant'){
   const status=el('p','muted','Comprobando configuración…');p.append(status);
   const check=button('Comprobar conexión IA',async()=>{
    check.disabled=true;status.textContent='Comprobando…';
    try{const {data,error}=await sb.functions.invoke('pop-peel-assistant',{body:{question:'Responde únicamente: Conexión IA correcta.'}});if(error)throw Error(await peelAIError(error));if(!data?.answer)throw Error('Respuesta vacía.');status.textContent='Consulta real completada · '+(data.provider||'IA')+'. '+data.answer;}
    catch(e){status.textContent=e.message}
    finally{check.disabled=false}
   });
   p.append(check);
   sb.functions.invoke('pop-peel-assistant',{body:{action:'status'}}).then(async({data,error})=>{if(run!==epoch)return;status.textContent=error?await peelAIError(error):data?.configured?'Clave detectada · '+data.provider+' (falta probar consulta real).':'Clave no detectada. Guarda GROQ_API_KEY en los Secrets de Pop & Peel.'}).catch(()=>{if(run===epoch)status.textContent='No se pudo consultar el estado.'});
  }
 }
}

async function peelAIError(error){try{const response=error.context;if(response&&typeof response.json==='function'){const body=await response.json();if(typeof body?.error==='string'){const known={unauthorized:'Tu sesión expiró. Inicia sesión de nuevo.',forbidden:'Tu cuenta no tiene permiso de administrador.',origin:'Origen no autorizado.'};return known[body.error]||body.error;}}}catch{}return 'No se pudo conectar con Peel Assistant. Comprueba tu conexión y vuelve a intentar.';}

const plannerReviewAssets={"everyday":{"pdf_en":"https://drive.google.com/file/d/1lRS0CxY9jhStSX0sbzSWiWEiGko7lZ60/view?usp=drivesdk","png_en":"https://drive.google.com/file/d/1oiak2AzHjE7QRIKOgq3kv8ol09_Wlnb6/view?usp=drivesdk","pdf_es":"https://drive.google.com/file/d/1wqQvKN7s8yiLF4D4hAFJji16juPjmEXf/view?usp=drivesdk","png_es":"https://drive.google.com/file/d/1mosNDk3kiSFBNy1xHD3SK54bMPMdHVKY/view?usp=drivesdk"},"wellness":{"pdf_en":"https://drive.google.com/file/d/1HbVWzyAkVNTrrid0oHK-lCnWvbwatvHz/view?usp=drivesdk","png_en":"https://drive.google.com/file/d/1Hoo05jza-LB4iiwU8vl8qHO1n2AELrJM/view?usp=drivesdk","pdf_es":"https://drive.google.com/file/d/1cddV5wnwfa0GxF5Ot8l5hC2tKOYuWrlC/view?usp=drivesdk","png_es":"https://drive.google.com/file/d/1vBju8SRk4pog5Dm7bip1-0MD1D8yRHKg/view?usp=drivesdk"},"creative":{"pdf_en":"https://drive.google.com/file/d/1nMZIN62gZ2gbrhDYdj75NE_46g-eqtP4/view?usp=drivesdk","png_en":"https://drive.google.com/file/d/1GougewrUEf7PQrfV193-7nL1IO6LrlQc/view?usp=drivesdk","pdf_es":"https://drive.google.com/file/d/1fo4WJExpqFCkDCvq0auWCNz6_KqiJse-/view?usp=drivesdk","png_es":"https://drive.google.com/file/d/1VXvqO8J2UHNDJV23IZnqp7Th6Nd0s74C/view?usp=drivesdk"},"money":{"pdf_en":"https://drive.google.com/file/d/11KmYcVW3WYTMRFCubFDd6OqIr1MDtzcy/view?usp=drivesdk","png_en":"https://drive.google.com/file/d/1tVVidMcBG1Wc9sBjeJyik5_Pb2C6MT3G/view?usp=drivesdk","pdf_es":"https://drive.google.com/file/d/1es8epfKGtJLo9oL5CD8iKalk1hSGYjE4/view?usp=drivesdk","png_es":"https://drive.google.com/file/d/1xChPd_vX50F7CzTuq1PYWcqG2OTqYa8M/view?usp=drivesdk"}};
async function renderPlannerCommerce(run){
 const key='pop_peel_planner_commerce_draft', [cfg,packs,live]=await Promise.all([studioSetting(key),catalogRows('shop_packs','slug'),studioSetting('pop_peel_planner_checkout_ready')]);if(run!==epoch||tab!=='planners')return;if(!cfg||!Array.isArray(cfg.products))throw Error('Configuración de planners no disponible.');view.replaceChildren();header('Digital Planners','Precios editables y regalos con packs de stickers.');view.append(el('p','studio-note',live===true?'Precios dinámicos. Las nuevas compras usan los importes guardados aquí. Los regalos tienen importe $0 y se entregan con el pedido.':'Checkout en preparación. Se guardan precios y regalos, pero no se aceptan pagos todavía.'));

 studioMetrics([[cfg.products.length,'Planners'],[Array.isArray(cfg.gifts)?cfg.gifts.length:0,'Reglas de regalo'],[live===true?'Activo':'Pendiente','Checkout']]);studioQuick(view,[['Games','games'],['Promociones','discounts'],['Pedidos','orders']]);const previews=section('Fotografías de planners');
 previews.append(el('p','muted','Selecciona una imagen PNG, JPG o WebP (máximo 20 MB). Se publica en la tienda al guardar.'));
 const previewGrid=el('div','studio-planner-grid');previews.append(previewGrid);
 for(const [id,name] of [['everyday','My Everyday Planner'],['wellness','The Wellness Club'],['creative','The Creative Planner'],['money','Money & Goals'],['wedding','Wedding Planner']]){
  const panel=card(name,'Fotografía comercial',''),url='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-planner-preview/'+id;
  const fallback='/pop-and-peel/planners/previews/'+id+'-preview-approved.jpg';
  const img=el('img');img.alt=name;img.style.cssText='width:100%;height:220px;object-fit:contain;border-radius:12px';img.onerror=()=>{img.onerror=null;img.src=fallback};img.src=url;
  const input=el('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';input.style.cssText='width:100%;min-height:44px';input.setAttribute('aria-label','Seleccionar fotografía de '+name);
  const status=el('p','muted');status.setAttribute('role','status');let selected=null;
  const save=button('Guardar / reemplazar imagen',async()=>{if(!selected)return;save.disabled=true;input.disabled=true;status.textContent='Guardando y verificando en R2…';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'pending');try{const {data,error}=await sb.auth.getSession();if(error||!data.session)throw Error('Inicia sesión nuevamente.');const body=new FormData();body.append('file',selected);const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token},body});const result=await response.json();if(!response.ok||!result.ok)throw Error('No se pudo confirmar la publicación (HTTP '+response.status+').');const publishedUrl=url+'?v='+Date.now();const verification=await fetch(publishedUrl,{cache:'no-store'});if(!verification.ok||!String(verification.headers.get('content-type')||'').startsWith('image/'))throw Error('Guardado aceptado, pero la imagen pública no pudo verificarse. Actualiza antes de volver a subir.');img.onerror=()=>{img.onerror=null;img.src=fallback};img.src=publishedUrl;selected=null;input.value='';status.textContent='Imagen guardada y vista pública comprobada.';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'ok')}catch(e){status.textContent=e.message||'No se pudo verificar la imagen.';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'error')}finally{input.disabled=false;save.disabled=!selected}},true);save.disabled=true;save.style.minHeight='44px';
  input.onchange=()=>{selected=null;save.disabled=true;const file=input.files?.[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size<128||file.size>20*1024*1024){status.textContent='Selecciona un PNG, JPG o WebP válido de hasta 20 MB.';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'error');return}const reader=new FileReader();reader.onload=()=>{if(input.files?.[0]!==file)return;img.onerror=()=>{selected=null;save.disabled=true;status.textContent='No se pudo abrir la imagen.';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'error')};img.src=reader.result;selected=file;save.disabled=false;status.textContent='Vista previa sin publicar.'};reader.onerror=()=>{status.textContent='No se pudo leer el archivo.';if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'error')};reader.readAsDataURL(file)};
  panel.append(img,input,status,save);previewGrid.append(panel);
 }
 const priceDisclosure=el('details','workspace-disclosure');priceDisclosure.append(el('summary','','Editar precios'));const p=section('Precios en USD'),fields=new Map(),giftRules=Array.isArray(cfg.gifts)?cfg.gifts.map(x=>({...x})):[];p.append(el('p','muted','Mini Planner gratuito · $0.00. La colección completa incluye los cuatro planners completos, salvo que decidas cambiar el producto antes de publicar.'));
 function priceField(label,cents,parent){const lab=el('label','',label),i=el('input');i.type='number';i.min='0.50';i.max='9999.99';i.step='.01';i.value=(Number(cents)/100).toFixed(2);i.setAttribute('aria-label',label);lab.append(i);parent.append(lab);return i}
 const grid=el('div','studio-planner-grid');for(const x of cfg.products){const c=card(x.name,'PDF interactivo · HTML + PDF + stickers',live===true?'Disponible':'En preparación');const pdf=priceField('PDF',x.pdf_cents,c),full=priceField('Premium',x.full_cents,c);fields.set(x.id,{pdf,full});const open=link('Abrir planner completo ↗','https://thelaunchera.com/pop-and-peel/planners/'+encodeURIComponent(x.id)+'/');open.target='_blank';open.rel='noopener';c.append(open);const docs=el('details');docs.append(el('summary','','Archivos privados para revisión'));const links=el('div','bar');const a=plannerReviewAssets[x.id];if(a)for(const [k,label] of [['pdf_en','PDF nuevo EN'],['pdf_es','PDF nuevo ES'],['png_en','Stickers EN'],['png_es','Stickers ES']]){const l=link(label,a[k]);l.target='_blank';l.rel='noopener noreferrer';links.append(l)}docs.append(links,el('p','muted','PDF rediseñado v2 de Drive para revisión; la entrega comercial aún debe comprobarse contra esta versión.'));c.append(docs);grid.append(c)}p.append(grid);const bundle=priceField('Colección completa (4 premium)',cfg.bundle_cents,p);const shortcuts=el('div','bar');for(const [label,url] of [['Abrir Mini Planner · Gratis','https://thelaunchera.com/pop-and-peel/planners/mini/'],['Ver colección completa','https://thelaunchera.com/pop-and-peel/planners/'],['Abrir Card Club','https://thelaunchera.com/pop-and-peel/cards/']]){const l=link(label,url);l.target='_blank';l.rel='noopener noreferrer';shortcuts.append(l)}p.append(shortcuts);
 p.before(priceDisclosure);priceDisclosure.append(p);const g=section('Regalos con packs de stickers');g.append(el('p','muted','Prepara una regla por colección. El regalo tendrá coste $0 para el comprador; el importe del pack no cambia. Los regalos se aplican a las nuevas compras cuando el checkout de planners está activo.'));const list=el('div','studio-planner-grid'),bar=el('div','bar'),pack=el('select'),product=el('select'),format=el('select');function opt(select,value,label){const o=el('option','',label);o.value=value;select.append(o)}opt(pack,'','Selecciona un pack');for(const x of packs.filter(x=>x.published&&x.sale_enabled))opt(pack,x.slug,x.name_es+' · '+money(x.price_cents));for(const x of cfg.products)opt(product,x.id,x.name);opt(format,'pdf','PDF interactivo');opt(format,'full','Premium completo');pack.setAttribute('aria-label','Pack de stickers');product.setAttribute('aria-label','Planner de regalo');format.setAttribute('aria-label','Formato de regalo');bar.append(pack,product,format,button('Añadir regla',()=>{if(!pack.value){message('#notice','Selecciona un pack.');return}if(giftRules.some(x=>x.pack_slug===pack.value)){message('#notice','Ya hay una regla para este pack. Quita la anterior para cambiarla.');return}giftRules.push({pack_slug:pack.value,planner_id:product.value,format:format.value});drawGifts()}));g.append(bar,list);
 function drawGifts(){list.replaceChildren();for(const [i,r] of giftRules.entries()){const c=card(packs.find(x=>x.slug===r.pack_slug)?.name_es||r.pack_slug,(cfg.products.find(x=>x.id===r.planner_id)?.name||r.planner_id)+' · '+(r.format==='full'?'Premium':'PDF')+' · $0.00',live===true?'Regla activa':'Regla pendiente');c.append(button('Quitar regla',()=>{giftRules.splice(i,1);drawGifts()}));list.append(c)}if(!giftRules.length)list.append(el('p','muted','Todavía no has elegido regalos.'))}drawGifts();
 function cents(i){const s=i.value.trim();if(!/^\d+(?:\.\d{1,2})?$/.test(s))throw Error('Introduce precios válidos con hasta dos decimales.');const n=Math.round(Number(s)*100);if(!Number.isSafeInteger(n)||n<50||n>999999)throw Error('Precio mínimo $0.50; usa Regalos para un coste de $0.');return n}
 const save=button('Guardar precios y reglas',async()=>{try{const products=cfg.products.map(x=>({...x,pdf_cents:cents(fields.get(x.id).pdf),full_cents:cents(fields.get(x.id).full)}));if(products.some(x=>x.full_cents<x.pdf_cents))throw Error('Premium no puede costar menos que su PDF.');const next={...cfg,products,bundle_cents:cents(bundle),gifts:giftRules,mini_cents:0,checkout_enabled:live===true,updated_at:new Date().toISOString()};save.disabled=true;await saveStudioSetting(key,next);const verified=await studioSettingFresh(key);if(verified?.updated_at!==next.updated_at||verified?.bundle_cents!==next.bundle_cents||!next.products.every(x=>verified.products?.some(y=>y.id===x.id&&y.pdf_cents===x.pdf_cents&&y.full_cents===x.full_cents)))throw Error('No se confirmó el guardado de precios.');if(!Array.isArray(verified.gifts)||verified.gifts.length!==next.gifts.length||!next.gifts.every(x=>verified.gifts.some(y=>y.pack_slug===x.pack_slug&&y.planner_id===x.planner_id&&y.format===x.format)))throw Error('No se confirmó el guardado de regalos.');message('#notice',live===true?'Precios y regalos guardados y verificados.':'Precios y reglas guardados en preparación y verificados.','ok')}catch(e){message('#notice',e.message)}finally{save.disabled=false}},true);view.append(save);
 const check=section('Entrega digital');check.append(el('p','',live===true?'El correo de cada pedido contiene un enlace privado para acceder a los HTML y descargar los PDF y stickers incluidos.':'Entrega privada preparada; falta habilitar el checkout.'),el('p','muted','Los importes se verifican en el servidor y una sesión Stripe ya abierta conserva el total original.'),link('Ver tienda de planners','https://thelaunchera.com/pop-and-peel/planners/'));
}
