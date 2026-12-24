# DESIGN.md — UX/UI Direction (Pure White Editorial SaaS)

> **Concept:** *"FLUXORA — Intelligent Decisions. Beautifully Presented."*
> Pure white editorial canvas (`#FFFFFF`), Obsidian anchors (`#08090B`), crisp Ice Silver borders (`#DDE3E8`), Powder Blue accents (`#A8C9C8`), sparse Neon Lime interaction highlights (`#CDF22B`), and **Bricolage Grotesque + Inter + Space Grotesk** typography.

## 1. Visual & Interaction Reference
- **WANDERLY** (https://github.com/meoxx009/WANDERLY.git) — interaction, typography, custom spring cursor, floating pill navbar, subtle parallax, and editorial pacing. See `docs/references/wanderly-ui-transformation.md`.
- Implemented strictly in **Next.js 16 + React 19 + `motion/react`** (no GSAP, no Lenis, no travel content/imagery).

## 2. Landing Page Sections (All Pure White Canvas)
1. **Floating Pill Navbar** — translucent white pill, subtle backdrop blur, active-section underline (`IntersectionObserver`), staggered mobile drawer.
2. **Editorial Hero** — word-by-word `WordReveal` heading (*"Simulate before you invest."*), real engine preview card with subtle mouse parallax, orbit rings, and interactive scenario chips (`Baseline`, `Price +10%`, `Ads +25%`, `Cost −10%`).
3. **Workflow Marquee** — seamless infinite horizontal strip (`DISCOVER → VALIDATE → CALCULATE → SIMULATE → PLAN → DECIDE`), pause-on-hover, static under reduced motion.
4. **Problem Tree-Flow SVG** — animated `DrawPath` connectors branching into 5 blind spots (*Market research*, *Financial planning*, *Risk analysis*, *Supplier research*, *Legal preparation*).
5. **How It Works (Sticky Stepper)** — 6-step scroll-synced stepper with cross-fading Obsidian preview card.
6. **Features Bento Grid** — varied-proportion cards for all 6 modules with mini visual previews, contextual cursor labels, and links to `/demo/*`.
7. **Interactive Simulator Preview** — live sliders (price, unit cost, ad budget, demand drop) wired directly to `finance.ts` + `simulator.ts` (zero duplicated formulas).
8. **Trust & Data Integrity** — 4 verifiable engineering guarantee cards + provenance badges (`live`, `cached`, `sample`, `assumption`).
9. **Pricing Status** — animated sliding `layoutId` audience toggle (`Founders` / `Incubators & E-Cells`), strictly honest (`₹0` prototype now, commercial pricing `TBD`).
10. **FAQ Accordion** — smooth height animation, chevron rotation, keyboard access.
11. **Final CTA** — Obsidian focal card on white background with subtle orbit rings.
12. **Multi-Column Footer** — links, Team Byte Brains, honest disclaimers.

## 3. Application Shell & Six Modules
- **Desktop:** Pure-white **collapsible left sidebar** (`256px` ↔ `76px`), white sticky topbar with breadcrumb hierarchy, compact horizontal **6-module workspace stepper** with Neon Lime active indicator.
- **Mobile (`360px`+):** Slide-out drawer (focus-trapped Radix Dialog, Esc to close) + fixed touch-friendly **bottom tab bar** (`Overview`, `Finance`, `Simulator`, `Legal`, `Suppliers`).
- **Six modules** (`Radar`, `Finance`, `Simulator`, `Legal`, `Suppliers`, `Blueprint`) share pure-white surfaces, `#DDE3E8` borders, Space Grotesk tabular KPIs, `.fluxora-slider` controls, and existing working APIs/Supabase RLS/Web Worker math untouched.

## 4. Responsiveness & Accessibility
- Tested across `360px`, `390px`, `768px`, `1024px`, `1280px`, `1440px` with zero horizontal overflow.
- Custom cursor disabled automatically on touch devices and under `prefers-reduced-motion`.
- Keyboard focus-visible outlines, ARIA landmarks, and `contrast-guard.test.ts` + Playwright `@axe-core/playwright` audits enforced.
