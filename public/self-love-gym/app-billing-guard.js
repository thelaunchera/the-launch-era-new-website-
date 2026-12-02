(()=>{'use strict';
const script=document.currentScript,APP=script?.dataset?.appId||'';
const URL='https://atrkarecooxkzmpkxrdu.supabase.co',KEY='sb_publishable_1gFrwfVfMlw1JkA1DRGb6g_eSLokc7H';
document.documentElement.classList.add('slg-billing-checking');
const css=document.createElement('style');css.textContent='html.slg-billing-checking body{visibility:hidden!important}';document.head.append(css);
function show(){document.documentElement.classList.remove('slg-billing-checking')}
async function post(action,session){const r=await fetch(URL+'/functions/v1/slg-app-billing',{method:'POST',headers:{'Content-Type':'application/json','apikey':KEY,...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify({action,appId:APP})});const out=await r.json().catch(()=>null);if(!r.ok||!out?.ok)throw new Error(out?.error||'Billing check failed');return out}
async function run(){
 if(!APP){show();return}
 try{
  if(!window.supabase?.createClient)throw new Error('Account service unavailable');
  const client=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const catalog=await post('catalog');
  const product=catalog.products?.find(x=>x.id===APP);
  if(!product||product.public_status!=='published'||product.access_mode!=='paid'){show();return}
  const {data:{session}}=await client.auth.getSession();
  if(!session){location.replace('./account.html?pay=1');return}
  const access=await post('access',session);
  if(access.allowed){show();return}
  location.replace('./account.html?pay=1');
 }catch(error){console.error('App access verification failed',error);location.replace('./account.html?billing-error=1')}
}
run();
})();