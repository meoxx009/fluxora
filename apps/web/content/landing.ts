import type { LucideIcon } from "lucide-react";
import {
  Calculator,
  Compass,
  FileText,
  Gauge,
  Package,
  Scale,
  SearchX,
  ShieldAlert,
  TrendingDown,
} from "lucide-react";

export interface NavLinkItem {
  label: string;
  href: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Modules", href: "#modules" },
  { label: "FAQ", href: "#faq" },
];

export const HERO_SAMPLE = {
  ideaLabel: "Perfume brand · Jaipur",
  budgetInr: 200000,
  worstP10: -15000,
  likelyP50: 35000,
  bestP90: 60000,
  breakEvenUnits: 420,
} as const;

export interface ProblemPoint {
  title: string;
  description: string;
  Icon: LucideIcon;
}

export const PROBLEM_POINTS: readonly ProblemPoint[] = [
  {
    title: "Picking a niche without signal",
    description:
      "First orders often go into products chosen by guesswork instead of comparing search interest, local competition, and budget fit side by side.",
    Icon: SearchX,
  },
  {
    title: "Skipping unit economics",
    description:
      "Packaging, shipping, payment fees, returns, and ad spend quickly compress margins when founders never test price or cost shifts first.",
    Icon: TrendingDown,
  },
  {
    title: "Discovering rules & suppliers too late",
    description:
      "Registrations, state requirements, and minimum order quantities can stall a launch after money is already committed to inventory.",
    Icon: ShieldAlert,
  },
];

export interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  module: string;
}

export const WORKFLOW_STEPS: readonly WorkflowStep[] = [
  {
    number: "01",
    title: "Choose an idea",
    description:
      "Start with your business type, city, and budget (₹50K–₹5L). Review top niches with signal provenance and validation steps.",
    module: "Opportunity Radar Lite",
  },
  {
    number: "02",
    title: "Plan the money",
    description:
      "Enter selling price, unit cost, fees, returns, fixed costs, and ad spend to see contribution margin, break-even units, and payback.",
    module: "Finance Planner",
  },
  {
    number: "03",
    title: "Simulate the decision",
    description:
      "Stress-test price, cost, ad budget, and demand drops to compare Worst (P10), Likely (P50), and Best (P90) profit ranges.",
    module: "Decision Simulator",
  },
];

export interface ModuleItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  hero?: boolean;
  Icon: LucideIcon;
}

export const MVP_MODULES: readonly ModuleItem[] = [
  {
    id: "radar",
    title: "Opportunity Radar Lite",
    description:
      "Scores curated niches against your budget and city using search interest, local competition gap, and supplier availability — every signal tagged live, cached, or sample.",
    tag: "Hero feature",
    hero: true,
    Icon: Compass,
  },
  {
    id: "simulator",
    title: "Decision Simulator",
    description:
      "Runs instant what-if scenarios in your browser to show P10, P50, and P90 profit ranges, sensitivity, and break-even units under editable assumptions.",
    tag: "Hero feature",
    hero: true,
    Icon: Gauge,
  },
  {
    id: "finance",
    title: "Finance Planner",
    description:
      "Breaks down contribution margin, payment fees, returns, monthly profit, and payback period before you place a first inventory order.",
    tag: "MVP module",
    Icon: Calculator,
  },
  {
    id: "legal",
    title: "Legal & Compliance Checklist",
    description:
      "Deterministic, rule-based steps by category and state with official government links and last-verified dates. Guidance, not legal advice.",
    tag: "MVP module",
    Icon: Scale,
  },
  {
    id: "suppliers",
    title: "Supplier Shortlist",
    description:
      "Curated starting list from public sources with category, city, and MOQ filters. Not a quality guarantee.",
    tag: "MVP module",
    Icon: Package,
  },
  {
    id: "blueprint",
    title: "Business Blueprint PDF",
    description:
      "Compiles your saved Radar, Finance, Simulator, Legal, and Supplier selections into a shareable report behind explicit confirmation.",
    tag: "MVP module",
    Icon: FileText,
  },
];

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
      "No. Every financial output is an estimate or range based on editable assumptions. Worse/Best values represent the 10th and 90th percentiles, not absolute extremes.",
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
