import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Calculator,
  Compass,
  FileText,
  Gauge,
  Package,
  Scale,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  Truck,
  Database,
  Lock,
  Sparkles,
} from "lucide-react";

export interface NavLinkItem {
  label: string;
  href: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Modules", href: "#modules" },
  { label: "Simulator", href: "#simulator-preview" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export const HERO_META = {
  ideaLabel: "Perfume brand · Jaipur",
  budgetInr: 200000,
} as const;

export const MARQUEE_WORDS = [
  "DISCOVER",
  "VALIDATE",
  "CALCULATE",
  "SIMULATE",
  "PLAN",
  "DECIDE",
] as const;

export interface ProblemPoint {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  Icon: LucideIcon;
}

export const PROBLEM_POINTS: readonly ProblemPoint[] = [
  {
    id: "market",
    title: "Market research",
    shortLabel: "No signal check",
    description: "Picking a niche on gut feeling instead of comparing signals and budget fit.",
    Icon: SearchX,
  },
  {
    id: "finance",
    title: "Financial planning",
    shortLabel: "Missing unit math",
    description: "Ignoring payment fees, packaging, returns, and ad spend before ordering stock.",
    Icon: TrendingDown,
  },
  {
    id: "risk",
    title: "Risk analysis",
    shortLabel: "Single-point guesses",
    description: "Testing one hopeful spreadsheet number instead of P10/P50/P90 downside ranges.",
    Icon: Activity,
  },
  {
    id: "suppliers",
    title: "Supplier research",
    shortLabel: "MOQ blind spots",
    description: "Committing capital before comparing minimum order quantities and source options.",
    Icon: Truck,
  },
  {
    id: "legal",
    title: "Legal preparation",
    shortLabel: "Late compliance",
    description: "Discovering registrations and category rules only after inventory is purchased.",
    Icon: ShieldAlert,
  },
];

export interface WorkflowStep {
  number: string;
  title: string;
  module: string;
  description: string;
  previewEyebrow: string;
  previewTitle: string;
  previewBullets: readonly string[];
  href: string;
  ctaLabel: string;
  Icon: LucideIcon;
}

export const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    number: "01",
    title: "Opportunity Radar",
    module: "Signal comparison",
    description:
      "Compare curated niches inside one category using shared-scale Trends, budget fit, and keyword-matched supplier signals — unavailable items are never faked as zero.",
    previewEyebrow: "STEP 01 · RADAR",
    previewTitle: "Rank niches fairly on available signals",
    previewBullets: [
      "Single shared-scale Trends call per category (7-day cache)",
      "Requires ≥ 2 common signals & ≥ 40% total weight",
      "Every signal carries live, cached, or unavailable provenance",
    ],
    href: "/demo/radar",
    ctaLabel: "Open Radar demo",
    Icon: Compass,
  },
  {
    number: "02",
    title: "Finance Planner",
    module: "Unit economics",
    description:
      "Enter selling price, landed unit cost, blended payment fees, return loss, fixed costs, ad spend, and one-time startup items to see true break-even and payback.",
    previewEyebrow: "STEP 02 · FINANCE",
    previewTitle: "One honest equation for every rupee",
    previewBullets: [
      "Derived orders: (A / CPC + organic) × conversion rate",
      "Returns-adjusted Profit shared identically with Simulator",
      "Clear negative loss warnings — never sugarcoated",
    ],
    href: "/demo/finance",
    ctaLabel: "Open Finance demo",
    Icon: Calculator,
  },
  {
    number: "03",
    title: "Decision Simulator",
    module: "5,000-run Web Worker",
    description:
      "Adjust price, ad budget, unit cost, and demand drop sliders to inspect P10 Worst*, P50 Likely, P90 Best*, profit probability, and tornado sensitivity instantaneously.",
    previewEyebrow: "STEP 03 · SIMULATOR",
    previewTitle: "Stress-test before spending inventory budget",
    previewBullets: [
      "Seeded Mulberry32 Monte Carlo (5,000 runs) in browser worker",
      "Setting min = mode = max matches Finance Planner exactly",
      "Tornado chart highlights which assumption moves profit most",
    ],
    href: "/demo/simulator",
    ctaLabel: "Open Simulator demo",
    Icon: Gauge,
  },
  {
    number: "04",
    title: "Legal & Compliance",
    module: "Rule-based checklist",
    description:
      "Answer deterministic Yes / No / Not sure questions to filter category and state rules backed by official government links and last-verified dates.",
    previewEyebrow: "STEP 04 · LEGAL",
    previewTitle: "Structured guidance, never LLM-invented law",
    previewBullets: [
      "Closed allowlist evaluator — zero free-text code execution",
      "Official URLs and last_verified timestamps on every row",
      "Explicitly labelled guidance, not legal advice",
    ],
    href: "/demo/legal",
    ctaLabel: "Open Legal demo",
    Icon: Scale,
  },
  {
    number: "05",
    title: "Supplier Shortlist",
    module: "Public-source directory",
    description:
      "Filter curated supplier candidates by category, state, city, and MOQ. Save a per-idea shortlist without fabricated quality ratings or fake verification badges.",
    previewEyebrow: "STEP 05 · SUPPLIERS",
    previewTitle: "Honest starting vendors with source links",
    previewBullets: [
      "Blank MOQ or price displays 'Not listed' (never 0)",
      "Source URL and collection date shown on every row",
      "Curated from public sources — not a quality guarantee",
    ],
    href: "/demo/suppliers",
    ctaLabel: "Open Suppliers demo",
    Icon: Package,
  },
  {
    number: "06",
    title: "Business Blueprint",
    module: "Confirmed PDF export",
    description:
      "Compile saved module snapshots into a crisp shareable PDF with rendered ₹ typography, optional grounded AI explanation, and explicit export confirmation.",
    previewEyebrow: "STEP 06 · BLUEPRINT",
    previewTitle: "Saved results only — zero backend recomputation",
    previewBullets: [
      "Flags out-of-date simulations if Finance changed later",
      "AI explainer rejects any number absent from saved data",
      "Missing modules honestly state 'Not done yet'",
    ],
    href: "/demo/blueprint",
    ctaLabel: "Open Blueprint demo",
    Icon: FileText,
  },
];

