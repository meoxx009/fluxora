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
 * Proposed one-time startup line items (for user approval; Assumption):
 *   ₹75,000 + ₹25,000 + ₹25,000 + ₹15,000 + ₹10,000 + 1 mo (F ₹18,000 + A ₹30,000) fits ≤ ₹2,00,000.
 */
export const DEMO_NUMERIC_INPUTS = {
  sellingPriceP: 999,
  baselinePriceP0: 999,
  unitCostC: 380,
  feePct: 0.025,
  returnLossL: 140,
  fixedCostsF: 18000,
  adSpendA: 30000,
  expectedMonthlyOrders: 180,
  organicVisits: 900,
  demandDropPct: 0,
  startupOpeningInventoryInr: 75000,
  startupPackagingInr: 25000,
  startupWebsiteBrandingInr: 25000,
  startupRegistrationLegalInr: 15000,
  startupOtherInr: 10000,
  cpcDist: { min: 8, mode: 12, max: 20 },
  conversionRateDist: { min: 0.014, mode: 0.022, max: 0.034 },
  returnRateDist: { min: 0.05, mode: 0.08, max: 0.15 },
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
        note: "Point mode (stored as 0.08; range 0.05–0.15)",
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
        label: "Expected monthly orders",
        value: "180 orders",
        note: "Editable baseline volume",
        provenance: "assumption",
      },
      {
        label: "Organic monthly visits",
        value: "900 visits",
        note: "Non-paid traffic input",
        provenance: "assumption",
      },
    ],
  },
  {
    group: "One-time startup cost line items (proposed)",
    fields: [
      {
        label: "Opening inventory",
        value: "₹75,000",
        note: "Initial batch stock (proposed for approval)",
        provenance: "assumption",
      },
      {
        label: "Packaging",
        value: "₹25,000",
        note: "Bottles, boxes & labels (proposed for approval)",
        provenance: "assumption",
      },
      {
        label: "Website & branding",
        value: "₹25,000",
        note: "Store setup, domain & identity (proposed for approval)",
        provenance: "assumption",
      },
      {
        label: "Registration & legal",
        value: "₹15,000",
        note: "Basic registrations & filings (proposed for approval)",
        provenance: "assumption",
      },
      {
        label: "Other one-time costs",
        value: "₹10,000",
        note: "Samples, shoots & misc setup (proposed for approval)",
        provenance: "assumption",
      },
    ],
  },
  {
    group: "Simulator distribution ranges (min / mode / max)",
    fields: [
      {
        label: "Cost per click (CPC)",
        value: "₹8 / ₹12 / ₹20",
        note: "Triangular input range",
        provenance: "assumption",
      },
      {
        label: "Conversion rate",
        value: "1.4% / 2.2% / 3.4%",
        note: "Triangular input range (0.014 / 0.022 / 0.034)",
        provenance: "assumption",
      },
      {
        label: "Return rate (RTO)",
        value: "5% / 8% / 15%",
        note: "Triangular input range (0.05 / 0.08 / 0.15)",
        provenance: "assumption",
      },
      {
        label: "Price elasticity",
        value: "0.8 / 1.4 / 2.1",
        note: "Demand response to price change",
        provenance: "assumption",
      },
    ],
  },
];
