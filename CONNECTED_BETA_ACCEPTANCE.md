# NESTRA — Connected Beta Multi-User Acceptance Plan (Batch 14)

- **Official Domain**: `https://nestra.asia`
- **Fallback Deployment**: `https://nestra-jet-eight.vercel.app`
- **Auth Mode When Connected**: `SUPABASE_AUTH` (fixed from legacy `'FIREBASE_JWT'` display bug)
- **Browser E2E Status**: `BROWSER_E2E=BLOCKED` (no Chromium binary in sandbox)
- **Live Multi-User Status**: `PENDING_OWNER_EXECUTION`

## 1. Five Independent Test Accounts Required
| # | Role | Primary Acceptance Flows |
|---|---|---|
| 1 | **Renter (`seeker`/`tenant`)** | Sign up & verify via `/auth/callback`, browse published listings, save favorite, submit appointment RPC, send chat message, submit offer RPC, create service request, check notifications. |
| 2 | **Landlord (`landlord`)** | Create org/workspace, create listing draft, receive & confirm/decline appointment with revision check, negotiate offer, verify cannot read unrelated org's records. |
| 3 | **Operator (`rental_operator`)** | View scoped `operator_authorizations`, manage authorized buildings/listings only, confirm strict separation from unauthorized owners. |
| 4 | **Broker (`broker`)** | View scoped `broker_leads`, verify cannot self-approve own commission (`nestra_approve_commission` rejects self-approval). |
| 5 | **Service Provider (`service_provider`)** | Manage catalog entries within org scope, verify cannot view private tenant rental passports or other providers' bookings. |

## 2. Mode Isolation & Demo Data Protection
- Default `.env.example` stays `VITE_DATA_MODE=DEMO_LOCAL` — API keys alone NEVER auto-switch to `CONNECTED_SUPABASE`.
- Connected mode NEVER falls back silently to demo seed records on network/RLS failure.
- `previewDemoToSupabaseMigration()` provides a read-only dry-run summary that strictly blocks uploading fake demo users or synthetic payment records.
- `CONNECTED_CAPABILITY_MATRIX` in `src/repositories/supabaseRepository.ts` marks domains honestly as `CONNECTED_IMPLEMENTED` or `LOCAL_ONLY` (none promoted to `CONNECTED_VERIFIED` until live DB execution succeeds).
