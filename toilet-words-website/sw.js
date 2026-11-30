// Offline support for the app shell. Vocabulary lives in localStorage and is never touched here.
const CACHE = 'toiletwords-shell-v2';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch('./', { cache: 'reload' });
    const html = await page.clone().text();
    await cache.put('./', page);
    const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Only remove our own old caches: other apps may share this origin.
    for (const key of await caches.keys()) {
      if (key.startsWith('toiletwords-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      // Network first, so updates arrive; cached page when offline.
      try {
        const fresh = await fetch(request);
        if (fresh.ok) await cache.put('./', fresh.clone());
        return fresh;
      } catch {
        return (await cache.match('./')) ?? Response.error();
      }
    }
    const hit = await cache.match(request);
    if (hit) return hit;
    const fresh = await fetch(request);
    if (fresh.ok) await cache.put(request, fresh.clone());
    return fresh;
  })());
});
