<p align="center">
  <img src="docs/assets/readme/hero-banner.svg" alt="FLUXORA — Simulate before you invest. Decision brain for India's first-time D2C founders." width="100%" />
</p>

<p align="center">
  <strong>Decision brain for India's first-time D2C founders (₹50K–₹5L budget)</strong> — explore niches, model profit under uncertainty, check legal steps, shortlist suppliers, and export a Blueprint PDF <em>before</em> spending money.
</p>

<p align="center">
  <a href="#why-fluxora">Overview</a> ·
  <a href="#founder-user-flow">Flow</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#the-6-core-modules">Modules</a> ·
  <a href="#how-the-math--ai-work">Math</a> ·
  <a href="#honest-scope--disclaimers">Honest Scope</a> ·
  <a href="#quickstart-local-setup">Quickstart</a> ·
  <a href="#project-status">Status</a> ·
  <a href="#repository-map--master-docs">Docs</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16.5-222222?style=flat-square&logo=nextdotjs&logoColor=FAF8F3" alt="Next.js 16.5" />
  <img src="https://img.shields.io/badge/React-19.3-A8C9C8?style=flat-square&logo=react&logoColor=222222" alt="React 19.3" />
  <img src="https://img.shields.io/badge/TypeScript-5.9_Strict-222222?style=flat-square&logo=typescript&logoColor=A8C9C8" alt="TypeScript 5.9 Strict" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-A8C9C8?style=flat-square&logo=tailwindcss&logoColor=222222" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/FastAPI-0.168-222222?style=flat-square&logo=fastapi&logoColor=4F7F6D" alt="FastAPI 0.168" />
  <img src="https://img.shields.io/badge/Python-3.14-F2ECDF?style=flat-square&logo=python&logoColor=222222" alt="Python 3.14" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_17_+_RLS-4F7F6D?style=flat-square&logo=supabase&logoColor=FAF8F3" alt="Supabase Postgres 17 + RLS" />
  <img src="https://img.shields.io/badge/ReportLab-5.2_(₹_font)-A28089?style=flat-square" alt="ReportLab 5.2" />
</p>

> **Live deployment:** Frontend at **https://fluxora-web-three.vercel.app/** (`apps/web`, Next.js) · API health at **https://fluxora-omega-ebon.vercel.app/health** (`apps/api`, FastAPI).  
> **Honesty notice:** All financial outputs are **estimates from user-editable assumptions**, never guaranteed profits. Legal rules are **guidance, not legal advice**. Supplier listings are **curated from public sources, not a quality guarantee**.

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## Why FLUXORA

Most tools help first-time founders *build a store* or *write a pitch deck*. Very few help **decide and stress-test the money first**.

| What goes wrong early | How FLUXORA approaches it |
| :--- | :--- |
| Picking a niche from gut feeling alone | **Opportunity Radar** scores curated niches from available signals with explicit provenance (`live` / `cached` / `unavailable`) |
| Single-point spreadsheets hiding return/ad-cost risk | **Finance Planner + Decision Simulator** share one formula source and show `P10` Worst\*, `P50` Likely, and `P90` Best\* ranges |
| Missing registrations until after inventory arrives | **Legal & Compliance Checklist** uses deterministic rules, official links, and `last_verified` dates — never LLM-invented law |
| Hunting blindly for starting vendors | **Supplier Shortlist** filters public-source rows by category, state, city, and MOQ — zero fake ratings or "verified quality" badges |
| Disconnected notes and black-box AI numbers | **Business Blueprint PDF** compiles saved results only; Gemini *only explains* existing numbers behind a strict grounding check |

*\*Worst/Best = 10th/90th percentile estimates, not absolute extremes.*

## App Preview (Real Screenshots)

Captured directly from the local production build (`docs/screenshots/`). Hero values are **computed live** by `finance.ts` and `simulator.ts` from the Jaipur perfume sample assumptions in `apps/web/content/demo.ts` (labelled **Sample data**).

