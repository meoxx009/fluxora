# DESIGN_SYSTEM.md — Tokens & components

## 1. Color palette (brand)
| Name | HEX | Role |
|---|---|---|
| Sustainable Linen | `#FAF3E1` | Page background |
| Recycled Cotton | `#F5E7C6` | Alternate sections, warm cards |
| Powder Blue | `#A8C9C8` | Primary accent: highlights, chips, chart "best", icon backgrounds |
| Ice Silver | `#DDE3E8` | Borders, inputs, dividers, cool panels |
| Taupe | `#A28089` | Secondary accent: tags, illustrations, chart "worst" (large/graphic use only) |
| Black Hole | `#222222` | Text, primary buttons, dark sections, key numbers |

### Derived tokens (added for usability; not in the brand list)
| Token | HEX | Use |
|---|---|---|
| `ink-muted` | `#5C5A54` | Secondary text (≈6:1 on Linen) |
| `surface-white` | `#FFFFFF` | Elevated cards/inputs on Linen (use sparingly) |
| `success` | `#4F7F6D` | Success status |
| `warning` | `#B7791F` | Warning status |
| `danger` | `#B3473F` | Error / destructive |

### Contrast rules (approximate; verify with a checker)
- Black Hole on Linen ≈ 14:1 ✅ · Black Hole on Powder Blue ≈ 9:1 ✅ · Black Hole on Cotton ✅
- Linen on Black Hole ✅ (dark sections)
- White on Powder Blue ≈ 1.8:1 ❌ never
- Taupe on Linen ≈ 3.2:1 → large text (≥ 24px / 18.66px bold), icons, borders only ❌ not body text
- Charts must not rely on color alone: always add labels/markers/patterns.

## 2. CSS tokens (Tailwind v4 `@theme` in `globals.css`; if on v3, mirror in tailwind.config)
```css
@theme {
  --color-linen: #FAF3E1;
  --color-cotton: #F5E7C6;
  --color-powder: #A8C9C8;
  --color-ice: #DDE3E8;
  --color-taupe: #A28089;
  --color-ink: #222222;
  --color-ink-muted: #5C5A54;
  --color-surface: #FFFFFF;
  --color-success: #4F7F6D;
  --color-warning: #B7791F;
  --color-danger: #B3473F;

  --font-display: var(--font-sora);
  --font-body: var(--font-inter);
  --font-mono-num: var(--font-space-grotesk);

  --radius-sm: 8px; --radius-md: 12px; --radius-lg: 16px; --radius-xl: 24px; --radius-pill: 999px;

  --shadow-sm: 0 1px 2px rgba(34,34,34,.06);
  --shadow-md: 0 6px 20px rgba(34,34,34,.08);
  --shadow-lg: 0 18px 50px rgba(34,34,34,.12);

  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 150ms; --dur-base: 250ms; --dur-slow: 400ms;
}
```
Semantic usage: `bg-linen` page, `bg-cotton` alt section, `bg-ink text-linen` dark section/primary button,
`bg-powder text-ink` accent, `border-ice` borders.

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
Cards: `bg-surface` or `bg-cotton`, 1px `ice` border, radius-lg, shadow-sm; hover shadow-md + translateY(-2px).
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
❌ White text on Powder Blue · Taupe body text · more than 2 accent colors in one component · gradients beyond a soft Linen→Cotton wash · custom colors outside tokens.
