// NudgeLead Service Worker – scoped to /app/
const CACHE_NAME = 'nudgelead-app-v1';
const APP_SHELL = [
  '/app/dashboard'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Only handle requests within /app/ scope
  const url = new URL(event.request.url);
  if (!url.pathname.startsWith('/app/')) return;

  // Network-first strategy for API calls
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