<table>
  <tr>
    <td width="72%" valign="top">
      <img src="docs/screenshots/polish-v1-1440-hero.webp" alt="FLUXORA landing hero at 1440px showing live-computed sample profit range" width="100%" /><br/>
      <sub><strong>Landing Hero (1440px)</strong> — Real computed P10/P50/P90 &amp; break-even from <code>demo.ts</code> (5,000 runs, seed 42), tagged <em>Sample data</em>.</sub>
    </td>
    <td width="28%" valign="top">
      <img src="docs/screenshots/polish-v1-360-hero.webp" alt="FLUXORA landing hero at 360px mobile viewport" width="100%" /><br/>
      <sub><strong>Mobile (360px)</strong> — Zero horizontal overflow.</sub>
    </td>
  </tr>
  <tr>
    <td width="72%" valign="top">
      <img src="docs/screenshots/blueprint-v1-1440-app.webp" alt="Signed-in Business Blueprint workspace showing saved Finance and Simulator results" width="100%" /><br/>
      <sub><strong>Business Blueprint (<code>/app</code>, E2E test idea)</strong> — Reads saved module snapshots only; missing modules show <em>"Not done yet"</em>.</sub>
    </td>
    <td width="28%" valign="top">
      <img src="docs/screenshots/suppliers-v1-360-demo.webp" alt="Suppliers shortlist honest empty state at 360px" width="100%" /><br/>
      <sub><strong>Suppliers (360px, <code>/demo</code>)</strong> — Honest empty state until real CSV data is imported.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## Founder User Flow

<p align="center">
  <img src="docs/assets/readme/user-flow.svg" alt="FLUXORA end-to-end founder journey from guest demo or consented signup to Blueprint PDF" width="100%" />
</p>

- **Guest mode (`/demo`):** Explore the Jaipur perfume sample offline — **zero database writes** and **zero paid external API calls**.
- **Signed-in workspace (`/app`):** Explicit consent gate (`UNIQUE (user_id, policy_version)`) before accessing any workspace or deep link, with owner-only Supabase RLS across user tables.

## The 6 Core Modules

<p align="center">
  <img src="docs/assets/readme/modules-banner.svg" alt="FLUXORA 6 Core Modules strip" width="100%" />
</p>

| Module | What it does | Where it runs | Data / Provenance | Current Status |
| :--- | :--- | :--- | :--- | :--- |
| **Business Overview** | Stage-aware BI dashboard (`IDEA` / `PLANNING` / `ONGOING`) with 4 stage KPIs, lazy Recharts visuals, business switcher, Action Center, and persisted 6-module progress tracker | Next.js (`apps/web/components/app/business-overview-dashboard.tsx`) | `saved` / `sample` / `assumption` / `unavailable` | Complete on `feat/ai-radar-dashboard-performance` (`009` historical table drafted, unapplied) |
| **Opportunity Radar** | Stage-aware analysis, 6-question `Discover My Business Idea` (`explore_from_scratch`) across 15 categories & 5 MP cities, plus SerpApi shared-scale Trends ranking (7-day cache) | Browser (`stage-radar.ts`) + FastAPI (`public.cache`) | `live` / `cached` / `assumption` / `unavailable` | Complete & 1-call SerpApi verified · `apps/api/data/niches.json` honestly empty (`{"niches": []}`) |
| **Finance Planner** | Unit economics across 15 canonical categories mapping into one formula source: CM, CM%, derived orders, monthly profit/loss, break-even, payback, and 5 startup items | Browser (`apps/web/lib/finance.ts` + `category-finance.ts`) | `assumption` / `sample` / `saved` | Complete & E2E-tested (`T1.4 [x]`) · `T1.1` awaits human `excel-expected.json` |
| **Decision Simulator** | What-if sliders, triangular bounds, `P10`/`P50`/`P90`, `P(profit > 0)`, histogram, scenario comparison, and tornado chart | Browser Web Worker (`workers/sim.worker.ts`) | `assumption` / `sample` (seed 42, N = 5,000) | Complete & E2E-tested (`T1.2 [x]`, `T1.3 [x]`, `T1.5 [x]`) |
| **Legal & Compliance** | Rule-based checklist with closed 11-token `applies_if` allowlist, official links, `last_verified`, plus 15-category plain-English guides | Supabase + validating CSV importer | Curated rules + `last_verified` date | **18 official India/MP rows** in `data/legal_rules.csv` (`food`/`apparel`/`cosmetics`); 8 specialized categories marked `pending_rules` |
| **Supplier Shortlist** | Public-source vendor directory with 300ms debounced search, 12/page pagination, MP city/MOQ filters, side-by-side comparison, blank = `"Not listed"` | Supabase + validating CSV importer | `source_link` + `collected_on` date | **19 public-source MP rows** in `data/suppliers.csv` (Indore 10, Bhopal 5, Jabalpur 2, Rewa 1, Sagar 1; `apparel` 0) |
| **Business Blueprint** | Preview + confirmed PDF export from saved snapshots only (`₹` rendered via bundled `NotoSans`), plus grounded contextual AI explanations across all 6 modules & 3 stages | FastAPI (`ReportLab` + `Gemini` w/ circuit breaker) | Saved snapshots + template fallback | Complete & live Gemini verified (user-scoped cache, `uuid.UUID` review guard, `X-Request-ID` & security headers) |

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## System Architecture

