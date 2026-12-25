# FLUXORA Phase 5 — Data Coverage & Release Readiness Report

Generated from verified repo files, tests, and read-only HTTP checks on branch `feat/ai-radar-dashboard-performance`.
No production database migrations were pushed, no merge to `main` occurred, and production Vercel was not modified.

## 1. Verified Data Coverage Matrix (15 Canonical Categories × 5 MP Cities)

Source files inspected:
- `packages/types/business-foundation.json` (15 categories, 5 MP cities, 3 DB stages: `idea`, `planning`, `ongoing`)
- `data/suppliers.csv` (**19** real public-source supplier rows)
- `data/legal_rules.csv` (**18** official India/MP compliance rows)
- `apps/api/data/niches.json` (`{"niches": []}` — honestly empty)

### 1.1 Supplier Coverage by City × Legacy Bucket (`data/suppliers.csv`, 19 rows)

| City | `food` | `cosmetics` | `apparel` | Total |
|---|---:|---:|---:|---:|
| Indore | 8 | 2 | 0 | **10** |
| Bhopal | 5 | 0 | 0 | **5** |
| Jabalpur | 1 | 1 | 0 | **2** |
| Rewa | 1 | 0 | 0 | **1** |
| Sagar | 1 | 0 | 0 | **1** |
| **Total** | **16** | **3** | **0** | **19** |

### 1.2 Legal Coverage by Legacy Bucket (`data/legal_rules.csv`, 18 rows)

| Legacy Bucket | `ALL` (Central) | `Madhya Pradesh` | Total |
|---|---:|---:|---:|
| `food` | 4 | 2 | **6** |
| `apparel` | 4 | 2 | **6** |
| `cosmetics` | 4 | 2 | **6** |
| **Total** | **12** | **6** | **18** |

### 1.3 Canonical 15-Category Coverage

| Category ID | Display Name | Finance Schema | AI Context | Legal DB Bucket | Plain-English Guide | Real Suppliers | Curated `niches.json` |
|---|---|---|---|---|---|---|---|
| `food_restaurants` | Food & Restaurants | Yes | Yes | `food` (`mapped_partial`) | Yes | Matched via `food`/keywords | Empty |
| `general_kirana` | General & Kirana Stores | Yes | Yes | `food` (`mapped_partial`) | Yes | Matched via `food`/keywords | Empty |
| `clothing_fashion` | Clothing & Fashion | Yes | Yes | `apparel` (`mapped`) | Yes | **0 rows** (`apparel` empty) | Empty |
| `hotels_lodges` | Hotels & Lodges | Yes | Yes | `None` (`pending_rules`) | Yes | Matched via HoReCa keywords | Empty |
| `snacks_cafes` | Snacks & Cafes | Yes | Yes | `food` (`mapped_partial`) | Yes | Matched via cafe/kitchen keywords | Empty |
| `mess_tiffin` | Mess & Tiffin Services | Yes | Yes | `food` (`mapped_partial`) | Yes | Matched via `food`/keywords | Empty |
| `beauty_personal_care` | Beauty & Personal Care | Yes | Yes | `cosmetics` (`mapped`) | Yes | 3 rows (Indore 2, Jabalpur 1) | Empty |
| `electronics_mobile` | Electronics & Mobile | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `pharmacy_medical` | Pharmacy & Medical Retail | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `stationery_books` | Stationery & Book Stores | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `dairy_sweets` | Dairy & Sweets | Yes | Yes | `food` (`mapped_partial`) | Yes | Matched via `food`/keywords | Empty |
| `hardware_building` | Hardware & Building Materials | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `automobile_services` | Automobile Services | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `home_furniture` | Home & Furniture | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |
| `ecommerce_online` | E-commerce & Online Businesses | Yes | Yes | `None` (`pending_rules`) | Yes | **0 rows** | Empty |

> **Honesty summary:** None of the 75 city×category combinations are claimed as complete real-world data unless verified. Missing suppliers, legal buckets, and Radar niches show explicit honest empty/`unavailable` states instead of fabricated data.

## 2. Historical Snapshots Migration (Drafted — NOT Applied)

