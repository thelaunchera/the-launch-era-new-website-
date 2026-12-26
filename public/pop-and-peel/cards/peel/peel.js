/* Carries a peel card between the editor, the private order storage and the person who opens it.
   All photos of one card travel in a single private JPEG sheet; cut-out stickers keep their shape in a mask next to it. */
window.PopPeelPeel=(()=>{
 const HOME='/pop-and-peel/cards/peel/',V='20261226-1',OCC=['cumple','boda','navidad','baby','genero','nuevo','quince','grado'],W=1080,H=1620,LIMIT=350000;
 const MAIN=[720,1080],CELL=360,cell=i=>i<3?[720,i*CELL]:[(i-3)*CELL,1080],mask=i=>[i*180,1440];
 const is=c=>!!c&&typeof c.id==='string'&&c.id.startsWith('peel-')&&OCC.includes(c.id.slice(5));
 const names={cumple:['Birthday','Cumpleaños'],boda:['Wedding','Boda'],navidad:['Christmas','Navidad'],baby:['Baby shower','Baby shower'],genero:['Gender reveal','Gender reveal'],nuevo:['New Year','Año Nuevo'],quince:['Quinceañera','Quinceañera'],grado:['Graduation','Graduación']};
 const image=u=>new Promise((y,n)=>{const i=new Image;i.onload=()=>y(i);i.onerror=()=>n(Error('Image unavailable'));i.src=u});
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const fit=(i,w,h)=>{const k=Math.min(w/i.naturalWidth,h/i.naturalHeight);return[Math.max(1,Math.round(i.naturalWidth*k)),Math.max(1,Math.round(i.naturalHeight*k))]};
 const bytes=u=>Math.floor((u.length-u.indexOf(',')-1)*3/4);
 const text=(v,n)=>String(v||'').slice(0,n);
 async function sheet(S){
  const c=canvas(W,H),x=c.getContext('2d'),info={slots:[]};x.fillStyle='#fff';x.fillRect(0,0,W,H);
  if(S.photo){const i=await image(S.photo),[w,h]=fit(i,...MAIN);x.drawImage(i,0,0,w,h);info.photo=[w,h]}
  for(let n=0;n<6;n++){const s=S.slots[n];if(!s.photo){info.slots.push(null);continue}
   const i=await image(s.photo),[w,h]=fit(i,CELL,CELL),[a,b]=cell(n);x.drawImage(i,a,b,w,h);info.slots.push({size:[w,h],cut:!!s.cut});
   if(s.cut){const m=canvas(180,180),g=m.getContext('2d');g.drawImage(i,0,0,w/2,h/2);g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,180,180);g.globalCompositeOperation='destination-over';g.fillStyle='#000';g.fillRect(0,0,180,180);x.drawImage(m,...mask(n))}}
  if(!info.photo&&!info.slots.some(Boolean))return{info,data:''};
  for(const k of [1,.85,.7]){let d=c;if(k<1){d=canvas(Math.round(W*k),Math.round(H*k));d.getContext('2d').drawImage(c,0,0,d.width,d.height)}
   for(const q of [.86,.78,.7,.6]){const u=d.toDataURL('image/jpeg',q);if(bytes(u)<=LIMIT)return{info,data:u}}}
  throw Error('photos_too_large');
 }
 /* what the shop stores: plain text and fixed choices, checked again on the server */
 async function settings(S){
  const {info,data}=await sheet(S);
  const peel={v:1,occ:S.occ,kick:text(S.kick,30),title:text(S.title,34),plate:text(S.plate,20),paper:text(S.paper,20),font:S.font,song:S.song,baby:S.baby,date:text(S.date,10),time:text(S.time,5),place:text(S.place,120),phone:String(S.phone||'').replace(/[^0-9+() .-]/g,'').slice(0,20),
   crop:{z:+S.crop.z,x:+S.crop.x,y:+S.crop.y},...(info.photo?{photo:info.photo}:{}),
   slots:S.slots.map((s,i)=>({st:s.st,note:text(s.note,90),...(info.slots[i]?{size:info.slots[i].size,...(info.slots[i].cut?{cut:true}:{})}:{})})),
   spots:S.spots.map(p=>p.map(n=>Math.round(Math.min(120,Math.max(-20,n))*10)/10))};
  return{peel,...(data?{back:{photo:data}}:{}),...(S.audio?{audioKind:'music'}:{})};
 }
 async function state(card){
  const p=card.extras&&card.extras.peel;if(!is(card)||!p||card.id!=='peel-'+p.occ)throw Error('Invalid peel card');
  const S={occ:p.occ,lang:card.lang==='es'?'es':'en',kick:p.kick,to:card.to,title:p.title,by:card.from,msg:card.message,plate:p.plate,paper:p.paper,font:p.font,song:p.song,baby:p.baby,date:p.date,time:p.time,place:p.place,phone:p.phone,crop:p.crop,spots:p.spots,photo:'',audio:card.extras.audioData||'',slots:p.slots.map(s=>({st:s.st,note:s.note,photo:'',cut:!!s.cut}))};
  if(!p.photo&&!p.slots.some(s=>s.size))return S;
  if(!/^data:image\/jpeg;base64,/.test(card.extras.sheet||''))throw Error('Photos unavailable');
  const i=await image(card.extras.sheet),k=i.naturalWidth/W;
  const cut=(a,b,w,h)=>{const c=canvas(w,h);c.getContext('2d').drawImage(i,a*k,b*k,w*k,h*k,0,0,w,h);return c};
  if(p.photo)S.photo=cut(0,0,...p.photo).toDataURL('image/jpeg',.92);
  p.slots.forEach((s,n)=>{if(!s.size)return;const[w,h]=s.size,c=cut(...cell(n),w,h);
   if(s.cut){const x=c.getContext('2d'),d=x.getImageData(0,0,w,h),m=canvas(w,h),g=m.getContext('2d'),[a,b]=mask(n);g.drawImage(i,a*k,b*k,w/2*k,h/2*k,0,0,w,h);const e=g.getImageData(0,0,w,h).data;for(let q=0;q<e.length;q+=4)d.data[q+3]=Math.max(0,Math.min(255,(e[q]-28)*1.28));x.putImageData(d,0,0)}
   S.slots[n].photo=c.toDataURL(s.cut?'image/png':'image/jpeg',.9)});
  return S;
 }
 let ready;const load=()=>ready||(ready=new Promise((y,n)=>{
  const css=(h)=>{const l=document.createElement('link');l.rel='stylesheet';l.href=h;document.head.append(l);return l};
  css('https://fonts.googleapis.com/css2?family=Bowlby+One&family=Cormorant+Garamond:wght@600;700&family=Great+Vibes&family=Nunito:wght@600;800&family=Playfair+Display:wght@700&display=swap');
  const own=css(HOME+'card.css?v='+V),s=document.createElement('script');let left=2;const ok=()=>--left||y();
  own.onload=ok;own.onerror=n;s.onload=ok;s.onerror=n;s.src=HOME+'card.js?v='+V;document.head.append(s)}).catch(e=>{ready=null;throw e}));
 /* full screen card. close:true adds a way back for the buyer's order page */
 async function open(card,o={}){
  const S=await state(card);if(!window.PPCard)await load();
  const es=card.lang==='es',box=document.createElement('div'),host=document.createElement('div');box.className='pp-peel-open';box.setAttribute('role','region');box.setAttribute('aria-label',es?'Tu tarjeta':'Your card');
  box.style.cssText='position:fixed;inset:0;z-index:2147483000;background:#3d0a18';host.style.cssText='height:100%;width:min(100%,60vh);min-width:min(100%,340px);margin:auto';box.append(host);
  const was=document.body.style.overflow;document.body.style.overflow='hidden';document.body.append(box);host._pc=PPCard(host,S,{base:HOME+'img/'});
  const shut=()=>{host._pc.destroy();box.remove();document.body.style.overflow=was;removeEventListener('keydown',esc)},esc=e=>{if(e.key==='Escape'&&o.close)shut()};
  if(o.close){const b=document.createElement('button');b.type='button';b.textContent=es?'Cerrar':'Close';b.style.cssText='position:absolute;left:10px;top:10px;z-index:3;min-height:44px;margin:0;padding:0 18px;border:0;border-radius:22px;background:#fff;color:#3b1a26;font:800 15px Nunito,system-ui,sans-serif;cursor:pointer';b.onclick=shut;box.append(b);addEventListener('keydown',esc);b.focus({preventScroll:true})}
  return{close:shut};
 }
 return{is,names,settings,state,open,HOME,V};
})();
