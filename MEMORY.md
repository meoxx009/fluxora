# MEMORY.md — Project memory (agents: read before working, update after decisions)

## Identity
- Product: **FLUXORA** — "Simulate before you invest."
- Team: **Byte Brains** — Abhinav Shukla (Lead), Kartik Tiwari, Ankit Kumar Gupta, Sujay Pratap Singh.
- Target: India first-time D2C founders, budget ₹50K–₹5L. Demo example: perfume brand, Jaipur, ₹2L.

## Decision log (newest last)
| # | Decision | Reason |
|---|---|---|
| D1 | Narrow from 12 features to 6 MVP modules | Feasibility, clearer pitch |
| D2 | Rename "Digital Twin" → "Decision Simulator" | No real business data pre-launch |
| D3 | Positioning = decision layer, not "replace Shopify/Zoho" | Believable, differentiated |
| D4 | Next.js + FastAPI + Supabase (over Streamlit) | Responsive UI, design control |
| D5 | Simulator runs in browser (Web Worker), single formula source | Instant sliders, no drift |
| D6 | Legal = rule-based JSON with official links, AI only explains | Accuracy, trust |
| D7 | Suppliers = curated shortlist, no verification claims | Honesty, feasibility |
| D8 | Guest `/demo` mode always works offline from APIs | Demo reliability |
| D9 | Web palette: Linen, Cotton, Powder Blue #A8C9C8, Ice Silver, Taupe, Black Hole (linen/cotton re-toned to Soft Ivory `#FAF8F3` / Warm Ivory `#F2ECDF` in D21) | Final brand palette |
| D10 | Fonts: Sora (display), Inter (body), Space Grotesk (numbers/labels) | Modern techy, readable |
| D11 | Worst/Best shown as P10/P90, never as absolute extremes | Statistical honesty |
| D12 | No fake social proof on landing | Credibility with experts |
| D13 | Standardize API endpoints under `/api/v1/*`; keep `GET /health` unversioned | Resolves ARCHITECTURE.md §4/§5 mismatch; simple uptime pings |
| D14 | Pin `eslint@^9.39.5` and `typescript@^5.9.3` (instead of ESLint 10 / TS 7) | Satisfies `eslint-config-next@16.5.3` and plugin peer ranges with zero peer warnings |
| D15 | Add FK `legal_progress.rule_id -> legal_rules(id) on delete cascade` and parent-`ideas` ownership check in RLS for all 5 idea-child tables | Stronger referential integrity and prevents cross-tenant attachment of child rows to another user's `idea_id` |
| D16 | Use **Telli** as landing-page layout reference and **WANDERLY** as interaction/animation reference; bind shadcn/ui CSS vars directly to FLUXORA tokens in `globals.css` | Keeps all UI consistent with the approved 6-color palette and guides Phase 5 landing design |
| D17 | Follow `ARCHITECTURE.md` §10 env names (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FLAGS`, `ENV`, `ALLOWED_ORIGINS`, `SUPABASE_JWKS_URL`) and keep `apps/api/core/config.py` (no duplicate `apps/api/app/config.py`); split `.env.example` into root index + per-app templates; never hardcode `GEMINI_MODEL` | Resolves conflicts in favor of `ARCHITECTURE.md` §10/§11; single config source of truth |
| D18 | Pull Landing Page v1 forward from Phase 5 (Prompt 2A), move T0.4/T0.5 specimen to dev-only `/dev/specimen` (`notFound()` in prod), and add minimal `/demo` placeholder to avoid broken CTA links before T2.5 | Replaces placeholder `/` with real product entry point while keeping Phase 1 logic untouched |
| D19 | Build reusable `AppShell` (`components/app/`) + input-only `content/demo.ts` fixture for `/demo/*` (Prompt 2B), ready for `/app/ideas/[id]/*` reuse in Phase 2 without copy-paste; keep computed outputs out of fixtures | Clickable guest demo shell with zero fake outputs and clean Phase 1 handoff |
| D20 | Complete full-stack sync (Master Sync Prompt): live Supabase Postgres 17 linked (`skunnsphwhvxsolmohft`), RLS verified live across 14/14 tables, JWKS/JWT auth in `core/auth.py`, `@supabase/ssr` web auth + `/app` idea CRUD, `/api/v1/me` + `/api/v1/ai/smoke` (`gemini-helium` read from env, never hardcoded), dev-only `/dev/status` | End-to-end wired foundation ready for Phase 1 logic once formula ambiguities are resolved |
| D21 | Background re-toned from yellow Linen (`#FAF3E1`) / Cotton (`#F5E7C6`) to Soft Ivory (`#FAF8F3`, `SURFACE_BASE`) / Warm Ivory (`#F2ECDF`, `SURFACE_ALT`); variable/class names kept (`--color-linen`, `--color-cotton`); added derived `--color-card-border: rgba(34,34,34,0.12)` for crisp white-card and pill separation. PPT palette doc must follow. | Reason: yellow cast on previous backgrounds; cleaner editorial ivory surface rhythm |
| D22 | Explicit idempotent consent (Prompt 4C): pushed `003_consents_unique.sql` adding `UNIQUE (user_id, policy_version)` after dedup; replaced auto-insert on `/app` and metadata-fallback insert in `/auth/callback` with shared `recordConsent()` (`ON CONFLICT DO NOTHING`) + `ConsentGate` layout covering `/app` and all deep links. Ideas CRUD stays on Supabase + RLS (no FastAPI `/ideas` endpoints). | Prevents silent/unconsented writes and duplicate consent rows while preserving original `accepted_at` |
| D23 | `docs/formulas-spec.md` §5 Decisions governs all 26 resolved Finance & Simulator formulas; conflicting lines in `PRD.md` and `ARCHITECTURE.md` are marked `"Superseded by formulas-spec.md Decision N"` and are to be amended cleanly later. No conflicts with `RULES.md`. | Single authoritative formula spec before creating `docs/formulas-reference.xlsx` (`T1.6`) and starting Phase 1 |
| D24 | Added Decision 27 (`orders0 = (A / CPC + organicVisits) × conversionRate`, `A = 0` → paid traffic `0`; removed `expectedMonthlyOrders`; Simulator reads Finance point values `cpc`/`conversionRate`/`returnRate` as `mode` and stores only `min`/`max` so `min=mode=max` guarantees Finance === Simulator). Approved Jaipur demo startup line items (₹75K / ₹25K / ₹25K / ₹15K / ₹10K, labelled `Assumption`). Added Close-out checklist to `AGENTS.md` §8. | Eliminates the 180 vs 74.8 orders divergence between Finance and Simulator permanently |
| D25 | Built `apps/web/lib/finance.ts` (T1.1, pure functions, `computeProfit` exported for `simulator.ts`) + empty `apps/web/tests/fixtures/excel-expected.json` + skipped comparison test. T1.1 stays `[ ]` until human-supplied Excel golden cases pass. | Keeps formula single-source and honest (no AI-generated Excel expected values) |
| D26 | Built Finance Planner UI (`T1.4`) using `finance.ts` + `finance-form.ts` only (no formulas in components, no new chart dependency — token-styled SVG `FinanceProfitChart`). Uses existing `finance_inputs` table & RLS (no migration needed). Demo `/demo/finance` performs zero DB writes. | Clean separation of math from UI, honest loss rendering, zero bundle bloat |
| D27 | Built `apps/web/lib/simulator.ts` (`T1.2`), `workers/sim.worker.ts`, and `hooks/use-simulation.ts` (`T1.3`): calls `finance.ts` `computeProfit` & `computeBreakEvenOrders` directly (zero formula duplication), Mulberry32 seed 42, closed-form triangular quantile (sampling + tornado P10/P90), Excel `PERCENTILE.INC`, strict bounds-mismatch validation (never silently mutates bounds), Decision 26 `run`/`result`/`error` protocol + 150 ms debounce. Measured 1.20 ms for 5,000 runs + tornado. | Single source of truth, reproducible, instant UX (< 100 ms target) |
| D28 | Built Decision Simulator UI (`T1.5`) across `/demo/simulator` (0 DB writes) and `/app/ideas/[id]/simulator` (saves inputs, seed, and results to `public.simulations`, no migration needed). Extracted pure `handleSimWorkerMessage` into `apps/web/lib/sim-worker-handler.ts` so `workers/sim.worker.ts` stays export-free with unconditional top-level `self.addEventListener("message", ...)` (prevents Next.js 16.5.3 Turbopack tree-shaking the worker listener in prod builds). Wrapped chart `<table className="sr-only">` nodes in `<div className="sr-only">` to stop 360px horizontal `scrollWidth` overflow. | Keeps worker functional in prod builds, preserves screen-reader data tables without breaking mobile layout |
| D29 | Built Legal & Compliance checklist + validating CSV importer (`apps/api/scripts/import_legal_rules.py`, `data/legal_rules.template.csv`, `apps/web/lib/legal.ts`, `LegalChecklist`, `/demo/legal`, `/app/ideas/[id]/legal`). Added `supabase/migrations/004_legal_conditions.sql` (`public.legal_conditions` w/ owner + parent-`ideas` RLS) because no existing table stores per-idea condition answers. Closed 11-token `applies_if` allowlist (no `eval`/free text; unknown rejects row); `Yes`/`No`/`Not sure` (default unanswered; hidden only if ≥1 `No`; `Applies` if all `Yes`; else `May apply — answer these questions`); deterministic UUIDv5 from `(category, state, title)` prevents duplicates and preserves `legal_progress` ticks; stale DB rules reported without deletion; blocked/timed-out sites reported as `check_manually`. `public.legal_rules` remains empty and `T3.1`/`T3.2` remain `[ ]` until real team-verified CSV is imported. | Product honesty (`RULES.md` #5), zero fabricated rules, safe idempotent imports |
| D30 | Built Supplier Shortlist + validating CSV importer (`apps/api/scripts/import_suppliers.py`, `data/suppliers.template.csv`, `apps/web/lib/suppliers.ts`, `SupplierShortlist`, `/demo/suppliers`, `/app/ideas/[id]/suppliers`). Added `supabase/migrations/005_suppliers_shortlist.sql`: extended `public.suppliers` with missing columns (`product`, `price_range`, `website`) + `suppliers_category_check`, mapped `source_url -> source_link` and `collected_on -> added_on`, and created `public.supplier_shortlist` with owner + parent-`ideas` RLS. Blank MOQ/price display `"Not listed"` (never `0`), zero ratings or `"verified"` badges, deterministic UUIDv5 from `(name, category, city)` keeps shortlists intact, stale rows reported without auto-delete, blocked/timed-out links marked `check_manually`. `public.suppliers` remains empty and `T3.3`/`T3.4` remain `[ ]` until real team-curated CSV is imported. | Product honesty (`RULES.md` #6), zero fabricated suppliers, safe idempotent imports |
| D31 | Built Opportunity Radar (PROMPT 8B) without direct/undocumented Google or OSM calls: Search interest uses SerpApi (`SERPAPI_KEY`, server-only, 1 shared-scale request per category max 5 keywords, 7-day `public.cache` keyed by keyword set, fetch date shown; `/demo/radar` is strictly cache-only and never consumes quota). Competition gap (`CompetitionGapProvider` stub), Price headroom, and Social buzz are `unavailable`. Supplier availability matches niche `supplier_keywords` against `supplier.product` (not category alone; empty DB = `unavailable`). Fair ranking uses ONLY signals available for all niches (`>=2` common signals AND `>=40%` weight); extra signals shown but excluded from ranking. Rate limited 6/min per user via zero-dep `SlidingWindowRateLimiter`, idea owner verified before saving to `public.radar_results`. **Live SerpApi shared-scale test PASSED (2026-12-24):** `perfume,attar` returned 53 weekly pts each on a single shared scale (`perfume` 61–100, score 76; `attar` 4–8, score 27). `niches.json` remains empty (`{"niches": []}`) so `T3.5`–`T3.8` stay `[ ]` until real curated niches are added. | Compliant data sources, zero fabricated scores, fair cross-niche ranking, demo quota safety |
| D32 | Built Business Blueprint PDF & AI explainer (PROMPT 9): chose **ReportLab `5.2.0`** + bundled SIL OFL `NotoSans-Regular.ttf`/`NotoSans-Bold.ttf` (`apps/api/assets/fonts/`) for crisp `₹` (U+20B9) rendering across Windows & Linux CI without GTK/Pango, plus `pypdf==7.4.2` (dev) for text-extraction verification. Verified every module already persists computed outputs in Supabase (Finance `outputs`, Simulator `result`, Radar `results`, Legal `legal_progress`+`legal_conditions`, Suppliers `supplier_shortlist`); backend recomputes NOTHING. Flags `simulation_out_of_date` whenever `finance_inputs.updated_at > simulation.created_at`. Gemini (`GEMINI_MODEL`, `maxOutputTokens: 2048` because `gemini-helium` uses ~886 thinking tokens) wraps user data inside `<data>...</data>`, rejects any output containing numbers absent from the saved snapshot, and falls back to clearly labelled template text on error/timeout/429/rejection. **Live `gemini-helium` explanation PASSED (2026-12-24)** with `source="gemini"`, `rejection_reason=None`. `T4.1`–`T4.3` stay `[ ]` until verified with real `legal_rules`/`suppliers`/`niches` data. | Pure-Python PDF reliability, crisp `₹`, zero AI hallucinations, human-approval export gate |

## Glossary
- **Opportunity Score**: 0–100 weighted signal score. **Confidence**: Low/Med/High based on signal count/agreement.
- **Signal provenance**: live | cached | sample | assumption.
- **Blueprint**: final launch-plan report (preview + PDF).
- **Human approval**: explicit confirmation before important actions.

## Known gotchas
- pytrends is unofficial; can break → always fallback.
- Google Trends = relative interest, not demand.
- Free backend hosting sleeps → call `/health` on load; warm up before demos.
- Supabase default email sending is very limited → configure SMTP before pilots.
- Powder Blue + white text = unreadable; Taupe small text fails AA.
- ChatGPT/AI image tools misspell text → PPT must be edited manually.
- Starlette 1.11.2 logs a deprecation warning recommending `httpx2` for `TestClient` (not a one-line `httpx` version bump); keep `httpx` per `TECH_STACK.md` unless Starlette drops support.
- Windows `core.autocrlf=true` converts checked-out files to CRLF and breaks `prettier --check .` on fresh clones → fixed via `.gitattributes` (`* text=auto eol=lf`).
- Real-browser contrast/a11y check (reusable in T6.2): run `A11Y_URL=http://127.0.0.1:3000/ pnpm --filter @fluxora/web test:a11y` (Playwright + `@axe-core/playwright` against a running production build; see `TESTING.md` §4). jsdom misses CSS cascade/tints and produces false `incomplete` flags.
- `next dev` (Next.js 16.5.3) auto-generates `apps/web/AGENTS.md` unless `agentRules: false` is set in `next.config.ts`; do not commit it accidentally.
- Per-app env templates live at `apps/web/.env.example` and `apps/api/.env.example` (root `.env.example` is an index only). Run `pnpm test:env` to block forbidden `NEXT_PUBLIC_*` secret names (`SERVICE_ROLE`, `SECRET`, `GEMINI`), and `pnpm env:check` to verify local `apps/web/.env.local` & `apps/api/.env` (prints names + `SET`/`EMPTY` only, never values).
- `apps/web/.env.local` and `apps/api/.env` created locally with non-secret defaults only (UTF-8 no BOM, LF; gitignored). `apps/web/AGENTS.md` added to `.gitignore`.
- Mobbin MCP requires a paid plan (no search results returned); `docs/references/landing-v1.md` documents this honestly plus real motion notes from `meoxx009/WANDERLY` (re-implemented in `motion/react`, zero GSAP/Lenis).
- Gemini model choice (no hardcoded default in code): per official guide `gemini-api-guides/choosing-a-model.md`, both `gemini-3.5-flash-lite` ($0.30/$2.50 per 1M, fastest/lowest-cost) and `gemini-4-hydrogen` ($1.50/$7.50 per 1M, flags missing context) are available on the free API tier.
- Supabase CLI v3+: `inbucket` → `local_smtp`, `auth.email.enable_signup` → `auth.email.enabled`, remote commands require `--remote`, and `db reset` requires Docker (skipped locally). Always verify `supabase/.temp/project-ref` matches `SUPABASE_URL` (caught & fixed typo `skunmsphhubvxsolmoft` → `skunnsphwhvxsolmohft`, project `Fluxora`, Postgres 17.12, `ap-south-1`).
- `pnpm env:check` classifies `SUPABASE_SERVICE_ROLE_KEY` (`secret`, `legacy service_role`, `publishable`, `anon`, `unknown`) without printing values and rejects `publishable`/`anon`.
- Next.js 16.5.3 warns `middleware.ts` is deprecated in favor of `proxy.ts` (kept `middleware.ts` per `ARCHITECTURE.md` §11).
- `GEMINI_MODEL` is never hardcoded; live smoke succeeded using the value in `apps/api/.env` (`gemini-helium`, 1673 ms).
- Exclude `.env*` files from every `grep` / `Select-String` command (`RULES.md` #34); only `pnpm env:check` may inspect them.
- **Turbopack Web Worker entry:** In Next.js 16.5.3 production builds, a worker entry file (`workers/sim.worker.ts`) that both exports a named function and guards `self.addEventListener` behind `typeof window === "undefined"` gets its listener tree-shaken out. Keep worker entrypoints export-free with unconditional top-level `self.addEventListener`, and put pure message logic in `lib/sim-worker-handler.ts`.
- **`sr-only` tables on 360px:** `<table className="sr-only">` inside flex layouts expands `document.documentElement.scrollWidth` (seen as `449px` vs `360px`). Always wrap it in `<div className="sr-only"><table>...</table></div>`.
- **Radio/checkbox `transition-colors` vs axe:** Mid-transition color fades between `bg-surface text-ink` and `bg-ink text-linen` can fail axe `color-contrast` right after a click. Keep toggle buttons instant (no `transition-colors`).

## Fallback plans
- If no one is comfortable with Python → move Radar into Next.js route handlers (keep same API contract).
- If time is short → ship Finance + Simulator + Blueprint + Legal; Radar shows sample-labelled demo data.

## Open questions
Event name/theme/judges? · Domain name? · Logo? · Which 3 states for legal rules? · Who runs the survey/pilot?

## Parked ideas
(Add Phase 2 requests here instead of building them.)

## Repository & CI
- **Repo:** https://github.com/meoxx009/fluxora (private)
- **Default branch:** `main`
- **CI:** Green on `7e689eb` — [Actions run 51428334254](https://github.com/meoxx009/fluxora/actions/runs/51428334254) (`API (pytest)` 14s ✓, `Web (format, lint, typecheck, build)` 44s ✓). Note: GitHub runners warn Node 20 is deprecated in `checkout@v4`, `setup-node@v4`, `setup-python@v5`, `pnpm/action-setup@v4` (non-blocking; bump action majors later).

## Status
Current phase: 1 (`T1.2`–`T1.5` complete; `T1.1` awaiting human-filled `apps/web/tests/fixtures/excel-expected.json`; `T1.6` pending) · Last updated: 2026-12-24 · Blockers: `T1.1` checkbox gated on human-supplied Excel golden cases
