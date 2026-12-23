import { notFound } from "next/navigation";
import { UiShowcase } from "@/components/ui-showcase";

const BRAND_SWATCHES = [
  {
    name: "Soft Ivory (linen)",
    token: "--color-linen",
    hex: "#FAF8F3",
    role: "Primary page background (SURFACE_BASE; re-toned from #FAF3E1)",
    contrastNote: "Ink on Soft Ivory: 14.99:1 (AAA)",
    surfaceClass: "bg-linen text-ink border border-card-border",
  },
  {
    name: "Warm Ivory (cotton)",
    token: "--color-cotton",
    hex: "#F2ECDF",
    role: "Alternate sections & warm cards (SURFACE_ALT; re-toned from #F5E7C6)",
    contrastNote: "Ink on Warm Ivory: 13.52:1 (AAA)",
    surfaceClass: "bg-cotton text-ink border border-card-border",
  },
  {
    name: "Powder Blue",
    token: "--color-powder",
    hex: "#A8C9C8",
    role: "Primary accent, highlights, best range",
    contrastNote: "Ink on Powder: 8.98:1 (AAA) — never white text",
    surfaceClass: "bg-powder text-ink border border-ice",
  },
  {
    name: "Ice Silver",
    token: "--color-ice",
    hex: "#DDE3E8",
    role: "Borders, dividers, inputs, cool panels",
    contrastNote: "Ink on Ice: 12.29:1 (AAA)",
    surfaceClass: "bg-ice text-ink border border-ice",
  },
  {
    name: "Taupe",
    token: "--color-taupe",
    hex: "#A28089",
    role: "Secondary accent, tags, worst range (large/graphic only)",
    contrastNote: "Ink on Taupe: 4.53:1 (AA) · On Soft Ivory: 3.31:1 (AA-large)",
    surfaceClass: "bg-taupe text-ink border border-ice",
  },
  {
    name: "Black Hole",
    token: "--color-ink",
    hex: "#222222",
    role: "Text, primary actions, dark sections, key numbers",
    contrastNote: "Soft Ivory on Ink: 14.99:1 (AAA)",
    surfaceClass: "bg-ink text-linen border border-ink",
  },
] as const;

const DERIVED_TOKENS = [
  {
    name: "Ink Muted",
    token: "--color-ink-muted",
    hex: "#5C5A54",
    note: "Secondary body text (6.50:1 on Soft Ivory, 5.86:1 on Warm Ivory)",
    swatchClass: "bg-ink-muted",
  },
  {
    name: "Surface White",
    token: "--color-surface",
    hex: "#FFFFFF",
    note: "Elevated cards & inputs on Soft Ivory (pair with card-border)",
    swatchClass: "bg-surface border border-ice",
  },
  {
    name: "Success",
    token: "--color-success",
    hex: "#4F7F6D",
    note: "Positive status icons/borders (4.31:1 on Soft Ivory, 3.89:1 on Warm Ivory)",
    swatchClass: "bg-success",
  },
  {
    name: "Warning",
    token: "--color-warning",
    hex: "#B7791F",
    note: "Caution status icons/borders (3.43:1 on Soft Ivory, 3.09:1 on Warm Ivory)",
    swatchClass: "bg-warning",
  },
  {
    name: "Danger",
    token: "--color-danger",
    hex: "#B3473F",
    note: "Errors & destructive states (5.09:1 on Soft Ivory, 4.59:1 on Warm Ivory)",
    swatchClass: "bg-danger",
  },
] as const;

const SPACING_TOKENS = [
  { label: "4px", barClass: "w-1" },
  { label: "8px", barClass: "w-2" },
  { label: "12px", barClass: "w-3" },
  { label: "16px", barClass: "w-4" },
  { label: "24px", barClass: "w-6" },
  { label: "32px", barClass: "w-8" },
  { label: "48px", barClass: "w-12" },
  { label: "64px", barClass: "w-16" },
  { label: "96px", barClass: "w-24" },
] as const;

