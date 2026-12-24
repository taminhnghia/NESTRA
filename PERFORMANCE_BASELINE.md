# NESTRA Performance & Concurrency Baseline

> **Method & Limits**: Non-disruptive local in-process concurrency benchmarks executed via Bun (`v1.4.5`) inside the sandbox against pure/isolated handlers (`DEMO` profile so zero external calls to production Supabase/Resend/payOS). Live database query latency, real network RTT, Core Web Vitals (LCP/CLS/INP), and live production load tests were **NOT** run against production.

## 1. Measured Local Results (10 / 50 / 100 Concurrent Calls)

| Scenario | Concurrency | Errors | Error Rate | Wall Time (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Heap Used (MB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `api_health` | 10 | 0 | 0% | 1.66 | 0.677 | 1.277 | 1.277 | 1.277 | 0.95 |
| `api_health` | 50 | 0 | 0% | 2.16 | 0.988 | 1.310 | 1.350 | 1.350 | 1.18 |
| `api_health` | 100 | 0 | 0% | 1.84 | 0.914 | 1.559 | 1.564 | 1.564 | 1.63 |
| `api_readiness_demo` | 10 | 0 | 0% | 5.10 | 2.285 | 4.998 | 4.998 | 4.998 | 1.05 |
| `api_readiness_demo` | 50 | 0 | 0% | 3.25 | 1.685 | 3.159 | 3.221 | 3.221 | 1.38 |
| `api_readiness_demo` | 100 | 0 | 0% | 3.80 | 2.369 | 3.701 | 3.774 | 3.774 | 2.12 |
| `email_template_render` | 10 | 0 | 0% | 4.13 | 0.153 | 4.124 | 4.124 | 4.124 | 1.07 |
| `email_template_render` | 50 | 0 | 0% | 1.08 | 0.223 | 1.023 | 1.070 | 1.070 | 1.45 |
| `email_template_render` | 100 | 0 | 0% | 1.16 | 0.553 | 1.085 | 1.138 | 1.138 | 2.26 |
| `search_norm_and_geo` | 10 | 0 | 0% | 3.68 | 0.527 | 3.678 | 3.678 | 3.678 | 1.13 |
| `search_norm_and_geo` | 50 | 0 | 0% | 2.55 | 0.893 | 2.455 | 2.540 | 2.540 | 1.55 |
| `search_norm_and_geo` | 100 | 0 | 0% | 9.32 | 0.958 | 9.177 | 9.297 | 9.297 | 2.60 |

## 2. Observations & Staging Follow-Up
- Handler overhead and search/geo math stay under `10 ms` p95 at 100 concurrent local calls with `0%` error rate and modest heap growth (`0.95` → `2.60 MB`).
- **Pending Staging Tests**: Run real HTTP load tests (10/50/100 VUs) against staging Vercel + Supabase with `pg_stat_statements`, plus Lighthouse Core Web Vitals checks on desktop and mobile.
