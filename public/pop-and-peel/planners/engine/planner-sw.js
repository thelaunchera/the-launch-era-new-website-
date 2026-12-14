// No HTML, API, user data, tokens or credentials are cached. Only public icons.
const CACHE='pp-planner-v3-public-icons-v1';
const ROOT=new URL('./',self.location.href);
const EDITIONS=['everyday','wellness','creative','money'];
const ICONS=new Set(EDITIONS.flatMap(e=>[192,512].map(n=>new URL(e+'-review/app-icon-'+n+'.png',ROOT).href)));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pp-planner-v3-public-icons-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||r.mode==='navigate'||r.headers.has('Authorization')||!ICONS.has(r.url))return;e.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(r.url,{credentials:'omit',cache:'no-store',redirect:'error'});if(response.ok&&response.type==='basic'&&/^image\/png(?:;|$)/i.test(response.headers.get('content-type')||'')&&!/private|no-store/i.test(response.headers.get('cache-control')||'')){await cache.put(r.url,response.clone())}return response}catch(error){const hit=await cache.match(r.url);if(hit)return hit;throw error}})())});
