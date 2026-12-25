# TASKS.md — Phased plan
Owner key: FE = Frontend lead · SIM = Simulator/Finance dev · BE = Backend dev · DC = Data+Content.
Rule: finish phases in order. Mark `[x]` when Definition of Done (RULES.md §F) is met.

## Phase 0 — Foundation (Day 1–2)
- [x] T0.1 (FE) Create monorepo, Next.js app (App Router, TS strict), Tailwind, shadcn/ui, lint/format, Husky.
- [x] T0.2 (BE) FastAPI skeleton, `/health`, CORS, config, Pydantic settings.
- [x] T0.3 (BE) Supabase project, run migrations from DATABASE_SCHEMA.md, enable RLS policies. *(Linked to live Fluxora Postgres 17 project; `001_init.sql` & `002_policies.sql` pushed; `db lint --remote` clean on `public`; 14/14 tables RLS ON; live 2-user RLS + JWKS/JWT test passed. Local `db reset` skipped — no Docker.)*
- [x] T0.4 (FE) Implement design tokens (DESIGN_SYSTEM.md) in `globals.css`; load fonts via `next/font`.
- [x] T0.5 (FE) Base UI components: Button, Card, Input, Badge/Pill, Toggle, Tabs, Dialog, Accordion, Toast, Skeleton.
- [x] T0.6 (all) CI pipeline; `.env.example`; README verified by fresh clone.

## Phase 1 — Core logic (Day 2–6)  ← highest priority
- [ ] T1.1 (SIM) `finance.ts` + unit tests against `formulas-reference.xlsx` (±0.5%). *(`apps/web/lib/finance.ts` + 11 unit tests + skipped Excel comparison test added; stays unchecked until human-filled `apps/web/tests/fixtures/excel-expected.json` passes.)*
- [x] T1.2 (SIM) `simulator.ts` (triangular sampling, seeded PRNG, percentiles, P(profit>0), tornado) + tests. *(9 unit tests passing; calls `finance.ts` `computeProfit`/`computeBreakEvenOrders` directly with zero duplication; 5,000 runs + tornado in 1.20 ms.)*
- [x] T1.3 (SIM) `sim.worker.ts` + hook `useSimulation`; perf test (< 100ms). *(Decision 26 `run`/`result`/`error` protocol, latest-id-wins, 150 ms slider debounce; 5,000 runs measured at 1.20 ms.)*
- [x] T1.4 (SIM) Finance page UI with live results panel. *(`FinancePlanner`, `FinanceProfitChart`, `/demo/finance`, `/app/ideas/[id]/finance` + `loading.tsx`, save/reload persistence, User B RLS isolation E2E, axe 0 violations, 360px/1440px verified.)*
- [x] T1.5 (SIM) Simulator page UI: controls, range bar, histogram, KPIs, tornado, scenario compare/save. *(`SimulatorWorkspace`, `useSimulation` Web Worker, range bar, distribution histogram, tornado chart, `/demo/simulator`, `/app/ideas/[id]/simulator` + `loading.tsx`, slider + bounds-error/`Reset range`, `Finance === Simulator` exact parity, save/reload persistence, User B RLS isolation on `simulations`, axe 0 violations, 360px/1440px verified.)*
- [ ] T1.6 (DC) Build `formulas-reference.xlsx` with 3 worked examples (perfume, apparel, food).

## Phase 2 — Auth, shell, demo (Day 5–8)
- [ ] T2.1 (BE) Supabase Auth config (email, Google), email verification, SMTP provider set up.
- [ ] T2.2 (FE) Login, Signup (consent), Forgot/Reset pages; `/auth/callback`; middleware for `/app/*`. *(Login, Signup w/ consent, logout, `/auth/callback`, and `middleware.ts` live & E2E-tested; Forgot/Reset pages + Google OAuth remain for Phase 2.)*
- [ ] T2.3 (FE) App shell: sidebar, topbar, idea switcher, workspace stepper, mobile tab bar. *(Prompt 2B built reusable `AppShell` sidebar/topbar/mobile drawer under `components/app/`; idea switcher, horizontal stepper, and bottom tab bar remain for Phase 2.)*
- [ ] T2.4 (FE) Onboarding wizard → creates idea.
- [ ] T2.5 (FE) Idea store with Supabase adapter + localStorage adapter; `/demo` route with perfume example. *(Prompt 2B built `/demo` + 6 module placeholder routes and input-only `content/demo.ts` fixture; Supabase/localStorage adapters & live module logic remain for Phase 1–2.)*
- [x] T2.6 (BE) RLS tests for all user tables (TESTING.md §5). *(Live 2-user + anon + ref + server-only integration test in `apps/api/tests/integration/test_rls_live.py`, auto-skipped in CI without secrets.)*
- [ ] T2.7 (FE) Settings: profile, consent history, delete account (type-to-confirm).

