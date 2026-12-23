// Keeps the app usable without a connection. When the service worker is installed it stores every file
// of the build it belongs to, so the stored copy is always one whole build. With a connection the page
// comes fresh from the network; without one, or on a very slow one, it comes from the stored copy.
const CACHE = 'guitair-6dbdb2652f'; // the build puts a name made from the built files here
const FILES = ["assets/index-BzWZf27b.css","assets/index-CZRlYh92.js","assets/inter-latin-wght-normal-Dx4kXJAl.woff2","assets/node.browser-C1L3buX5.js","assets/node.browser-Vd1n0kX6.js","assets/space-grotesk-latin-wght-normal-BhU9QXUp.woff2","index.html","logo.svg","look.js","manifest.webmanifest","third-party-licenses.txt"]; // the build puts the app's files here

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(['./', ...FILES].map(async (path) => {
      // 'reload' goes past the browser's own cache, so a new build is fetched whole.
      const response = await fetch(new Request(path, { cache: 'reload' }));
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('guitair-') && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

function fromNetwork(request, patience) {
  if (!patience) return fetch(request);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slow network')), patience);
    fetch(request).then(
      (response) => { clearTimeout(timer); resolve(response); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Requests to Claude go straight to the network and are never stored.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Built files have a hash in their name, so a stored copy never goes stale.
    if (url.pathname.includes('/assets/')) return (await cache.match(request)) || fetch(request);
    const page = request.mode === 'navigate';
    try {
      return await fromNetwork(request, page ? 4000 : 0);
    } catch (error) {
      const stored = (await cache.match(request, { ignoreSearch: true })) || (page ? await cache.match('./') : undefined);
      if (stored) return stored;
      if (page) return fetch(request);
      throw error;
    }
  })());
});
