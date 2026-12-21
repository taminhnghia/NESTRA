# NESTRA — External Services Status

| Service | Current Beta Status | Required For Production | Notes |
| --- | --- | --- | --- |
| IndexedDB / localStorage | Active (`DEMO_LOCAL`) | No (replaced by DB) | Zero setup, persists locally |
| Leaflet + OpenStreetMap | Active (`LEAFLET`) | Optional routing upgrade | Approximate straight-line ETA in Beta |
| Local Rule Engine (Smart Match) | Active (`LOCAL`) | Optional Gemini proxy | Zero API key required |
| PostgreSQL (Cloud SQL / Managed) | `CONFIGURATION_REQUIRED` | Yes | Server returns `503` when missing |
| Firebase Auth + Admin JWT | `CONFIGURATION_REQUIRED` | Yes | Demo switcher used in Beta |
| Object Storage (R2/S3/GCS) | `CONFIGURATION_REQUIRED` | Yes | Needed for user-uploaded media |
| Payment Gateway (VNPay/MoMo/Stripe) | `CONFIGURATION_REQUIRED` | Yes | Sandbox orders only in Beta |
| Email / SMS / Zalo Notifications | `CONFIGURATION_REQUIRED` | Yes | In-app demo notices only |
| NESTRA Pro API | `DECOUPLED_INTERFACE_ONLY` | Optional | Mock sync bridge + forbidden-fields guard |
