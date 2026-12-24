# WANDERLY UI Transformation Reference Note

> **Status:** Implemented across FLUXORA web (`apps/web`) — pure-white editorial SaaS + fintech system.
> **References:**
> - WANDERLY repo: `https://github.com/meoxx009/WANDERLY.git`
> - WANDERLY live: `https://meoxx009.github.io/WANDERLY/`

## What Was Borrowed (Concept & Motion Patterns Only)
Re-implemented natively in **Next.js 16 + React 19 + TypeScript strict + `motion/react`** (zero travel content, zero copied images/source files, zero GSAP/Lenis):

1. **Typography system:** **Bricolage Grotesque** (display & headings, tight line-height `0.98–1.12`, negative tracking `-0.02em` to `-0.03em`), **Inter** (readable UI/body), and **Space Grotesk** (tabular numbers, KPIs, uppercase tracked labels).
2. **Fine-pointer custom spring cursor (`components/motion/custom-cursor.tsx`):** 8px Obsidian inner dot + 34px spring trailing ring; morphs into an Obsidian pill with contextual Neon Lime (`#CDF22B`) label (`EXPLORE`, `VIEW`, `OPEN`, `SIMULATE`, `HOME`) on `[data-cursor-label]` targets. Strictly disabled on touch/coarse pointers and under `prefers-reduced-motion`, hides smoothly over native form inputs.
3. **Editorial floating pill navbar (`components/marketing/navbar.tsx`):** White translucent pill with subtle backdrop blur, thin Ice Silver (`#DDE3E8`) border, scroll elevation shift, active section underline via `IntersectionObserver`, and staggered mobile drawer.
4. **Motion language (`motion/react` only):** Word-by-word heading reveal (`WordReveal`), subtle mouse parallax on the Hero interactive dashboard preview, scroll-triggered SVG tree-flow connectors (`DrawPath`), sticky 6-step cross-fading stepper (`AnimatePresence`), sliding segmented toggle (`layoutId`), infinite seamless horizontal marquee (`DISCOVER → VALIDATE → CALCULATE → SIMULATE → PLAN → DECIDE`), and strict global `prefers-reduced-motion` safety.
5. **Palette anchors:** Obsidian (`#08090B`), Neon Lime (`#CDF22B` — sparingly for active dots/highlights with dark ink only), Powder Blue (`#A8C9C8`), Sage (`#C9CDA8`), Sky (`#8FB8C9`), and Sand (`#E8DCC4`) re-anchored on a **Pure White (`#FFFFFF`)** editorial fintech canvas.

## Intentionally Omitted
- **GSAP + ScrollTrigger** — FLUXORA standardizes on `motion/react` only.
- **Lenis smooth-scroll hijacking** — prohibited by `RULES.md` §25.
- **Heavy liquid glassmorphism / travel photography** — replaced with crisp white cards, `#DDE3E8` borders, controlled shadows, and real interactive product previews powered by `finance.ts` and `simulator.ts`.
