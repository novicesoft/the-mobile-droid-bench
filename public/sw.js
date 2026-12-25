/**
 * Keeps the app usable without a connection. The page tells the worker which files it uses.
 * File names change with their content, so everything except the page itself can come from the cache.
 */

const CACHE = 'droid-bench';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('message', (event) => {
  const files = event.data;
  if (!Array.isArray(files)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const stored = (await cache.keys()).map((request) => request.url);
      await cache.addAll(files.filter((url) => !stored.includes(url)));
      await Promise.all(
        stored.filter((url) => !files.includes(url)).map((url) => cache.delete(url)),
      );
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : file(request));
});

/** The page itself is always fetched if possible, because it names the current files. */
async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(self.registration.scope, response.clone());
    return response;
  } catch (error) {
    const stored = await cache.match(self.registration.scope);
    if (stored) return stored;
    throw error;
  }
}

async function file(request) {
  const stored = await (await caches.open(CACHE)).match(request, { ignoreVary: true });
  return stored ?? fetch(request);
}
