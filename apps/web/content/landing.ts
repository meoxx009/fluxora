import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Compass,
  Database,
  Gauge,
  Lock,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Truck,
  CheckCircle2,
} from "lucide-react";

export interface NavLinkItem {
  label: string;
  href: string;
}

export const NAV_LINKS: readonly NavLinkItem[] = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Why FLUXORA", href: "#why-fluxora" },
  { label: "FAQ", href: "#faq" },
];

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
  description: string;
  Icon: LucideIcon;
}

export const PROBLEM_POINTS: readonly ProblemPoint[] = [
  {
    id: "market",
    title: "Market Research",
    description: "Picking a niche on gut feeling without comparing demand signals and budget fit.",
    Icon: SearchX,
  },
  {
    id: "finance",
    title: "Financial Planning",
    description: "Skipping fees, packaging, returns, and ad spend before committing stock.",
    Icon: TrendingDown,
  },
  {
    id: "risk",
    title: "Risk Analysis",
    description: "Relying on one optimistic number instead of P10/P50/P90 downside ranges.",
    Icon: Activity,
  },
  {
    id: "suppliers",
    title: "Supplier Research",
    description: "Ordering early without checking minimum order quantities and public sources.",
    Icon: Truck,
  },
  {
    id: "legal",
    title: "Legal Preparation",
    description: "Finding out about state rules and registrations after money is already spent.",
    Icon: ShieldAlert,
  },
];

export interface WorkflowStage {
  number: string;
  title: string;
  summary: string;
  detail: string;
  Icon: LucideIcon;
}

export const WORKFLOW_STAGES: readonly WorkflowStage[] = [
  {
    number: "01",
    title: "Discover and Validate",
    summary: "Compare curated options honestly before picking a direction.",
    detail:
      "Start with category, city, and budget to review transparent signals — unavailable data is never faked as zero.",
    Icon: Compass,
  },
  {
    number: "02",
    title: "Calculate and Simulate",
    summary: "Model unit economics and test downside shifts instantaneously.",
    detail:
      "See contribution margin, break-even orders, and P10/P50/P90 profit ranges powered by one deterministic browser engine.",
    Icon: Gauge,
  },
  {
    number: "03",
    title: "Plan and Decide",
    summary: "Organize compliance steps, starting vendors, and your final plan.",
    detail:
      "Follow official links, shortlist public-source suppliers, and export a saved Blueprint only when you confirm.",
    Icon: CheckCircle2,
  },
];

export interface PhilosophyStage {
  number: string;
  label: string;
  description: string;
}

export const PHILOSOPHY_STAGES: readonly PhilosophyStage[] = [
  {
    number: "01",
    label: "VALIDATE",
    description: "Understand the opportunity before spending.",
  },
  {
    number: "02",
    label: "CALCULATE",
    description: "Know your costs, contribution margin, and break-even.",
  },
  {
    number: "03",
    label: "DECIDE",
    description: "Understand risk and prepare your next move.",
  },
];

export interface TrustPillar {
  id: string;
  title: string;
  description: string;
  toneClass: string;
  Icon: LucideIcon;
}

export const TRUST_PILLARS: readonly TrustPillar[] = [
  {
    id: "single-source",
    title: "Single-source browser math",
    description:
      "Finance and Simulator formulas run deterministically in TypeScript inside a Web Worker. Zero backend recomputation.",
    toneClass: "bg-trust-1",
    Icon: ShieldCheck,
  },
  {
    id: "isolation",
    title: "Owner-only data isolation",
    description:
      "Row Level Security isolates every user table in Postgres, gated behind explicit consent capture.",
    toneClass: "bg-trust-2",
    Icon: Lock,
  },
  {
    id: "provenance",
    title: "Explicit provenance labels",
    description:
      "Every signal is labelled live, cached, sample, or assumption. Missing sources stay marked unavailable.",
    toneClass: "bg-trust-3",
    Icon: Database,
  },
  {
    id: "grounded-ai",
    title: "Grounded AI only",
    description:
      "AI never invents numbers, legal rules, or supplier facts. Unverified figures are automatically rejected.",
    toneClass: "bg-trust-4",
    Icon: Sparkles,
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
];
