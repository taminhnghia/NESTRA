/* NESTRA Service Worker V3.1.0-beta.1 — Safe static caching only.
 * NEVER caches /api/*, account records, contracts, invoices, or external map tiles.
 * Only cleans caches owned by NESTRA ('nestra-' prefix).
 */
const CACHE_PREFIX = 'nestra-static-';
const CACHE_VERSION = 'v3.1.0-beta.1';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => undefined)
  );
  // Intentionally wait for explicit SKIP_WAITING message so active forms never reload unexpectedly.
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
  // Never cache cross-origin requests, API responses, or private dynamic routes
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/tin-nhan') ||
    url.pathname.startsWith('/ho-so-thue') ||
    url.pathname.startsWith('/de-nghi-gia') ||
    url.pathname.startsWith('/nhom-tim-nha') ||
    url.pathname.startsWith('/ho-tro') ||
    url.pathname.startsWith('/host') ||
    url.pathname.startsWith('/owner') ||
    url.pathname.startsWith('/broker') ||
    url.pathname.startsWith('/doi-tac') ||
    url.pathname.startsWith('/hanh-trinh-thue') ||
    url.pathname.startsWith('/hanh-trinh-xem-phong') ||
    url.pathname.startsWith('/tai-khoan') ||
    url.pathname.startsWith('/da-luu') ||
    url.pathname.startsWith('/so-sanh') ||
    url.pathname.startsWith('/yeu-cau-thue')
  ) {
    return;
  }

  // HTML navigations: Network-first with offline index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && res.headers.get('content-type')?.includes('text/html')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Hashed Vite static assets & icons: Cache-first, only cache valid non-HTML responses
  const isHashedAsset = url.pathname.startsWith('/assets/');
  const isStaticMedia = /\.(png|jpg|jpeg|svg|webp|woff2|webmanifest|ico)$/.test(url.pathname);
  if (isHashedAsset || isStaticMedia) {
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
  }
});
