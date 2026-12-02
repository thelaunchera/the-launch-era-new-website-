import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const studio=await readFile(new URL('../public/pop-peel-studio/index.html',import.meta.url),'utf8');
const fn=await readFile(new URL('../supabase/functions/pop-peel-sticker-commercialize/index.ts',import.meta.url),'utf8');
for(const value of ['Crear ficha comercial','pop-peel-sticker-commercialize','stickerCode(r.id)','review_state','Control de calidad'])
assert.ok(studio.includes("labSource(r)&&/\\.png$/i.test(r.storage_path||'')"),'Bulk commercial sheet must recognize existing Content Lab PNG originals without forcing a replacement upload.');assert.ok(studio.includes(value),'Missing Studio listing flow: '+value);
for(const value of ['published:false','sale_enabled:false','review_state:"pending"','preview_qa:"pending"'])assert.ok(fn.includes(value),'New listings must remain private and pending: '+value);
for(const value of ['/auth/v1/user','studio_admins','pop-peel-originals','raw.githubusercontent.com/thelaunchera/todavia-estoy-a-tiempo/main/content-lab/public/resources/','isPng'])assert.ok(fn.includes(value),'Missing backend guard: '+value);
assert.ok(!fn.includes('published:true')&&!fn.includes('sale_enabled:true'),'Commercial listing endpoint must never publish or enable sale.');
console.log('Pop & Peel commercial sticker listing safety checks passed.');
