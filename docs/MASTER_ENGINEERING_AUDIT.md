# FLUXORA — Master Engineering Audit (Updated)

**Date:** 2026-12-26  
**Branch:** `main` (`e04cc2d`, synced with `origin/main`)  
**Production Frontend:** https://fluxora-web-three.vercel.app/  
**Production Backend:** https://fluxora-omega-ebon.vercel.app/  

---

## 1. Repository & Git Verification
- Active branch: `main` (`e04cc2d`, clean working tree, 0 ahead/behind `origin/main`).
- Merged PRs: `#1`, `#2`, `#3` (zero open PRs; zero new branches created).
- Existing migrations: `001`–`008` applied; `009_business_monthly_snapshots.sql` drafted & **unapplied** pending owner approval.
- Previous verified fixes already on `main`:
  - `e2ca627`: Fixed CORS `X-Request-ID` preflight (`HTTP 400 → 200`), added shared pooled `httpx.Client`, `GET /health/telemetry`, exponential backoff + jitter, non-idempotent POST retry guard.
  - `d18a450`: Bundled identical `apps/api/data/business-foundation.json` with safe resolver (fixed Vercel standalone `HTTP 500 FileNotFoundError`).
  - `4416e12`: Added real `SerpApiCompetitionProvider` (`engine=google_maps`, 7-day cache) + `GET /api/v1/radar/intelligence` + `POST /api/v1/radar/intelligence/refresh` + 15×5 UI.

---

## 2. Root Causes Discovered in This Audit
1. **Opportunity Radar displayed `"Unavailable"` KPI cards:**  
   Even with honest data, showing four `"Unavailable"` cards (`Search Interest`, `Competition Gap`, `Competitor Pricing`, `Customer Demand Signals`) overwhelmed users instead of highlighting valid setup feasibility signals and tucking missing sources behind provenance details.
2. **Missing deterministic 75-combo Local Business Fit Score:**  
   No unified setup-suitability benchmark combined budget fit, existing `category-finance.ts` feasibility (startup cost, contribution margin, break-even), real supplier keyword/city coverage, and verified external signals across all **15 categories × 5 MP cities**.
3. **Blueprint summary leaned too heavily on Gemini availability:**  
   `build_template_explanation()` in `apps/api/services/blueprint_ai.py` emitted a single compact paragraph labelled `"Template summary (AI unavailable)"` rather than a full, useful 13-section deterministic executive summary with optional Gemini enhancement.
4. **AI module differentiation & mature-stage simulator guidance:**  
   `apps/api/services/ai_prompts.py` had target instructions, but needed an explicit `PROMPT_VERSION` bump, mature-business simulator guidance (`duration >= 24 months`), and module-specific cache/fallback separation.
5. **Missing user-scoped session cache with smart dependency invalidation:**  
   Navigating between modules re-fetched state without a centralized `sessionStorage` cache keyed by `user_id:idea_id:module_id:version` or logout clearing inside `profile-menu.tsx`.

---

## 3. Targeted Fixes in This Release
- **Phase 1:** `apps/web/lib/local-benchmark.ts` (75 deterministic combos reusing `category-finance.ts`) + upgraded `market-intelligence-panel.tsx` (zero `"Unavailable"` KPI cards, dynamic weight redistribution, 5-city comparison grid, provenance `<details>`).
- **Phase 2:** Module-specific `PROMPT_VERSION = "2.0"` + differentiated simulator stage logic (IDEA / PLANNING / ONGOING / mature ≥24mo) + independent cache identities (`user_id:idea_id:module_id:stage:input_hash:prompt_version`).
- **Phase 3:** Full 13-section deterministic Blueprint summary generator (`blueprint_ai.py`) that works 100% when Gemini quota is exhausted/unavailable, with optional AI enhancement status badge.
- **Phase 4:** Safe `apps/web/lib/session-cache.ts` (`sessionStorage`, zero tokens/secrets, smart invalidation matrix, logout clearing in `profile-menu.tsx`).
