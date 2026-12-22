# NESTRA — Map Performance Architecture Report

- **Live Frame-Time / FPS Benchmarks**: **`NOT_MEASURED_IN_SANDBOX`** (no headless Chromium runtime available; no synthetic FPS numbers claimed).

## Architectural Optimizations Applied
1. **Dynamic Code Splitting (`vite.config.ts`)**:
   - `maplibre-gl` is dynamically imported inside `NestraMapCanvas.tsx` and isolated in the `vendor-maplibre` chunk so initial homepage bundle cost stays unaffected.
   - `leaflet` is dynamically imported into `vendor-leaflet` **only** when WebGL is unavailable or OpenFreeMap fails after bounded retries.
2. **GPU GeoJSON Clustering**:
   - Price markers and clusters render inside MapLibre GL vector/symbol layers rather than thousands of DOM `divIcon` nodes.
3. **Bounded Retry & Cleanup**:
   - `ResizeObserver`, online/offline listeners, and map instances are cleanly disposed on unmount.
   - Automatic provider retries are capped (`maxRetries: 2`) to avoid hammering external tile servers.
4. **Rate-Limited Geocoding**:
   - `nominatimGeocodingAdapter` enforces a minimum `1500ms` interval between requests and caches repeated queries in memory.
