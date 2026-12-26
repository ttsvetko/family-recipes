const ROOT = new URL(self.registration.scope).pathname;
const PREFIX = 'family-recipes:' + ROOT + ':';
const CACHE = PREFIX + 'development';
const SHELL = ['', 'offline.html', 'manifest.webmanifest', 'icons/app-192.png',
  'icons/symbols.ttf', 'icons/app-32.png', 'icons/app-180.png', /* assets */].map(path => ROOT + path);

// Let existing tabs finish with their original version before activation.
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))));
});

let imageWrites=Promise.resolve();
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(ROOT)) return;
  const navigation = request.mode === 'navigate';
  const optional = ['food/', 'dishes/'].some(dir => url.pathname.startsWith(ROOT + dir));
  if (!navigation && !optional && !SHELL.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (navigation) return await cache.match(ROOT) || await cache.match(ROOT+'offline.html') || fetch(request);
    const cached = await cache.match(request, {ignoreVary: !optional});
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && optional && response.headers.get('content-type')?.startsWith('image/')) {
      const copy=response.clone();
      imageWrites=imageWrites.then(async()=>{
        await cache.put(request,copy);
        const pictures=(await cache.keys()).filter(key=>{
          const path=new URL(key.url).pathname;
          return ['food/','dishes/'].some(dir=>path.startsWith(ROOT+dir));
        });
        for(const oldest of pictures.slice(0,Math.max(0,pictures.length-150))) await cache.delete(oldest);
      }).catch(()=>{});
      await imageWrites;
    }
    return response;
  })());
});

// A waiting worker cannot see the previous worker's clients by default.
async function appWindows() {
  const windows = await self.clients.matchAll({type:'window', includeUncontrolled:true});
  return windows.filter(client => client.url.startsWith(self.registration.scope));
}

function prepare(client) {
  return new Promise(resolve => {
    const {port1, port2} = new MessageChannel();
    const finish = ready => {
      clearTimeout(timer);
      port1.close();
      resolve(ready);
    };
    const timer = setTimeout(() => finish(false), 3500);
    port1.onmessage = event => finish(event.data === true);
    client.postMessage({type:'PREPARE_UPDATE'}, [port2]);
  });
}

async function coordinateUpdate() {
  const windows = await appWindows();
  try {
    const votes = await Promise.all(windows.map(prepare));
    const current = await appWindows();
    if (votes.every(Boolean) && current.every(tab => windows.some(old => old.id === tab.id))) {
      await self.skipWaiting();
      return;
    }
  } catch {
    // A client may have closed while being contacted.
  }
  for (const tab of windows) tab.postMessage({type:'UPDATE_BLOCKED'});
}

let pending;
self.addEventListener('message', event => {
  if (event.data?.type !== 'APPLY_UPDATE' || !event.source?.url.startsWith(self.registration.scope)) return;
  pending ??= coordinateUpdate().finally(() => { pending = undefined; });
  event.waitUntil(pending);
});
