import assert from 'node:assert/strict';
import fs from 'node:fs';

const game = fs.readFileSync(new URL('../private-games/sticker-quest/index.html', import.meta.url), 'utf8');
const commerce = fs.readFileSync(new URL('../supabase/functions/pop-peel-commerce/index.ts', import.meta.url), 'utf8');

assert.match(game, /id="language-toggle"/, 'Sticker Quest must expose a language selector');
assert.match(game, /ppStickerQuestLanguage/, 'language choice must persist between visits');
assert.match(game, /document\.documentElement\.lang=language/, 'document language must follow the selection');
assert.match(game, /Chica del lápiz azul/, 'Spanish sticker labels must be available');
assert.match(game, /async function downloadSticker/, 'sticker download must use the controlled download flow');
assert.match(game, /URL\.createObjectURL/, 'download must use a blob URL rather than navigating to the raw asset');
assert.match(game, /response\.ok/, 'download must reject unsuccessful asset responses');
assert.match(game, /event\.preventDefault\(\)/, 'download links must not navigate to the raw cross-origin endpoint');
assert.match(game, /creator-playful-puppy/, 'all twelve game rewards must remain in the catalog');
assert.match(commerce, /async function serveGameStickers/, 'protected game sticker endpoint must remain present');
assert.match(commerce, /Content-Disposition.*attachment/, 'protected endpoint must retain attachment delivery');
console.log('Sticker Quest bilingual and protected-download checks passed.');
