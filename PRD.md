# PRD.md — FLUXORA Product Requirements

## 1. Vision
FLUXORA is a decision brain for first-time D2C founders in India: pick the right
opportunity, test profit and cost scenarios, and understand legal steps BEFORE spending money.
Tagline: **"Simulate before you invest."**

> **Multi-business expansion (`feat/multi-business-foundation`, Phase 1):** Extends taxonomy foundation to 15 validated business categories, 5 Madhya Pradesh cities (`Bhopal`, `Rewa`, `Sagar`, `Jabalpur`, `Indore` with separate `district`), and 3 lifecycle stages (`IDEA`, `PLANNING`, `ONGOING`) without breaking existing D2C flows. See `packages/types/business-foundation.json` and `docs/MULTI_BUSINESS_AUDIT.md`.

## 2. Problem
First-time founders invest without (a) knowing which niche is promising, (b) testing profit
under changing price/ad/cost, (c) knowing which registrations/licenses apply, and
(d) having a trustworthy supplier starting point. Tools that exist mostly help *build* or
*write a plan*; few help *decide and test first*.

## 3. Target users
| Persona | Description | Need |
|---|---|---|
| P1 First-time D2C founder | 20–35, budget ₹50K–₹5L, fashion/beauty/perfume/food/home | Choose niche, know costs/profit, know legal steps |
| P2 Incubator / E-cell manager | Guides many founders | Fast idea screening tool |
| P3 Student founder | Hackathon/college | Learn by simulating |
Judges/evaluators are a secondary audience: demo must work without login.

## 4. Goals / Non-goals
**Goals (MVP)**
- G1 Working end-to-end flow: Idea → Radar → Finance → Simulator → Legal → Suppliers → Blueprint PDF.
- G2 Simulator responds instantly (< 100 ms after slider change).
- G3 Honest outputs: every number labelled live / cached / sample / assumption.
- G4 Professional landing page + auth + guest demo.

**Non-goals (Phase 2, do NOT build now)**
Brand Studio, website/store builder, inventory/orders, ad execution, autonomous agents,
live supplier marketplace/payments, real Digital Twin with live business data,
multi-language UI, full dark mode, mobile native app.

## 5. User journey
1. Visitor lands → reads value → clicks **Try Demo** or **Get Started**.
2. (Signup) → onboarding: business type, city, budget → creates first Idea.
3. **Radar** → top 3 opportunities with score, confidence, evidence, risks, validation steps.
4. User selects one → **Finance** (inputs prefilled) → **Simulator** (what-if) →
   **Legal** checklist → **Suppliers** shortlist → **Blueprint** (preview + PDF export).

## 6. Functional requirements
IDs are used in TASKS.md and tests. "AC" = acceptance criteria.

### FR-LAND Landing & marketing
- FR-LAND-1 Sections in order: Navbar, Hero, Problem, How it works, Features, Live Simulator Preview,
  Who it's for, Comparison, Security & Trust, Pricing, FAQ, Final CTA + waitlist, Footer.
- FR-LAND-2 Pages: /pricing /security /faq /about /contact /privacy /terms /disclaimer.
- FR-LAND-3 No fake testimonials, user counts, or logos. Unverified competitor cells show "—" until verified.
- AC: Lighthouse (mobile) Performance ≥ 85, Accessibility ≥ 95, SEO ≥ 95.

