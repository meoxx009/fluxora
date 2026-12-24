import type { LucideIcon } from "lucide-react";
import { Compass, Calculator, FileText, Gauge, LayoutGrid, Package, Scale } from "lucide-react";

export type WorkspaceSlug =
  "overview" | "radar" | "finance" | "simulator" | "legal" | "suppliers" | "blueprint";

export interface WorkspaceNavItem {
  slug: WorkspaceSlug;
  label: string;
  shortLabel?: string;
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
    phaseNote: "Ready",
    emptyTitle: "Overview",
    emptyDescription: "",
    Icon: LayoutGrid,
  },
  {
    slug: "radar",
    label: "Opportunity Radar",
    shortLabel: "Radar",
    segment: "/radar",
    purpose: "Compare curated niches by search interest, local competition gap, and budget fit.",
    phaseNote: "Available",
    emptyTitle: "Opportunity Radar Lite",
    emptyDescription:
      "Compare curated niches in one category with weighted scores, confidence levels, signal provenance tags, risks, and validation steps.",
    Icon: Compass,
    hero: true,
  },
  {
    slug: "finance",
    label: "Finance Planner",
    shortLabel: "Finance",
    segment: "/finance",
    purpose: "Inspect unit economics, contribution margin, break-even volume, and payback period.",
    phaseNote: "Available",
    emptyTitle: "Finance Planner",
    emptyDescription:
      "Enter price, landed cost, fee, return, fixed-cost, and ad-spend assumptions to view live contribution margin, break-even orders, and payback.",
    Icon: Calculator,
  },
  {
    slug: "simulator",
    label: "Decision Simulator",
    shortLabel: "Simulator",
    segment: "/simulator",
    purpose: "Stress-test price, ad budget, cost, and demand changes across P10, P50, and P90.",
    phaseNote: "Available",
    emptyTitle: "Decision Simulator",
    emptyDescription:
      "Use scenario sliders, profit distribution charts, sensitivity bars, and saved scenario comparisons directly in your browser.",
    Icon: Gauge,
    hero: true,
  },
  {
    slug: "legal",
    label: "Legal & Compliance",
    shortLabel: "Legal",
    segment: "/legal",
    purpose: "Follow deterministic, rule-based registration and license steps with official links.",
    phaseNote: "Available",
    emptyTitle: "Legal & Compliance Checklist",
    emptyDescription:
      "Category-by-state registration steps with official government links, last-verified dates, and saved progress checkboxes. Guidance, not legal advice.",
    Icon: Scale,
  },
  {
    slug: "suppliers",
    label: "Suppliers",
    shortLabel: "Suppliers",
    segment: "/suppliers",
    purpose: "Browse a curated shortlist of public-source suppliers filtered by city and MOQ.",
    phaseNote: "Available",
    emptyTitle: "Supplier Shortlist",
    emptyDescription:
      "Filter curated public-source suppliers by category, state, city, and MOQ. Not a quality guarantee.",
    Icon: Package,
  },
  {
    slug: "blueprint",
    label: "Business Blueprint",
    shortLabel: "Blueprint",
    segment: "/blueprint",
    purpose: "Preview and export your saved decision plan, assumptions, sources, and disclaimers.",
    phaseNote: "Available",
    emptyTitle: "Business Blueprint PDF",
    emptyDescription:
      "Preview your saved Radar, Finance, Simulator, Legal, and Supplier selections and export a PDF after explicit confirmation.",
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
