# NESTRA — Smart Map 2.0 Architecture

## 1. Engine Hierarchy (Zero API Keys / Zero Paid Map Services)
1. **Primary Vector Engine**: **OpenFreeMap** + **MapLibre GL JS** (`vendor-maplibre` dynamically imported chunk).
   - Styles: `liberty` (standard), `positron` (minimal), `bright` (light contrast).
   - Features: GPU GeoJSON clustering, interactive price pills, optional 3D building extrusion toggle (`nestra-3d-buildings`), straight-line radius polygon (`0.5, 1, 2, 3, 5, 10 km`), `ResizeObserver`, bounded retry.
2. **Compliant Raster Fallback**: **Leaflet** + **OpenStreetMap** standard raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`, zero `{s}` shard rotation) dynamically imported (`vendor-leaflet` chunk) only when WebGL is unavailable or OpenFreeMap fails after bounded retries.

## 2. Explicit Map State Machine
`INITIALIZING` → `LOADING_STYLE` → `READY` | `DEGRADED` | `PROVIDER_ERROR` | `WEBGL_UNAVAILABLE` | `OFFLINE` | `RETRYING`.

## 3. Modules
- `src/config/mapConfig.ts`: Style registry, provider resolver, WebGL detector, coordinate validation (`isValidCoordinatePair`), GeoJSON builders (`buildListingsGeoJson`, `buildRadiusGeoJsonCircle`), external directions URL builder (no fabricated travel times).
- `src/services/geocodingAdapter.ts`: Manual pin creator + rate-limited cached Nominatim adapter (`supportsAutocomplete: false`, 1500ms minimum interval) + `EXTERNAL_LINK_ONLY` routing adapter (`providesEstimatedTime: false`).
- `src/components/maps/NestraMapCanvas.tsx`: Reusable MapLibre/Leaflet canvas with lifecycle cleanup, `ResizeObserver`, online/offline recovery, and bounded retry (`maxRetries: 2`).
- `src/components/maps/PropertyLocationPicker.tsx`: Host/owner coordinate picker with manual lat/lng, optional non-autocomplete Nominatim lookup, validation, and rounded public pin preview.
- `src/components/maps/SmartMapPage.tsx`: Full Smart Map 2.0 discovery screen preserving `DEFAULT_MAP_PROVIDER` export, style switcher, 3D toggle, radius selector, `Search this area` / `Previous search` / `Reset map`, mobile list/map toggle, and preview card.
