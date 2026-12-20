// Service worker: on install it downloads every file of the site into one versioned cache, then serves
// all requests from that cache first and the network second, so the site keeps working with no
// connection. Activating a new version deletes the caches of older versions.
const CACHE = 'be-to-mau-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('be-to-mau-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true })
    .then(cached => cached || fetch(event.request)));
});
