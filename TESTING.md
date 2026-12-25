# TESTING.md

## 1. Strategy
Test pyramid: many unit tests on pure logic → API/integration tests → few E2E flows → manual demo rehearsal.
Priority by risk: (1) finance/simulator math, (2) RLS/security, (3) Radar scoring + fallbacks, (4) demo flow, (5) UI a11y/perf.

## 2. Unit (Vitest) — `apps/web/lib`
- **Finance:** 3 golden examples from `docs/formulas-reference.xlsx` (perfume, apparel, food); tolerance ±0.5%.
  Edge cases: CM ≤ 0 → "not viable"; zero orders; returns 100%; very large numbers.
- **Simulator:** seeded runs are reproducible (same seed → identical result); P10 ≤ P50 ≤ P90;
  higher price with elasticity > 1 lowers orders; ad spend 0 → no paid traffic; probability within [0,1];
  triangular sampler stays within [min, max]; tornado ranks the most sensitive input first.
- **Performance:** 5,000 runs complete in < 100 ms in the worker on the reference laptop (log, don't flake CI: warn threshold).
- **Formatters:** INR formatting (en-IN), percent, units.

## 3. Backend (pytest) — `apps/api/tests`
- Scoring: weights sum to 100; known inputs → known score; confidence rules (High/Med/Low) per signal counts.
- Services: trends/OSM clients mocked; timeouts → fallback with `provenance: sample`.
- Routers: `/legal` filters by category/state; `/suppliers` filters; `/waitlist` validation + duplicate email.
- Auth: protected route returns 401 without JWT, 401 with invalid JWT, 200 with valid.
- Rate limit: exceeding limit returns 429.
- Cache: hit/miss/expiry.

## 4. Component & UI (React Testing Library + axe)
- Forms show validation errors; loading, empty, error states render.
- Provenance badge appears wherever data is displayed.
- Reduced-motion mode disables transforms (test via media query mock).
- axe: zero critical violations on landing, login, simulator, blueprint.

### Standing real-browser contrast & axe check (reusable in T6.2)
jsdom does not compute CSS cascade/opacity colors and can report false `incomplete` checks on `landmark-one-main`/`page-has-heading-one`. Always verify accessibility and contrast in a real Chromium browser via Playwright + `@axe-core/playwright`:
```bash
pnpm --filter @fluxora/web build
pnpm --filter @fluxora/web start -- -H 127.0.0.1 -p 3000   # run in a separate terminal
A11Y_URL=http://127.0.0.1:3000/ pnpm --filter @fluxora/web test:a11y
```
(`apps/web/scripts/check-a11y.mjs` runs WCAG 2.0/2.1 A & AA tags with `color-contrast` enabled and resolves modern Tailwind v4 `oklab()`/`color-mix()` tints via canvas RGBA compositing; uses system Chrome locally or bundled Chromium when `CI=true` / `PW_USE_BUNDLED=1`.)

## 5. Security / RLS tests (mandatory)
Using two test users A and B:
- A cannot select/update/delete B's `ideas`, `simulations`, `finance_inputs`, `radar_results`, `legal_progress`, `blueprints`, `consents`, `profiles`.
- Anonymous cannot read any user table; can read `legal_rules`, `suppliers`.
- Clients cannot read `cache`, `waitlist`, `contact_messages`.
- Account deletion removes all of A's rows.
- No secrets in client bundle (grep build output for service-role key and Gemini key).

### Running the live 2-user RLS & JWT integration test
`apps/api/tests/integration/test_rls_live.py` auto-skips in CI when Supabase env vars are absent. Run it locally after filling `apps/web/.env.local` and `apps/api/.env`:
```powershell
cd apps/api
.\.venv\Scripts\python.exe -m pytest tests/integration/test_rls_live.py -v -s
```
It creates 2 temporary users, verifies JWKS/JWT acceptance + tamper/expiry rejection, checks all 8 user-owned tables, anon access, read-only `legal_rules`/`suppliers`, server-only `cache`/`waitlist`/`contact_messages`, and cleans up all temp rows/users in a `finally` block.

### Running the live end-to-end auth + isolation Playwright test
`apps/web/scripts/test-e2e-sync.mjs` auto-skips in CI when Supabase env vars are absent. Run against a running production build (`pnpm --filter @fluxora/web start -- -H 127.0.0.1 -p 3000`):
```powershell
pnpm --filter @fluxora/web test:e2e
```
Set `CAPTURE_SCREENSHOTS=1` to refresh `docs/screenshots/sync-v1-*.png`.

## 6. E2E (Playwright)
1. **Guest demo:** landing → Try demo → Radar (sample) → Finance → Simulator (move slider, range changes) → Legal → Suppliers → Blueprint preview. No errors, no network dependency.
2. **Auth:** signup (mock email) → onboarding → idea created → protected route access → logout → redirect to login.
3. **PDF:** export requires confirmation; file downloads and is non-empty.
4. **Fallback:** block Trends/Overpass requests → Radar still renders with "Sample data" badges.
5. **Mobile viewport (360px):** nav drawer, simulator controls usable, no horizontal scroll.

## 7. Performance
Lighthouse CI (mobile): Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
Targets: LCP < 2.5s, CLS < 0.1, INP < 200ms. Check bundle size on every PR; investigate regressions.

## 8. Manual checklists
**Honesty audit (before any demo):** no fake numbers/logos/testimonials · every placeholder `[X]` replaced or removed ·
competitor cells verified · legal rules have last_verified and working links · "Sample data" labels visible where applicable ·
no "guaranteed" wording anywhere (grep for: guarantee, 100%, certified, compliant).

**Cross-browser/device:** Chrome, Safari (iOS), Firefox, Edge; Android mid-range phone; projector contrast check.

**Demo-day:** hit `/health` 10 min before · login works · demo preloaded · backup video ready · offline hotspot plan ·
rehearse 3× with timer · one person drives, one narrates.

## 9. CI gates
lint · typecheck · unit tests · pytest · build (web + api) · (nightly) Playwright + Lighthouse. Merge only when green.

## 10. Bug policy
Severity P0 (demo-breaking) fix immediately · P1 (wrong numbers/security) fix before release · P2 polish later.
Every fixed P0/P1 gets a regression test.

## 11. Phase 4 resilience & security checks
- `apps/api/tests/test_phase4_resilience.py`: verifies `LatencyTracker` p50/p95 math, `CircuitBreaker` state transitions & fast-open fallback (0 extra upstream calls), `X-Request-ID` & security response headers, `GET /api/v1/ai/status` non-sensitive telemetry, and strict `uuid.UUID` validation on `PATCH /api/v1/reviews/{id}/moderate`.
- `apps/web/app/app/error.tsx` & `apps/web/app/demo/error.tsx`: App Router error boundaries with `reset()` recovery.
- `apps/web/hooks/use-debounced-value.ts`: 300ms debounced search + paginated Supplier Directory (`12/page`, filter-keyed page reset without cascading `useEffect`).
