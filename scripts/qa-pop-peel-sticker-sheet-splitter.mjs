import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const studio = await readFile(new URL('../public/pop-peel-studio/index.html', import.meta.url), 'utf8');
const splitter = await readFile(new URL('../public/pop-peel-studio/sticker-sheet-splitter.js', import.meta.url), 'utf8');
for (const value of [
  'sticker-sheet-splitter.js?v=20261201e',
  'window.ppStickerSheetSplitter.mount'
]) assert.ok(studio.includes(value), 'Missing Studio integration: ' + value);
for (const value of [
  'getImageData',
  'pixels[start * 4 + 3]',
  'Importar stickers aprobados',
  'pop-peel-sticker-import',
  "canvas.toBlob(resolve, 'image/png')",
  'collection_id',
  'category',
  'items.filter(x => x.selected)',
  'isJpegSignature',
  'image/jpeg',
  'removeJpegBackground',
  'const maxSide = 2400',
  'const outputCanvas=document.createElement',
  'fondo claro y uniforme',
  'backgroundRemoved',
  'sheet.url = processed.url',
  'const validPng',
  'const validJpeg'
]) assert.ok(splitter.includes(value), 'Missing splitter behavior: ' + value);

for (const value of ['scope:\'all\'', "libraryState.scope='all'", "libraryState.collection=zipCollection.value || '__none'"]) assert.ok(studio.includes(value), 'Missing library visibility behavior: ' + value);
for (const value of ['w > 4096', 'w * h > 12000000', 'MAX_OUTPUT_BYTES', 'file.size > 6000000']) assert.ok(!splitter.includes(value), 'Unexpected splitter size/dimension cap: ' + value);
const importer = await readFile(new URL('../supabase/functions/pop-peel-sticker-import/index.ts', import.meta.url), 'utf8');
for (const value of ['file.size > 6_000_000', 'width < 1024', 'width > 4096', '12_000_000']) assert.ok(!importer.includes(value), 'Unexpected server import restriction: ' + value);
console.log('Pop & Peel unrestricted sticker import and library visibility checks passed.');
