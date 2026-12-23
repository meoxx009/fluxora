# DESIGN.md — UX/UI direction (screens, flows, motion)

Tokens and components live in DESIGN_SYSTEM.md. This file defines WHAT each screen is.

## 1. Design concept
"Calm intelligence." Warm, paper-like neutrals (Soft Ivory `#FAF8F3` / Warm Ivory `#F2ECDF`, token names `linen`/`cotton` kept for compatibility per D21; re-toned from yellow Linen/Cotton due to yellow cast) + cool Ice Silver + Powder Blue accents,
with Black Hole used for authority: primary buttons, dark sections, key numbers.
The brand motif is an **orbit ring / black-hole accretion disc** (thin concentric rings, slow rotation)
and a **tree-flow diagram** (nodes + elbow connectors) used for problem, workflow and results.
Feel: premium fintech/SaaS, editorial, lots of whitespace, rounded cards, soft shadows.
Not: neon, glassmorphism overload, stock-photo clutter, fake social proof.

## 2. Reference patterns (verify on Mobbin; save notes to docs/references/<screen>.md)
**Primary project references (confirmed in T0.4):**
- **Telli** — landing-page layout reference (section pacing, visual hierarchy, editorial whitespace).
- **WANDERLY** — interaction and animation reference (calm, purposeful motion timing and transitions; all implemented strictly with `motion/react` + `prefers-reduced-motion` fallbacks).
- Specific reference notes will be captured in `docs/references/` before building the Phase 5 landing page.

| Screen | Pattern to look for | Borrow (idea, not pixels) |
|---|---|---|
| Landing hero | Bold headline + interactive product preview | Product visible above the fold |
| Navbar | Sticky, transparent→blurred on scroll | Subtle border on scroll |
| How it works | Stepper that changes preview while scrolling | Sticky step list + changing mockup |
| Features | Bento grid | Varied card sizes, hover lift |
| Pricing | Audience toggle, clear tiers | Highlight the recommended tier |
| FAQ | Accordion, two-column | Smooth height animation |
| Auth | Split screen: form + brand panel | Social button first, minimal fields |
| Onboarding | 3-step wizard with progress | One question per step |
| App shell | Sidebar + topbar + stepper | Collapsible sidebar, breadcrumb |
| Dashboard | KPI cards + next-step card | A single clear "Continue" action |
| Settings/Delete | Danger zone pattern | Type-to-confirm |
| Empty/loading states | Illustrated empty states, skeletons | Always offer the next action |
Mobbin search terms: "pricing", "FAQ", "onboarding", "sign up", "dashboard", "stepper",
"empty state", "settings", "data table", "chart tooltip". Well-known products to look up there
for patterns: Linear, Stripe, Vercel, Notion, Mercury, Ramp, Cal.com.

## 3. Sitemap
```
/                  Landing
/pricing /security /faq /about /contact
/privacy /terms /disclaimer
/login /signup /forgot-password /reset-password
/demo              Guest demo (perfume example)
/app/dashboard
/app/ideas/new     Onboarding wizard
/app/ideas/[id]/radar | finance | simulator | legal | suppliers | blueprint
/app/settings
```

## 4. Landing page (section-by-section)
Container max-width 1200px; section padding 96px desktop / 64px mobile; alternate backgrounds
Soft Ivory (`bg-linen`) → Warm Ivory (`bg-cotton`) → Soft Ivory (`bg-linen`); Security section on Black Hole. (Note: PPT palette doc must follow D21 ivory re-tone.)

| # | Section | Layout | Content | Animation |
|---|---|---|---|---|
| 1 | Navbar | Logo · Features · How it works · Pricing · Security · FAQ · Login · **Get started** | sticky | transparent → blurred Linen + 1px Ice Silver border after 24px scroll; underline slide on hover; mobile drawer with staggered links |
| 2 | Hero | 2 columns: left copy, right interactive Simulator card | H1 "Simulate before you invest." Sub: "FLUXORA helps first-time D2C founders pick the right opportunity and test profit, cost and legal steps before spending money." CTAs: **Get started free**, **Try live demo** | H1 word-by-word mask reveal (stagger 60ms); background soft blobs (Powder Blue/Cotton) drifting; orbit rings rotating 60s linear behind the card; card float + mouse-tilt (desktop only); toggle chips ("Price +10%") pulse once |
| 3 | Problem | Tree-flow diagram: root "Founder invests without testing" → 5 branches (Knowledge, Research, Finance, Suppliers, Legal) → result node | direct statements, no stories | SVG connectors draw via pathLength on scroll-into-view; nodes pop in sequentially |
| 4 | How it works | Sticky left stepper (6 steps) + right changing mockup | Idea → Radar → Finance → Simulator → Legal → Blueprint | active step highlights via IntersectionObserver; mockup cross-fades |
| 5 | Features | Bento grid, 6 cards + Phase 2 strip | each card: icon, title, 1 line, tag Prototype/Sample data | stagger fade-up; hover lift + cursor spotlight; Phase 2 chips greyed with toggle OFF |
| 6 | Live Simulator Preview | Large real component, 3 sliders + range bar + profit chart | Worst/Likely/Best, break-even, "Sample data" badge | numbers count-up; range bar spring animation; chart morphs |
| 7 | Who it's for | 3 cards (Founders, Incubators/E-cells, Colleges) | outcome-focused lines | fade-up |
| 8 | Comparison | Table: Capability × (Others) × FLUXORA | only verified cells; others "—" | rows reveal; FLUXORA column highlight sweeps in |
| 9 | Security & Trust | Black Hole section, 6 trust tiles | HTTPS, RLS-protected data, keys server-side, delete anytime, human approval, "estimates not guarantees" | icon checkmarks draw in; tiles stagger |
| 10 | Pricing | Audience toggle (Founder / Institution) + 3 cards | Free · Pay-per-report ₹199–499 · Institution; label "Proposed pricing, not market-tested" | toggle indicator slides (layout animation); card hover lift |
| 11 | FAQ | 2-col accordion (10 Qs from PRD) | see content/faq.ts | smooth height + chevron rotate |
| 12 | Final CTA | Dark rounded panel with orbit rings | headline, waitlist email, button | input focus glow; success state with animated check |
| 13 | Footer | 4 columns + team + disclaimer | "Prototype by Team Byte Brains", legal links | none |

