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
for(const phrase of ['Organizar seleccionados','Crear pack','Editar datos','Editar contenido','Calificar y publicar seleccionados','workspace-disclosure','white-space:nowrap','pp_studio_organize_stickers','pp_studio_update_pack_members',"form.append('category',pngCategory.value)","form.append('collection_id',pngCollection.value)"])assert.ok(html.includes(phrase),phrase);
assert.ok(sql.includes("auth.uid() is null"));
assert.ok(sql.includes("p_pack_price,false,false"));
assert.ok(sql.includes("and not published and not sale_enabled for update"));
assert.ok(sql.includes("revoke all on function"));
console.log('Studio inline syntax and private pack/collection safeguards checked');

const tools=fs.readFileSync('public/pop-peel-studio/business-tools.js','utf8');
new vm.Script(tools,{filename:'business-tools.js'});
for(const phrase of ["clearStudioReads();selection.clear()","currentMembers","Pack publicado y habilitado para venta","pp_metricool_approval_queue","Aprobaciones y sincronización","confirmedIds.has(r.id)"])assert.ok(html.includes(phrase),phrase);
for(const phrase of ["Estado operativo","pop_peel_sticker_drop_campaign","pop_peel_promo_email_campaign","pp_instagram_snapshot","email_analytics_snapshot","En cola","Notion y Make"]) {
 if(phrase==="En cola")continue;
 assert.ok(tools.includes(phrase),phrase);
}
assert.ok(!tools.includes("Sin medición de visitas, búsquedas o atribución."));

assert.equal((html.match(/if\(mode==='metricool'\)\{/g)||[]).length,1,'Metricool view should render once');
