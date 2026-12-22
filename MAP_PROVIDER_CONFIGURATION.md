# NESTRA — Map Provider Configuration

## Environment Variables
| Variable | Default | Required | Notes |
|---|---|---|---|
| `VITE_MAP_PROVIDER` | `OPENFREEMAP` | No | Supports `OPENFREEMAP` (vector primary) or `OSM_RASTER` (Leaflet fallback). Zero API keys required. |

## Allowed External Origins (`vercel.json` CSP)
- **Vector Tiles & Styles**: `https://tiles.openfreemap.org` (`connect-src`, `img-src`)
- **Raster Fallback Tiles**: `https://tile.openstreetmap.org` (`img-src`, `connect-src`)
- **Geocoding (Manual Lookup Only)**: `https://nominatim.openstreetmap.org` (`connect-src`)
- **Web Workers (MapLibre)**: `worker-src 'self' blob:`

## Usage Policy Compliance
- **OpenStreetMap Standard Tiles**: No `{s}` subdomain sharding, visible attribution retained, never pre-fetched for offline scraping, fallback only.
- **Nominatim Geocoding**: `supportsAutocomplete: false`, explicit button click only, 1500ms client-side rate limit + session cache.
- **Routing / Directions**: `EXTERNAL_LINK_ONLY` (`providesEstimatedTime: false`); opens external map directions without fabricating travel durations.
