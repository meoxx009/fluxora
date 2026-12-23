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
        note: "Typical online fee rate",
        provenance: "assumption",
      },
      {
        label: "Return rate",
        value: "8%",
        note: "Estimated RTO/return share",
        provenance: "assumption",
      },
      {
        label: "Return loss / order",
        value: "₹140",
        note: "Reverse shipping & handling",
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
        note: "Triangular input range",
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
