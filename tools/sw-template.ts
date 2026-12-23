// Source text of the site's service worker. The worker, on install, downloads every file of the site from
// the server into one versioned cache, then serves requests from that cache first and the network second,
// so the site keeps working with no connection. Activating a new version deletes the caches of older
// versions. The worker is plain browser JavaScript kept as text: it runs in the service worker scope, not
// in Node.

/**
 * Returns the service worker script for cache `be-to-mau-<version>` that precaches `files` (site-relative
 * URLs, written as a JSON array literal).
 */
export function serviceWorkerSource(version: string, files: readonly string[]): string {
  return `// Service worker: on install it downloads every file of the site from the server (past the browser's
// HTTP cache, so a new version never stores files of an older one) into one versioned cache, then serves
// requests from that cache (never from the cache of another version) first and the network second, so the
// site keeps working with no connection. Requests made with cache mode 'no-store' or 'reload' (update
// checks, forced downloads) always go to the network. Activating a new version deletes the caches of older
// versions and takes over open pages.
const CACHE = 'be-to-mau-${version}';
const FILES = ${JSON.stringify(files)};

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('be-to-mau-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.cache === 'no-store' || request.cache === 'reload') return;
  event.respondWith(caches.match(request, { cacheName: CACHE, ignoreSearch: true })
    .then(cached => cached || fetch(request)));
});
`;
}