<p align="center">
  <img src="docs/assets/readme/architecture.svg" alt="FLUXORA System Architecture: Next.js + Web Worker, FastAPI, and Supabase Postgres 17 with RLS" width="100%" />
</p>

### Core Engineering Guarantees

- **Single source of truth for math:** All Finance and Simulator formulas live purely in `apps/web/lib/finance.ts` and `apps/web/lib/simulator.ts` (Web Worker, ~1.27 ms for 5,000 runs). The FastAPI backend **never recomputes** any formula.
- **Database isolation & consent:** 14 / 14 Supabase Postgres 17 tables have RLS enabled (`001`–`005` migrations), verified live with 2-user isolation tests (`test_rls_live.py`). Consent is never auto-inserted silently on load.
- **Safe AI grounding:** `POST /api/v1/blueprint/explain` reads `GEMINI_MODEL` from env (never hardcoded), wraps user data inside `<data>...</data>` tags, rejects any output containing numbers absent from the saved snapshot, and falls back to clearly labelled template text on error, timeout, or quota limit.
- **Strict data importers:** Both CSV importers (`import_legal_rules.py`, `import_suppliers.py`) run in dry-run mode by default, reject duplicates/invalid URLs/free-text `applies_if`, use deterministic UUIDv5 IDs so re-imports never wipe user ticks/shortlists, and report stale DB rows without auto-deleting them.
- **No silent secret leaks:** `pnpm test:env` blocks `SERVICE_ROLE`, `SECRET`, and `GEMINI` under `apps/web`; `pnpm env:check` prints variable names, `SET`/`EMPTY`, and key classification only — never values.
- **Demo quota safety:** `/demo/*` executes zero DB writes and `/demo/radar` is strictly cache-only (never triggers paid SerpApi calls).

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## How the Math & AI Work

<p align="center">
  <img src="docs/assets/readme/simulation-pipeline.svg" alt="FLUXORA unified math pipeline feeding Finance Planner and 5,000-run Web Worker" width="100%" />
</p>

<details>
<summary><strong>Deep dive: Exact formulas, rounding rules, Radar weights &amp; AI guardrails</strong></summary>

#### 1. Shared Finance & Simulator formulas (`docs/formulas-spec.md`, Decisions 1–27)

