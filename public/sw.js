/* NESTRA Service Worker — Validated Install & Fetch Public Asset Caching (Prompt 10 — BATCH 16 / N11).
 * Build-specific CACHE_VERSION is stamped into dist/sw.js at build time by vite.config.ts.
 * - Shares strict isCacheableResponse() validator across BOTH install and fetch (NO bare cache.addAll!).
 * - Checks origin, path, method, destination, redirect, HTTP status, Content-Type, and Cache-Control.
 * - NEVER caches /api/*, private/no-store responses, redirects, unknown destinations, or HTML fallbacks as assets.
 */
const CACHE_PREFIX = 'nestra-static-';
const CACHE_VERSION = '__NESTRA_BUILD_ID__';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const PUBLIC_SHELL_ASSETS = [
  { url: '/', destination: 'document' },
  { url: '/index.html', destination: 'document' },
  { url: '/manifest.webmanifest', destination: 'manifest' },
  { url: '/pwa-192x192.png', destination: 'image' },
  { url: '/pwa-512x512.png', destination: 'image' },
];

const PUBLIC_SHELL_PATHS = new Set(PUBLIC_SHELL_ASSETS.map((a) => a.url));
const VERIFIED_PUBLIC_PREFIXES = ['/assets/', '/brand/'];

const PRIVATE_ROUTE_PREFIXES = [
  '/admin',
  '/owner',
  '/host',
  '/broker',
  '/tenant',
  '/account',
  '/tai-khoan',
  '/onboarding',
  '/bat-dau',
  '/login',
  '/dang-nhap',
  '/register',
  '/dang-ky',
  '/forgot-password',
  '/quen-mat-khau',
  '/tin-nhan',
  '/chat',
  '/thong-bao',
  '/notifications',
  '/ho-tro',
  '/ho-so-thue',
  '/hanh-trinh-thue',
  '/thanh-toan',
  '/lich-su-thanh-toan',
  '/payment/',
  '/auth/',
];

function isPrivateRoute(pathname) {
  return PRIVATE_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

function isAllowedPublicPath(pathname) {
  if (pathname === '/api' || pathname.startsWith('/api/')) return false;
  if (isPrivateRoute(pathname)) return false;
  if (PUBLIC_SHELL_PATHS.has(pathname)) return true;
  return VERIFIED_PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isCacheableResponse(response, destination) {
  if (!response || !response.ok || response.status !== 200) return false;
  if (response.redirected) return false;

  const cc = (response.headers.get('cache-control') || '').toLowerCase();
  if (cc.includes('no-store') || cc.includes('private')) return false;
  if (response.headers.has('set-cookie')) return false;

  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (destination === 'document') {
    return ct.includes('text/html');
  }
  // Never cache HTML fallback as a script, stylesheet, font, image, or manifest!
  if (ct.includes('text/html')) return false;
  if (destination === 'script') return ct.includes('javascript') || ct.includes('ecmascript');
  if (destination === 'style') return ct.includes('text/css');
  if (destination === 'image') return ct.startsWith('image/');
  if (destination === 'font') return ct.includes('font') || ct.includes('octet-stream');
  if (destination === 'manifest') return ct.includes('manifest') || ct.includes('json');
  // Strict deny-by-default for unknown request destinations!
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PUBLIC_SHELL_ASSETS.map(async (asset) => {
          try {
            const res = await fetch(asset.url, { credentials: 'same-origin' });
            if (isCacheableResponse(res, asset.destination)) {
              await cache.put(asset.url, res.clone());
            }
          } catch {
            // Never block SW install on transient single-asset offline failure
          }
        })
      )
    )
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
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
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
  if (event.data && event.data.type === 'CLEAR_RUNTIME_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX)).map((k) => caches.delete(k)))
      )
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  if (request.headers.has('authorization')) return;

  // Private authenticated routes must always hit the network directly
  if (isPrivateRoute(url.pathname)) return;

  // Navigation requests: network-first; only cache canonical '/' or '/index.html' HTML shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (
            (url.pathname === '/' || url.pathname === '/index.html') &&
            isCacheableResponse(res, 'document')
          ) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.open(CACHE_NAME).then((cache) => cache.match('/index.html')))
    );
    return;
  }

  // Strictly verified public paths & known destinations only
  if (!isAllowedPublicPath(url.pathname)) return;
  if (request.destination === 'document') return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (isCacheableResponse(res, request.destination)) {
              cache.put(request, res.clone());
            }
            return res;
          })
      )
    )
  );
});
