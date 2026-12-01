import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const studio = await readFile(new URL('../public/pop-peel-studio/index.html', import.meta.url), 'utf8');
const splitter = await readFile(new URL('../public/pop-peel-studio/sticker-sheet-splitter.js', import.meta.url), 'utf8');
for (const value of [
  'sticker-sheet-splitter.js?v=20261201d',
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
  'MAX_SHEET_BYTES = 80 * 1024 * 1024',
  'MAX_BATCH_BYTES = 200 * 1024 * 1024',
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
console.log('Pop & Peel PNG/JPG sticker-sheet splitter checks passed.');
