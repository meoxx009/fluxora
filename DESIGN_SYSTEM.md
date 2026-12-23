# DESIGN_SYSTEM.md — Tokens & components

## 1. Color palette (brand)
| Name | HEX | Role |
|---|---|---|
| Soft Ivory (`SURFACE_BASE`, token `--color-linen`) | `#FAF8F3` | Page background (re-toned from Sustainable Linen `#FAF3E1`, D21) |
| Warm Ivory (`SURFACE_ALT`, token `--color-cotton`) | `#F2ECDF` | Alternate sections, warm cards (re-toned from Recycled Cotton `#F5E7C6`, D21) |
| Powder Blue | `#A8C9C8` | Primary accent: highlights, chips, chart "best", icon backgrounds |
| Ice Silver | `#DDE3E8` | Borders, inputs, dividers, cool panels |
| Taupe | `#A28089` | Secondary accent: tags, illustrations, chart "worst" (large/graphic use only) |
| Black Hole | `#222222` | Text, primary buttons, dark sections, key numbers |

### Derived tokens (added for usability; not in the brand list)
| Token | HEX / Value | Use |
|---|---|---|
| `ink-muted` | `#5C5A54` | Secondary text (6.50:1 on Soft Ivory, 5.86:1 on Warm Ivory, 6.90:1 on White) |
| `surface-white` | `#FFFFFF` | Elevated cards/inputs on Soft Ivory (always pair with `card-border` and/or shadow) |
| `card-border` | `rgba(34, 34, 34, 0.12)` | Subtle low-opacity Black Hole hairline so white cards & ivory pills stay distinct on `#FAF8F3` / `#F2ECDF` |
| `success` | `#4F7F6D` | Success status |
| `warning` | `#B7791F` | Warning status |
| `danger` | `#B3473F` | Error / destructive |

### Contrast table (WCAG 2.1 exact ratios, recomputed in Prompt 4A)
| Foreground | On `SURFACE_BASE` (`#FAF8F3`) | On `SURFACE_ALT` (`#F2ECDF`) | On White (`#FFFFFF`) | Usage rule |
|---|---|---|---|---|
| Black Hole `#222222` | **14.99:1 (AAA)** ✅ | **13.52:1 (AAA)** ✅ | **15.91:1 (AAA)** ✅ | Primary text, headings, KPIs |
| `ink-muted` `#5C5A54` | **6.50:1 (AA)** ✅ | **5.86:1 (AA)** ✅ | **6.90:1 (AA)** ✅ | Secondary/body text on all light surfaces |
| `danger` `#B3473F` | **5.09:1 (AA)** ✅ | **4.59:1 (AA)** ✅ | **5.40:1 (AA)** ✅ | Error/destructive text & borders |
| `success` `#4F7F6D` | **4.31:1 (AA-large/UI)** | **3.89:1 (AA-large/UI)** | **4.58:1 (AA)** ✅ | Icons/borders/outlines paired with `ink` text |
| `warning` `#B7791F` | **3.43:1 (AA-large/UI)** | **3.09:1 (AA-large/UI)** | **3.64:1 (AA-large/UI)** | Icons/borders/accents paired with `ink` text (no orange/neon) |
| Taupe `#A28089` | **3.31:1 (AA-large/UI)** | **2.98:1 (FAIL)** ❌ | **3.51:1 (AA-large/UI)** | Large text/icons/borders on `#FAF8F3`/`#FFFFFF` only; pair with `ink` text on `#F2ECDF` |
| Powder Blue `#A8C9C8` | **1.67:1 (FAIL)** ❌ | **1.50:1 (FAIL)** ❌ | **1.77:1 (FAIL)** ❌ | Never use as text on light surfaces; fills/accents only |
| Surface White `#FFFFFF` | **1.06:1** | **1.18:1** | — | White cards on ivory MUST use `card-border` + shadow |
| Ice Silver `#DDE3E8` | **1.22:1** | **1.10:1** | **1.29:1** | Subtle dividers/cool panels only; prefer `card-border` for card/pill edges |

Additional surface pairings:
- Soft Ivory `#FAF8F3` on Black Hole `#222222`: **14.99:1 (AAA)** ✅ (dark sections, primary button text)
- Warm Ivory `#F2ECDF` on Black Hole `#222222`: **13.52:1 (AAA)** ✅
- Powder Blue `#A8C9C8` on Black Hole `#222222` (and Black Hole on Powder Blue): **8.98:1 (AAA)** ✅
- Black Hole `#222222` on Taupe `#A28089` (and reverse): **4.53:1 (AA)** ✅
- White `#FFFFFF` on Powder Blue `#A8C9C8`: **1.77:1 (FAIL)** ❌ never
- **Small-text contrast guard (automated):** Do NOT use `text-taupe`, `text-warning`, or `text-success` for small text (`< 18px` regular / `< 14px` bold) — keep text in Black Hole `#222222` or `ink-muted` `#5C5A54` and use colored tokens only for icons, dots, borders, or background tints. Enforced by `apps/web/lib/contrast-guard.test.ts` (requires an explicit `contrast-ok: <reason>` comment for any large-text exemption).
- Charts must not rely on color alone: always add labels/markers/patterns.