### FR-AUTH Authentication
- Email+password and Google sign-in; email verification; forgot/reset password.
- Signup requires consent checkbox (Privacy + Terms); consent stored with policy version.
- Route protection for /app/*; guest /demo requires no login.
- AC: unauthenticated request to /app/* redirects to /login; user A cannot read user B's rows (RLS test).

### FR-ONB Onboarding
- 3 questions (business type, city, budget) → creates Idea → redirects to Radar.

### FR-RADAR Opportunity Radar (Lite)
- Input: business type, city, budget.
- Candidates come from curated taxonomy (`niches.json`), not free LLM invention.
- Each candidate gets an Opportunity Score 0–100 and Confidence (Low/Med/High).
- Each signal tagged `live | cached | sample`.
- Output per opportunity: score, confidence, signal breakdown, evidence, risks, 3 validation steps.
- Show top 3. Progressive loading UI (steps) because APIs are slow.
- Fallback to cached/sample data when an API fails, with visible "Sample data" badge.
- Always show: "Google Trends shows relative interest, not exact demand."
- AC: with all external APIs disabled, the perfume demo still renders with sample badges.

**Scoring (default weights, editable in config)**
| Signal | Weight | Source (MVP) |
|---|---|---|
| Search interest (level + trend slope) | 25 | Google Trends via pytrends (unofficial; fallback cache) |
| Competition gap (inverse local density) | 25 | OpenStreetMap / Overpass |
| Budget fit (min viable budget vs user budget) | 20 | Taxonomy data |
| Supplier availability | 15 | Curated suppliers.json |
| Price headroom | 10 | Sample data |
| Social buzz | 5 | Sample data |
Score = Σ(weight × signal/100).
Confidence: High = ≥4 live/cached signals that agree; Medium = 2–3; Low = ≤1 or disagreement.

### FR-FIN Finance Planner (client-side)
Inputs: selling price P, unit variable cost C (COGS + packaging + shipping), payment fee %, return rate r,
monthly fixed costs F, monthly ad spend A, initial investment I, expected monthly orders *(removed: Superseded by Decision 27 — `orders0` is derived from `(A / CPC + organicVisits) × conversionRate`)*.
Outputs: contribution margin/unit, margin %, break-even units, break-even month,
monthly profit, payback period, total startup budget breakdown.
```
CM = P − C − (P × fee%)
BreakEvenUnits = (F + A) / CM        (if CM ≤ 0 → show "not viable at this price")  [Superseded by formulas-spec.md Decision 13]
MonthlyProfit  = Orders × (1−r) × CM − Orders × r × returnLoss − F − A
Payback (months) = I / MonthlyProfit (if profit ≤ 0 → "not reached")  [Superseded by formulas-spec.md Decision 3 & Decision 22]
```
- AC: results match the reference Excel (docs/formulas-reference.xlsx) within ±0.5%.

### FR-SIM Decision Simulator (client-side, hero)
Scenarios: price change, ad budget change, cost change, demand drop, (new product = Phase 2).
Model:
```
traffic   = A / CPC + organic
orders0   = traffic × conversionRate
demandAdj = (P / P0) ^ (−elasticity)
orders    = orders0 × demandAdj  [Superseded by formulas-spec.md Decision 15]
netUnits  = orders × (1 − returnRate)
profit    = netUnits × (P − fee) − orders × C − returned × returnLoss − A − F  [Superseded by formulas-spec.md Decision 1]
```
- Monte Carlo: N = 5,000 runs, triangular distributions (min, mode, max) for
  conversionRate, CPC, returnRate, elasticity. Seeded PRNG (reproducible).  *(mode values for `CPC`, `conversionRate`, `returnRate` come from Finance; Simulator stores only `min`/`max`: Superseded by Decision 27)*
- Output: P10 "Worst*", P50 "Likely", P90 "Best*", probability of profit > 0, break-even units.  *(break-even definition clarified: Superseded by formulas-spec.md Decision 18)*
  *Footnote always: "Worst/Best = 10th/90th percentile, not absolute extremes."
- All assumptions visible and editable; defaults labelled "Assumption".
- Sensitivity (tornado) chart: which input moves profit most.
- Scenario compare (Base vs up to 3 scenarios), saved per idea.
- Runs in a Web Worker. AC: slider change → updated chart < 100 ms on a mid-range laptop.  *(debounce timing: Superseded by formulas-spec.md Decision 26 — 150 ms slider debounce; worker computation itself targets < 100 ms)*
- The term "Monte Carlo" appears only in "How this works" details, not as a headline.

### FR-LEGAL Legal & Compliance Checklist
- Rule-based lookup: (business category × state) → ordered steps.
- Each step: title, plain-language explanation, authority, official link, `last_verified`, applies-if.
- User can tick steps (progress saved).
- Disclaimer on every view: "Guidance, not legal advice. Confirm with a CA/lawyer."
- MVP coverage: 3 categories (perfume/cosmetics, apparel, packaged food) × 3 states (including Rajasthan, Delhi, Maharashtra; adjust to team location).
- AI may only summarise rules; never generates rules.

### FR-SUP Supplier Shortlist
- Curated list of 15–20 real suppliers researched by the team, each with source link.
- Filter by category, city/state, MOQ range.
- Label: "Curated from public sources. Not a quality guarantee."
- "Contact" opens external link; no in-app payments.

### FR-BP Business Blueprint
- Aggregates: idea summary, selected Radar opportunity, Finance, Simulator (base + saved scenarios),
  Legal checklist progress, Supplier shortlist, assumptions, sources, disclaimers.
- On-screen preview + **Export PDF** behind a confirmation dialog (human approval pattern).
- PDF built server-side from SAVED results (never recomputes simulation).

### FR-AI Explain layer
- Gemini produces plain-language explanation of results only. It never produces numbers,
  legal rules, or supplier facts. Responses cached by input hash. Rate limited.

### FR-DEMO Guest Demo
- /demo loads the perfume example (Jaipur, ₹2L) from `demo_cache.json`; data kept in localStorage.
- Works fully offline from APIs. Banner: "Demo mode — sample data."

### FR-FB Feedback & waitlist
- Waitlist email capture; in-app feedback widget (rating + comment) for pilot evidence.

## 7. Non-functional requirements
| Area | Requirement |
|---|---|
| Performance | LCP < 2.5s (mobile 4G), CLS < 0.1, INP < 200ms; simulator < 100ms |
| Responsiveness | Mobile-first; breakpoints 360 / 768 / 1024 / 1440 |
| Accessibility | WCAG 2.1 AA target; keyboard operable; reduced-motion respected |
| Security | HTTPS, RLS on all user tables, secrets server-side, rate limiting, input validation |
| Privacy | Minimal data, consent record, account + data deletion, no data selling |
| Reliability | Every external dependency has a fallback; demo never blocks on network |
| Honesty | No guaranteed results; all non-live data labelled |

## 8. Pricing (proposed, NOT market-tested; show this wording on the site)
Free (1 idea report) · Pay-per-report ₹199–499 · Institution license (custom) · Supplier lead fee (partner side).
No payment processing in MVP: pricing page is informational + waitlist.

## 9. Success metrics (hackathon)
- Demo flow completes in < 4 minutes with zero errors in 3 consecutive rehearsals.
- ≥ 30 survey responses, ≥ 3 pilot founders with feedback, ≥ 100 waitlist signups (stretch).
- Back-test or sample-comparison for the simulator on 1 real small brand (stretch).

## 10. Risks
Scope creep · demo failure · API flakiness · inaccurate legal data · animation overload ·
perceived "AI wrapper". Mitigations are in ARCHITECTURE.md, RULES.md and TESTING.md.

## 11. Open questions
Event name/theme/judges · exact legal categories & states · who owns survey/pilot · domain name · logo.
