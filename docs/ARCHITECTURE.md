# NESTRA Architecture Overview (V2.2.0)

- **Stack**: React 18, TypeScript, Vite, Tailwind CSS v4, Leaflet GIS, Express backend (`server.ts`).
- **Default Runtime**: `DEMO_LOCAL` (IndexedDB / localStorage fallback, zero paid API keys required, Vercel-compatible).
- **Decoupled Products**: `NESTRA` Marketplace operates independently from `NESTRA Pro` (`DECOUPLED_INTERFACE_ONLY`).
- **Key Architectural Boundaries**:
  - `src/types/v22.ts` + `src/repositories/migrationV22.ts` (schema v7, idempotent, preserves V1.0–V1.6 records).
  - Domain services under `src/services/` (`accountService`, `partnerService`, `monetizationService`, `costCalculatorService`, `smartAlertService`, `moveInService`, `nestraProSyncService`, `moderationService`, `masterDataService`).
  - Lazy-loaded routes in `src/App.tsx` keeping the initial entry chunk under `500 kB`.
  - Server guards in `server.ts` (`/api/system/status`, `/api/viewings*`, `/api/payments/webhook`).
