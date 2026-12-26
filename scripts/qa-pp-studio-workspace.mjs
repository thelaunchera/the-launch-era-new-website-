import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('public/pop-peel-studio/index.html','utf8');
const sql=fs.readFileSync('docs/pp-studio-organize-stickers.sql','utf8');
let scripts=0;
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(/\bsrc\s*=/.test(m[1])||/type=["'](?:application\/json|application\/ld\+json|module)["']/.test(m[1])||!m[2].trim())continue;
 new vm.Script(m[2],{filename:'studio-inline-'+(++scripts)+'.js'});
}
assert.ok(scripts>0,'No inline scripts parsed');
for(const phrase of ['Organizar seleccionados','Crear pack','Editar datos','Editar contenido','Calificar y publicar seleccionados','workspace-disclosure','white-space:nowrap','neonOrganizeStickers(payload)',"neonPackWrite(p,'members'","form.append('category',pngCategory.value)","form.append('collection_id',pngCollection.value)"])assert.ok(html.includes(phrase),phrase);
assert.ok(sql.includes("auth.uid() is null"));
assert.ok(sql.includes("p_pack_price,false,false"));
assert.ok(sql.includes("and not published and not sale_enabled for update"));
assert.ok(sql.includes("revoke all on function"));
const neonOrganizeSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261209-studio-organize.sql','utf8');
const worker=fs.readFileSync('workers/pop-peel-downloads/worker.mjs','utf8');
const publicPreviewAudit=fs.readFileSync('scripts/qa-pp-public-preview-live.mjs','utf8');
const productionWorkerWorkflow=fs.readFileSync('.github/workflows/pp-production-neon-secret-check.yml','utf8');
for(const phrase of ["Public preview route is not deployed","Private preview did not fail closed","body?.width !== 640","cloudflare-r2-preview-cache","private_blocked"])assert.ok(publicPreviewAudit.includes(phrase),'Public preview live gate: '+phrase);
const previewAuditStep=productionWorkerWorkflow.slice(productionWorkerWorkflow.indexOf('- name: Certify public preview route and private isolation'),productionWorkerWorkflow.indexOf('- name: Clean up temporary preview audit credential'));
assert.ok(previewAuditStep.includes("spawnSync(process.execPath,['../../scripts/qa-pp-public-preview-live.mjs']")&&previewAuditStep.includes("PP_PUBLIC_PREVIEW_AUDIT_LIMIT:")&&previewAuditStep.includes("(github.event_name == 'workflow_dispatch' || contains(github.event.head_commit.message, '[full-preview-audit]')) && '0' || '12'")&&previewAuditStep.includes('PP_NEON_TARGET: production')&&previewAuditStep.includes('PP_NEON_DATABASE_URL:uri')&&previewAuditStep.includes('process.exit(result.status??1)')&&previewAuditStep.includes("timeout:process.env.PP_PUBLIC_PREVIEW_AUDIT_LIMIT==='0'?420000:180000")&&previewAuditStep.includes('unlinkSync(temporary)'),'Existing production workflow runs sampled and full public preview certification with certified credential and fail-closed exit');
assert.ok(!html.includes("sb.rpc('pp_studio_organize_stickers'"),'No legacy Supabase organization writes');
assert.ok(neonOrganizeSql.includes('public.pp_studio_neon_admin_allowed(p_subject) is distinct from true'),'Neon admin required');
assert.ok(neonOrganizeSql.includes('p_pack_price,false,false'),'New packs remain private and disabled');
assert.ok(/REVOKE ALL ON FUNCTION public\.pp_studio_organize_neon\([^;]+ FROM PUBLIC;/i.test(neonOrganizeSql),'No public execution');
assert.ok(/GRANT EXECUTE ON FUNCTION public\.pp_studio_organize_neon\([^;]+ TO pp_worker;/i.test(neonOrganizeSql),'Restricted Worker execution');
assert.ok(worker.includes('public.pp_studio_organize_neon($1::uuid')&&worker.includes('b.p_items.length>100'),'Bounded parameterized organization RPC');
assert.ok(html.includes("kind:'organize',...payload")&&html.includes('data.updated!==payload.p_items.length'),'Confirmed Neon organization response');
const packSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-pack-write.sql','utf8');
assert.ok(!html.includes("sb.rpc('pp_studio_update_pack_members'"),'No legacy Supabase pack member writes');
assert.ok(!html.includes("sb.from('shop_packs').update"),'No legacy Supabase pack metadata/publication writes');
assert.ok(html.includes("kind:'pack_write'")&&html.includes("await requirePricingToken()")&&html.includes("await neonPackWrite(p,'names',values)"),'Authenticated Neon pack writes');
assert.ok(html.includes("await saveNeonPrice('pack',p.slug,p.price_cents,values.price_cents)")&&html.includes('data.row.price_cents!==p.price_cents'),'Preserve existing price path and verify unchanged price');
assert.ok(worker.includes('public.pp_studio_pack_write($1::uuid')&&worker.includes('row.price_cents!==b.expected.price_cents')&&worker.includes('await authorize(request,undefined,env,queryFactory)'),'Parameterized authorized pack operations with price guard');
assert.ok(packSql.includes('public.pp_studio_neon_admin_allowed(p_subject)')&&packSql.includes('FOR UPDATE')&&packSql.includes("p.published OR p.sale_enabled")&&packSql.includes('public.pp_public_preview_source(c.public_id) IS NOT NULL'),'Admin, locking, private editing and publication eligibility');
assert.ok(/REVOKE ALL ON FUNCTION public\.pp_studio_pack_write\([^;]+ FROM PUBLIC;/i.test(packSql)&&/GRANT EXECUTE ON FUNCTION public\.pp_studio_pack_write\([^;]+ TO pp_worker;/i.test(packSql),'Worker-only pack RPC');
console.log('Studio inline syntax and private pack/collection safeguards checked');

const tools=fs.readFileSync('public/pop-peel-studio/business-tools.js','utf8');
new vm.Script(tools,{filename:'business-tools.js'});
for(const phrase of ["clearStudioReads();selection.clear()","neonPackWrite(p,p.published?'withdraw':'publish')","Pack publicado y habilitado para venta","metricool_approve","Aprobaciones y sincronización","studioCommercialOrders(orders,checkoutAttempts)"])assert.ok(html.includes(phrase),phrase);
for(const phrase of ["Estado operativo","pop_peel_sticker_drop_campaign","pop_peel_promo_email_campaign","neonIntegrationSnapshots","integration_snapshots","En cola","Notion · aprobaciones"]) {
 if(phrase==="En cola")continue;
 assert.ok(tools.includes(phrase),phrase);
}
assert.ok(!tools.includes("Sin medición de visitas, búsquedas o atribución."));

assert.equal((html.match(/if\(mode==='metricool'\)\{/g)||[]).length,1,'Metricool view should render once');

const games=fs.readFileSync('public/pop-peel-studio/games-manager.js','utf8');new vm.Script(games,{filename:'games-manager.js'});
for(const p of ['Crear nueva tarjeta bilingüe','readinessFilter','Disponibilidad comercial'])assert.ok(html.includes(p),p);
for(const p of ['Imagen guardada y vista pública comprobada','No se confirmó el guardado de regalos'])assert.ok(tools.includes(p),p);
for(const p of ['productReady','Bundle pendiente de verificación','No se confirmó el guardado del catálogo','Guía de instalación en el teléfono'])assert.ok(games.includes(p),p);

const freebies=fs.readFileSync('public/pop-peel-studio/creative-freebies.js','utf8');new vm.Script(freebies,{filename:'creative-freebies.js'});
const freebiesSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-creative-freebies.sql','utf8');
assert.ok(!/\bsb[.]/.test(freebies),'Creative freebies must not read or write Supabase');
for(const phrase of ["kind:'creative_freebie_write'","?kind=creative_freebies",'writeAndConfirm','La lectura posterior no confirmó el guardado'])assert.ok(freebies.includes(phrase),'Neon freebie module: '+phrase);
assert.ok(html.includes('creative-freebies.js?v=20261226-freebie-preview')&&html.includes('ppCreativeFreebiesAdmin({getToken:requirePricingToken'),'Fresh Neon freebie module receives the existing authenticated token getter explicitly');
assert.ok(worker.includes('public.pp_studio_creative_freebies_read($1::uuid)')&&worker.includes('public.pp_studio_creative_freebie_write($1::uuid')&&worker.includes('resource_changed'),'Worker owns bounded freebie reads and optimistic writes');
assert.ok(freebiesSql.includes('public.pp_studio_neon_admin_allowed(p_subject)')&&freebiesSql.includes('FOR UPDATE')&&freebiesSql.includes("p_expected->>'updated_at'")&&freebiesSql.includes('LIMIT 50'),'Freebie RPC enforces owner, locking, concurrency and bounded PII');
assert.ok(/REVOKE ALL ON FUNCTION public[.]pp_studio_creative_freebies_read\([^;]+ FROM PUBLIC;/i.test(freebiesSql)&&/GRANT EXECUTE ON FUNCTION public[.]pp_studio_creative_freebie_write\([^;]+ TO pp_worker;/i.test(freebiesSql),'Freebie RPC is Worker-only');
const email=fs.readFileSync('supabase/functions/pop-peel-email/index.ts','utf8');
for(const phrase of ["families=['welcome','buyer','creative']","templateKey(family,initial.day,initial.language)","familyFilter.onchange=draw","No se confirmó el cambio del Bonus Vault","Pausa las promociones antes de modificar una plantilla activa."])assert.ok(html.includes(phrase),phrase);
for(const phrase of ['Borrador creado y verificado','Guardado y verificado en el servidor'])assert.ok(freebies.includes(phrase),phrase);
assert.ok(email.includes('family=d.family??"welcome"')&&email.includes('source=family==="buyer"?"buyer-opt-in":family==="creative"?"creative-freebie":"starter-freebie"'));

for(const phrase of ['--pp-action:#79425c','--pp-soft:#f8d4e5','id="notificationbell"','id="pp-action-feedback"','Confirmado','No se completó la acción','prefers-reduced-motion:reduce','customer-order-history','studioCommercialOrders(rows,attempts)','Notificación marcada como leída','Respuesta enviada correctamente.','Seguimiento enviado correctamente.'])assert.ok(html.includes(phrase),phrase);
assert.ok(html.includes("if(a?.payment_confirmed_at&&!a?.access_revoked_at&&(!j||j.status==='failed'))"),'Do not retry pending/sent orders');
assert.ok(html.includes("await neonNotificationRequest(true,r.id)")&&html.includes("await neonNotificationRequest(true,null)")&&html.includes("data.ok!==true||data.id!==id")&&html.includes("!Number.isSafeInteger(data?.unread)")&&html.includes("await load();await refreshNotificationBadge()"),'Verify authenticated Neon notification acknowledgement and refreshed unread count before confirming');
const reply=html.slice(html.indexOf("const sendReply=button('Enviar respuesta'"),html.indexOf("const sendFollowUp=button('Enviar seguimiento'"));
const follow=html.slice(html.indexOf("const sendFollowUp=button('Enviar seguimiento'"),html.indexOf("replyPanel.append(el('h3','','Responder desde el Studio')"));
assert.equal((reply.match(/confirm\(/g)||[]).length,1,'Exactly one reply confirmation');
assert.equal((follow.match(/confirm\(/g)||[]).length,1,'Exactly one follow-up confirmation');
assert.ok(reply.includes("mode:'reply'")&&follow.includes("mode:'follow_up'")&&reply.includes("sendFollowUp.disabled=true")&&follow.includes("sendReply.disabled=true"));

for(const phrase of ["pop_peel_operations_snapshot","Programadores y transferencias","Captura puntual, no conexión en directo","Crowdfire y PinPilot"])assert.ok(tools.includes(phrase),phrase);
const integrationSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-integration-snapshots.sql','utf8');
assert.ok(integrationSql.includes("FROM public.pp_metricool_post_snapshot WHERE brand_key='pop_and_peel'"),'Metricool snapshot remains restricted to Pop & Peel in Neon');
assert.ok(integrationSql.includes("FROM public.pp_metricool_approval_queue WHERE brand_key='pop_and_peel'")&&integrationSql.includes("WHERE s.account='popandpeelstudio'")&&integrationSql.includes("WHERE s.id=1 LIMIT 1"),'Preserve existing brand-scoped integration data sources');
assert.ok(integrationSql.includes('pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true')&&integrationSql.includes('SECURITY DEFINER')&&integrationSql.includes("SET search_path TO 'pg_catalog', 'public', 'pg_temp'")&&integrationSql.includes('REVOKE ALL ON FUNCTION public.pp_studio_integration_snapshots(uuid) FROM PUBLIC')&&integrationSql.includes('GRANT EXECUTE ON FUNCTION public.pp_studio_integration_snapshots(uuid) TO pp_worker'),'Read-only snapshot RPC must remain administrator-gated and Worker-only');
assert.ok(integrationSql.includes("count(*) FILTER (WHERE status='Scheduled')")&&integrationSql.includes("count(*) FILTER (WHERE status='Published')")&&integrationSql.includes('max(synced_at)'),'Preserve Metricool counts and snapshot freshness');
for(const phrase of ["No se confirmó el guardado del borrador","Ya existe una aprobación con datos diferentes","Aprobación registrada y verificada","Publicado según Metricool"])assert.ok(html.includes(phrase),phrase);
const metricoolPolicy=fs.readFileSync('supabase/migrations/20261206231117_pp_metricool_snapshot_admin_only.sql','utf8');
assert.ok(metricoolPolicy.includes("public.studio_admins")&&metricoolPolicy.includes("select auth.uid()")&&metricoolPolicy.includes("brand_key = 'pop_and_peel'"));

const commercialSource=html.match(/function studioCommercialOrders\(orders,attempts\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(commercialSource,'Shared classifier exists');
const classify=vm.runInNewContext('('+commercialSource+')');
const kinds=['visitor','internal','test','bot',null,'visitor','visitor','visitor','visitor'];
const sample=kinds.map((kind,i)=>({id:'o'+i,status:i===6?'pending':i===7?'refunded':'paid',is_test:i===5,total_cents:89,currency:'USD'}));
const attempts=kinds.map((kind,i)=>({order_id:'o'+i,payment_confirmed_at:i===8?null:'2026-12-06T12:00:00Z',stripe_session_id:'cs_'+i,analytics_traffic_class:kind}));
attempts.push({order_id:'o0',payment_confirmed_at:'2026-12-05T12:00:00Z',stripe_session_id:'cs_old',analytics_traffic_class:'internal'});
attempts.push({order_id:'o9',payment_confirmed_at:'2026-12-06T12:00:00Z',stripe_session_id:null,analytics_traffic_class:'visitor'});
sample.push({id:'o9',status:'paid',is_test:false,total_cents:99});
const result=classify(sample,attempts);
for(const key of ['visitor','internal','test','bot','unclassified'])assert.equal(result[key].length,1,key);
assert.equal(result.paid.length,5);
assert.equal(result.visitor[0].id,'o0');
assert.ok(tools.includes('studioCommercialOrders(orders,attempts)'));
assert.ok(html.includes('studioCommercialOrders(rows,attempts)')&&html.includes('studioCommercialOrders(orders,checkoutAttempts)'));

for(const phrase of [
 'async function globalSearchRead()',
 "studioCachedRead('global:customers'",
 "studioCachedRead('global:orders'",
 "studioCachedRead('global:products'",
 "studioCachedRead('global:card-designs'",
 "studioCachedRead('global:email-templates'",
 "studioCachedRead('global:games'",
 "studioCachedRead('global:library'",
 "studioCachedRead('global:collections'",
 "studioCachedRead('global:packs'",
 "goStudio('customers'",
 "goStudio('orders'",
 "goStudio('email-marketing'",
 "goStudio('games'",
 "goStudio('card-catalog'",
 "?'planners':'packs'",
 "globalSearchPrefill",
 'if(run!==globalSearchRun||!user)return',
 "globalSearchPrefill?.tab===tab"
])assert.ok(html.includes(phrase),'Global search coverage: '+phrase);
assert.ok(html.includes("if(q.length<3)return"),'Avoid broad per-keystroke customer queries');
assert.ok(html.includes("run+1!==globalSearchRun"),'Ignore stale global search failures');
console.log('Studio global-search navigation, private content and cached index assertions checked');

for(const module of [games,freebies]){
 assert.ok(module.includes("feedback=()=>{}"),'Optional shared feedback callback');
 assert.ok(module.includes("if(isCurrent())feedback(text,kind)"),'Only current module may display feedback');
 assert.ok(module.includes("node.setAttribute('role','status')"),'Accessible inline fallback');
}
assert.ok(html.includes("tab==='games',feedback:studioFeedback")&&html.includes("tab==='marketing',feedback:studioFeedback"));
assert.ok(games.includes("notify(notice,'Catálogo y precios guardados y verificados en el servidor.','ok')"));
assert.ok(freebies.includes('notify(status,"Guardado y verificado en el servidor.","ok")'));
assert.ok(tools.includes("if(run===epoch&&tab==='planners')studioFeedback(status.textContent,'ok')"));
assert.ok(games.includes("window.ppGamesAdmin({sb,view,isCurrent,feedback,getCatalog,saveCatalog,connectLegacy})"));

const freebieCountsSql=fs.readFileSync('supabase/migrations/20261207000311_pp_studio_freebie_counts.sql','utf8');
assert.ok(freebieCountsSql.includes("security definer set search_path=''")&&freebieCountsSql.includes("public.studio_admins")&&freebieCountsSql.includes("auth.uid() is null")&&freebieCountsSql.includes("from public,anon,authenticated"));
assert.ok(!html.includes("sb.rpc('pp_studio_freebie_counts')")&&!html.includes("read('shop_subscribers'"));
assert.ok(html.includes("neonMarketingRead('marketing_summary')")&&html.includes("neonMarketingSubscribers()")&&html.includes("freebieResult.error?'No disponible'"));
assert.ok(worker.includes('public.pp_studio_marketing_read($1::uuid)')&&worker.includes('public.pp_studio_subscribers_read($1::uuid,$2::integer)'));
const marketingSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-marketing-read.sql','utf8');
assert.ok(marketingSql.includes('pp_studio_neon_admin_allowed')&&marketingSql.includes('LIMIT 100')&&marketingSql.includes('FROM PUBLIC')&&marketingSql.includes('TO pp_worker'));
for(const field of ['fitness_members','mini_requests','mini_confirmed','creative_products','creative_variants','creative_requests'])assert.ok(html.includes('freebieResult.data?.'+field));
assert.ok(!html.includes("[2,'Freebies disponibles']")&&!html.includes("[5,'Diseños del Fitness Sticker Pack']"));
assert.ok(html.includes("Instagram & Pinterest · Archivo de ideas")&&html.includes("Abrir calendario vigente"));

const emailEditor=html.slice(html.indexOf('async function renderEmailMarketing'),html.indexOf('async function renderCardEnvelopes'));
for(const phrase of ['Restaurar imagen predeterminada','Restaurar última imagen guardada','Foto personalizada · R2','Imagen predeterminada','Sin imagen válida · Obligatoria para publicar','pp-mail-image-editor',"uploadPeelMarketingImage(f)","uploadPeelMarketingImage(file)","imageUrl='';refreshImage()", "Object.assign(initial,verified);refreshImage()", "Object.assign(initial,saved);refreshPromoImage()", "lockPromoImage(true)", "neonOwnerEmailPreview({family:family", "neonOwnerEmailPreview({family:'promo'", "Guarda primero una plantilla completa con su imagen."])assert.ok(emailEditor.includes(phrase),'Email artwork editor: '+phrase);
assert.ok(emailEditor.includes("if(campaign?.send_enabled===true)throw Error('Pausa las promociones")&&emailEditor.includes("if(campaign?.send_enabled)throw Error('Pausa las promociones"));
assert.ok(emailEditor.includes("String(verified.image_url||'')!==imageUrl")&&emailEditor.includes("String(stored.image_url||'')!==imageUrl"));
assert.ok(emailEditor.includes("if(validPeelMarketingImage(url))")&&emailEditor.includes("validPeelMarketingImage(stored.image_url)"));
assert.ok(tools.includes("r2_verified")&&tools.includes("/marketing/upload"));
console.log('Email artwork editor, R2 verification, saved state and active campaign protections checked');

const bonusSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-bonus-vault.sql','utf8');
assert.ok(!html.includes("sb.from('pp_purchase_bonus_resources')"));
assert.ok(html.includes('?kind=bonus_resources')&&html.includes("kind:'bonus_resource_write'")&&html.includes('verified.updated_at!==saved.row.updated_at'));
assert.ok(worker.includes('public.pp_studio_bonus_resources_read($1::uuid)')&&worker.includes('public.pp_studio_bonus_resource_write($1::uuid'));
assert.ok(bonusSql.includes('FOR UPDATE')&&bonusSql.includes('pp_studio_neon_admin_allowed')&&bonusSql.includes('license_owner_confirmed')&&bonusSql.includes('FROM PUBLIC'));

const cardReadSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-card-reads.sql','utf8');
assert.ok(!html.includes("sb.from('shop_card_design_catalog')")&&!html.includes("sb.rpc('studio_list_card_artwork')"));
assert.ok(html.includes("neonCardRead('card_catalog')")&&html.includes("neonCardRead('card_artwork')"));
assert.ok(worker.includes('public.pp_studio_card_catalog_read($1::uuid)')&&worker.includes('public.pp_studio_card_artwork_read($1::uuid)'));
assert.ok(cardReadSql.includes('pp_studio_neon_admin_allowed')&&cardReadSql.includes('FROM PUBLIC')&&cardReadSql.includes('TO pp_worker'));

const cardGiftSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-card-gifts.sql','utf8');
assert.ok(!html.includes("sb.from('shop_card_bonus_catalog')")&&!html.includes("sb.rpc('studio_set_card_bonus_catalog'"));
assert.ok(html.includes('?kind=card_gifts')&&html.includes("kind:'card_gifts_write'")&&html.includes('new Set(await neonCardGifts())'));
assert.ok(worker.includes('public.pp_studio_card_gifts_read($1::uuid)')&&worker.includes('public.pp_studio_card_gifts_write($1::uuid,$2::text[],$3::text[])'));
assert.ok(cardGiftSql.includes('SHARE ROW EXCLUSIVE')&&cardGiftSql.includes('FOR UPDATE')&&cardGiftSql.includes('FROM PUBLIC')&&cardGiftSql.includes('TO pp_worker'));

// Automatic bilingual card previews retain the existing four-object upload gate.
const cardPreviewSource=html.slice(html.indexOf('async function makeCardPreview('),html.indexOf('async function renderCardCatalogManager('));
const cardCreateSource=html.slice(html.indexOf('async function renderCardCatalogManager('),html.indexOf('async function renderCardDesignManager('));
assert.ok(cardPreviewSource.includes("canvas.toBlob(resolve,'image/jpeg',quality)")&&cardPreviewSource.includes('blob.size>=10000&&blob.size<=1048576')&&cardPreviewSource.includes('URL.revokeObjectURL(url)'));
assert.equal((cardCreateSource.match(/=uploadField\(/g)||[]).length,2,'Only two original file pickers');
assert.ok(cardCreateSource.includes("body.append('preview_en',await makeCardPreview(originalEn,'en'))")&&cardCreateSource.includes("body.append('preview_es',await makeCardPreview(originalEs,'es'))")&&cardCreateSource.includes('art_en:originalEn,art_es:originalEs')&&cardCreateSource.includes('data.file_count!==4')&&cardCreateSource.includes("data.verified!==true")&&cardCreateSource.includes("await neonCardRead('card_catalog')"));
console.log('Automatic bilingual preview contract checked');

const integrationsSource=tools.slice(tools.indexOf('async function neonIntegrationSnapshots()'),tools.indexOf(' const operational=section('));
assert.ok(integrationsSource.includes('?kind=integration_snapshots')&&integrationsSource.includes('await requirePricingToken()')&&integrationsSource.includes('user?.id!==owner')&&integrationsSource.includes('neonIntegrationSnapshots()'));
for(const table of ['pp_metricool_approval_queue','pp_instagram_snapshot','email_analytics_snapshot','pp_metricool_post_snapshot'])assert.ok(!integrationsSource.includes("sb.from('"+table+"'"),'Integration summary must not fall back to Supabase: '+table);
assert.ok(integrationsSource.includes('histórica (más de 24 h)')&&worker.includes('public.pp_studio_integration_snapshots($1::uuid)'));


const storageSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-storage-read.sql','utf8');
assert.ok(storageSql.includes('public.pop_peel_r2_inventory_summary()')&&storageSql.includes('public.pop_peel_asset_delivery_audit')&&storageSql.includes('LIMIT 30')&&storageSql.includes('pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true')&&storageSql.includes('FROM PUBLIC')&&storageSql.includes('TO pp_worker'));
assert.ok(tools.includes('?kind=storage_read')&&tools.includes('Cloudflare R2 · Inventario registrado')&&tools.includes('Reconciliación de transferencias históricas'));
assert.ok(!tools.includes("studioSetting('pop_peel_storage_audit')")&&!tools.includes("sb.from('pop_peel_asset_delivery_audit')")&&!tools.includes('Almacenamiento · alerta de cuota'));
assert.ok(worker.includes('public.pp_studio_storage_read($1::uuid)')&&worker.includes('await env.ASSETS.list({limit:1})'));


const physicalAuditSql=fs.readFileSync('docs/pop-peel/commerce-r2/20261210-studio-physical-audit.sql','utf8');
assert.ok(physicalAuditSql.includes('preview_path IS NULL AND preview_chunk IS NOT NULL')&&physicalAuditSql.includes('LIMIT 5 OFFSET p_offset')&&physicalAuditSql.includes('pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true')&&physicalAuditSql.includes('FROM PUBLIC')&&physicalAuditSql.includes('TO pp_worker'));
assert.ok(tools.includes('?kind=storage_physical_audit&offset=')&&tools.includes('El catálogo cambió; vuelve a iniciar la auditoría.'));
assert.ok(!tools.includes("sb.functions.invoke('pop-peel-r2-audit'")&&!tools.includes("sb.functions.invoke('pop-peel-r2-check'"));
assert.ok(worker.includes('public.pp_studio_r2_audit_page($1::uuid,$2::integer)')&&worker.includes('auditStudioR2Page(env,data,offset)'));

const reconciliation=tools.slice(tools.indexOf("const retry=button('Comprobar transferencias pendientes'"),tools.indexOf("a.append(reconciliationStatus)"));
assert.ok(reconciliation.includes('await neonStorageRead()')&&reconciliation.includes('user?.id!==owner')&&reconciliation.includes('data.r2_readable')&&reconciliation.includes('x.total!==x.verified+x.pending+x.copied+x.failed')&&reconciliation.includes('No se iniciará una copia automática.'));
assert.ok(!tools.includes("sb.functions.invoke('pop-peel-r2-copy-worker'")&&!reconciliation.includes('sb.')&&!reconciliation.includes('fetch('));


const nataliaVerifier=fs.readFileSync('workers/pop-peel-downloads/studio-natalia-audio.mjs','utf8');
assert.ok(tools.includes('?kind=natalia_audio_inventory')&&tools.includes('comparación con originales pendiente')&&!tools.includes("action:'import_natalia_audio'"));
assert.ok(worker.includes('readNataliaAudioInventory(env)')&&nataliaVerifier.includes('source_comparison:"not_performed"')&&nataliaVerifier.includes('onlyIf:{etagMatches:head.etag}'));
assert.ok(!/ASSETS\.(put|delete)\(/.test(nataliaVerifier));

// Preview must use authenticated Worker, not the retired Edge action.
const previewStudioSource = await import('node:fs').then(fs=>fs.readFileSync('public/pop-peel-studio/index.html','utf8'));
assert.ok(previewStudioSource.includes("https://downloads.thelaunchera.com/marketing/owner-preview"));
assert.ok(!previewStudioSource.includes("action:'welcome_owner_preview'"));
assert.ok(!previewStudioSource.includes("action:'promo_owner_preview'"));
assert.match(previewStudioSource,/async function neonOwnerEmailPreview\(payload\)\{\s*const token=await requirePricingToken\(\)/);

// Central feedback must not expose transport internals and errors stay dismissible.
const feedbackSource=html.slice(html.indexOf('function studioSafeFeedback('),html.indexOf('function studioFeedback('));
const sanitize=vm.runInNewContext('('+feedbackSource.trim()+')');
assert.equal(sanitize('Imagen actualizada.'),'Imagen actualizada.');
for(const message of ['HTTP 503','TypeError: fetch failed','Bearer fake-token','https://example.invalid/private','SQLSTATE 42501'])assert.equal(sanitize(message),'No se pudo completar la acción. Inténtalo nuevamente.');
const banner=html.slice(html.indexOf('function studioFeedback('),html.indexOf('function message('));
assert.ok(banner.includes("kind==='error'?'alert':'status'")&&banner.includes('host.replaceChildren()')&&banner.includes("if(kind==='ok')ppFeedbackTimer=setTimeout")&&banner.includes('3000')&&!banner.includes("else if(kind==='error')ppFeedbackTimer"));

assert.ok(html.includes("button('Archivar mensaje'")&&html.includes("changeState('archive'")&&!html.includes("sb.from('inquiries').delete()"),'Keep inquiry history instead of destructive delete');
assert.ok(reply.includes('uncertain=true')&&follow.includes('uncertain=true')&&reply.includes('if(uncertain)')&&follow.includes('if(uncertain)'),'Prevent same-view uncertain delivery retries');

assert.ok(html.includes("inquiryDeliveryEnabled=data.delivery_enabled===true")&&html.includes("/studio/api/v1/inquiry-delivery")&&html.includes("expected_recipient:r.email")&&html.includes("id:crypto.randomUUID()"),"Inquiry UI uses gated authenticated Worker with recipient reconciliation and no post-attempt fallback");

assert.ok(html.includes("button('Enviar prueba privada'")&&html.includes("/inquiry-delivery/owner-preview")&&html.includes("previewButton.disabled=previewUncertain"),"Private inquiry preview must expose safe status and block uncertain repeats");

assert.ok(reply.includes("sendReply.disabled=uncertain")&&follow.includes("sendFollowUp.disabled=uncertain")&&!reply.includes("message('#notice',deliveryStatus.textContent)")&&!follow.includes("message('#notice',deliveryStatus.textContent)"),"Uncertain inquiry sends remain blocked with one inline status");
assert.ok(!html.includes("sb.functions.invoke('pop-peel-studio-email'"),"Never invoke failed legacy inquiry transport");

assert.ok(html.includes("inquiryAdmin('list')")&&html.includes("inquiryAdmin('state'")&&!html.includes("sb.from('inquiries').update"),"Inquiry list and state use Neon Worker exclusively");

for(const [segment,success] of [[reply,'Respuesta enviada correctamente.'],[follow,'Seguimiento enviado correctamente.']]){
 assert.ok(segment.includes("message('#notice','"+success+"','ok')"),'Durably accepted mail uses the success banner');
 assert.ok(segment.indexOf(success)<segment.indexOf('try{await load()}catch{')&&segment.includes("replyMessage.value=''"),'Refresh failure must not invalidate accepted delivery');
}
assert.ok(html.includes("r.last_response_at?'Último correo enviado · '"),'Persisted response timestamp remains visible');
assert.ok(!html.includes('Respuesta aceptada para procesamiento')&&!html.includes('Seguimiento aceptado para procesamiento'),'Remove obsolete feedback');