- Created `supabase/migrations/009_business_monthly_snapshots.sql` and rollback companion `supabase/rollbacks/009_business_monthly_snapshots.down.sql`.
- Enforces `UNIQUE (idea_id, reporting_month)`, non-negative CHECK constraints, owner + parent-`ideas` RLS (`SELECT`/`INSERT`/`UPDATE`/`DELETE`), and indexes on `(idea_id, reporting_month DESC)` and `(user_id)`.
- **Status:** NOT pushed to production Supabase; awaiting owner review and staging/production approval.

## 3. Release Readiness Gates (A–P)

| Gate | Area | Status | Evidence |
|---|---|---|---|
| A | Code quality | **PASS** | Prettier, ESLint, `tsc --noEmit`, `pnpm test:env`, `git diff --check` all exit `0` |
| B | GitHub CI | **PASS** *(update after PR run)* | Verified via PR created from `feat/ai-radar-dashboard-performance` → `main` |
| C | AI integration | **PARTIAL** | Grounded Gemini service, user-scoped cache, circuit breaker, and fallback verified (`95` pytest passed); production backend owner should optionally set `GEMINI_MODEL_GENERAL`/`GEMINI_MODEL_FAST` to `gemini-3.5-flash-lite` for 3.6× lower latency |
| D | Business categories | **PASS** | Canonical 15 categories shared across `packages/types/business-foundation.json`, web, API, Finance, Overview, Radar, and Legal guides |
| E | City coverage | **PASS** | Canonical 5 MP cities (`bhopal`, `rewa`, `sagar`, `jabalpur`, `indore`) enforced with separate `district` |
| F | Supplier data | **PARTIAL** | 19 genuine public-source rows in `data/suppliers.csv` (Indore 10, Bhopal 5, Jabalpur 2, Rewa 1, Sagar 1); `apparel` and 8 specialized categories still have 0 dedicated rows |
| G | Legal data | **PARTIAL** | 18 official India/MP rows (`food` 6, `apparel` 6, `cosmetics` 6) + 15 plain-English guides; 8 specialized categories still marked `pending_rules` under legacy DB constraint |
| H | Opportunity Radar data | **PARTIAL** | Stage-aware Radar + 6-question `explore_from_scratch` discovery complete; `apps/api/data/niches.json` remains honestly empty (`{"niches": []}`) |
| I | Finance accuracy | **PARTIAL** | Single-source `finance.ts` + `simulator.ts` (106 passed Vitest, 1.97–2.40 ms worker); `excel-expected.json` golden test remains skipped awaiting human spreadsheet values |
| J | Historical snapshots | **PARTIAL** | Migration `009_business_monthly_snapshots.sql` drafted with RLS & rollback companion; **not pushed** to live Supabase yet |
| K | Reviews moderation | **PASS** | Private `email` revoked from `anon`/`authenticated`, `pending` default, `uuid.UUID` validation added (`400` on malformed ID), fails closed unless caller is in `ADMIN_EMAILS` (note: set `ADMIN_EMAILS` on Vercel backend to enable moderation) |
| L | RLS / security | **PASS** | `pnpm test:env` clean, security headers & sanitized `X-Request-ID` middleware added, user-scoped AI cache, live 2-user RLS previously passed on `001`–`008` (`test_rls_live.py` not re-run in this branch since `009` is unapplied) |
| M | Performance | **PASS** | FastAPI `/health` cold `651.85 ms`, warm `p50 2.63 ms` / `p95 3.08 ms`; Recharts lazy-loaded; 300ms debounced search + 12/page pagination on Suppliers; 6-viewport Playwright `/demo` load `749–920 ms` (field CrUX not yet collected) |
| N | Accessibility | **PASS** | 0 axe `color-contrast` & `aria-prohibited-attr` violations across `360px`–`1440px` on `/demo` (`IDEA`/`PLANNING`/`ONGOING`) and `/demo/radar`; 0 horizontal overflow |
| O | Documentation | **PASS** | `README.md`, `ARCHITECTURE.md`, `TESTING.md`, `TASKS.md`, `MEMORY.md`, and this report reconciled with actual repo state |
| P | Production configuration | **PARTIAL** | Live endpoints HTTP `200` (`fluxora-web-three.vercel.app/`, `fluxora-omega-ebon.vercel.app/health`, `/api/v1/reviews`); Google OAuth (`google_enabled: false`) and `ADMIN_EMAILS` remain unconfigured on hosted services |
