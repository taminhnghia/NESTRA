# NESTRA — Environment Matrix

| Variable / Mode | Vercel Beta (Current) | Staging (Future) | Commercial Production (Future) |
| --- | --- | --- | --- |
| `APP_ENV` (`VITE_APP_ENV`) | `BETA` | `STAGING` | `PRODUCTION` |
| `DATA_MODE` (`VITE_DATA_MODE`) | `DEMO_LOCAL` | `CONNECTED` | `CONNECTED` |
| `AUTH_MODE` | `DEMO` | `FIREBASE` | `FIREBASE` |
| `PAYMENT_MODE` | `SANDBOX` | `SANDBOX` | `LIVE` |
| `AI_MODE` | `LOCAL` | `SERVER_PROXY` | `SERVER_PROXY` |
| `NOTIFICATION_MODE` | `IN_APP` | `IN_APP` | `MULTI_CHANNEL` |
| `MAP_MODE` | `LEAFLET` | `LEAFLET` | `LEAFLET` / `GOOGLE_MAPS` |
| `NESTRA_PRO_MODE` | `MOCK` | `MOCK` | `CONNECTED` |
| `COMMERCIAL_MODE` | `DISABLED` | `DISABLED` | `ENABLED` |
| `VITE_ENABLE_SW` | `true` (safe kill-switch available) | `true` | `true` |
| `ALLOW_INDEXING` | `false` (`noindex, nofollow`) | `false` | `true` |

> **Important**: `NODE_ENV=production` on Vercel builds NEVER auto-enables `COMMERCIAL_MODE` or `PAYMENT_MODE=LIVE`.
