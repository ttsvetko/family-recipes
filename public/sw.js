const ROOT = new URL(self.registration.scope).pathname;
const CACHE_PREFIX = 'family-recipes:' + ROOT + ':';
const CACHE_NAME = CACHE_PREFIX + 'v3';
const APP_SHELL = ['', 'categories.webp', 'offline.html', 'manifest.webmanifest', 'icon.svg'].map(path => ROOT + path);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(request)) ?? (await caches.match(ROOT)) ?? (await caches.match(ROOT + 'offline.html'))),
    );
    return;
  }

  if (url.pathname.startsWith(ROOT + 'assets/') || APP_SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fresh = fetch(request)
          .then((response) => {
            if (response.ok) void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
            return response;
          })
          .catch(() => cached);
        return cached ?? fresh;
      }),
    );
  }
});
