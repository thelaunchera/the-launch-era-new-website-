// Existing authenticated Studio session -> one-way D1 administrative copy.
// Inert until PP_STUDIO_D1_API_BASE is configured after real Preview certification.
// Does not delete source records, publish Metricool posts or send emails.
(function(global){
  'use strict';
  const api=()=>global.PPStudioApi;
  const descriptions=[
    {name:'settings',order:'key',table:'studio_settings',select:'key,value'},
    {name:'daily',order:'day',table:'pp_analytics_daily_archive',select:'day,page_views,sessions,product_views,add_to_cart,checkouts,freebies'},
    {name:'instagram',order:'account',table:'pp_instagram_snapshot',select:'account,period_start,period_end,synced_at,metrics'},
    {name:'resend_summary',order:'id',table:'email_analytics_snapshot',select:'id,synced_at,metrics'},
    {name:'metricool_approvals',order:'id',table:'pp_metricool_approval_queue',select:'id,brand_key,source_url,title,scheduled_date,format,language,caption,asset_url,status,metricool_post_id,notion_sync_status,created_at,updated_at'},
    {name:'metricool_posts',order:'id',table:'pp_metricool_post_snapshot',select:'id,brand_key,metricool_brand_id,metricool_post_id,metricool_post_uuid,notion_page_id,title,caption,scheduled_at,timezone,status,media_urls,instagram_url,is_draft,auto_publish,synced_at'},
    {name:'creatives',order:'product',table:'pp_creative_freebie_resources',select:'product,language,title,description,category,source_url,cover_url,access_verified,rights_verified,published,archived,updated_at'}
  ];
  const allowedSettings=new Set(['pop_peel_content_progress','pop_peel_instagram_calendar','pop_peel_product_roadmap','pop_peel_email_strategy']);
  const safeSetting=key=>typeof key==='string'&&(
    allowedSettings.has(key)||/^pop_peel_(?:creative_)?email_draft_[0-9]+_(en|es)$/.test(key)||
    /^(?:pp_calendar_|pp_content_|pp_creative_|pp_campaign_draft_|studio_ui_)[a-z0-9_-]+$/.test(key)
  );
  async function hashId(row){
    const data=new TextEncoder().encode([row.product,row.language,row.title].map(x=>String(x||'')).join('|'));
    const digest=await crypto.subtle.digest('SHA-256',data);
    return 'creative-'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
  }
  async function convert(name,rows){
    if(name==='settings')return rows.filter(r=>safeSetting(r.key)&&r.value&&typeof r.value==='object'&&!Array.isArray(r.value));
    if(name==='instagram')return rows.map(r=>({...r,metrics:Object.fromEntries(Object.entries(r.metrics||{}).filter(([k,v])=>['content','followers','followers_date','interactions','partial','views'].includes(k) && (typeof v==='number'||typeof v==='boolean'||typeof v==='string')))}));
    if(name==='resend_summary')return rows.map(r=>({...r,metrics:Object.fromEntries(Object.entries(r.metrics||{}).filter(([k,v])=>['test','scope','total','source','partial','unknown','external','internal','external_failed','external_opened','external_clicked','external_delivered'].includes(k) && (typeof v==='number'||typeof v==='boolean'||typeof v==='string')))}));
    if(name==='creatives')return Promise.all(rows.map(async r=>({...r,id:await hashId(r)})));
    if(name==='metricool_posts')return rows.map(r=>({...r,auto_publish:false}));
    return rows;
  }
  async function migrate(sb,session,options={}){
    if(!api()?.enabled())throw Error('D1 Studio API not enabled');
    if(!session?.access_token)throw Error('Verified Studio session required');
    if(typeof sb?.from!=='function')throw Error('Studio data source unavailable');
    const selected=options.collections||descriptions.map(x=>x.name);
    if(!Array.isArray(selected)||selected.some(x=>!descriptions.some(d=>d.name===x)))throw Error('Invalid migration selection');
    const progress=[];
    for(const entry of descriptions.filter(x=>selected.includes(x.name))){
      let offset=0,read=0,imported=0,skipped=0;
      for(let page=0;page<200;page++){
        const {data,error}=await sb.from(entry.table).select(entry.select).order(entry.order,{ascending:true}).range(offset,offset+9);
        if(error)throw Error('Cannot read '+entry.table+'; no source records were removed');
        const original=Array.isArray(data)?data:[];
        if(!original.length)break;
        const rows=await convert(entry.name,original);
        skipped+=original.length-rows.length;
        if(rows.length){
          const answer=await api().importBatch(session,entry.name,rows);
          if(answer?.imported!==rows.length)throw Error('D1 import count mismatch for '+entry.name);
          imported+=rows.length;
        }
        read+=original.length;
        offset+=original.length;
        if(original.length<10)break;
        if(page===199)throw Error('Pagination bound reached; source retained');
      }
      progress.push({collection:entry.name,source_rows:read,d1_upserts:imported,excluded:skipped});
    }
    const reconciled=await api().importStatus(session);
    return {source_preserved:true,publication_unchanged:true,progress,d1_counts:reconciled.collections};
  }
  global.PPStudioD1Migration=Object.freeze({enabled:()=>Boolean(api()?.enabled()),run:migrate});
})(window);
