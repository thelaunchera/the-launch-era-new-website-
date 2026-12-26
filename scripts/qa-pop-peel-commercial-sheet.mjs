import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const studio=await readFile(new URL('../public/pop-peel-studio/index.html',import.meta.url),'utf8');
const fn=await readFile(new URL('../supabase/functions/pop-peel-sticker-commercialize/index.ts',import.meta.url),'utf8');
for(const value of ['Crear ficha comercial','pop-peel-sticker-commercialize','stickerCode(r.id)','review_state','Control de calidad'])assert.ok(studio.includes(value),'Missing Studio listing flow: '+value);
assert.ok(studio.includes("labSource(r)&&/\\.png$/i.test(r.storage_path||'')"),'Bulk commercial sheet must recognize existing Content Lab PNG originals without forcing a replacement upload.');
assert.ok(studio.includes("||hasDriveOriginal(r)"),'Individual and bulk commercial sheets must recognize Drive-backed originals.');
assert.ok(studio.includes("PNG original (opcional; se usará Drive si está disponible)"),'Bulk commercial sheet must not require a local PNG when Drive may contain the original.');
for(const value of ['published:false','sale_enabled:false','review_state:"pending"','preview_qa:"pending"'])assert.ok(fn.includes(value),'New listings must remain private and pending: '+value);
for(const value of ['/auth/v1/user','studio_admins','pop-peel-originals','raw.githubusercontent.com/thelaunchera/todavia-estoy-a-tiempo/main/content-lab/public/resources/','get_pop_peel_drive_import_webhook','hook.us2.make.com','pop-peel-originals/','creator-','isPng'])assert.ok(fn.includes(value),'Missing backend guard: '+value);
assert.ok(!fn.includes('published:true')&&!fn.includes('sale_enabled:true'),'Commercial listing endpoint must never publish or enable sale.');
console.log('Pop & Peel commercial sticker listing safety checks passed.');

const worker=await readFile(new URL('../workers/pop-peel-downloads/worker.mjs',import.meta.url),'utf8');
for(const value of ['commercialize_verified','pp_studio_listing_source','pp_studio_listing_create','row.published!==false','row.sale_enabled!==false','row.review_state!=="pending"'])assert.ok(worker.includes(value),'Missing migrated listing safeguard: '+value);
assert.ok(studio.includes('createCommercialListing(r,title.value.trim(),category.value,file.files?.[0])')&&studio.includes('createCommercialListing(x.r,x.title.value.trim(),x.category.value,x.file.files?.[0])'),'Single and bulk listings must share Neon route');

assert.ok(studio.includes('listing_sticker_id:r.id')&&studio.includes('result.r2_verified!==true')&&worker.includes('pp_studio_listing_upload')&&worker.includes('if(listingArgs)'),'Replacement PNGs must preserve the existing sticker via Neon and verified R2');
