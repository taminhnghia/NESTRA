# NESTRA — Map Acceptance Test Report

- **Live Browser Map Screenshot Verification**: **`BROWSER_E2E=BLOCKED`** (no Chromium binary available in sandbox; live road-tile visual screenshots are NOT claimed).
- **Automated Unit & Static Contract Verification**: Added in `tests/businessRules.test.ts` (`#293`–`#295`).

| Acceptance Check | Method | Status |
|---|---|---|
| OpenFreeMap styles (`liberty`, `positron`, `bright`) defined without API keys | Unit test `#293` | `IMPLEMENTED` |
| Automatic fallback to OSM Leaflet when WebGL is unavailable | Unit test `#293` | `IMPLEMENTED` |
| Coordinate validation rejects NaN / out-of-range coordinates | Unit test `#293` | `IMPLEMENTED` |
| GeoJSON FeatureCollection & straight-line radius polygon generation | Unit test `#293` | `IMPLEMENTED` |
| External directions URL contains zero fabricated travel times | Unit test `#293` | `IMPLEMENTED` |
| Nominatim adapter disables autocomplete (`supportsAutocomplete === false`) | Unit test `#294` | `IMPLEMENTED` |
| `vercel.json` CSP includes `tiles.openfreemap.org`, `tile.openstreetmap.org`, `worker-src 'self' blob:` with zero wildcards | Unit test `#294` | `IMPLEMENTED` |
| `SmartMapPage` & `PropertyDetailPage` use `ResizeObserver` and compliant OSM tile URL without `{s}` | Unit test `#295` | `IMPLEMENTED` |
| `DEFAULT_MAP_PROVIDER` export preserved for backward compatibility | Unit test `#295` | `IMPLEMENTED` |
| Live road tiles rendering on desktop & mobile viewport | Chromium browser | `BROWSER_E2E=BLOCKED` |
