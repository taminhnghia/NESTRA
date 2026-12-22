# NESTRA — P0 Gray Map Root Cause Report

## Symptom Reported
The Leaflet map rendered property price markers over a blank gray basemap canvas.

## Root Causes Identified
1. **Missing initial/responsive `invalidateSize()` in `SmartMapPage.tsx`**: Leaflet initialized inside a flex layout before final dimensions settled; `invalidateSize()` only ran on fullscreen toggles, never on initial mount or via `ResizeObserver`.
2. **Single Legacy Tile Endpoint Without Fallback**: Both `SmartMapPage.tsx` and `PropertyDetailPage.tsx` depended exclusively on `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`. Subdomain `{s}` sharding is discouraged by OSM tile policy and cloud/preview egress can return `403`/`429` under load, leaving tiles blank gray with zero bounded retry or fallback provider.
3. **Missing `ResizeObserver` on `PropertyDetailPage.tsx` Mini-Map**: Mini-map containers could render clipped or partially blank when tabs/accordions resized.
4. **Missing Explicit CSP & Referrer Policy Headers in `vercel.json`**: Production Vercel deployments lacked an explicit `Referrer-Policy` and tightly scoped `Content-Security-Policy` covering OpenFreeMap (`https://tiles.openfreemap.org`), OSM (`https://tile.openstreetmap.org`), Nominatim (`https://nominatim.openstreetmap.org`), and MapLibre web workers (`worker-src 'self' blob:`).
5. **DOM Marker Scaling Bottleneck**: Rendering HTML `divIcon` markers on every pan/zoom/hover degraded responsiveness at higher listing counts compared to GPU GeoJSON clustering.

## Remediation Applied
- Replaced direct Leaflet dependency in `SmartMapPage.tsx` with `NestraMapCanvas.tsx` (OpenFreeMap + MapLibre GL JS primary with GeoJSON clustering + Leaflet OSM fallback).
- Removed `{s}` shard rotation in favor of compliant `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with `crossOrigin: true`, `ResizeObserver`, and `requestAnimationFrame(() => map.invalidateSize())` in both `NestraMapCanvas.tsx` and `PropertyDetailPage.tsx`.
- Added strict non-wildcard `Content-Security-Policy` and `Referrer-Policy` headers in `vercel.json`.
- Implemented bounded retry (`maxRetries: 2`), online/offline listeners, and explicit degraded/error states with manual Retry.
