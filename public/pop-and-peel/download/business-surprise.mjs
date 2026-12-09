// Independent gift view; does not read or modify private paid-order tokens.
// The authenticated account UI must supply a fresh Neon Auth bearer token.
const endpoint='https://downloads.thelaunchera.com/surprise/claim';
export function mountBusinessSurpriseLibrary(root,{getSessionToken,autoLoad=false}={}){
 if(!root||typeof getSessionToken!=='function')throw Error('Authenticated account adapter required');
 const es=()=>document.documentElement.lang==='es';
 const tr=(a,b)=>es()?b:a;
 const style=document.createElement('style');style.textContent=`
#businessSurpriseAccount .gift-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:0;list-style:none}
#businessSurpriseAccount .gift-grid li{display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;min-width:0;text-align:center;border-radius:16px}
#businessSurpriseAccount .gift-preview{width:100%;aspect-ratio:1;background:#fff8fb;border-radius:12px;display:grid;place-items:center;overflow:hidden}
#businessSurpriseAccount .gift-preview img{display:block;width:100%;height:100%;object-fit:contain;padding:6px;box-sizing:border-box}
#businessSurpriseAccount .gift-name{font-size:13px;line-height:1.25;font-weight:700;text-transform:capitalize;overflow-wrap:anywhere;flex:1}
#businessSurpriseAccount .gift-grid .gift-download{display:inline-flex;align-items:center;justify-content:center;width:auto;min-height:44px;padding:5px 12px;background:transparent;border:1px solid #d9b5c7;border-radius:999px;font-size:12px;line-height:1.2;font-weight:700;color:#35242c;white-space:nowrap;box-sizing:border-box}
@media(min-width:680px){#businessSurpriseAccount .gift-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
`;document.head.append(style);
 const objectUrls=new Set();let disposed=false,expiresAt=0,refreshing=null;
 const clearImages=()=>{for(const u of objectUrls)URL.revokeObjectURL(u);objectUrls.clear()};
 const heading=document.createElement('h2'),help=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p'),list=document.createElement('ul');
 status.setAttribute('role','status');button.type='button';list.setAttribute('aria-label','Business Collection');list.className='gift-grid';
 root.replaceChildren(heading,help,button,status,list);
 const labels=()=>{heading.textContent=tr('Your Business Surprise gift','Tu regalo Business Surprise');help.textContent=tr('Ten free PNG stickers. No purchase required.','Diez stickers PNG gratis. No necesitas comprar.');button.textContent=tr('Open my gift','Abrir mi regalo')};
 labels();const observer=new MutationObserver(labels);observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 async function loadGift(){button.disabled=true;status.textContent=tr('Opening your gift…','Abriendo tu regalo…');try{
 const token=await getSessionToken();
 if(typeof token!=='string'||!token){status.textContent=tr('Sign in to your account first.','Inicia sesión en tu cuenta primero.');return}
 const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok){let failure={};try{failure=await response.json()}catch{}const allowed=new Set(['CAMPAIGN_DISABLED','AUTH_FAILED','AUTH_UNAVAILABLE','DOWNLOAD_CONFIG_FAILED','R2_FAILED','R2_MISSING','R2_SIZE_MISMATCH','NEON_FAILED','GIFT_FAILED']);const code=allowed.has(failure.diagnostic)?failure.diagnostic:'GIFT_HTTP_'+response.status;const ref=typeof failure.reference==='string'&&/^[0-9a-f-]{36}$/i.test(failure.reference)?failure.reference:'';status.textContent=(response.status===401?tr('Please sign in again.','Vuelve a iniciar sesión.'):tr('Gift temporarily unavailable.','Regalo temporalmente no disponible.'))+' '+tr('Support code: ','Código de soporte: ')+code+(ref?' · '+ref:'');return}
 const gift=await response.json();
 if(gift.campaign!=='business-surprise-202612'||!Array.isArray(gift.items)||gift.items.length!==10||new Set(gift.items.map(i=>i.id)).size!==10)throw Error();
 if(disposed)return;expiresAt=Number(gift.expiresAt)*1000;const urls=gift.items.map(i=>{const u=new URL(i.downloadUrl);if(u.origin!=='https://downloads.thelaunchera.com'||u.pathname!=='/download'||!u.searchParams.get('token')||typeof i.id!=='string'||!/^[a-z0-9-]+$/.test(i.id))throw Error();return u.href});
 clearImages();list.replaceChildren();
 const previews=[];
 gift.items.forEach((item,i)=>{
 const li=document.createElement('li'),title=document.createElement('span'),a=document.createElement('a'),frame=document.createElement('div'),img=document.createElement('img');
 title.className='gift-name';title.textContent=item.id.replace(/^business-leaders-/,'').replace(/-/g,' ');
 frame.className='gift-preview';img.alt=title.textContent;img.decoding='async';frame.append(img);
 a.className='gift-download';a.textContent=tr('Download PNG','Descargar PNG');a.href=urls[i];a.rel='noreferrer';a.referrerPolicy='no-referrer';
 a.onclick=async e=>{if(Date.now()<expiresAt-15000)return;e.preventDefault();await refreshGift();if(disposed)return;const next=list.querySelector('[data-gift-id="'+item.id+'"]');if(next&&Date.now()<expiresAt-15000)location.assign(next.href)};
 a.dataset.giftId=item.id;li.append(frame,title,a);list.append(li);
 previews.push(async()=>{try{const res=await fetch(urls[i],{cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'});if(!res.ok)throw Error();const blob=await res.blob();const signature=new Uint8Array(await blob.slice(0,8).arrayBuffer());if(signature.join(',')!=='137,80,78,71,13,10,26,10')throw Error();if(disposed||!img.isConnected)return;const u=URL.createObjectURL(new Blob([blob],{type:'image/png'}));objectUrls.add(u);img.src=u}catch{if(img.isConnected)img.alt=tr('Preview unavailable','Vista previa no disponible')}});
 });
 // Load at most two private originals concurrently; no public assets or bearer storage.
 void (async()=>{for(let i=0;i<previews.length&&!disposed;i+=2)await Promise.all(previews.slice(i,i+2).map(fn=>fn()))})();
 status.textContent=tr('Your ten stickers are saved. Come back anytime with the same email.','Tus diez stickers están guardados. Vuelve cuando quieras con el mismo correo.');
 if(gift.emailStatus==='sent')status.textContent+=tr(' A recovery link was sent to your email.',' Enviamos un enlace de recuperación a tu correo.');
 }catch{status.textContent=tr('Gift temporarily unavailable. Support code: GIFT_NETWORK_OR_RESPONSE.','Regalo temporalmente no disponible. Código de soporte: GIFT_NETWORK_OR_RESPONSE.')}finally{button.disabled=false}}
 function refreshGift(){if(!refreshing)refreshing=loadGift().finally(()=>{refreshing=null});return refreshing}
 button.onclick=refreshGift;
 if(autoLoad)button.click();
 return ()=>{disposed=true;clearImages();style.remove();observer.disconnect();root.replaceChildren()};
}
