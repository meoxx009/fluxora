# FLUXORA V10 — Master Engineering Audit

**Audit Date:** 2026-12-26  
**Branch:** `main` (`d18a450`, synced with `origin/main`)  
**Production Frontend:** https://fluxora-web-three.vercel.app/  
**Production Backend:** https://fluxora-omega-ebon.vercel.app/  

---

## 1. Verified Git & Deployment State
- Active branch: `main` (`d18a450`, clean working tree, 0 ahead/behind `origin/main`).
- All 3 previous PRs merged cleanly (`#1`, `#2`, `#3`). Zero open PRs.
- Earlier root causes already resolved and verified live:
  - `e2ca627`: Added `X-Request-ID` to CORS `allow_headers` (fixed `HTTP 400` preflight) + added shared pooled `httpx.Client` (`apps/api/core/http_client.py`) + `GET /health/telemetry` + exponential backoff with jitter & non-idempotent POST retry guard in `apps/web/lib/api.ts`.
  - `d18a450`: Bundled identical `apps/api/data/business-foundation.json` with safe path resolver (fixed critical `HTTP 500 FileNotFoundError` on Vercel standalone `apps/api` deployments).
  - `45c1651`: Added `GET /api/v1/radar/intelligence` covering all 15 canonical categories × 5 MP cities honestly.

---

## 2. Opportunity Radar Reality Check (Pre-V10)
| Signal | Weight | Pre-V10 Status | Source / Plan |
| --- | ---: | --- | --- |
| Search Interest | 25% | Implemented (SerpApi Google Trends, 7-day cache) | Needs live wiring into the 15×5 Radar UI |
| Competition Gap | 25% | Stubbed (`unavailable`) | **Verified live:** existing `SERPAPI_KEY` supports `engine=google_maps` (`HTTP 200`, 20 real local results w/ `place_id`, `title`, `rating`, `address`) |
| Budget Fit | 20% | User budget presence only (no invented benchmarks) | Honest assumption note; links to Finance Planner |
| Supplier Availability | 15% | Live (`public.suppliers`, 19 rows, keyword + city match) | Already separates city-local vs total matched count |
| Price Headroom | 10% | `unavailable` | No compliant free API (`price` absent on sample Maps item) |
| Social Buzz | 5% | `unavailable` | No compliant authorized API configured |

### Remaining Data Gaps (Honest Disclosure)
- `apps/api/data/niches.json`: empty (`{"niches": []}`).
- `data/suppliers.csv`: 19 curated rows (`apparel`: 0 rows).
- `data/legal_rules.csv`: 18 rows (8 specialized categories marked `pending_rules`).
- TAM / SAM / SOM city-level figures: **no verified official city-level dataset loaded** — honestly labelled `"Reliable local market-size data unavailable."`

---

## 3. V10 Engineering Deliverables
1. **Real `SerpApiCompetitionProvider` (`engine=google_maps`, `hl=en`, `gl=in`)** with deduplication by `place_id` / normalized `(title, address)`, 7-day `public.cache` storage, explicit geographic scope (`"<city>, Madhya Pradesh"`), coverage caveats, and zero fabricated counts.
2. **Authenticated `POST /api/v1/radar/intelligence/refresh`** (JWT + `6/min` rate limit) that populates **both** cached Google Trends (`25%`) and cached Google Maps Competition (`25%`) alongside live `public.suppliers` (`15%`) — up to **65% verified evidence coverage** with zero quota burn on anonymous/demo GETs.
3. **15×5 Market Intelligence UI panel** mounted in `radar-workspace.tsx` with interactive category (15) and city (5) switchers, transparent score breakdown, TAM/SAM/SOM honest card, risk themes, focus areas, and non-blocking async skeletons.
4. **Friendly V10 API error messaging** + full regression test coverage + 6-viewport Playwright/axe verification + live production check.
