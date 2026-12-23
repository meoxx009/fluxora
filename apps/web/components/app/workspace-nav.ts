import type { LucideIcon } from "lucide-react";
import { Compass, Calculator, FileText, Gauge, LayoutGrid, Package, Scale } from "lucide-react";

export type WorkspaceSlug =
  "overview" | "radar" | "finance" | "simulator" | "legal" | "suppliers" | "blueprint";

export interface WorkspaceNavItem {
  slug: WorkspaceSlug;
  label: string;
  segment: string;
  purpose: string;
  phaseNote: string;
  emptyTitle: string;
  emptyDescription: string;
  Icon: LucideIcon;
  hero?: boolean;
}

export const WORKSPACE_NAV_ITEMS: readonly WorkspaceNavItem[] = [
  {
    slug: "overview",
    label: "Overview",
    segment: "",
    purpose: "Review your sample business inputs and step through all six MVP modules.",
    phaseNote: "UI shell ready",
    emptyTitle: "Overview",
    emptyDescription: "",
    Icon: LayoutGrid,
  },
  {
    slug: "radar",
    label: "Opportunity Radar",
    segment: "/radar",
    purpose: "Compare curated niches by search interest, local competition gap, and budget fit.",
    phaseNote: "Ships in Phase 3 (T3.8)",
    emptyTitle: "Opportunity Radar Lite will appear here",
    emptyDescription:
      "Top three curated niches with 0–100 weighted scores, confidence levels, signal provenance tags, risks, and validation steps will render here once the Radar API is wired in Phase 3.",
    Icon: Compass,
    hero: true,
  },
  {
    slug: "finance",
    label: "Finance Planner",
    segment: "/finance",
    purpose: "Inspect unit economics, contribution margin, break-even volume, and payback period.",
    phaseNote: "Finance Planner is next — Phase 1 (T1.4)",
    emptyTitle: "Finance Planner is next",
    emptyDescription:
      "Interactive price, landed cost, fee, return, fixed-cost, and ad-spend inputs with live contribution margin, break-even units, and payback outputs arrive in Phase 1 (T1.1 & T1.4). No computed figures are shown yet.",
    Icon: Calculator,
  },
  {
    slug: "simulator",
    label: "Decision Simulator",
    segment: "/simulator",
    purpose: "Stress-test price, ad budget, cost, and demand changes across P10, P50, and P90.",
    phaseNote: "Ships in Phase 1 (T1.5)",
    emptyTitle: "Decision Simulator will appear here",
    emptyDescription:
      "Browser-based Web Worker scenario sliders, profit distribution range bar, sensitivity breakdown, and saved scenario comparisons arrive in Phase 1 (T1.2, T1.3 & T1.5). No P10/P50/P90 outputs are shown yet.",
    Icon: Gauge,
    hero: true,
  },
  {
    slug: "legal",
    label: "Legal & Compliance",
    segment: "/legal",
    purpose: "Follow deterministic, rule-based registration and license steps with official links.",
    phaseNote: "Ships in Phase 3 (T3.2)",
    emptyTitle: "Legal & Compliance Checklist will appear here",
    emptyDescription:
      "Category-by-state registration steps with official government links, last-verified dates, and saved progress checkboxes will appear here in Phase 3. Guidance, not legal advice.",
    Icon: Scale,
  },
  {
    slug: "suppliers",
    label: "Suppliers",
    segment: "/suppliers",
    purpose: "Browse a curated shortlist of public-source suppliers filtered by city and MOQ.",
    phaseNote: "Ships in Phase 3 (T3.4)",
    emptyTitle: "Supplier Shortlist will appear here",
    emptyDescription:
      "A curated list of 15–20 real public-source suppliers with category, state, and MOQ filters will appear here in Phase 3. Curated from public sources — not a quality guarantee.",
    Icon: Package,
  },
  {
    slug: "blueprint",
    label: "Business Blueprint",
    segment: "/blueprint",
    purpose: "Preview and export your saved decision plan, assumptions, sources, and disclaimers.",
    phaseNote: "Ships in Phase 4 (T4.2)",
    emptyTitle: "Business Blueprint PDF preview will appear here",
    emptyDescription:
      "An A4 preview compiling your saved Radar, Finance, Simulator, Legal, and Supplier selections — with an explicit confirmation dialog before PDF export — arrives in Phase 4.",
    Icon: FileText,
  },
];

export const WORKSPACE_MODULES = WORKSPACE_NAV_ITEMS.filter((item) => item.slug !== "overview");

export function getWorkspaceHref(basePath: string, item: WorkspaceNavItem): string {
  const normalizedBase = basePath.replace(/\/+$/, "");
  return item.segment ? `${normalizedBase}${item.segment}` : normalizedBase;
}

export function getWorkspaceModule(slug: Exclude<WorkspaceSlug, "overview">): WorkspaceNavItem {
  const found = WORKSPACE_NAV_ITEMS.find((item) => item.slug === slug);
  if (!found) {
    throw new Error(`Unknown workspace module: ${slug}`);
  }
  return found;
}
