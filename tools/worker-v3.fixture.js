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

  const navigation = request.mode === 'navigate';
  if (!navigation && !url.pathname.startsWith(ROOT + 'assets/') && !APP_SHELL.includes(url.pathname)) return;

  // Clone before respondWith releases the body to the browser. Keep the
  // background refresh alive even when a cached response wins.
  const cached = caches.match(request);
  const fresh = fetch(request).then(response => ({
    response,
    copy: response.ok ? response.clone() : null,
  }));
  event.waitUntil(fresh.then(async ({copy}) => {
    if (copy) await (await caches.open(CACHE_NAME)).put(request, copy);
  }, () => {}));

  event.respondWith((async () => {
    if (!navigation) {
      const hit = await cached;
      if (hit) return hit;
    }
    try {
      return (await fresh).response;
    } catch (error) {
      if (navigation) {
        const fallback = await cached ?? await caches.match(ROOT) ?? await caches.match(ROOT + 'offline.html');
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
