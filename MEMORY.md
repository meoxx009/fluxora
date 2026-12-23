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
| D9 | Web palette: Linen, Cotton, Powder Blue #A8C9C8, Ice Silver, Taupe, Black Hole | Final brand palette |
| D10 | Fonts: Sora (display), Inter (body), Space Grotesk (numbers/labels) | Modern techy, readable |
| D11 | Worst/Best shown as P10/P90, never as absolute extremes | Statistical honesty |
| D12 | No fake social proof on landing | Credibility with experts |
| D13 | Standardize API endpoints under `/api/v1/*`; keep `GET /health` unversioned | Resolves ARCHITECTURE.md §4/§5 mismatch; simple uptime pings |
| D14 | Pin `eslint@^9.39.5` and `typescript@^5.9.3` (instead of ESLint 10 / TS 7) | Satisfies `eslint-config-next@16.5.3` and plugin peer ranges with zero peer warnings |
| D15 | Add FK `legal_progress.rule_id -> legal_rules(id) on delete cascade` and parent-`ideas` ownership check in RLS for all 5 idea-child tables | Stronger referential integrity and prevents cross-tenant attachment of child rows to another user's `idea_id` |
| D16 | Use **Telli** as landing-page layout reference and **WANDERLY** as interaction/animation reference; bind shadcn/ui CSS vars directly to FLUXORA tokens in `globals.css` | Keeps all UI consistent with the approved 6-color palette and guides Phase 5 landing design |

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
Current phase: 0 (T0.1, T0.2, T0.4, T0.5, T0.6 done & pushed; T0.3 local SQL/RLS ready, awaiting Supabase project/CLI) · Last updated: 2026-12-24 · Blockers: T0.3 live DB validation pending user Supabase env values