const RADII_TOKENS = [
  { label: "sm · 8px", className: "rounded-sm" },
  { label: "md · 12px", className: "rounded-md" },
  { label: "lg · 16px", className: "rounded-lg" },
  { label: "xl · 24px", className: "rounded-xl" },
  { label: "pill · 999px", className: "rounded-full" },
] as const;

export default function TokenSpecimenPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return (
    <main className="min-h-screen bg-linen text-ink">
      <header className="border-b border-ice bg-linen">
        <div className="container-marketing flex flex-col gap-3 py-12 md:py-16">
          <p className="type-label text-ink-muted">FLUXORA · T0.4 Foundation Specimen</p>
          <h1 className="type-display max-w-3xl">Design tokens &amp; typography.</h1>
          <p className="type-body-lg max-w-2xl text-ink-muted">
            Centralized CSS variables, approved six-color brand palette, font pairing, spacing,
            elevation, and reduced-motion foundations. Full landing page arrives in Phase 5.
          </p>
        </div>
      </header>

      <section className="container-marketing py-12 md:py-16" aria-labelledby="palette-heading">
        <div className="mb-8 flex flex-col gap-2">
          <p className="type-label text-ink-muted">01 · Color System</p>
          <h2 id="palette-heading" className="type-h2">
            Approved six-color brand palette
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BRAND_SWATCHES.map((swatch) => (
            <article
              key={swatch.token}
              className="rounded-lg border border-ice bg-surface shadow-sm"
            >
              <div
                className={`flex h-28 flex-col justify-between rounded-t-lg p-4 ${swatch.surfaceClass}`}
              >
                <span className="type-label">{swatch.token}</span>
                <span className="type-numeric text-lg">{swatch.hex}</span>
              </div>
              <div className="flex flex-col gap-1 p-4">
                <h3 className="font-display text-lg font-semibold">{swatch.name}</h3>
                <p className="type-small text-ink-muted">{swatch.role}</p>
                <p className="type-small mt-1 font-medium text-ink">{swatch.contrastNote}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-lg border border-ice bg-cotton p-6">
          <p className="type-label mb-4 text-ink-muted">Derived functional tokens (utility only)</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {DERIVED_TOKENS.map((item) => (
              <div key={item.token} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-1 h-8 w-8 shrink-0 rounded-md ${item.swatchClass}`}
                />
                <div className="min-w-0">
                  <p className="type-small font-medium">{item.name}</p>
                  <p className="type-numeric text-xs text-ink-muted">{item.hex}</p>
                  <p className="mt-0.5 text-xs leading-snug text-ink-muted">{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        className="border-y border-ice bg-cotton py-12 md:py-16"
        aria-labelledby="type-heading"
      >
        <div className="container-marketing flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <p className="type-label text-ink-muted">02 · Typography (next/font/google)</p>
            <h2 id="type-heading" className="type-h2">
              Sora · Inter · Space Grotesk
            </h2>
          </div>

          <div className="divide-y divide-ice rounded-lg border border-ice bg-surface shadow-sm">
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">Display · Sora 700 · 64/68 (fluid)</span>
              <p className="type-display">Simulate before you invest.</p>
            </div>
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">H1 · Sora 700 · 48/52 (fluid)</span>
              <p className="type-h1">Test profit, cost, and legal steps.</p>
            </div>
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">H2 · Sora 600 · 36/42 (fluid)</span>
              <p className="type-h2">Built for first-time D2C founders.</p>
            </div>
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">H3 · Sora 600 · 24/30</span>
              <p className="type-h3">Sample Jaipur perfume launch scenario</p>
            </div>
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">Body Large · Inter 400 · 18/28</span>
              <p className="type-body-lg max-w-2xl">
                Every number shows its provenance: live, cached, sample, or assumption. Estimates
                are ranges, never guaranteed outcomes.
              </p>
            </div>
            <div className="flex flex-col gap-2 p-6">
              <span className="type-label text-ink-muted">Body · Inter 400 · 16/26</span>
              <p className="type-body max-w-2xl text-ink-muted">
                Check break-even units, sensitivity, and compliance checklists in one calm,
                structured workspace before committing capital.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="type-label text-ink-muted">Label · Space Grotesk 500</span>
                <div className="flex flex-wrap gap-2">
                  <span className="type-label rounded-full bg-powder px-3 py-1 text-ink">
                    Best range
                  </span>
                  <span className="type-label rounded-full border border-ice bg-cotton px-3 py-1 text-ink">
                    Assumption
                  </span>
                  <span className="type-label rounded-full bg-ice px-3 py-1 text-ink">Cached</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="type-label text-ink-muted">Numeric · Space Grotesk Tabular</span>
                <p className="type-numeric text-3xl">₹2,00,000</p>
                <p className="type-small type-numeric text-ink-muted">
                  P10 −₹15,000 · P50 ₹35,000 · P90 ₹60,000
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-marketing py-12 md:py-16" aria-labelledby="layout-heading">
        <div className="mb-8 flex flex-col gap-2">
          <p className="type-label text-ink-muted">03 · Scale &amp; Elevation</p>
          <h2 id="layout-heading" className="type-h2">
            Spacing, radius, shadow &amp; motion
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-ice bg-surface p-6 shadow-sm">
            <h3 className="type-label mb-4 text-ink-muted">Spacing scale (4px base)</h3>
            <ul className="flex flex-col gap-3">
              {SPACING_TOKENS.map((item) => (
                <li key={item.label} className="flex items-center gap-3">
                  <span className="type-numeric w-12 text-xs text-ink-muted">{item.label}</span>
                  <span className={`h-3 rounded-sm bg-powder ${item.barClass}`} />
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-6">
            <div className="rounded-lg border border-ice bg-surface p-6 shadow-sm">
              <h3 className="type-label mb-4 text-ink-muted">Border radius</h3>
              <div className="flex flex-wrap gap-3">
                {RADII_TOKENS.map((item) => (
                  <div
                    key={item.label}
                    className={`type-small border-ice bg-cotton px-4 py-3 ${item.className} border`}
                  >
                    {item.label}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-ice bg-surface p-6 shadow-sm">
              <h3 className="type-label mb-4 text-ink-muted">Elevation &amp; motion tokens</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="type-small rounded-md border border-ice bg-linen p-3 text-center shadow-sm">
                  sm
                </div>
                <div className="type-small rounded-md border border-ice bg-linen p-3 text-center shadow-md">
                  md
                </div>
                <div className="type-small rounded-md border border-ice bg-linen p-3 text-center shadow-lg">
                  lg
                </div>
              </div>
              <p className="type-small mt-4 text-ink-muted">
                Transitions: <span className="type-numeric text-ink">150ms</span> fast ·{" "}
                <span className="type-numeric text-ink">250ms</span> base ·{" "}
                <span className="type-numeric text-ink">400ms</span> slow · ease{" "}
                <span className="type-numeric text-ink">(0.22, 1, 0.36, 1)</span>. Respects{" "}
                <span className="font-medium text-ink">prefers-reduced-motion</span>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <UiShowcase />

      <footer className="mt-8 bg-ink py-12 text-linen">
        <div className="container-marketing flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-xl font-semibold">Dark surface contrast check</p>
            <p className="type-small mt-1 text-linen/80">
              Soft Ivory on Black Hole: 14.99:1 (AAA). Powder Blue accent on Black Hole: 8.98:1
              (AAA).
            </p>
          </div>
          <a
            href="#palette-heading"
            className="type-small inline-flex min-h-11 items-center justify-center rounded-full bg-powder px-6 font-medium text-ink transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-linen"
          >
            Back to palette
          </a>
        </div>
      </footer>
    </main>
  );
}
