const SW_VERSION = 'v3';
const SHELL_CACHE = `hezalab-shell-${SW_VERSION}`;
const ASSETS_CACHE = `hezalab-assets-${SW_VERSION}`;
const RUNTIME_CACHE = `hezalab-runtime-${SW_VERSION}`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSETS_CACHE, RUNTIME_CACHE]);
const APP_SHELL = ['/', '/index.html'];
// Bound the stale-while-revalidate cache so long-lived devices on small
// storage quotas cannot grow it without limit.
const MAX_RUNTIME_ENTRIES = 120;

function isCacheableGetRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  // Never cache dynamic API, Supabase, telemetry, or auth endpoints.
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname === '/sw.js'
  ) {
    return false;
  }
  return true;
}

function isImmutableVersionedAsset(url) {
  return (
    url.pathname.startsWith('/assets/') &&
    /\.(?:js|css|woff2?|png|jpe?g|webp|svg|ico|glb|gltf)$/i.test(url.pathname)
  );
}

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    // Cache.keys() returns requests in insertion order; evict the oldest.
    await Promise.all(keys.slice(0, keys.length - maxEntries).map(key => cache.delete(key)));
  } catch {
    // Quota or eviction failures must never break request handling.
  }
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(cache => cache.addAll(APP_SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key.startsWith('hezalab-') && !ACTIVE_CACHES.has(key))
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  const payload = event.data;
  if (!payload || typeof payload !== 'object') return;
  if (payload.type === 'SKIP_WAITING') {
    void self.skipWaiting();
    return;
  }
  if (payload.type === 'CACHE_STATUS' && event.ports?.[0]) {
    void Promise.all(
      Array.from(ACTIVE_CACHES).map(async name => {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        return [name, keys.length];
      })
    ).then(entries => {
      event.ports[0].postMessage({
        version: SW_VERSION,
        caches: Object.fromEntries(entries)
      });
    });
  }
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (!isCacheableGetRequest(request)) return;

  const url = new URL(request.url);

  // 1. Navigation requests (SPA HTML): network-first with cached shell fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            void caches
              .open(SHELL_CACHE)
              .then(cache => cache.put('/index.html', copy))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match(request)) ||
            (await caches.match('/')) ||
            (await caches.match('/index.html'));
          return (
            cached ||
            new Response('HezaLab is offline. Reload when a cached shell or connection is available.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        })
    );
    return;
  }

  // 2. Hashed build assets (/assets/*.js|css|...): cache-first (immutable).
  //    The put is awaited so callers that dynamic-import a module can verify
  //    the chunk is durably cached before reporting an offline pack ready.
  if (isImmutableVersionedAsset(url)) {
    event.respondWith(
      caches.open(ASSETS_CACHE).then(async cache => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          try {
            await cache.put(request, response.clone());
          } catch {
            // Storage quota exceeded: serve the network response anyway.
          }
        }
        return response;
      })
    );
    return;
  }

  // 3. Other local static files: stale-while-revalidate in bounded runtime cache.
  event.respondWith(
    caches.open(RUNTIME_CACHE).then(async cache => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then(async response => {
          if (response && response.ok && response.type === 'basic') {
            try {
              await cache.put(request, response.clone());
              await trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES);
            } catch {
              // Quota or eviction failures must not break the response.
            }
          }
          return response;
        })
        .catch(() => cached || Response.error());

      return cached || networkPromise;
    })
  );
});
