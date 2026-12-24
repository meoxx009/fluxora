# DESIGN_SYSTEM.md — Tokens & Components (FLUXORA V2)

> Single source of truth: `apps/web/styles/globals.css`. Zero hardcoded hex values inside components.

## 1. Color Palette
| Token | CSS Variable | HEX | Role |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--color-canvas` | `#FFFFFF` | Full-page background across marketing, auth, `/demo`, `/app` |
| Subtle Surface | `--color-surface-subtle` | `#F6F8F9` | Subtle wells, inputs, hover tints |
| Primary Text | `--color-ink` | `#222222` | Body copy & secondary headings (`15.9:1` on white) |
| Muted Ink | `--color-ink-muted` | `#444442` | Secondary text (`9.7:1` on white — crisp editorial readability) |
| Obsidian | `--color-obsidian` | `#08090B` | Display headings, primary buttons, dark anchor cards, cursor |
| Primary Accent | `--color-powder` | `#A8C9C8` | Highlights, icon wells, chart profit side (dark text only) |
| Border / Divider | `--color-ice` | `#DDE3E8` | Thin card borders, dividers, slider tracks |
| Secondary Accent | `--color-taupe` | `#A28089` | Supporting accent, chart downside bars (never small body text) |
| Interaction Highlight | `--color-lime` | `#CDF22B` | Sparse active indicators, travelling tree dot, dark-surface accents (`#08090B` ink only) |
| Supporting | `--color-sage` / `--color-sky` / `--color-sand` | `#C9CDA8` / `#8FB8C9` / `#E8DCC4` | Editorial supporting tones |
| Trust Tints (Cards 1–4) | `--color-trust-1..4` | `#EAF3F2` / `#F1F3E7` / `#EEF3F7` / `#F4EEF0` | Compact trust grid pastel fills |
| Semantic | `--color-success` / `--color-warning` / `--color-danger` | `#4F7F6D` / `#B7791F` / `#B3473F` | Borders, icons, dots, status cues |

## 2. Typography (`next/font/google`)
- **Bricolage Grotesque** (`600, 700, 800`): Display & headings (tight `1.02–1.24` line-height, `-0.012em` to `-0.025em` tracking).
- **Inter** (`400, 500, 600, 700`): Body copy (`16px`, `line-height: 1.6`), UI & buttons (`500–600`).
- **Space Grotesk** (`500, 600, 700`): Financial KPIs, tabular numbers (`tabular-nums`), readable uppercase labels (`600`, `0.05em` tracking).
- **Windows rendering fix:** Removed `antialiased` (`-webkit-font-smoothing: antialiased`) from `<body>` so subpixel text renders crisply instead of looking thin/washed.

## 3. Custom Spring Cursor (`components/motion/custom-cursor.tsx`)
- Single global instance mounted inside `MotionProvider`.
- Geometry: `8px` Obsidian dot + `34px` trailing ring using margin-based centering (`-half`) + `MotionValue`/`useSpring` (`translate3d`).
- Native cursor is hidden (`.fluxora-cursor-active`) **only after the first real mouse move confirms active tracking**; restored cleanly on `blur`, `mouseleave`, form inputs, touch devices, and `prefers-reduced-motion`.
- Expands into an `82px` circular Obsidian badge with Neon Lime uppercase label (`HOME`, `VIEW`, `OPEN`, `EXPLORE`) on `[data-cursor-label]` elements; adapts contrast inside `[data-cursor-theme="dark"]`.

## 4. Motion Rules (`motion/react` only)
- Hero orbital rings: `28s` / `34s` slow rotation + gentle `6s` float + desktop parallax (paused off-screen via `IntersectionObserver`).
- Marquee: single row, calm `60s` cycle, pause on hover/focus, `aria-hidden` duplicate items.
- Problem tree: single Neon Lime dot looping over 5 connected branches (~`10.5s` cycle), pauses off-screen, static connected diagram under `prefers-reduced-motion`.
- Global `@media (prefers-reduced-motion: reduce)` pauses all continuous animations.
