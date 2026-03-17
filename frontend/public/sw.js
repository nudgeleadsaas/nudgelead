// NudgeLead Service Worker – scoped to /app/
const CACHE_NAME = 'nudgelead-static-v2';

// Static asset extensions to cache
const CACHEABLE_EXTENSIONS = /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?|ttf|eot)(\?.*)?$/i;

// Paths that must NEVER be cached
const NEVER_CACHE = [
  '/api/',          // All API responses
  '/auth/',         // Authentication routes
  '/leads',         // Lead data
  '/socket',        // WebSocket
  'hot-update',     // HMR dev assets
];

function isStaticAsset(url) {
  return CACHEABLE_EXTENSIONS.test(url.pathname);
}

function shouldNeverCache(url) {
  const path = url.pathname + url.search;
  return NEVER_CACHE.some((pattern) => path.includes(pattern));
}

// Install: skip waiting to activate immediately
self.addEventListener('install', () => {
  self.skipWaiting();
});

// Activate: clear old caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: route requests by type
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Never intercept API, auth, or lead-data requests – always go to network
  if (shouldNeverCache(url)) return;

  // Only cache assets from our own origin
  if (url.origin !== self.location.origin) return;

  // Static assets (JS, CSS, images, icons): cache-first, fallback to network
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        // Return cached version immediately, refresh cache in background
        const networkFetch = fetch(event.request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => cached);

        return cached || networkFetch;
      })
    );
    return;
  }

  // Everything else (navigation, HTML): network-first, cache fallback
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
