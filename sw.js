// Minimal pass-through Service Worker so Android Chrome & Samsung Internet
// install Keep & Rampart as a full WebAPK (fullscreen PWA) without stale caching.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request));
});
