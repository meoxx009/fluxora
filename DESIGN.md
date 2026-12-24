# DESIGN.md — UX/UI Direction (FLUXORA V2 Editorial SaaS)

> **Concept:** *"FLUXORA — Intelligent Decisions. Beautifully Presented."*
> Pure white editorial canvas (`#FFFFFF`), Obsidian anchors (`#08090B`), crisp Ice Silver borders (`#DDE3E8`), Powder Blue accents (`#A8C9C8`), sparse Neon Lime highlights (`#CDF22B`), and **Bricolage Grotesque + Inter + Space Grotesk** typography.

## 1. Reference & Scope
- Visual/motion patterns adapted from **WANDERLY** (`https://github.com/meoxx009/WANDERLY.git`) using **Next.js 16 + React 19 + `motion/react`** only (zero GSAP, zero Lenis, zero travel imagery/copy).
- See `docs/references/wanderly-ui-transformation.md`.

## 2. Simplified Landing Page Sequence (10 Focused Sections)
1. **Floating Pill Navbar** — Left: FLUXORA mark; Center: `How it works`, `Why FLUXORA`, `FAQ`; Right: `Sign in` (`/login`). Responsive mobile/tablet drawer below `lg:` (`1024px`).
2. **Compact Editorial Hero** — Left: Bricolage heading (*"Simulate before you invest."*), short subhead, single action (`See how it works`), factual trust bullets. Right: compact `Sample scenario` / `Profit outlook` card (`P10`/`P50`/`P90`, `Break-even`, `Sample data` badge) over 3 slow concentric orbital rings (`28s`/`34s`), gentle float, and desktop mouse parallax (paused off-screen or under reduced motion).
3. **Single-Row Workflow Marquee** — Slim full-width strip (`DISCOVER · VALIDATE · CALCULATE · SIMULATE · PLAN · DECIDE`), calm `60s` cycle, pause on hover/focus, `aria-hidden` duplicates, static under reduced motion.
4. **Animated Five-Branch Blind-Spots Tree** — Dark pill (`LAUNCHING WITHOUT VALIDATION`) branching to 5 compact cards (*Market Research*, *Financial Planning*, *Risk Analysis*, *Supplier Research*, *Legal Preparation*) with **one prominent Neon Lime travelling dot** (~`10.5s` loop) highlighting each node/card on arrival. Pauses off-screen via `IntersectionObserver`; responsive vertical layout on mobile.
5. **Three-Stage How It Works** — Broader editorial stages (*01 Discover and Validate*, *02 Calculate and Simulate*, *03 Plan and Decide*).
6. **Compact Trust & Data Integrity Grid** — 4 subtle pastel cards (`#EAF3F2`, `#F1F3E7`, `#EEF3F7`, `#F4EEF0`) on pure white + provenance badges.
7. **Editorial Decision Philosophy** — *"From Guesswork to a Clear Decision"* (`01 VALIDATE`, `02 CALCULATE`, `03 DECIDE`) horizontal flow.
8. **FAQ Accordion** — Accessible smooth height animation.
9. **Final CTA** — Obsidian focal card on white canvas (`Sign in` / `Create account`).
10. **Clean Footer** — Minimal neutral links, `© FLUXORA. All rights reserved.`, and honesty disclaimer (no public demo CTAs or prototype attribution).

*(Removed from public landing: Pricing section, Six MVP Modules Bento showcase, large interactive Simulator Preview, duplicate demo CTAs. All six real modules remain fully intact under `/demo/*` and `/app/ideas/[id]/*`.)*

## 3. Authentication & Guest Demo Access
- Both `/login` and `/signup` include a subtle bottom link: *"Want to explore first? Try the demo."* → `/demo`.
- `/signup` requires an unchecked-by-default **18+ age confirmation checkbox** (*"I confirm that I am 18 years of age or older."*), validated in zod and stored as `age_confirmed_18_plus: true` in Supabase Auth metadata (no DOB collected, no schema changes).

## 4. Application Shell & Modules
- Pure-white collapsible desktop sidebar (`256px` ↔ `76px`), breadcrumb topbar, horizontal 6-module stepper, mobile drawer + bottom tab bar, styled `.fluxora-slider` controls.
