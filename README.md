# FLUXORA
**Simulate before you invest.**
A decision brain for first-time D2C founders in India: find the right opportunity, test profit and cost
scenarios, and understand legal steps before spending money.

> Prototype by **Team Byte Brains** — Abhinav Shukla (Lead), Kartik Tiwari, Ankit Kumar Gupta, Sujay Pratap Singh.
> Estimates are not guaranteed results. Legal information is guidance, not legal advice.

## What's inside (MVP)
Opportunity Radar (Lite) · Finance Planner · Decision Simulator · Legal & Compliance Checklist ·
Supplier Shortlist · Business Blueprint (PDF) · Landing site · Auth · Guest demo.

## Tech
Next.js · TypeScript · Tailwind · shadcn/ui · Motion · Recharts · FastAPI · Supabase. See `TECH_STACK.md`.

## Quick start
```bash
git clone <repo> && cd fluxora
cp apps/web/.env.example apps/web/.env.local   # fill web values
cp apps/api/.env.example apps/api/.env         # fill api values
# Web + API together (after installing deps & filling env files)
pnpm dev:all
# Or run separately:
# Web
pnpm install && pnpm dev
# API (new terminal)
cd apps/api && python -m venv .venv && source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt && uvicorn main:app --reload
```
Web: http://localhost:3000 · API docs: http://localhost:8000/docs · Demo: http://localhost:3000/demo · Dev status: http://localhost:3000/dev/status

## Local setup (env files)
In Windows PowerShell (do **not** create env files in Notepad, as it can save them as `.env.local.txt`):
```powershell
Copy-Item apps\web\.env.example apps\web\.env.local
Copy-Item apps\api\.env.example apps\api\.env
```
Where to get the values:
- **Supabase (`SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` / `SUPABASE_JWKS_URL`):** Supabase dashboard → **Project Settings → API**.
- **Gemini (`GEMINI_API_KEY`, `GEMINI_MODEL`):** [aistudio.google.com](https://aistudio.google.com).
- **Security warning:** `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, and `GEMINI_API_KEY` must **never** go in `apps/web/.env.local` or any `NEXT_PUBLIC_*` variable.

Validate your setup without printing any secret values:
```powershell
pnpm env:check
```

## Scripts
`pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:env` · `pnpm env:check` · `pnpm format:check` · `pnpm --filter @fluxora/web test:a11y` · `pytest` (in `apps/api`)

## Project docs
PRD · ARCHITECTURE · RULES · DESIGN · DESIGN_SYSTEM · TECH_STACK · DATABASE_SCHEMA · TESTING · TASKS · MEMORY · AGENTS

## Data honesty
Data in the UI is tagged `live`, `cached`, `sample` or `assumption`. The demo uses sample data.

## Before a demo
Ping `/health` to wake the API · verify demo account · confirm caches loaded · run Playwright smoke test.

## License / Status
Hackathon prototype. Not production-ready.