## Phase 3 — Data modules (Day 7–12)
- [ ] T3.1 (DC) `legal_rules.json`: 3 categories × 3 states, each with official link + last_verified. *(Header-only `data/legal_rules.template.csv` and validating importer `apps/api/scripts/import_legal_rules.py` ready; stays unchecked until team-verified `data/legal_rules.csv` is supplied and imported.)*
- [ ] T3.2 (BE) `/legal` endpoint + Legal page UI (timeline, progress persistence). *(`LegalChecklist` UI, `/demo/legal`, `/app/ideas/[id]/legal` + `loading.tsx`, `004_legal_conditions.sql` migration, owner-only RLS for `legal_conditions`/`legal_progress`, and E2E/axe checks verified; stays unchecked until real rules are imported into `public.legal_rules`.)*
- [ ] T3.3 (DC) `suppliers.json`: 15–20 real suppliers with source links. *(Header-only `data/suppliers.template.csv` and validating importer `apps/api/scripts/import_suppliers.py` ready; stays unchecked until team-curated `data/suppliers.csv` is supplied and imported.)*
- [ ] T3.4 (BE) `/suppliers` + Suppliers page UI with filters. *(`SupplierShortlist` UI, `/demo/suppliers`, `/app/ideas/[id]/suppliers` + `loading.tsx`, `005_suppliers_shortlist.sql` migration, owner-only RLS for `supplier_shortlist`, and E2E/axe checks verified; stays unchecked until real suppliers are imported into `public.suppliers`.)*
- [ ] T3.5 (DC) `niches.json` taxonomy (≥ 3 categories × ≥ 6 niches, keywords, min budget). *(Empty `apps/api/data/niches.json`, `niches.template.json`, and `validate_niches.py` ready; max 5/category enforced for shared-scale Trends. Stays unchecked until team-curated niches are added.)*
- [ ] T3.6 (BE) Services: trends (pytrends + cache + fallback), places (Overpass + fallback), scoring + tests. *(Per PROMPT 8B: SerpApi-only shared-scale Trends + 7-day cache + unavailable fallbacks — LIVE 1-call `perfume,attar` shared-scale test PASSED 2026-12-24; Competition gap, Price headroom, Social buzz kept as unavailable stubs with drop-in interface; keyword-matched supplier availability; fair common-signals ranking. Stays unchecked until real `niches.json` is added.)*
- [ ] T3.7 (BE) `/radar` SSE endpoint + cache table + `demo_cache.json`. *(`POST /api/v1/radar` w/ JWT, 6/min rate limit, owner check, `radar_results` save, and cache-only `GET /api/v1/radar/cached` built; stays unchecked until live SerpApi + niches verified.)*
- [ ] T3.8 (FE) Radar page: progressive loader, result cards, gauge, signal bars, provenance tags. *(`RadarWorkspace`, `/demo/radar`, `/app/ideas/[id]/radar` + `loading.tsx`, E2E/axe 0 violations, 360px/1440px verified; stays unchecked until real niches & live SerpApi call verified.)*

## Phase 4 — Blueprint & AI (Day 12–15)
- [ ] T4.1 (BE) PDF template (HTML→PDF) using saved results; disclaimers; sources section. *(ReportLab + bundled `NotoSans` TTF for `₹` U+20B9, owner-only `POST /api/v1/blueprint/pdf` w/ `confirmed: true`, `pypdf` round-trip verified; stays unchecked until verified with real `legal_rules`/`suppliers`/`niches` data.)*
- [ ] T4.2 (FE) Blueprint preview page + confirmation dialog + download. *(`BlueprintWorkspace`, `/demo/blueprint`, `/app/ideas/[id]/blueprint` + `loading.tsx`, Radix confirm dialog, E2E/axe 0 violations, 360px/1440px verified; stays unchecked until PDF with real module data is verified.)*
- [ ] T4.3 (BE) `/ai/explain` (Gemini, cached, rate limited, template fallback). *(`POST /api/v1/blueprint/explain` w/ `GEMINI_MODEL` from env, 10/min rate limit, `<data>` prompt-injection isolation, strict numeric grounding validator rejecting unverified numbers, template fallback, live `gemini-helium` call verified; stays unchecked until full real-data Blueprint PDF is verified.)*
- [ ] T4.4 (FE) "Explain this" buttons on Radar/Simulator results. *(Blueprint "Generate summary" button wired; Radar/Simulator buttons pending.)*