export interface ModuleItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  href: string;
  cursorLabel: string;
  hero?: boolean;
  span: "wide" | "narrow";
  Icon: LucideIcon;
}

export const MVP_MODULES: readonly ModuleItem[] = [
  {
    id: "simulator",
    title: "Decision Simulator",
    description:
      "Instant 5,000-run Web Worker showing P10, P50, and P90 profit ranges, break-even orders, probability of profit, and sensitivity tornado.",
    tag: "Core engine",
    href: "/demo/simulator",
    cursorLabel: "SIMULATE",
    hero: true,
    span: "wide",
    Icon: Gauge,
  },
  {
    id: "radar",
    title: "Opportunity Radar Lite",
    description:
      "Scores niches in a category using shared-scale Trends, budget fit, and keyword-matched supplier availability with explicit provenance.",
    tag: "Signal tool",
    href: "/demo/radar",
    cursorLabel: "EXPLORE",
    hero: true,
    span: "narrow",
    Icon: Compass,
  },
  {
    id: "finance",
    title: "Finance Planner",
    description:
      "Breaks down contribution margin, fees, return loss, monthly profit/loss, and one-time startup budget items before your first order.",
    tag: "Browser math",
    href: "/demo/finance",
    cursorLabel: "OPEN",
    span: "narrow",
    Icon: Calculator,
  },
  {
    id: "blueprint",
    title: "Business Blueprint PDF",
    description:
      "Compiles saved module results into a clean report with ₹ rendering and a strictly grounded Gemini explanation behind confirmation.",
    tag: "PDF + AI",
    href: "/demo/blueprint",
    cursorLabel: "VIEW",
    span: "wide",
    Icon: FileText,
  },
  {
    id: "legal",
    title: "Legal & Compliance Checklist",
    description:
      "Deterministic rule-based steps by category and state with official links and last-verified dates. Guidance, not legal advice.",
    tag: "Rule-based",
    href: "/demo/legal",
    cursorLabel: "OPEN",
    span: "wide",
    Icon: Scale,
  },
  {
    id: "suppliers",
    title: "Supplier Shortlist",
    description:
      "Curated public-source starting directory filtered by category, state, city, and MOQ. Never claims verified quality.",
    tag: "Public sources",
    href: "/demo/suppliers",
    cursorLabel: "EXPLORE",
    span: "narrow",
    Icon: Package,
  },
];

export interface TrustPillar {
  title: string;
  description: string;
  Icon: LucideIcon;
}

