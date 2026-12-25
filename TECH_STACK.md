# TECH_STACK.md
Versions: use the current stable release at project start and pin via lockfiles. Record any change here.

| Layer | Choice | Purpose / Notes |
|---|---|---|
| Framework | Next.js (App Router) + React + TypeScript (strict) | Routing, SSG for marketing, middleware for auth |
| Styling | Tailwind CSS + shadcn/ui (Radix primitives) | Tokens in CSS variables; accessible components |
| Animation | `motion` (Framer Motion, import from `motion/react`) | Single animation library; no GSAP unless justified |
| Charts | Recharts (+ custom SVG for range bar, gauge, tree-flow) | Simulator visuals |
| Icons | lucide-react | Outline, consistent stroke |
| Fonts | `next/font`: Sora, Inter, Space Grotesk | Display / body / numbers |
| State | Zustand (client), TanStack Query (server data) | |
| Forms | react-hook-form + zod | |
| Worker | Native Web Worker (Vite-free; Next worker import via `new Worker(new URL(...))`) | Simulation |
| Backend | FastAPI + Pydantic v2 + Uvicorn | |
| HTTP/Async | httpx | Parallel signal fetching |
| Rate limit | slowapi | |
| Data | Supabase (Postgres, Auth, RLS) | `@supabase/ssr` on web |
| AI | Google Gemini API (model name from env) | Explanation only |
| Signals | pytrends (unofficial), Overpass API (OpenStreetMap) | Fallback to cache/sample |
| PDF | reportlab (pure Python + bundled Noto Sans TTF for `₹`) | Chosen at PROMPT 9/T4.1 (works on Windows & Linux CI w/o GTK/Pango) |
| Email (SMTP) | Resend or Brevo (free tier) | Auth emails; verify limits |
| Bot protection | Cloudflare Turnstile (optional) | Waitlist/signup |
| Types | openapi-typescript | API → TS types |
| Testing | Vitest, React Testing Library, Playwright, pytest, axe | See TESTING.md |
| Quality | ESLint, Prettier, Husky + lint-staged, GitHub Actions | |
| Hosting | Vercel (web), Render/Railway/HF Spaces (api) | Free tiers sleep/limits → verify |
| Analytics | Vercel Analytics or Plausible (cookie-light) | Add cookie notice if cookies used |
| Package manager | pnpm (web), pip + venv (api) | |

## Dependency policy
Add a dependency only if it saves substantial time and is maintained. Record: name, why, bundle impact.

### Installed baseline (T0.1)
- Root (dev): `husky@^9.1.7`, `lint-staged@^17.7.1`, `prettier@^3.10.3`, `prettier-plugin-tailwindcss@^0.8.1` (dev only; 0 client bundle).
- `apps/web` (runtime): `next@^16.5.3`, `react@^19.3.1`, `react-dom@^19.3.1`, `lucide-react@^1.95.0`, `clsx@^2.1.1`, `tailwind-merge@^3.7.3`, `class-variance-authority@^0.7.1` (tiny shadcn/ui utilities).
- `apps/web` (dev): `tailwindcss@^4.3.5`, `@tailwindcss/postcss@^4.3.5`, `tw-animate-css@^1.5.0`, `typescript@^5.9.3` (pinned `<6.1.0` for `eslint-config-next` peer compatibility), `eslint@^9.39.5` (pinned `^9` for ESLint plugin peer compatibility), `eslint-config-next@^16.5.3`, `@types/node@^26.6.12`, `@types/react@^19.3.4`, `@types/react-dom@^19.3.0`.
- Package manager: `pnpm@12.14.0` (locked via `pnpm-lock.yaml`).

### Installed baseline (T0.2)
- `apps/api` (runtime, `requirements.txt`): `fastapi==0.168.4`, `uvicorn[standard]==0.58.0`, `pydantic==2.14.4`, `pydantic-settings==2.16.4`, `httpx==0.29.0` (Python 3.14.6 venv).
- `apps/api` (dev, `requirements-dev.txt`): `pytest==9.2.0`.
- `apps/api` (runtime, Stage 1 auth): `pyjwt[crypto]==2.15.1` (ES256/RS256 JWKS + HS256 Supabase JWT verification).

### Installed baseline (T0.3)
- No new npm or pip dependencies added (config validation uses Python stdlib `tomllib`).
- Database config: `supabase/config.toml` targeting PostgreSQL major version `15` (Supabase CLI not yet installed locally; Docker Desktop installed but daemon stopped).

### Installed baseline (T0.4)
- No new npm or pip dependencies added.
- Fonts configured via built-in `next/font/google` in `apps/web/app/layout.tsx`: `Sora` (600, 700), `Inter` (400, 500, 600), `Space_Grotesk` (500, 600, 700) with `display: "swap"` and CSS variables `--font-sora`, `--font-inter`, `--font-space-grotesk`.

### Installed baseline (T0.5)
- `apps/web` (runtime, Radix UI primitives for accessible shadcn/ui base components): `@radix-ui/react-accordion@^1.3.6`, `@radix-ui/react-dialog@^1.3.6`, `@radix-ui/react-slot@^1.5.4`, `@radix-ui/react-switch@^1.4.6`, `@radix-ui/react-tabs@^1.2.6`, `@radix-ui/react-toast@^1.3.6` (tree-shakeable primitives; locked in `pnpm-lock.yaml`).
- `apps/web` (dev, accessibility testing): `axe-core@^4.14.1`, `jsdom@^31.3.0`, `@playwright/test@^1.66.1`, `@axe-core/playwright@^4.14.1` (0 client bundle impact; Playwright uses system Chrome locally via `scripts/check-a11y.mjs`).

### Installed baseline (Prompt 1 — env & config)
- `apps/web` (runtime): `zod@^4.6.7` (public env schema validation in `lib/env.ts`; reused for forms in later phases).
- `apps/web` (dev): `vitest@^5.1.2` (unit tests for `lib/env.ts` and upcoming Phase 1 logic; 0 client bundle impact).

### Installed baseline (Prompt 2A — Landing v1)
- `apps/web` (runtime): `motion@^15.0.3` (imported from `motion/react` only; single animation library per `AGENTS.md` §7; reusable wrappers in `components/motion/` with `prefers-reduced-motion` fallbacks).

### Installed baseline (Stage 2 — Web Auth)
- `apps/web` (runtime): `@supabase/supabase-js`, `@supabase/ssr` (browser/server/middleware clients under `lib/supabase/`).

### Installed baseline (PROMPT 9 — Blueprint PDF)
- `apps/api` (runtime, `requirements.txt`): `reportlab==5.2.0` (pure-Python PDF generation; bundled `NotoSans-Regular.ttf` & `NotoSans-Bold.ttf` SIL OFL in `apps/api/assets/fonts/` for crisp `₹` U+20B9 rendering across Windows and Linux CI).
- `apps/api` (dev, `requirements-dev.txt`): `pypdf==7.4.2` (test-only PDF text extraction verifying saved values & `₹` symbol match).

### Installed baseline (Phase 3 — Multi-Business Finance Charts)
- `apps/web` (runtime): `recharts@^3.11.3` (already specified in stack table; powers Revenue vs Expenses, Cost Breakdown, Break-even Curve, 6-Month Run-Rate Projection, and Scenario Comparison charts).

## Rejected (for MVP)
Streamlit (UI/perf limits) · microservices/queues/K8s (complexity) · GSAP + Framer together (bloat) ·
Redux (overkill) · custom auth (risk) · live marketplace/payments (out of scope).
