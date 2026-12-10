/*! © 2026 SahelTech. All rights reserved. Do not copy or reuse without written permission. */
// Written by build.mjs. Keeps the files a visitor has downloaded, so the next visit loads from
// the phone and the site still opens offline. Pages come from the network first, so changes
// show at once; the saved page is used when the network is down or very slow.
const CACHE = 'saheltech-2a4b35e8';
const SLOW_MS = 4000;
const inScope = (u) => typeof u === 'string' && u.startsWith(self.registration.scope);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('saheltech-') && key !== CACHE) await caches.delete(key);
  // ask for the page while this worker starts up, instead of after
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
  await self.clients.claim();
})()));
// the page sends the files its first visit already downloaded (still in the browser's cache, so no extra data)
self.addEventListener('message', (e) => {
  const m = e.data;
  if (!m || m.type !== 'save' || !Array.isArray(m.urls)) return;
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(m.urls.filter(inScope).map((u) => c.match(u, { ignoreSearch: u.indexOf('/assets/') < 0 }).then((hit) => hit || c.add(u)).catch(() => {})))));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !inScope(req.url) || req.headers.has('range')) return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  e.respondWith(req.mode === 'navigate' ? page(e) : file(e));
});
async function page(e) {
  const net = Promise.resolve(e.preloadResponse).then((r) => r || fetch(e.request));
  e.waitUntil(net.then((res) => {
    if (!res.ok || res.redirected) return;
    const copy = res.clone();
    return caches.open(CACHE).then((c) => c.put(e.request.url.split(/[?#]/)[0], copy));
  }).catch(() => {}));
  const saved = await caches.match(e.request, { cacheName: CACHE, ignoreSearch: true });
  if (!saved) return net;
  return Promise.race([net.catch(() => saved), new Promise((r) => setTimeout(() => r(saved), SLOW_MS))]);
}
async function file(e) {
  const saved = await caches.match(e.request, { cacheName: CACHE });
  if (saved) return saved;
  const res = await fetch(e.request);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}));
  }
  return res;
}
