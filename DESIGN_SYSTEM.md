# DESIGN_SYSTEM.md — Tokens & Components (Pure White Editorial System)

> Updated after the **FLUXORA Pure White Editorial SaaS & Fintech Transformation** (see `docs/references/wanderly-ui-transformation.md`). All tokens are defined once in `apps/web/styles/globals.css`. **Zero hardcoded hex values** are allowed inside components.

## 1. Consolidated Color Palette

| Token | CSS Variable | HEX | Role |
| :--- | :--- | :--- | :--- |
| Primary Canvas | `--color-canvas` | `#FFFFFF` | Full-page background across landing, auth, `/demo`, and `/app` |
| Subtle Surface | `--color-surface-subtle` | `#F7F8FA` | Subtle inner chips, hover tints, formula/preview wells |
| Primary Text | `--color-ink` | `#222222` | Body text, secondary headings |
| Obsidian | `--color-obsidian` | `#08090B` | Display headings, primary buttons, dark anchor cards, custom cursor |
| Primary Accent | `--color-powder` | `#A8C9C8` | Visual highlights, icon wells, chart profit bars (**dark text only**) |
| Border / Divider | `--color-ice` | `#DDE3E8` | Thin card borders, dividers, slider tracks |
| Secondary Accent | `--color-taupe` | `#A28089` | Supporting accent, chart downside bars, badges (**never small body text**) |
| Interaction Highlight | `--color-lime` | `#CDF22B` | Active indicator dots, sparse interactive highlights (**always `#08090B` text**) |
| Supporting: Sage | `--color-sage` | `#C9CDA8` | Supporting editorial accent |
| Supporting: Sky | `--color-sky` | `#8FB8C9` | Supporting editorial accent |
| Supporting: Sand | `--color-sand` | `#E8DCC4` | Supporting editorial accent |
| Muted Ink | `--color-ink-muted` | `#5C5A54` | Secondary text (~6.9:1 on `#FFFFFF`) |
| Success | `--color-success` | `#4F7F6D` | Borders/dots/icons for positive/live state |
| Warning | `--color-warning` | `#B7791F` | Borders/dots/icons for warning state |
| Danger | `--color-danger` | `#B3473F` | Borders/dots/icons/destructive actions |

*(Legacy aliases `--color-linen: #FFFFFF` and `--color-cotton: #F6F8F9` are preserved for compatibility with zero full-page yellow/ivory backgrounds.)*

### Contrast & Accessibility Rules
- `#08090B` / `#222222` on `#FFFFFF` → **19.9:1 / 15.9:1** ✅
- `#5C5A54` (`ink-muted`) on `#FFFFFF` → **6.9:1** ✅
- `#08090B` on `#A8C9C8` (`powder`) → **11.5:1** ✅ · White on Powder Blue ❌ **never**
- `#08090B` on `#CDF22B` (`lime`) → **16.8:1** ✅ · `#CDF22B` on `#08090B` → **16.8:1** ✅ · Lime on White ❌ **never**
- Small-text guard (`apps/web/lib/contrast-guard.test.ts`) blocks unexempted `text-taupe`, `text-warning`, and `text-success` on regular text.

## 2. Typography (`next/font/google`)

| Role | Family | CSS Variable | Weights |
| :--- | :--- | :--- | :--- |
| Display & Headings | **Bricolage Grotesque** | `--font-bricolage` | `600, 700, 800` |
| Body & UI | **Inter** | `--font-inter` | `400, 500, 600` |
| Numbers, KPIs & Labels | **Space Grotesk** | `--font-space-grotesk` | `500, 600, 700` |

Scale utilities (`.type-display`, `.type-h1`, `.type-h2`, `.type-h3`, `.type-body-lg`, `.type-body`, `.type-small`, `.type-label`, `.type-numeric` with `tabular-nums`).

## 3. Custom Cursor System (`components/motion/custom-cursor.tsx`)
- Mounted once globally inside `MotionProvider`.
- **Fine pointer + hover only** (`(hover: hover) and (pointer: fine)`) and disabled under `prefers-reduced-motion`.
- Default: `8px` Obsidian dot + `34px` spring trailing outline ring (`pointer-events: none`, `fixed`, `z-[9999]`).
- Hovering `[data-cursor-label]` expands smoothly into an Obsidian pill with uppercase Space Grotesk Neon Lime label (`EXPLORE`, `VIEW`, `OPEN`, `SIMULATE`, `HOME`).
- Native cursor preserved automatically on `input`, `textarea`, `select`, and `[contenteditable="true"]`.

## 4. Motion Tokens & Components (`motion/react` only)
- Easing: `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`.
- Reusable wrappers: `MotionProvider`, `CustomCursor`, `WordReveal`, `Reveal`, `Stagger`, `StaggerItem`, `CountUp`, `DrawPath`.
- Continuous animations limited to slow orbit ring (`64s`) and pause-on-hover workflow marquee (`30s`).
- Global `@media (prefers-reduced-motion: reduce)` disables transforms, marquee, orbit, and custom cursor.

## 5. Core UI Components (`components/ui/`)
- **Buttons (`button.tsx`):** Pill-shaped; variants `primary` (`bg-obsidian text-canvas`), `secondary` (`bg-powder text-obsidian`), `accent` (`bg-lime text-obsidian`), `outline`, `ghost`, `destructive`. Focus-visible Obsidian outline, `loading` spinner state.
- **Cards (`card.tsx`):** `rounded-xl`, thin `#DDE3E8` border, controlled Obsidian-tinted shadows, subtle `-translate-y-0.5` lift on `interactive`.
- **Badges (`badge.tsx`):** `neutral`, `powder`, `lime`, `taupe`, `live`, `cached`, `sample`, `assumption`, plus `ProvenanceBadge`.
- **Sliders (`.fluxora-slider`):** Styled Ice Silver track with Obsidian thumb and subtle hover scale.
