// Only the purchased V3 route registers the shared static worker.
if (new URLSearchParams(location.search).get('buyer') === '2027.1' && new URLSearchParams(location.search).get('studio') !== 'neon' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('./planner-sw.js', import.meta.url), {scope: new URL('./', import.meta.url).pathname}).catch(() => {});
}