- **Derived base orders (Decision 27):** `orders0 = (A / CPC + organicVisits) × conversionRate` (when `A = 0`, paid traffic is `0` and `CPC` is ignored).
- **Demand elasticity (Decision 15):** `orders = max(0, orders0 × (P / P0)^(−elasticity)) × (1 − demandDropPct)`. `P0` is read-only from Finance Planner.
- **Unit economics:** `fee = P × feePct` · `CM = P − C − fee` · `netPerOrder = (1 − r) × CM − r × L`.
- **Unified profit (Decision 1):** `Profit = Orders × (1 − r) × CM − Orders × r × L − F − A` (defined once in `finance.ts`, imported by `simulator.ts`).
- **Break-even & payback:** `BreakEvenOrders = ceil((F + A) / netPerOrder)` (`1e-9` tolerance before `ceil`, hidden if `CM ≤ 0` or `netPerOrder ≤ 0`). `Payback = I / MonthlyProfit` (`"Not reached at this setup"` if `≤ 0`, `"n/a"` if `I = 0`).
- **Monte Carlo parity:** Mulberry32 PRNG (default seed `42`), `N = 5,000` runs, closed-form triangular quantile sampling, Excel `PERCENTILE.INC`, tornado P10→P90 swing on `CPC`, `conversionRate`, `returnRate`, and `elasticity`. Setting `min = mode = max` guarantees **Simulator === Finance**.
- **Display rounding (Decision 14):** `₹` rounded to nearest rupee with Indian grouping (`en-IN`), CM% & payback to 1 decimal, probability of profit as **whole %** (e.g. `17%`, `100%`), break-even month whole number.

#### 2. Opportunity Radar signal weights (`apps/api/services/radar_scoring.py`)

| Signal | Weight | Current source |
| :--- | :---: | :--- |
| Search interest | `25` | SerpApi Google Trends (1 shared-scale request per category, max 5 niches, 7-day cache) |
| Competition gap | `25` | `unavailable` (provider interface stubbed for future use) |
| Budget fit | `20` | Deterministic score vs `min_viable_budget_inr` / `recommended_budget_inr` |
| Supplier availability | `15` | Keyword match of `supplier_keywords` against `suppliers.product` (`unavailable` if table empty) |
| Price headroom | `10` | `unavailable` |
| Social buzz | `5` | `unavailable` |

- **Fair ranking rule:** Unavailable signals are **never** scored as `0`. Niches are ranked *only* on signals available for **all** niches in the category, requiring **≥ 2 common signals AND ≥ 40% total weight**. Extra signals are displayed with `included_in_ranking = false`.

#### 3. AI boundary (`RULES.md` #7)

- **AI never computes numbers, legal rules, or supplier facts.** It only writes plain-language summaries from saved Blueprint snapshots. Every numeric token in Gemini's output is verified against the saved data before returning; unverified numbers trigger an automatic template fallback.

</details>

## Honest Scope & Disclaimers

| ✅ In MVP (Built or Data-Gated) | 🚫 Explicitly NOT in MVP (Phase 2 / Out of Scope) |
| :--- | :--- |
| Opportunity Radar (Lite, SerpApi + cache) | Brand Studio, logo/creative generator |
| Finance Planner (unit economics & startup items) | Website / Shopify store builder |
| Decision Simulator (5,000-run Web Worker) | Inventory, order management, or live payments |
| Rule-based Legal & Compliance checklist | Automated ad buying or autonomous agents |
| Curated public-source Supplier Shortlist | Live supplier marketplace or ratings |
| Business Blueprint PDF + grounded AI explainer | Real-time Digital Twin from live store data |
| Auth, explicit consent gate, offline `/demo` | Hindi/multi-language UI, dark mode, native mobile app |

**Transparency badges used throughout the UI:** `live` (fetched now) · `cached` (dated snapshot) · `sample` (demo inputs) · `assumption` (user-editable estimate) · `unavailable` (no verified source yet).

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## Project Status

<p align="center">
  <img src="docs/assets/readme/status-strip.svg" alt="FLUXORA honest status snapshot from TASKS.md" width="100%" />
</p>

Derived directly from [`TASKS.md`](TASKS.md) (no inflated completion bars):

