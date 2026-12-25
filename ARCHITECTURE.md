# ARCHITECTURE.md

## 1. Style
Modular monolith in one monorepo. Two deployables: `apps/web` (Next.js) and `apps/api` (FastAPI).
No microservices, queues, or Kubernetes.

## 2. High-level diagram
```
Visitor ─► Next.js (Vercel)
           ├─ (marketing) public routes, static
           ├─ (auth)      login/signup/reset
           ├─ /demo       guest mode (localStorage, demo_cache.json)
           └─ /app/*      protected (middleware + Supabase session cookie)
                 │ Simulator + Finance run in the BROWSER (Web Worker)
                 │ REST + JWT
                 ▼
           FastAPI (Render/Railway/HF Spaces)
           ├─ routers: radar, legal, suppliers, ai, blueprint, waitlist, health
           ├─ services: trends, places(osm), scoring, gemini, pdf
           └─ core: auth(JWT verify), cache, rate_limit, config, schemas
                 │
        ┌────────┴─────────┐
        ▼                  ▼
  Supabase Postgres    External: pytrends, Overpass API, Gemini
  (Auth + RLS + cache)
```

## 3. Responsibility split
| Concern | Where | Why |
|---|---|---|
| Simulator, Finance | Browser (`lib/simulator.ts`, `lib/finance.ts`, Web Worker) | Instant feedback; single source of truth |
| Radar | FastAPI | Python libs, API keys, caching |
| Legal, Suppliers | FastAPI reads JSON/DB | Rule-based, deterministic |
| AI explain | FastAPI → Gemini | Key stays server-side |
| PDF | FastAPI | Server-side rendering; uses saved results |
| Auth | Supabase Auth; FastAPI verifies JWT | Standard, free tier |

**Single-source rule:** simulation formulas exist ONLY in `apps/web/lib/simulator.ts`.  *(profit formula placement: Superseded by formulas-spec.md Decision 1 — shared profit function lives in `apps/web/lib/finance.ts` and `simulator.ts` imports it; Finance also owns `orders0` and point values `cpc`/`conversionRate`/`returnRate` used as Simulator mode — Superseded by Decision 27)*
Backend never recomputes them. Results are saved to `simulations` and read by the PDF service.

## 4. Data flow: Radar
1. UI POST `/api/v1/radar` {business_type, city, budget}.
2. API builds cache key = hash(type|city|budget); returns cached result if < 24h old.
3. Otherwise: load candidates from `niches.json` → fetch signals in parallel
   (Trends, OSM) with 8s timeouts → compute scores → save → return.
4. Progress is streamed with SSE events: `trends_done`, `competition_done`, `scoring_done`, `result`.
5. Any failed signal falls back to `demo_cache.json`/sample value and is tagged `sample`.

## 5. API surface (versioned `/api/v1`; `GET /health` unversioned)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | /health | none | warm-up/uptime (unversioned) |
| POST | /api/v1/radar | JWT or demo token | run Radar (SSE) |
| GET | /api/v1/legal?category=&state= | none | checklist rules |
| GET | /api/v1/suppliers?category=&state= | none | curated list |
| POST | /api/v1/ai/explain | JWT | explain a result (cached, rate limited) |
| POST | /api/v1/blueprint/pdf | JWT | generate PDF for idea_id |
| POST | /api/v1/waitlist | none (rate limited, Turnstile optional) | email capture |
| POST | /api/v1/feedback | JWT | pilot feedback |
OpenAPI is exported and TS types generated (`openapi-typescript`) into `packages/types` to keep both sides in sync.

## 6. Frontend structure
- Route groups: `(marketing)`, `(auth)`, `demo`, `app`. Separate layouts.
- State: Zustand store `useIdeaStore` (current idea), React Query for server data.
- Forms: react-hook-form + zod. Charts: Recharts. Motion: `motion/react`.
- Simulator worker: `workers/sim.worker.ts` with message protocol `{type:'run', inputs, seed}` → `{type:'result', stats}`.  *(Superseded by formulas-spec.md Decision 26: adds `id`, `type:'error'`, latest-id-wins, and 150 ms slider debounce)*
- Persistence: authenticated → Supabase; guest → localStorage (same store interface, swapped adapter).

## 7. Security
- RLS ON for every user table (`user_id = auth.uid()`); public read-only tables for legal_rules and suppliers.
- FastAPI verifies the Supabase JWT on every protected route (use Supabase's current recommended
  verification method — JWKS or JWT secret; confirm at setup).
- Secrets only in server env; `.env.example` committed, `.env` never.
- CORS allow-list (web origin only). Rate limit (slowapi): /ai 10/min/user, /waitlist 5/hour/IP, /radar 6/min/user.
- Input validation with Pydantic/zod on both ends. No raw SQL string building.
- Account deletion endpoint/flow removes profile and cascades user rows.
- Security headers via Next.js config (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors).

## 8. Resilience & fallbacks
| Failure | Behavior |
|---|---|
| pytrends fails/rate-limited | cached → sample, badge "Sample data" |
| Overpass slow/fails | cached → sample |
| Gemini fails/limit | show deterministic template explanation |
| Backend asleep | web calls `/health` on load; UI shows "warming up…" skeleton |
| Supabase email limit | custom SMTP (Resend/Brevo) before demo |
| Everything down | `/demo` still works fully |

