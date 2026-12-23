# Landing v1 Reference Notes

## Mobbin status
Mobbin MCP was called for hero, how-it-works, Telli, and WANDERLY patterns. Every call returned:
> `Mobbin MCP requires a paid plan. Upgrade at https://mobbin.com/pricing?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp to continue.`

No Mobbin results were used or fabricated.

## Telli (layout reference)
- Because Mobbin was gated by a paid plan and Telli could not be inspected there, no specific unverified Telli visual details are claimed.
- Layout pacing follows FLUXORA's `DESIGN.md` §4 & Prompt 2A specification: generous editorial whitespace, alternating Linen/Cotton surfaces, calm typography hierarchy (Sora display, Inter body, Space Grotesk tabular figures), single focused CTA above the fold paired with a live-feeling Simulator preview card, tree-flow workflow diagram, crisp 6-module grid, honesty strip, FAQ accordion, and dark Black Hole footer.

## WANDERLY (interaction & motion reference — inspected from `meoxx009/WANDERLY`)
**Borrowed (re-implemented in `motion/react`, zero GSAP):**
- Staggered hero entrance after load (`transform` + `opacity` only).
- Scroll-triggered sticky navbar transition (subtle surface/border/shadow shift past scroll threshold).
- Calm signature easing `cubic-bezier(0.22, 1, 0.36, 1)` matching FLUXORA's `--ease-out` token.
- Subtle hover lift / fine-pointer-friendly interactions.
- Strict `prefers-reduced-motion: reduce` fallback across every animation and transition.

**Intentionally omitted (per `RULES.md` §24–25, `DESIGN.md` §1, `TECH_STACK.md`):**
- GSAP + ScrollTrigger (single animation library: `motion/react`).
- Lenis smooth-scroll hijacking (no scroll-jacking allowed).
- Liquid glassmorphism overload (FLUXORA uses warm paper neutrals + crisp Ice Silver borders).
