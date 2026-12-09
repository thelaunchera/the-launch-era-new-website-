// Central administrative API client. Feature stays opt-in until Preview auth and parity pass.
// The live Studio retains its existing Supabase paths until controlled cutover.
(function(global){
  'use strict';
  const approvedOrigin=url=>{
    try{
      const u=new URL(url);
      if(u.origin===global.location.origin&&u.hostname==='qa-pp-d1-inventory-20261208-the-launch-era-new-website.thelaunchera.workers.dev'&&u.pathname==='/api/pp-preview-studio/'&&!u.search&&!u.hash)return true;
      return u.protocol==='https:'&&!u.username&&!u.password&&(
        u.hostname==='downloads.thelaunchera.com'||
        /^[a-z0-9-]+-pop-peel-downloads\.thelaunchera\.workers\.dev$/.test(u.hostname)
      )&&u.pathname==='/studio/api/v1/'&&!u.search&&!u.hash;
    }catch{return false;}
  };
  const endpoint=()=>global.PP_STUDIO_D1_API_BASE||'';
  async function request(path,{method='GET',body,session}={}){
    const base=endpoint();
    if(!base||!approvedOrigin(base))throw Error('D1 Studio API not enabled');
    const token=session?.access_token||await global.PPStudioNeonAuth?.token();
    if(!token)throw Error('Studio session required');
    const url=new URL(path,base.endsWith('/')?base:base+'/');
    if(url.origin!==new URL(base).origin)throw Error('Invalid Studio API route');
    let res;try{res=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error'});}catch{throw Error('Studio D1 — conexión con el servicio administrativo no disponible');}
    if(!res.ok){
      const data=await res.json().catch(()=>null);
      const reasons={studio_preview_connectivity:'Worker administrativo no disponible',studio_preview_redirect:'Redirección del Worker rechazada',studio_preview_upstream:'Respuesta del Worker no válida',admin_auth_configuration:'Configuración Neon Auth incompleta',admin_auth_connectivity:'Conexión con Neon Auth no disponible',admin_auth_jwks:'Claves públicas Neon Auth no disponibles',studio_d1_preview_disabled:'Configuración D1 no disponible',admin_identity_unavailable:'Validación de identidad administrativa no disponible',admin_neon_configuration:'Configuración de conexión Neon no disponible',admin_neon_query:'Consulta de autorización Neon no disponible',admin_identity_provider:'Proveedor de identidad Neon Auth no disponible',studio_d1_unavailable:'Consulta D1 no disponible',admin_authorization_required:'Permiso administrativo requerido'};
      const reason=reasons[data?.error]||'Solicitud no completada';
      throw Error('Studio D1 API '+res.status+' — '+reason);
    }
    return res.json();
  }
  global.PPStudioApi=Object.freeze({
    enabled:()=>Boolean(endpoint()),
    listSettings:(session,prefix='pp_calendar_',after='')=>request('settings?'+new URLSearchParams({prefix,after}),{session}),
    getSetting:(session,key)=>request('setting?'+new URLSearchParams({key}),{session}),
    summaries:(session)=>request('summaries',{session}),
    integrationSnapshots:(session)=>request('integration-snapshots',{session}),
    emailTemplates:(session)=>request('email-templates',{session}),
    creativeResources:(session,after='')=>request('creative-resources?'+new URLSearchParams({after}),{session}),
    saveCreativeResource:(session,item)=>request('creative-resources',{method:'POST',session,body:item}),
    gamesCatalog:(session)=>request('game-catalog',{session}),
    saveGamesCatalog:(session,catalog)=>request('game-catalog',{method:'POST',session,body:{catalog}}),
    saveSetting:(session,key,value)=>request('settings',{method:'POST',session,body:{key,value}}),
    listDrafts:(session,kind='calendar',before='')=>request('drafts?'+new URLSearchParams({kind,...(before?{before}:{})}),{session}),
    saveDraft:(session,kind,title,payload,id)=>request('drafts',{method:'POST',session,body:{kind,title,payload,...(id?{id}:{})}}),
    dailySummary:(session,after='1970-01-01')=>request('daily?after='+encodeURIComponent(after),{session}),
    capacity:(session)=>request('capacity',{session}),
    importBatch:(session,collection,rows)=>request('import',{method:'POST',session,body:{collection,rows}}),
    importStatus:(session)=>request('import-status',{session})
  });
})(window);