export const TRUST_PILLARS: readonly TrustPillar[] = [
  {
    title: "Single-source browser math",
    description:
      "All Finance and Simulator equations run deterministically in TypeScript inside a Web Worker. The backend never recomputes or drifts from your numbers.",
    Icon: ShieldCheck,
  },
  {
    title: "Owner-only data isolation",
    description:
      "Row Level Security is enabled on every Supabase table, paired with explicit consent capture before accessing any workspace route.",
    Icon: Lock,
  },
  {
    title: "Explicit provenance labels",
    description:
      "Every signal and input displays whether it is live, cached, sample data, or an editable assumption. Unavailable signals are never faked as zero.",
    Icon: Database,
  },
  {
    title: "Grounded AI only",
    description:
      "Gemini never produces numbers, legal rules, or supplier facts. Unverified numbers in generated explanations are automatically rejected.",
    Icon: Sparkles,
  },
];

export interface PricingTier {
  id: string;
  name: string;
  priceLabel: string;
  badge: string;
  highlight?: boolean;
  description: string;
  features: readonly string[];
  ctaLabel: string;
  ctaHref: string;
}

export const PRICING_TIERS: Record<"founders" | "incubators", readonly PricingTier[]> = {
  founders: [
    {
      id: "prototype",
      name: "Prototype Access",
      priceLabel: "₹0",
      badge: "Available now",
      highlight: true,
      description:
        "Explore the full offline /demo walkthrough or create an account to save ideas during the hackathon prototype phase.",
      features: [
        "Offline Jaipur perfume guest demo (no login)",
        "Finance Planner & 5,000-run Web Worker Simulator",
        "Legal checklist & supplier shortlist structure",
        "Saved Blueprint PDF export preview",
      ],
      ctaLabel: "Try the demo",
      ctaHref: "/demo",
    },
    {
      id: "future-pro",
      name: "Founder Pro (Planned)",
      priceLabel: "TBD",
      badge: "Pricing not finalized",
      description:
        "Future commercial tier once curated regional datasets and live market integrations graduate beyond prototype stage.",
      features: [
        "Expanded multi-state legal & supplier packs",
        "Higher live Radar refresh allowances",
        "Multiple saved scenario comparisons per idea",
        "Final pricing will be published after pilot feedback",
      ],
      ctaLabel: "Create free account",
      ctaHref: "/signup",
    },
  ],
  incubators: [
    {
      id: "ecell-pilot",
      name: "E-Cell / Incubator Pilot",
      priceLabel: "TBD",
      badge: "Pilot discussions",
      highlight: true,
      description:
        "Designed for campus E-cells and early-stage incubators screening first-time D2C cohorts. No commercial pricing is locked yet.",
      features: [
        "Fast idea screening via shared Decision Simulator",
        "Honest range-based outputs (P10 / P50 / P90)",
        "Consistent Blueprint PDF format for mentor reviews",
        "Self-hosted / custom pilot scope discussed directly",
      ],
      ctaLabel: "Try the demo",
      ctaHref: "/demo",
    },
  ],
};

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "guarantee",
    question: "Does FLUXORA guarantee profit or business success?",
    answer:
      "No. Every financial output is an estimate or range based on editable assumptions. Worst/Best values represent the 10th and 90th percentiles, not absolute extremes.",
  },
  {
    id: "provenance",
    question: "Where does the data come from?",
    answer:
      "Every data point displays its provenance: live, cached, sample data, or assumption. Google Trends reflects relative interest, not exact product demand.",
  },
  {
    id: "legal",
    question: "Is the legal checklist considered legal advice?",
    answer:
      "No. It provides deterministic guidance from a rule-based checklist with official links and last-verified dates. Always confirm requirements with a CA or lawyer.",
  },
  {
    id: "suppliers",
    question: "Are listed suppliers verified for product quality?",
    answer:
      "No. Suppliers are curated from public sources as a starting point only. Always request samples and verify terms directly before ordering.",
  },
  {
    id: "ai",
    question: "Does AI invent numbers or legal rules?",
    answer:
      "No. Calculations run deterministically in code, and legal steps come from structured rules. AI is used strictly to explain existing results in plain language.",
  },
  {
    id: "demo",
    question: "Can I try FLUXORA without creating an account?",
    answer:
      "Yes. Guest demo mode uses offline sample data for the Jaipur perfume example (₹2,00,000 budget) and labels itself clearly.",
  },
];