- **Ticked `[x]` (11 / 48 numbered tasks):** Phase 0 complete (`T0.1`–`T0.6`), Simulator + Web Worker + Finance UI (`T1.2`–`T1.5`), and live 2-user RLS integration tests (`T2.6`). *(Also ticked: landing hero live computation and pre-Phase-7 copy cleanup.)*
- **Code built, intentionally kept `[ ]` pending real human-supplied data:**
  - `T1.1` / `T1.6` — `apps/web/tests/fixtures/excel-expected.json` & `docs/formulas-reference.xlsx` (Excel comparison test currently `1 skipped`).
  - `T3.1` / `T3.2` — team-verified `data/legal_rules.csv` (`public.legal_rules` currently empty).
  - `T3.3` / `T3.4` — team-curated `data/suppliers.csv` (`public.suppliers` currently empty).
  - `T3.5`–`T3.8` — team-curated `apps/api/data/niches.json` (currently `{"niches": []}`).
  - `T4.1`–`T4.3` — Blueprint PDF round-trip verified on synthetic test data + live `gemini-helium` call; awaiting PDF run with real populated modules.
- **Not yet completed:** Forgot/Reset password & Google OAuth (`T2.1`–`T2.2`), onboarding wizard & full settings/account delete (`T2.4`, `T2.7`), remaining Phase 5 marketing pages, and Phase 6 pilots/survey/Lighthouse. *(Public hosting is live on Vercel: frontend `https://fluxora-web-three.vercel.app/`, API `https://fluxora-omega-ebon.vercel.app/health`.)*

<p align="center">
  <img src="docs/assets/readme/divider-flow.svg" alt="" width="100%" />
</p>

## Quickstart (Local Setup)

### Prerequisites
- **Node.js 24+** and **pnpm** (`packageManager: pnpm@12.14.0`)
- **Python 3.14** (matches CI in `.github/workflows/ci.yml`)
- A **Supabase** project (optional if you only want to explore offline `/demo`)

### 1. Clone, install & copy env templates

```powershell
git clone https://github.com/meoxx009/fluxora.git
cd fluxora

# Web dependencies
pnpm install

# API virtualenv & dependencies (Windows PowerShell)
python -m venv apps\api\.venv
.\apps\api\.venv\Scripts\Activate.ps1
pip install -r apps\api\requirements-dev.txt

# Copy env templates (avoid Notepad — it can save .env.local.txt)
Copy-Item apps\web\.env.example apps\web\.env.local
Copy-Item apps\api\.env.example apps\api\.env
```

*(macOS/Linux: `source apps/api/.venv/bin/activate` and `cp` instead of `Copy-Item`.)*

### 2. Fill env files & verify safely

Fill your project values inside `apps/web/.env.local` and `apps/api/.env` (see `.env.example` index — **never** put `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`, or `SERPAPI_KEY` into `apps/web/.env.local` or any `NEXT_PUBLIC_*` variable).

```powershell
pnpm env:check    # Prints variable names, SET/EMPTY, URL match & key type ONLY (never values)
```

### 3. Run Web + API together

```powershell
pnpm dev:all      # Starts Next.js (http://localhost:3000) & FastAPI (http://localhost:8000)
```

| Local URL | What's there |
| :--- | :--- |
| `http://localhost:3000` | Landing page (live-computed `demo.ts` hero preview) |
| `http://localhost:3000/demo` | Guest demo shell (offline, 0 DB writes, 0 paid API calls) |
| `http://localhost:3000/dev/status` | Dev-only health & config status panel |
| `http://localhost:8000/health` | Unversioned API health check |
| `http://localhost:8000/docs` | FastAPI interactive OpenAPI docs (disabled in `production`) |

<details>
<summary><strong>Database migrations, CSV/JSON data importers &amp; test commands</strong></summary>

#### Supabase migrations (`supabase/migrations/`)
`001_init.sql` · `002_policies.sql` · `003_consents_unique.sql` · `004_legal_conditions.sql` · `005_suppliers_shortlist.sql`

```powershell
# Against your linked remote project (local db reset requires Docker)
npx supabase db push
npx supabase db lint --linked
```

#### Data importers (dry-run by default — pass `--apply` to write)

