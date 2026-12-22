# V3.4 Pilot Readiness

## Cohort Classification (`src/config/pilotConfig.ts`)
- `DEMO_USER` — local sample data only, zero real PII.
- `INTERNAL_TESTER` — internal functional/UX QA, zero real PII.
- `INVITED_PILOT_USER` — requires verified `CONNECTED_BETA` backend before ingesting real PII.
- `CONNECTED_USER` — PostgreSQL + Firebase Auth backend, commercial payments still disabled.

## Safety Enforcement
- `evaluatePilotReadiness()` returns `REAL_PII_BLOCKED_IN_DEMO` whenever `mode === 'DEMO_LOCAL'` and `containsRealPii === true`.
- Analytics (`src/services/analyticsService.ts`) strictly isolates `DEMO_LOCAL_EVENTS` vs `CONNECTED_EVENTS` (never mixes them).
- Zero-safe funnel conversion rates prevent `NaN` / divide-by-zero distortion.
- Commercial flags (`src/config/commercialFlags.ts`) remain strictly `false`.
