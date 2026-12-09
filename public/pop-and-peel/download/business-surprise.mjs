// Independent gift view; does not read or modify private paid-order tokens.
// The authenticated account UI must supply a fresh Neon Auth bearer token.
const endpoint='https://downloads.thelaunchera.com/surprise/claim';
export function mountBusinessSurpriseLibrary(root,{getSessionToken,autoLoad=false}={}){
 if(!root||typeof getSessionToken!=='function')throw Error('Authenticated account adapter required');
 const es=()=>document.documentElement.lang==='es';
 const tr=(a,b)=>es()?b:a;
 const heading=document.createElement('h2'),help=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p'),list=document.createElement('ul');
 status.setAttribute('role','status');button.type='button';list.setAttribute('aria-label','Business Collection');
 root.replaceChildren(heading,help,button,status,list);
 const labels=()=>{heading.textContent=tr('Your Business Surprise gift','Tu regalo Business Surprise');help.textContent=tr('Ten free PNG stickers. No purchase required.','Diez stickers PNG gratis. No necesitas comprar.');button.textContent=tr('Open my gift','Abrir mi regalo')};
 labels();const observer=new MutationObserver(labels);observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 button.onclick=async()=>{button.disabled=true;list.replaceChildren();status.textContent=tr('Opening your gift…','Abriendo tu regalo…');try{
 const token=await getSessionToken();
 if(typeof token!=='string'||!token){status.textContent=tr('Sign in to your account first.','Inicia sesión en tu cuenta primero.');return}
 const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',referrerPolicy:'no-referrer'});
 if(response.status===401){status.textContent=tr('Please sign in again.','Vuelve a iniciar sesión.');return}
 if(!response.ok)throw Error();
 const gift=await response.json();
 if(gift.campaign!=='business-surprise-202612'||!Array.isArray(gift.items)||gift.items.length!==10||new Set(gift.items.map(i=>i.id)).size!==10)throw Error();
 const urls=gift.items.map(i=>{const u=new URL(i.downloadUrl);if(u.origin!=='https://downloads.thelaunchera.com'||u.pathname!=='/download'||!u.searchParams.get('token')||typeof i.id!=='string'||!/^[a-z0-9-]+$/.test(i.id))throw Error();return u.href});
 gift.items.forEach((item,i)=>{const li=document.createElement('li'),title=document.createElement('span'),a=document.createElement('a');title.textContent=item.id.replace(/^business-leaders-/,'').replace(/-/g,' ');a.textContent=tr('Download PNG','Descargar PNG');a.href=urls[i];a.rel='noreferrer';a.referrerPolicy='no-referrer';li.append(title,a);list.append(li)});
 status.textContent=tr('Your ten stickers are ready. Open your gift again to refresh expired links.','Tus diez stickers están listos. Abre tu regalo otra vez para renovar los enlaces vencidos.');
 if(gift.emailStatus==='sent')status.textContent+=tr(' A recovery link was sent to your email.',' Enviamos un enlace de recuperación a tu correo.');
 }catch{status.textContent=tr('Gift temporarily unavailable. Try again later.','Regalo temporalmente no disponible. Intenta más tarde.')}finally{button.disabled=false}};
 if(autoLoad)button.click();
 return ()=>{observer.disconnect();root.replaceChildren()};
}