## Phase 5 — Landing & marketing (Day 14–19)
*(Landing v1 pulled forward in Prompt 2A: sticky nav, hero + static Simulator preview, problem, 3-step tree-flow How it works, 6 modules, honesty strip, FAQ, final CTA, footer with Team Byte Brains; specimen moved to dev-only `/dev/specimen`; minimal `/demo` placeholder added. Remaining for Phase 5 polish: full interactive Live Simulator Preview wired to Phase 1 engine, Comparison table, Security dark section, Who it's for cards, Pricing toggle, waitlist form, `/pricing` `/security` `/faq` `/about` `/contact` `/privacy` `/terms` `/disclaimer` pages, SEO metadata/OG/sitemap/robots.)*
- [ ] T5.1 (FE) Marketing layout, Navbar (scroll behavior), Footer. *(v1 built on `/`; dedicated `(marketing)` layout & full footer links pending Phase 5.)*
- [ ] T5.2 (FE) Hero with interactive mini simulator + orbit rings. *(v1 hero + static P10/P50/P90 preview card built; interactive sliders pending Phase 1/5.)*
  - [x] Hero preview numbers on the landing are static sample values; replace them with outputs from finance.ts and simulator.ts once Phase 1 ships *(Done in PROMPT 10: `hero-section.tsx` computes P10/P50/P90 and break-even from `demo.ts` via `finance.ts` and `simulator.ts`, keeping the `Sample data` badge.)*
- [ ] T5.3 (FE) Problem tree-flow SVG with scroll-draw. *(v1 3-step tree-flow built in How it works; expanded 5-branch problem tree pending Phase 5.)*
- [ ] T5.4 (FE) How-it-works sticky stepper; Features bento; Live Simulator Preview.
- [ ] T5.5 (FE) Comparison (verified-only), Security, Pricing (audience toggle), FAQ, Final CTA + waitlist. *(v1 FAQ + final CTA built; waitlist/pricing/comparison/security pending Phase 5.)*
- [ ] T5.6 (DC) Copy for all sections, FAQ answers, Privacy/Terms/Disclaimer drafts (mentor/lawyer review).
- [ ] T5.7 (BE) `/waitlist`, `/feedback`, contact form, rate limits.
- [ ] T5.8 (FE) SEO: metadata, OG image, sitemap, robots.

## Phase 6 — Polish & proof (Day 18–22)
- [ ] T6.1 (FE) Responsive pass 360/768/1440; empty/loading/error states audit.
- [ ] T6.2 (FE) Accessibility pass (axe, keyboard, contrast, reduced motion).
- [ ] T6.3 (FE) Lighthouse ≥ targets; bundle analysis; lazy-load heavy parts.
- [ ] T6.4 (all) E2E happy path (Playwright) incl. demo mode.
- [ ] T6.5 (DC) Survey (≥ 30), 3–5 pilot founders using the tool, collect feedback entries.
- [ ] T6.6 (DC) Update PPT/opening slide to the final palette; screenshots from the real app.

## Phase 7 — Demo readiness (last 3 days)
- [x] Before Phase 7: remove phase/task IDs and internal notes from user-facing copy *(Done in PROMPT 10: verified 0 user-facing matches in `apps/web/app` and `apps/web/components`.)*
- [ ] T7.1 Warm-up checklist (backend ping, caches preloaded, demo account verified).
- [ ] T7.2 3 full rehearsals of the 4-minute demo; record a backup video.
- [ ] T7.3 Freeze features; fix only bugs.

## Parked (Phase 2 — do not build now)
Brand Studio · Store builder · Inventory · Marketing execution · Agents · Marketplace · Real Digital Twin · Hindi UI · Dark mode.

## Phase 1 Multi-Business & Five-City Foundation (`feat/multi-business-foundation`)
- [x] Audit codebase and write `docs/MULTI_BUSINESS_AUDIT.md`.
- [x] Canonical 15-category taxonomy, 5-city MP location config, and 3-stage lifecycle (`packages/types/business-foundation.json`, `apps/web/lib/business-foundation.ts`, `apps/api/core/business_foundation.py`).
- [x] Backward-compatible migration `006_multi_business_foundation.sql` + rollback companion `006_multi_business_foundation.down.sql` (applied on Supabase `skunnsphwhvxsolmohft`).
- [x] Unit & migration schema tests (Vitest + pytest).

## Phases 1–5 Integration & Release Hardening (`feat/ai-radar-dashboard-performance`)
- [x] AI `Failed to fetch` fix, user-scoped SHA-256 TTL cache, `apiRequest` AbortController timeout (`cad8137`).
- [x] Stage-aware Opportunity Radar + `Discover My Business Idea` (`explore_from_scratch`) + live supplier keyword matching (`0f8d8c1`, `f610892`).
- [x] Intelligent Stage-Aware Business Overview Dashboard + lazy Recharts + 6-viewport Playwright/axe checks (`025c592`).
- [x] Backend structured JSON logging, `X-Request-ID`, security headers, Gemini `CircuitBreaker`, `uuid.UUID` review guard, debounced/paginated Suppliers, and App Router error boundaries (`0fe75b6`).
- [ ] Drafted unapplied migration `009_business_monthly_snapshots.sql` + rollback companion (pending owner approval before pushing to Supabase).
- [ ] Release readiness audit documented in `docs/RELEASE_READINESS_PHASE5.md` (`niches.json` still empty; 8 specialized legal categories `pending_rules`; `apparel` supplier rows 0; `excel-expected.json` pending).