Animation budget (landing): ≤ 1 continuous animation per viewport (orbit rings); all else triggered once
on enter. JS for landing target ≤ ~200KB gzipped. Heavy components lazy-loaded.

## 5. Auth screens
Split layout 50/50 (stacked on mobile). Left: card with Google button, divider, email/password,
consent checkbox (signup). Right: Black Hole panel with orbit rings and a one-line value prop.
Inline validation, password show/hide, clear error copy, loading button state.
Verification-sent and reset-success states have their own screens.

## 6. Onboarding wizard (/app/ideas/new)
3 steps with progress bar: (1) What do you want to sell? (category cards with icons + free text),
(2) Which city? (searchable select), (3) Budget? (slider with ₹ presets 50K / 1L / 2L / 5L).
Step transitions slide horizontally. Final button: "Find opportunities".

## 7. App shell
- Desktop: left sidebar 240px (collapsible to 72px) with Dashboard, Ideas, Settings; topbar with
  idea switcher, "Demo/Sample" status chip, avatar menu.
- Idea workspace shows a **horizontal stepper**: Radar → Finance → Simulator → Legal → Suppliers → Blueprint,
  with completed/current/locked states.
- Mobile: topbar + bottom tab bar (Radar, Finance, Simulator, Legal, More).

## 8. Screen specs
**Dashboard:** greeting, "Continue where you left off" card (largest), idea list as cards with step progress,
empty state with "Create your first idea".

**Radar:** inputs summary chip row (editable) → progressive loader (4 labelled steps with check animations,
skeleton cards) → results: 3 opportunity cards, each with circular score gauge, Confidence pill,
signal bars (each tagged live/cached/sample), Evidence, Risks, "Validate first: 3 steps". Select → "Use this".
Persistent note: "Google Trends = relative interest, not exact demand."

**Finance:** left form (grouped: Pricing, Costs, Volume, Fixed), right sticky results panel updating live:
margin, break-even, monthly profit, payback. Warning banner if CM ≤ 0.

**Simulator (hero screen):** 3 areas — (1) left: scenario controls (sliders + toggles for Price, Ad budget, Cost,
Demand drop) and collapsible "Assumptions" (editable distributions, each marked Assumption); (2) center: big
range visualization (Worst · Likely · Best markers on a horizontal bar) + profit distribution histogram;
(3) right/bottom: KPI cards (probability of profit, break-even units) + tornado sensitivity chart + scenario
comparison table with "Save scenario". "How this works" drawer explains method in plain words.
Footnote: Worst/Best = 10th/90th percentile.

**Legal:** vertical timeline of steps; each step card: title, why it matters, authority, official-link button,
`last verified` date, checkbox. Progress ring top. Sticky disclaimer.

**Suppliers:** filter bar + card grid (name, location, MOQ, category, source link). Badge "Curated list".

**Blueprint:** document-style preview (A4 ratio, Linen paper look) with section nav; **Export PDF** button
opens confirmation dialog ("Generate your Blueprint? This uses your saved results.").

**Settings:** profile, consent history, "Danger zone: Delete my account and data" with type-to-confirm.

## 9. States
Every screen defines: loading (skeleton, not spinners alone), empty (illustration + next action),
error (plain message + retry), offline/fallback ("Showing sample data").

## 10. Motion principles
Purposeful, fast, soft. Enter: fade+rise 16px. Ease `cubic-bezier(0.22,1,0.36,1)`. Durations 150/250/400ms.
Charts animate on first render only. Reduced motion → instant opacity change, no parallax/rotation.

## 11. Copy tone
Plain English, direct, calm confidence. Short sentences. No hype words ("revolutionary"), no emojis in UI,
numbers always with units (₹, %, months).

## 12. Imagery
Mostly vector/line illustrations and product mockups. At most 1–2 small photos per page (soft, slightly
desaturated, rounded 16px). No stock "handshake" images.
