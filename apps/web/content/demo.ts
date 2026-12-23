import type { ProvenanceType } from "@/components/ui";

export interface DemoInputField {
  label: string;
  value: string;
  note: string;
  provenance: Extract<ProvenanceType, "sample" | "assumption">;
}

/**
 * Guest demo fixture — INPUTS ONLY for the sample Jaipur perfume brand.
 * No computed outputs (profit, break-even, P10/P50/P90, scores) live here.
 * Calculations are introduced in Phase 1 (lib/finance.ts & lib/simulator.ts).
 */
export const DEMO_IDEA = {
  id: "demo-jaipur-perfume",
  name: "Perfume brand · Jaipur",
  businessType: "Perfume & cosmetics (D2C)",
  city: "Jaipur, Rajasthan",
  budgetInrLabel: "₹2,00,000",
} as const;

/**
 * Typed numeric input values for the sample Jaipur perfume brand (INPUTS ONLY).
 * Percentages are stored as decimals (formulas-spec.md Decision 11).
 * Do NOT add computed outputs (I total, CM, profit, break-even, P10/P50/P90) here.
 *
 * Approved one-time startup line items (Assumption):
 *   inventory ₹75,000 · packaging ₹25,000 · website/branding ₹25,000 ·
 *   registration/legal ₹15,000 · other ₹10,000.
 * Point values for cpc, conversionRate, and returnRate live ONCE here and serve as Simulator mode
 * (Decision 27); Simulator range objects store only { min, max }.
 */
export const DEMO_NUMERIC_INPUTS = {
  sellingPriceP: 999,
  baselinePriceP0: 999,
  unitCostC: 380,
  feePct: 0.025,
  returnRate: 0.08,
  returnLossL: 140,
  fixedCostsF: 18000,
  adSpendA: 30000,
  cpc: 12,
  organicVisits: 900,
  conversionRate: 0.022,
  demandDropPct: 0,
  startupOpeningInventoryInr: 75000,
  startupPackagingInr: 25000,
  startupWebsiteBrandingInr: 25000,
  startupRegistrationLegalInr: 15000,
  startupOtherInr: 10000,
  cpcBounds: { min: 8, max: 20 },
  conversionRateBounds: { min: 0.014, max: 0.034 },
  returnRateBounds: { min: 0.05, max: 0.15 },
  elasticityDist: { min: 0.8, mode: 1.4, max: 2.1 },
  seed: 42,
  runs: 5000,
} as const;

export const DEMO_INPUT_GROUPS: ReadonlyArray<{
  group: string;
  fields: readonly DemoInputField[];
}> = [
  {
    group: "Business profile",
    fields: [
      {
        label: "Category",
        value: DEMO_IDEA.businessType,
        note: "Demo example category",
        provenance: "sample",
      },
      {
        label: "Launch city",
        value: DEMO_IDEA.city,
        note: "Demo example location",
        provenance: "sample",
      },
      {
        label: "Initial budget",
        value: DEMO_IDEA.budgetInrLabel,
        note: "Within ₹50K–₹5L target band",
        provenance: "sample",
      },
    ],
  },
  {
    group: "Unit & cost inputs",
    fields: [
      {
        label: "Selling price / unit",
        value: "₹999",
        note: "Planned MRP before discounts",
        provenance: "assumption",
      },
      {
        label: "Landed unit cost",
        value: "₹380",
        note: "COGS + packaging + shipping",
        provenance: "assumption",
      },
      {
        label: "Payment gateway fee",
        value: "2.5%",
        note: "Blended rate incl. COD (stored as 0.025)",
        provenance: "assumption",
      },
      {
        label: "Return rate",
        value: "8%",
        note: "Point value (stored as 0.08; used as Simulator mode)",
        provenance: "assumption",
      },
      {
        label: "Return loss / order",
        value: "₹140",
        note: "Outbound + return shipping, unrefunded fee & unsellable stock",
        provenance: "assumption",
      },
    ],
  },
  {
    group: "Monthly operating inputs",
    fields: [
      {
        label: "Fixed monthly costs",
        value: "₹18,000",
        note: "Tools, storage & misc overhead",
        provenance: "assumption",
      },
      {
        label: "Monthly ad budget",
        value: "₹30,000",
        note: "Planned paid acquisition spend",
        provenance: "assumption",
      },
      {
        label: "Cost per click (CPC)",
        value: "₹12",
        note: "Point value (used as Simulator mode)",
        provenance: "assumption",
      },
      {
        label: "Organic monthly visits",
        value: "900 visits",
        note: "Non-paid traffic input",
        provenance: "assumption",
      },
      {
        label: "Conversion rate",
        value: "2.2%",
        note: "Point value (0.022; used as Simulator mode)",
        provenance: "assumption",
      },
    ],
  },
  {
    group: "One-time startup cost line items",
    fields: [
      {
        label: "Opening inventory",
        value: "₹75,000",
        note: "Initial batch stock (one-time)",
        provenance: "assumption",
      },
      {
        label: "Packaging",
        value: "₹25,000",
        note: "Bottles, boxes & labels (one-time)",
        provenance: "assumption",
      },
      {
        label: "Website & branding",
        value: "₹25,000",
        note: "Store setup, domain & identity (one-time)",
        provenance: "assumption",
      },
      {
        label: "Registration & legal",
        value: "₹15,000",
        note: "Basic registrations & filings (one-time)",
        provenance: "assumption",
      },
      {
        label: "Other one-time costs",
        value: "₹10,000",
        note: "Samples, shoots & misc setup (one-time)",
        provenance: "assumption",
      },
    ],
  },
  {
    group: "Simulator bounds (min / max; mode from Finance)",
    fields: [
      {
        label: "CPC bounds",
        value: "₹8 / ₹20",
        note: "Min / max only (mode = Finance ₹12)",
        provenance: "assumption",
      },
      {
        label: "Conversion rate bounds",
        value: "1.4% / 3.4%",
        note: "Min / max only (0.014 / 0.034; mode = Finance 2.2%)",
        provenance: "assumption",
      },
      {
        label: "Return rate bounds (RTO)",
        value: "5% / 15%",
        note: "Min / max only (0.05 / 0.15; mode = Finance 8%)",
        provenance: "assumption",
      },
      {
        label: "Price elasticity",
        value: "0.8 / 1.4 / 2.1",
        note: "Min / mode / max (Simulator-only input)",
        provenance: "assumption",
      },
    ],
  },
];
