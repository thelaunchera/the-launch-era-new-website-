import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
for(const name of ['index.html','404.html']){
 const html=readFileSync('dist-client-bookings/'+name,'utf8');
 assert.match(html,/Find your destination/);
 assert.match(html,/https:\/\/thelaunchera\.com\/pop-and-peel\/cards\//);
 assert.doesNotMatch(html,/Booking pages are being prepared/);
 assert.match(html,/noindex,nofollow/);
}
const cb=readFileSync('dist-client-bookings/cb-depot/index.html','utf8');
assert.match(cb,/location\.replace/);
assert.match(cb,/CB Depot/);
console.log('Booking fallback source checks passed');