```powershell
# Legal rules (template: data/legal_rules.template.csv)
apps\api\.venv\Scripts\python.exe apps\api\scripts\import_legal_rules.py --csv data\legal_rules.csv
apps\api\.venv\Scripts\python.exe apps\api\scripts\import_legal_rules.py --csv data\legal_rules.csv --apply

# Suppliers (template: data/suppliers.template.csv)
apps\api\.venv\Scripts\python.exe apps\api\scripts\import_suppliers.py --csv data\suppliers.csv
apps\api\.venv\Scripts\python.exe apps\api\scripts\import_suppliers.py --csv data\suppliers.csv --apply

# Radar niches taxonomy (template: apps/api/data/niches.template.json)
apps\api\.venv\Scripts\python.exe apps\api\scripts\validate_niches.py
```

#### Verification & test commands

```powershell
pnpm format:check                          # Prettier check
pnpm lint                                  # ESLint
pnpm typecheck                             # TypeScript strict (tsc --noEmit)
pnpm test:env                              # Blocks forbidden NEXT_PUBLIC_ secret names
pnpm test                                  # Vitest unit tests (10 passed, 1 Excel test skipped)
pnpm build                                 # Next.js production build

cd apps\api; pytest -m "not integration"   # FastAPI unit tests (62 passed)
cd apps\api; pytest -m integration         # Live 2-user Supabase RLS tests (needs env)

# Browser checks (run against a running production build on port 3000)
pnpm --filter @fluxora/web test:a11y       # Playwright + axe-core contrast & WCAG audit
pnpm --filter @fluxora/web test:shell      # 1440px routes + 360px drawer keyboard/overflow
pnpm --filter @fluxora/web test:e2e        # Full live Supabase + auth + module E2E suite
```

</details>

## Repository Map & Master Docs

```text
fluxora/
├── apps/
│   ├── web/                # Next.js 16.5 App Router, TS strict, Tailwind v4, Web Worker
│   │   ├── app/            # /, /demo/*, /app/*, /login, /signup, /auth/callback, /dev/*
│   │   ├── components/     # ui/, app/, auth/, charts/, marketing/, motion/
│   │   ├── lib/            # finance.ts, simulator.ts, legal.ts, suppliers.ts, env.ts
│   │   └── workers/        # sim.worker.ts (Mulberry32 Monte Carlo worker)
│   └── api/                # FastAPI (Python 3.14, Pydantic v2)
│       ├── core/           # config.py, auth.py (JWKS/JWT), errors.py
│       ├── routers/        # health.py, ai.py, radar.py, blueprint.py
│       ├── services/       # radar_scoring.py, radar_providers.py, blueprint_{data,pdf,ai}.py
│       ├── scripts/        # import_legal_rules.py, import_suppliers.py, validate_niches.py
│       └── assets/fonts/   # Bundled SIL OFL NotoSans TTFs (₹ U+20B9 support)
├── supabase/migrations/    # 001_init.sql .. 005_suppliers_shortlist.sql (14/14 RLS ON)
├── data/                   # Header-only legal_rules & suppliers CSV templates
├── docs/                   # formulas-spec.md, screenshots/, assets/readme/
└── scripts/                # env-check.mjs, dev-all.mjs
```

**Master docs:** [`PRD.md`](PRD.md) · [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`RULES.md`](RULES.md) · [`DESIGN.md`](DESIGN.md) · [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) · [`TECH_STACK.md`](TECH_STACK.md) · [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md) · [`TESTING.md`](TESTING.md) · [`TASKS.md`](TASKS.md) · [`MEMORY.md`](MEMORY.md) · [`AGENTS.md`](AGENTS.md) · [`docs/formulas-spec.md`](docs/formulas-spec.md)

## Before a Demo

Ping `GET /health` to wake the API · verify your demo account · confirm caches are loaded · run `test:shell` & `test:e2e`.

## Contributors

Built for India's first-time D2C founders.

*Estimates are not guarantees. Legal information is guidance, not legal advice.*

<p align="center">
  <img src="docs/assets/readme/footer-wave.svg" alt="FLUXORA — Simulate before you invest." width="100%" />
</p>
