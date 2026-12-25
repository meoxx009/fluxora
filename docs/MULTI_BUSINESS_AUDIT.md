# FLUXORA Phase 1 — Multi-Business Architecture Audit

**Baseline commit:** `3ccfa9381dcb2df428935a3031e689439928d8ee` (`origin/main`)  
**Feature branch:** `feat/multi-business-foundation`  
**Audit date:** 2026-12-25  
**Scope:** Read-only architecture audit prior to implementing the 15-category taxonomy, 5-city MP location foundation, 3-stage business lifecycle, and backward-compatible schema migration (`006_multi_business_foundation.sql`).

---

## 1. Current Working Features

| Area | Status | Evidence / Files |
|---|---|---|
| Marketing & Landing | Working (live prod) | Pure white editorial UI, hero orbit rings, connected T-tree SVG circulation, single-row workflow strip, FAQ, Log in + Sign up navbar (`apps/web/components/marketing/*`) |
| Auth & Session | Working (live prod) | Supabase Auth + `@supabase/ssr` cookies, `mailer_autoconfirm: true` (instant signup → active session → consent saved → `/app`), Forgot/Reset password, `GoogleAuthButton` PKCE UI (hosted `google_enabled: false`) |
| Guest Demo | Working (offline) | `/demo/*` shell with Jaipur perfume fixture (`apps/web/content/demo.ts`), zero DB writes, zero paid API calls |
| Multi-idea workspace | Working | `/app` dashboard + `/app/ideas/[id]/*`, CRUD protected by RLS (`ideas.user_id = auth.uid()`) |
| Finance Planner | Working | Pure browser math (`apps/web/lib/finance.ts`), editable startup line items, live profit chart, Supabase persistence (`finance_inputs`) |
| Decision Simulator | Working | Seeded Mulberry32 Monte Carlo (5,000 runs, `< 3 ms`), Web Worker (`apps/web/workers/sim.worker.ts`), range bar, histogram, tornado, scenario save (`simulations`) |
| Profile & Settings | Working | Global `ProfileMenu` (desktop popover + mobile bottom sheet), `/demo/settings` & `/app/settings`, font family/size, Reduce Motion, Higher Contrast, density, Export JSON, Clear Workspace, `DELETE /api/v1/me` |
| Legal Checklist | Code complete | Deterministic `applies_if` allowlist, Yes/No/Not sure persistence (`legal_conditions`, `legal_progress`), CSV importer (`apps/api/scripts/import_legal_rules.py`) |
| Supplier Shortlist | Code complete | Filters (category/state/city/MOQ/search), shortlist (`supplier_shortlist`), CSV importer (`apps/api/scripts/import_suppliers.py`) |
| Opportunity Radar | Code complete | SerpApi shared-scale Google Trends + 7-day `public.cache`, fair ranking threshold (`>=2` signals, `>=40%` weight), rate limit (`apps/api/routers/radar.py`) |
| Business Blueprint PDF | Code complete | ReportLab PDF with `NotoSans` (`₹` supported) reading saved DB outputs only, Gemini explainer with numeric anti-hallucination guard (`apps/api/services/blueprint_*.py`) |

---

## 2. Partially Implemented / Data-Gated Items

1. **D2C-only taxonomy lock:** Currently `public.legal_rules`, `public.suppliers`, `apps/api/schemas/radar.py`, `apps/web/lib/legal.ts`, and `apps/web/lib/suppliers.ts` accept only `cosmetics | apparel | food`.
2. **Free-text idea location & type:** `public.ideas` stores `business_type` and `city` as free text with no stable `category_id`, `city_id`, or separate `district`.
3. **No business lifecycle stage:** `public.ideas` assumes every workspace is a pre-launch idea; there is no `business_stage` (`idea | planning | ongoing`) or `stage_profile` payload.
4. **Data files pending human curation:** `apps/web/tests/fixtures/excel-expected.json` (1 skipped test), `data/legal_rules.csv` (empty), `data/suppliers.csv` (empty), `apps/api/data/niches.json` (`{"niches": []}`).
5. **External provider configs pending:** Google OAuth credentials (`google_enabled: false` on hosted Supabase) and custom SMTP (for password-reset emails).

---

## 3. Existing Integrations & Potential Issues

- **Broken / missing integrations:** None in core code; SerpApi and Gemini require valid keys in API env (verified set locally and on Vercel `trevors/fluxora`).
- **Pre-existing non-blocking warnings:**
  - Next.js 16 `middleware.ts` → `proxy.ts` deprecation warning.
  - Vite `vitest.config.ts` ESM CJS loader warning.
  - Starlette `httpx2` deprecation warning in pytest.
  - GitHub Actions Node 20 action-version notice.
- **Deployment split note:** `fluxora-trevors.vercel.app` is the FastAPI backend's auto-generated alias (`trevors/fluxora`); canonical frontend is `https://fluxora-web-three.vercel.app/` (`trevors/fluxora-web`), API health is `https://fluxora-omega-ebon.vercel.app/health`.

---

## 4. Performance Observations

- Simulator Web Worker runs 5,000 Monte Carlo iterations in `~1–2.2 ms` (well under `100 ms` budget).
- SSR auth waterfall was mitigated in V5 via request-scoped `React.cache()` `getServerUser()` + `loading.tsx` skeletons.
- Cold post-deploy landing JS transfer is `~374 KB` (includes Zod in `PreferencesProvider` mounted at root layout) — candidate for future trimming without changing dependencies.
- Remote FastAPI `/health` latency from India is `~500–600 ms` because the serverless function runs in `iad1` while Supabase DB runs in `ap-south-1`.

---

## 5. Existing Test Coverage Summary

- **Web (Vitest):** 12 passed | 1 skipped (13 files), 66 passed | 1 skipped (67 tests). Skipped: `finance-excel.test.ts` pending team spreadsheet outputs.
- **API (pytest):** 66 passed (including `test_database_schema.py`, `test_delete_account.py`, `test_radar.py`, `test_blueprint.py`, `test_import_legal_rules.py`, `test_import_suppliers.py`, and live 2-user `test_rls_live.py`).
- **Live E2E:** Verified V9 full production auth lifecycle (`signup → /app → reload → Sign out → login`, `0` console/page errors).

---

## 6. Technical Debt & Constraints for Multi-Business Expansion

1. **Preserve single-source simulation math:** Category schemas define *which* financial input fields are relevant for onboarding/planning — they must **never** introduce unverified or fake category-specific formulas outside `apps/web/lib/finance.ts`.
2. **Preserve RLS & legacy data:** Do **not** drop or recreate `public.ideas`, `public.legal_rules`, or `public.suppliers`. Add nullable/defaulted columns (`category_id`, `city_id`, `district`, `business_stage`, `stage_profile`) with strict `CHECK` constraints and composite indexes via migration `006_multi_business_foundation.sql`.
3. **Preserve D2C mappings honestly:** Only 2 of the 15 categories map directly to existing legal/supplier buckets (`beauty_personal_care → cosmetics`, `clothing_fashion → apparel`), plus food-related categories (`food_restaurants`, `snacks_cafes`, `mess_tiffin`, `dairy_sweets`, `general_kirana`) map partially to `food`. Unmapped categories explicitly flag `legal_mapping_status: "pending_rules"` — zero fabricated rules!
4. **Separate feature branch:** Phase 1 stays strictly on `feat/multi-business-foundation` — do not merge into `main` or deploy to Vercel.
