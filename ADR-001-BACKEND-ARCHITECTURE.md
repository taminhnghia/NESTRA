# ADR-001: Primary Backend Architecture

- **Status**: Accepted (V3.2–V3.4)
- **Decision**: **`POSTGRES_DRIZZLE_WITH_FIREBASE_AUTH`**
- **Supersedes**: Ambiguous `FIREBASE_OR_POSTGRES_API_PROXY` placeholder in `src/services/connectedBetaConfig.ts`.

## Context
NESTRA previously carried dependencies for both `drizzle-orm`/`pg` and `firebase`/`firebase-admin`, creating ambiguity over the primary database engine.

## Decision
1. **Primary Relational Database**: **PostgreSQL + Drizzle ORM** (`src/db/schema.ts`) — single source of truth for multi-tenant marketplace entities (users, organizations, buildings, rooms, beds, listings, bookings, tours, offers, referrals, commissions, audit logs).
2. **Identity Verification Only**: **Firebase Auth (JWT)** verified server-side on backend API proxy routes.
3. **Zero Dual Primary Writes**: Firestore is NOT used as a second primary relational store.
4. **No Silent Fallback**: Unknown `VITE_DATA_MODE` values return `INVALID_CONFIG` and never silently fall back to `DEMO_LOCAL`.

## Operating Modes & Readiness States
- `DEMO_LOCAL` → `DEMO_LOCAL_ACTIVE` (zero credentials, default Vercel Beta)
- `CONNECTED_BETA` → `NOT_CONFIGURED` | `CONFIG_PRESENT` | `HEALTHCHECK_PASSED` | `AUTH_VERIFIED` | `DATABASE_VERIFIED` | `INTEGRATION_VERIFIED` | `INVALID_CONFIG`
