// 断网也能玩：有网时用最新的，没网时用上次存下来的
const NAME = 'kada-cube';
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.add('./')).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // 老师的声音：听过一次就存下来
  if (e.request.method === 'GET' && url.origin === location.origin && url.pathname.includes('/voice/')) { e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request).then(f => { if (f.ok) { const copy = f.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy))); } return f; }))); return; }
  if (e.request.method !== 'GET' || e.request.mode !== 'navigate' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put('./', copy))); } return r; }).catch(() => caches.match('./')));
});
