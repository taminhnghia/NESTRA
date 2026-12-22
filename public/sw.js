/* NESTRA Service Worker V3.1.0-beta.1 — Allowlist-First Safe Static Caching (BATCH 24).
 * ONLY caches explicitly allowlisted public shell assets and hashed Vite bundles.
 * NEVER caches /api/*, private routes, account records, contracts, or cross-origin requests.
 */
const CACHE_PREFIX = 'nestra-static-';
const CACHE_VERSION = 'v3.1.0-beta.1';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const PUBLIC_SHELL_ALLOWLIST = new Set([
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
]);

const STATIC_EXT_ALLOWLIST = /\.(png|jpg|jpeg|svg|webp|woff2|webmanifest|ico)$/;

function isAllowedStaticAsset(pathname) {
  if (pathname.startsWith('/api/')) return false;
  if (PUBLIC_SHELL_ALLOWLIST.has(pathname)) return true;
  if (pathname.startsWith('/assets/')) return true;
  return STATIC_EXT_ALLOWLIST.test(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(Array.from(PUBLIC_SHELL_ALLOWLIST))).catch(() => undefined)
  );
  // Wait for explicit SKIP_WAITING message so active forms never reload mid-edit.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('nestra-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: network-first; only cache canonical '/' or '/index.html' HTML shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('text/html') && (url.pathname === '/' || url.pathname === '/index.html')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Strictly allowlist-only caching for hashed bundles & static public media
  if (!isAllowedStaticAsset(url.pathname)) return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && !ct.includes('text/html')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
    )
  );
});