## 2. CSS tokens (implemented in `apps/web/styles/globals.css`, Tailwind v4)
All colors, radii, shadows, spacing, layout widths, motion durations, easing, semantic role aliases (`--color-bg`, `--color-bg-alt`, `--color-text`, `--color-text-muted`, `--color-primary`, `--color-secondary`, `--color-accent`, `--color-border`), and shadcn/ui variables (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`) are defined centrally in `apps/web/styles/globals.css` with `:root` + `@theme inline`. Components must never hardcode hex values.

Global accessibility & motion defaults in `globals.css`:
- `focus-visible`: 2px solid Black Hole outline with 2px offset (use light `outline-linen` on dark `bg-ink` surfaces).
- `@media (prefers-reduced-motion: reduce)`: disables CSS animations, transitions, and smooth scrolling globally.
- Typography classes: `.type-display`, `.type-h1`, `.type-h2`, `.type-h3`, `.type-body-lg`, `.type-body`, `.type-small`, `.type-label`, `.type-numeric` (fluid `clamp()` scales from 360px to 1440px).

## 3. Typography
| Style | Font | Size/Line | Weight | Use |
|---|---|---|---|---|
| Display | Sora | 64/68 (mobile 40/44) | 700 | Hero H1 |
| H1 | Sora | 48/52 (32/38) | 700 | Page titles |
| H2 | Sora | 36/42 (26/32) | 600 | Section titles |
| H3 | Sora | 24/30 | 600 | Card titles |
| Body L | Inter | 18/28 | 400 | Lead paragraphs |
| Body | Inter | 16/26 | 400 | Default |
| Small | Inter | 14/22 | 400/500 | Captions, helper |
| Label | Space Grotesk | 12/16, uppercase, +0.06em | 500 | Chips, overlines |
| Numeric | Space Grotesk | tabular-nums | 600 | KPIs, ₹ values, scores |
Letter-spacing: Display −0.02em. Max line length 65–72ch. Format INR with `Intl.NumberFormat('en-IN')`.

## 4. Spacing & layout
4px base scale (4, 8, 12, 16, 24, 32, 48, 64, 96). Container 1200px; app content max 1400px.
Grid 12 cols desktop, 4 cols mobile, gap 24/16. Breakpoints: 360, 768, 1024, 1440.

## 5. Elevation & surfaces
Cards: `bg-surface` or `bg-cotton`, 1px `card-border` (`rgba(34,34,34,0.12)`), radius-lg, shadow-sm; hover shadow-md + translateY(-2px).
Small `bg-cotton` elements (badges, pills, tabs track, warm boxes) MUST carry `border-card-border` or a semantic border so they remain clearly distinguishable on both `SURFACE_BASE` and `SURFACE_ALT`.
Dark sections: `bg-ink`, subtle orbit-ring SVG at 8–12% opacity in Powder Blue.

## 6. Components
| Component | Variants / states |
|---|---|
| Button | primary (ink bg, linen text), secondary (powder bg, ink text), outline (ice border), ghost, destructive; sizes sm/md/lg; loading, disabled, focus ring |
| Input / Select / Slider / Textarea | default, focus (2px ink ring + 2px offset), error, disabled; helper text |
| Toggle (switch) | on = powder track with ink thumb; off = ice track |
| Pill / Badge | neutral, powder, taupe(large only), provenance: `Live`, `Cached`, `Sample data`, `Assumption` |
| Card | basic, interactive, KPI, feature (bento sizes S/M/L), opportunity card |
| Tabs, Accordion, Dialog, Drawer, Tooltip, Toast | Radix-based |
| Stepper (workspace) | completed / current / upcoming |
| Progress ring & gauge | score gauge (0–100), checklist progress |
| RangeBar | Worst · Likely · Best markers with labels and ₹ values |
| TreeFlow | nodes (root ink, branch powder, leaf cotton/surface) + elbow connectors (ice/ink-muted), draw animation |
| Skeleton | shimmer (opacity pulse only) |
| EmptyState | line illustration + title + action |
| Navbar / Sidebar / Topbar / BottomTabs | per DESIGN.md |
| Banner | info (powder), warning, demo-mode ("Demo — sample data") |

Provenance badge colors: Live = success-tinted outline; Cached = ice; Sample = taupe outline with ink text; Assumption = cotton.

## 7. Data-viz style
Worst = Taupe, Likely = Black Hole, Best = Powder Blue; always labelled. Grid lines Ice Silver.
Histogram bars Powder Blue with Black Hole median line. Tooltips: ink bg, linen text, radius-md.
Animate once on first render (400ms ease-out). Numbers via CountUp with `tabular-nums`.

## 8. Iconography & imagery
lucide-react, stroke 1.5, 20/24px. Icon containers: 40px circle `bg-powder`, icon `ink`.
Illustrations: thin line, ink + powder + taupe. Photos: max 1–2 per page, rounded-lg, desaturated.

## 9. Motion tokens
| Token | Value | Use |
|---|---|---|
| fast | 150ms | hover, press |
| base | 250ms | state changes, dialogs |
| slow | 400ms | enter/reveal, charts |
| stagger | 60ms | lists/headlines |
| ease | cubic-bezier(.22,1,.36,1) | all |
Patterns: Reveal (opacity 0→1, y 16→0), Stagger, CountUp, DrawPath (pathLength 0→1), SpringRange (spring for markers),
LayoutToggle (shared layoutId indicator), Float (y ±6px, 6s, hero only). Reduced motion: no transforms, opacity only, rotation/parallax off.

## 10. Accessibility
WCAG AA contrast, visible focus (2px ink ring), 44px touch targets, semantic landmarks, aria labels on charts
(with text summary table alternative), `prefers-reduced-motion`, form errors announced via `aria-live`.

## 11. Dos & Don'ts
✅ Black Hole for key actions and numbers · generous whitespace · one accent per component.
❌ White text on Powder Blue · Taupe body text · more than 2 accent colors in one component · gradients beyond a soft Soft Ivory→Warm Ivory wash · custom colors outside tokens.
