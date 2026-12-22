/* NESTRA Service Worker — Strict Verified Public Asset Caching (Prompt 09 — BATCH 21 / N06).
 * Build-specific CACHE_VERSION is stamped into dist/sw.js at build time by vite.config.ts.
 * - NO extension-only fallback caching!
 * - Checks request origin, method, destination, HTTP status, Content-Type, and Cache-Control.
 * - NEVER caches /api/*, private/no-store responses, or HTML fallbacks disguised as JS/CSS/images.
 */
const CACHE_PREFIX = 'nestra-static-';
const CACHE_VERSION = '__NESTRA_BUILD_ID__';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const PUBLIC_SHELL_ALLOWLIST = new Set([
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
]);

const VERIFIED_PUBLIC_PREFIXES = ['/assets/', '/brand/'];

function isAllowedPublicPath(pathname) {
  if (pathname === '/api' || pathname.startsWith('/api/')) return false;
  if (PUBLIC_SHELL_ALLOWLIST.has(pathname)) return true;
  return VERIFIED_PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isCacheableResponse(response, destination) {
  if (!response || !response.ok || response.status !== 200) return false;
  const cc = (response.headers.get('cache-control') || '').toLowerCase();
  if (cc.includes('no-store') || cc.includes('private')) return false;

  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (destination === 'document') {
    return ct.includes('text/html');
  }
  // Never cache HTML fallback as a script, stylesheet, font, or image!
  if (ct.includes('text/html')) return false;
  if (destination === 'script') return ct.includes('javascript') || ct.includes('ecmascript');
  if (destination === 'style') return ct.includes('text/css');
  if (destination === 'image') return ct.startsWith('image/');
  if (destination === 'font') return ct.includes('font') || ct.includes('octet-stream');
  return true;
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
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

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
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Strictly verified public paths only (no extension-only caching!)
  if (!isAllowedPublicPath(url.pathname)) return;
  if (request.destination === 'document') return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((res) => {
          if (isCacheableResponse(res, request.destination)) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
    )
  );
});