## 9. Feature flags
`NEXT_PUBLIC_FLAGS` JSON: `{ "radarLive": true, "aiExplain": true, "pdfExport": true, "phase2Teasers": true }`.
Landing teasers for Phase 2 features always render a "Coming soon" badge, never a working CTA.

## 10. Deployment
- Current Vercel split deployment (same GitHub repo `meoxx009/fluxora`, branch `main`):
  - **Web (`apps/web`, Next.js):** Vercel project `fluxora-web` → canonical URL `https://fluxora-web-three.vercel.app/`.
  - **API (`apps/api`, FastAPI):** Vercel project `fluxora` → canonical URL `https://fluxora-omega-ebon.vercel.app` (`GET /health`). Its auto-generated project-team alias `fluxora-trevors.vercel.app` points to **FastAPI** (no `/` route, SSO-protected) — it is **not** the frontend.
- Env vars — web: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FLAGS`.
  api: `SUPABASE_URL`, `SUPABASE_JWT_SECRET` (or JWKS URL), `SUPABASE_SERVICE_ROLE_KEY` (server only),
  `GEMINI_API_KEY`, `GEMINI_MODEL`, `ALLOWED_ORIGINS`, `ENV`.
- CI (GitHub Actions): lint → typecheck → unit tests → build for both apps.

## 11. Repo layout
```
fluxora/
├─ apps/
│  ├─ web/
│  │  ├─ app/ (marketing)/ (auth)/ demo/ app/ auth/callback/
│  │  ├─ components/ ui/ marketing/ auth/ app/ charts/ motion/
│  │  ├─ lib/ simulator.ts finance.ts radar-client.ts supabase/ utils.ts
│  │  ├─ workers/sim.worker.ts
│  │  ├─ store/ idea.ts
│  │  ├─ content/ (faq.ts, features.ts, copy.ts)
│  │  ├─ styles/ globals.css (tokens)
│  │  └─ middleware.ts
│  └─ api/
│     ├─ main.py
│     ├─ routers/ services/ core/ schemas/
│     ├─ data/ niches.json legal_rules.json suppliers.json demo_cache.json
│     └─ tests/
├─ packages/types/   (generated API types)
├─ supabase/ (migrations/, seed.sql, policies.sql)
├─ docs/ (references/, formulas-reference.xlsx, sources.md)
└─ AGENTS.md RULES.md MEMORY.md README.md ...
```

## 12. Phase 1 Multi-Business Foundation (Feature Branch)
- Canonical shared contract: `packages/types/business-foundation.json` (loaded and validated identically by `apps/web/lib/business-foundation.ts` via Zod and `apps/api/core/business_foundation.py` via Pydantic v2).
- Scope: 15 validated business categories, 5 Madhya Pradesh cities (`bhopal`, `rewa`, `sagar`, `jabalpur`, `indore`) with separate `district`, and 3 business lifecycle stages (`idea`, `planning`, `ongoing`) with stage-specific profile schemas.
- Backward-compatible migration: `supabase/migrations/006_multi_business_foundation.sql` + rollback companion `006_multi_business_foundation.down.sql` (additive columns, CHECK constraints, and composite indexes on `public.ideas`; existing RLS preserved).
- Detailed audit: `docs/MULTI_BUSINESS_AUDIT.md`.

## 13. Reliability, observability & recovery (Phase 4)
- **Middleware (`apps/api/core/resilience.py`):** Attaches sanitized `X-Request-ID`, standard security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), rolling `LatencyTracker` (`p50`/`p95` across last 512 requests), and safe single-line JSON request logs (`request_id`, `method`, `path`, `status`, `duration_ms`, `error_category` — never secrets, tokens, query strings, or bodies).
- **Upstream circuit breaker:** Thread-safe `CircuitBreaker` guards Gemini (`failure_threshold=3`, `recovery_timeout_seconds=60.0`) so repeated upstream failures (`timeout`, `network_error`, `quota_exhausted`, `5xx`) short-circuit to honest labelled `template_fallback` (`error_code="circuit_open"`) without retry storms. Runtime state and latency percentiles are exposed via authenticated `GET /api/v1/ai/status`.
- **Input & RBAC hardening:** Review moderation (`PATCH /api/v1/reviews/{review_id}/moderate`) strictly validates `review_id` as `uuid.UUID` before querying PostgREST and fails closed unless caller email is in `ADMIN_EMAILS`. Supabase Auth manages password hashing; no duplicate hashing layer exists.
- **No unnecessary infrastructure:** Redis, Kubernetes, microservices, job queues, and unused OpenTelemetry collectors are intentionally excluded — current stateless FastAPI + Next.js + Supabase Postgres handles MVP load cleanly.
- **Backups & rollback procedure:**
  - *Database backups:* Managed Supabase plan backups (availability depends on the project's active Supabase billing tier; verify inside the Supabase Dashboard before relying on PITR — do not assume PITR is enabled on Free tier).
  - *Schema rollbacks:* Additive migrations (`001`–`008`) live in `supabase/migrations/`; tested manual rollback companions for `006`–`008` live in `supabase/rollbacks/` (outside auto-applied migrations).
  - *Frontend/Backend rollbacks:* Instant deployment promotion/rollback via Vercel deployments (`trevors/fluxora-web` and `trevors/fluxora`) or reverting the Git commit on `main`.
