import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const studio = await readFile(new URL('../public/pop-peel-studio/index.html', import.meta.url), 'utf8');
const splitter = await readFile(new URL('../public/pop-peel-studio/sticker-sheet-splitter.js', import.meta.url), 'utf8');
assert.match(studio, /sticker-sheet-splitter\.js/);
assert.match(studio, /window\.ppStickerSheetSplitter\.mount/);
assert.match(splitter, /getImageData/);
assert.match(splitter, /pixels\[start \* 4 \+ 3\]/);
assert.match(splitter, /Importar stickers aprobados/);
assert.match(splitter, /pop-peel-sticker-import/);
assert.match(splitter, /canvas\.toBlob\(resolve, 'image\/png'\)/);
assert.match(splitter, /collection_id/);
assert.match(splitter, /category/);
assert.match(splitter, /items\.filter\(x => x\.selected\)/);
console.log('Pop & Peel sticker-sheet splitter static checks passed.');

assert.match(splitter, /MAX_SHEET_BYTES = 80 \* 1024 \* 1024/);
assert.match(splitter, /MAX_BATCH_BYTES = 200 \* 1024 \* 1024/);
assert.match(splitter, /validSignature/);
assert.match(splitter, /isJpegSignature/);\nassert.match(splitter, /image\\/jpeg/);\nassert.match(splitter, /removeJpegBackground/);\nassert.match(splitter, /fondo claro y uniforme/);\nassert.match(splitter, /backgroundRemoved/);\nassert.match(splitter, /MAX_SHEET_BYTES = 80 \\* 1024 \\* 1024/);
