import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const base='public/pop-and-peel/cards/';
const get=p=>readFileSync(base+p,'utf8');
const shared=get('curtain-styles.js'),editor=get('index.html'),recipient=get('receive/index.html');
new Script(shared);for(const html of [editor,recipient])for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Script(m[1]);
assert.match(editor,/previewArtwork:art,previewExtras/);assert.match(editor,/PopPeelCurtains\.present\(target,v,\{extras:previewExtras\}\)/);assert.match(recipient,/PopPeelCards\.show\(document\.getElementById\('stage'\),d\.card/);assert.match(recipient,/PopPeelCurtains\.present\(stage,card/);assert.match(shared,/x\.node\.inert=true/);assert.match(shared,/intro\.remove\(\)/);assert.doesNotMatch(shared.slice(shared.indexOf('function present(')),/card\.message|card\.to|extra\.intro/);console.log('Shared recipient preview static contract passed');
