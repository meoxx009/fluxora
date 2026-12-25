# FLUXORA — Master Engineering Audit

**Audit Date:** 2026-12-26  
**Branch:** `main` (`71c5519`, synced with `origin/main`)  
**Production Frontend:** https://fluxora-web-three.vercel.app/  
**Production Backend:** https://fluxora-omega-ebon.vercel.app/  

---

## 1. Repository & Git State

- **Local/Remote branches:** `main` (`71c5519`), plus already-merged PR branches (`feat/ai-radar-dashboard-performance`, `fix/idea-category-city-selectors`, `feat/multi-business-foundation`).
- **Pull requests:** PR #1, PR #2, PR #3 all merged cleanly into `main`. Zero open PRs.
- **Working tree:** Clean; zero uncommitted edits or secret leaks.
- **Automated baseline before changes:**
  - Web: Prettier ✓, ESLint ✓, TypeScript ✓, Env safety ✓, Vitest **23 passed | 1 skipped** (`121 passed | 1 skipped`), Next.js 16.5.3 build ✓ (`28` routes).
  - API: pytest **105 passed** (`-k "not rls_live"`).
  - Production Lighthouse/axe: `0` WCAG 2.1 AA violations across 10 routes, `CLS = 0`.

---

## 2. Live Production Probe Results (Pre-Fix Baseline)

| Probe | Status | Latency | Observation |
| --- | --- | ---: | --- |
| `GET /health` | `200` | `740 ms` | Healthy, `config_loaded: true`, `X-Request-ID` exposed |
| `OPTIONS /api/v1/ai/explain` (`Access-Control-Request-Headers: ...,x-request-id`) | **`400`** | `388 ms` | **Confirmed CORS bug:** `X-Request-ID` missing from `allow_headers` |
| `OPTIONS /api/v1/radar` | `200` | `354 ms` | `ACEH=None` on preflight |
| `GET /api/v1/suppliers?limit=5&offset=0` | `200` | **`1885 ms`** | **Confirmed latency issue:** fresh `httpx.Client` per request |
| `GET /api/v1/reviews?limit=5&offset=0` | `200` | **`1279 ms`** | **Confirmed latency issue:** fresh `httpx.Client` per request |
| `POST /api/v1/ai/explain` (unauth) | `404` | `486 ms` | Actual backend AI route is `POST /api/v1/ai/analyze` |
| `POST /api/v1/radar` (unauth) | `401` | `407 ms` | Correctly protected by JWT auth |

---

## 3. Confirmed Bugs, Bottlenecks & Gaps

1. **CORS `X-Request-ID` preflight rejection (`apps/api/main.py`):**  
   `allow_headers` only listed `["Authorization", "Content-Type", "Accept"]`. Any browser request propagating `X-Request-ID` failed CORS preflight with `HTTP 400`, surfacing as `"Failed to fetch"` / `"Network / API unreachable"`.
2. **Per-request TCP/TLS handshake overhead (`apps/api/routers/{suppliers,reviews,radar}.py`):**  
   Every route created a brand-new `httpx.Client(...)` context manager instead of sharing a warm keep-alive connection pool across serverless invocations.
3. **API client retry & tracing gaps (`apps/web/lib/api.ts`):**  
   - Did not generate/propagate `X-Request-ID` or attach `requestId` to `ApiError`.
   - Used linear retry backoff instead of exponential backoff with jitter.
   - Allowed retrying non-idempotent methods (`POST`/`PUT`/`PATCH`/`DELETE`) if a caller passed `retries > 0`.
4. **Opportunity Radar taxonomy & honesty gaps (`apps/api/services/radar_scoring.py`, `apps/api/data/niches.json`):**  
   - `radar_scoring.py` only scored 3 legacy categories (`cosmetics`, `apparel`, `food`), not all 15 canonical categories × 5 Madhya Pradesh cities (`bhopal`, `rewa`, `sagar`, `jabalpur`, `indore`).
   - `apps/api/data/niches.json` is empty (`{"niches": []}`).
   - `competition_gap`, `price_headroom`, and `social_buzz` have no free compliant live source and must remain explicitly `unavailable` (never fabricated or scored as `0`).
5. **Health observability gap (`apps/api/routers/health.py`):**  
   `/health` did not expose non-sensitive latency snapshot (`p50_ms`, `p95_ms`, `sample_count`) or `gemini_circuit_state`.
6. **Dataset gaps (honest, non-blocking):**  
   - `data/suppliers.csv`: 19 rows (`apparel`: 0 rows).
   - `data/legal_rules.csv`: 18 rows (8 specialized categories marked `pending_rules`).
   - `supabase/migrations/009_business_monthly_snapshots.sql`: drafted, unapplied pending explicit owner approval.

---

## 4. Planned Targeted Fixes (Zero Rewrites, Zero Fake Data)

- **API reliability:** Add `"X-Request-ID"` to CORS `allow_headers`; add shared pooled `httpx.Client` (`apps/api/core/http_client.py`); propagate `X-Request-ID`, add exponential backoff + jitter, and enforce idempotent-only retries in `apps/web/lib/api.ts`; add non-sensitive telemetry to `GET /health`.
- **Opportunity Radar intelligence:** Add `GET /api/v1/radar/intelligence` covering all 15 canonical categories × 5 MP cities with honest provenance, real `public.suppliers` city/state keyword matching, cached-only Trends lookup (zero quota burn), and `"Insufficient verified market data"` when evidence falls below threshold (`>= 2` signals and `>= 40%` weight).
- **Regression tests:** Add focused pytest & Vitest coverage for CORS `X-Request-ID`, health telemetry, idempotent retry safety, request ID propagation, all 15 categories × 5 cities, missing signals, and cache isolation.
