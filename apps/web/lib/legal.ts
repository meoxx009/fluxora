/**
 * Pure Legal & Compliance checklist helpers (RULES.md #5, #14).
 * Zero eval, zero free-text parsing, zero fabricated legal rules or links.
 */

export const LEGAL_DISCLAIMER = "Guidance, not legal advice. Confirm with a CA or lawyer." as const;

export const LEGAL_CATEGORIES = ["cosmetics", "apparel", "food"] as const;
export type LegalCategory = (typeof LEGAL_CATEGORIES)[number];

export const LEGAL_CATEGORY_LABELS: Record<LegalCategory, string> = {
  cosmetics: "Cosmetics (incl. perfume)",
  apparel: "Apparel",
  food: "Food",
};

/**
 * Closed allowlist of applies_if condition tokens (must stay identical to
 * apps/api/scripts/import_legal_rules.py ALLOWED_APPLIES_IF).
 */
export const LEGAL_CONDITION_KEYS = [
  "sells_online",
  "sells_on_marketplace",
  "interstate_sales",
  "manufactures_own",
  "contract_manufactured",
  "imports_goods",
  "exports_goods",
  "has_physical_store",
  "hires_employees",
  "uses_brand_name",
  "turnover_above_gst_threshold",
] as const;

export type LegalConditionKey = (typeof LEGAL_CONDITION_KEYS)[number];
export type LegalConditionAnswer = "yes" | "no" | "not_sure";
export type LegalConditionAnswers = Partial<Record<LegalConditionKey, LegalConditionAnswer>>;

export interface LegalConditionDefinition {
  key: LegalConditionKey;
  label: string;
  helper: string;
}

export const LEGAL_CONDITIONS: readonly LegalConditionDefinition[] = [
  {
    key: "sells_online",
    label: "Sells directly online",
    helper: "Own D2C website or online store.",
  },
  {
    key: "sells_on_marketplace",
    label: "Sells on third-party marketplaces",
    helper: "Lists products on external marketplaces.",
  },
  {
    key: "interstate_sales",
    label: "Ships or sells across state borders",
    helper: "Delivers orders outside your home state.",
  },
  {
    key: "manufactures_own",
    label: "Manufactures products in-house",
    helper: "Produces goods directly at your own facility.",
  },
  {
    key: "contract_manufactured",
    label: "Uses third-party / contract manufacturing",
    helper: "Another manufacturer makes products for your brand.",
  },
  {
    key: "imports_goods",
    label: "Imports raw materials or finished goods",
    helper: "Sources materials or products from outside India.",
  },
  {
    key: "exports_goods",
    label: "Exports outside India",
    helper: "Ships finished products to international buyers.",
  },
  {
    key: "has_physical_store",
    label: "Operates a physical retail store or kiosk",
    helper: "Sells in person from a shop, studio, or kiosk.",
  },
  {
    key: "hires_employees",
    label: "Hires employees",
    helper: "Employs staff beyond a solo founder.",
  },
  {
    key: "uses_brand_name",
    label: "Sells under a brand name or logo",
    helper: "Markets products under a distinct brand identity.",
  },
  {
    key: "turnover_above_gst_threshold",
    label: "Turnover exceeds applicable GST threshold",
    helper: "Confirm the current threshold with a CA or official portal.",
  },
];

const CONDITION_KEY_SET = new Set<string>(LEGAL_CONDITION_KEYS);
const VALID_ANSWER_SET = new Set<string>(["yes", "no", "not_sure"]);

export const CONDITION_LABEL_BY_KEY: Record<LegalConditionKey, string> = LEGAL_CONDITIONS.reduce(
  (acc, item) => {
    acc[item.key] = item.label;
    return acc;
  },
  {} as Record<LegalConditionKey, string>,
);

export interface LegalRuleRow {
  id: string;
  category: LegalCategory;
  state: string;
  step_order: number;
  title: string;
  description: string;
  authority: string;
  official_link: string;
  applies_if: string | null;
  last_verified: string;
}

export interface ParsedAppliesIf {
  tokens: LegalConditionKey[];
  invalidTokens: string[];
}

/**
 * Parse applies_if strictly against the closed allowlist.
 * Zero eval, zero free-text evaluation.
 */
export function parseAppliesIf(raw: string | null | undefined): ParsedAppliesIf {
  const cleaned = (raw ?? "").trim();
  if (!cleaned) {
    return { tokens: [], invalidTokens: [] };
  }

  const tokens: LegalConditionKey[] = [];
  const invalidTokens: string[] = [];
  const seen = new Set<string>();

  for (const part of cleaned.split(";")) {
    const token = part.trim().toLowerCase();
    if (!token) {
      invalidTokens.push("(empty segment)");
      continue;
    }
    if (!CONDITION_KEY_SET.has(token)) {
      invalidTokens.push(token);
      continue;
    }
    if (!seen.has(token)) {
      seen.add(token);
      tokens.push(token as LegalConditionKey);
    }
  }

  return { tokens, invalidTokens };
}

export function sanitizeConditionAnswers(raw: unknown): LegalConditionAnswers {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const out: LegalConditionAnswers = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (CONDITION_KEY_SET.has(k) && typeof v === "string" && VALID_ANSWER_SET.has(v)) {
      out[k as LegalConditionKey] = v as LegalConditionAnswer;
    }
  }
  return out;
}

export type RuleApplicabilityStatus = "applies" | "may_apply" | "hidden" | "unknown";

export interface EvaluatedLegalRule {
  rule: LegalRuleRow;
  status: RuleApplicabilityStatus;
  conditions: LegalConditionKey[];
  unresolvedConditions: LegalConditionKey[];
  noConditions: LegalConditionKey[];
  invalidTokens: string[];
}

/**
 * Approved applicability semantics:
 * - No conditions -> "applies"
 * - Any unknown/malformed condition token -> "unknown" (defensive guard; excluded from list)
 * - At least one condition explicitly "no" -> "hidden"
 * - All conditions explicitly "yes" -> "applies"
 * - Otherwise (unanswered or "not_sure") -> "may_apply"
 */
export function evaluateRuleApplicability(
  rule: LegalRuleRow,
  answers: LegalConditionAnswers,
): EvaluatedLegalRule {
  const { tokens, invalidTokens } = parseAppliesIf(rule.applies_if);

  if (invalidTokens.length > 0) {
    return {
      rule,
      status: "unknown",
      conditions: tokens,
      unresolvedConditions: [],
      noConditions: [],
      invalidTokens,
    };
  }

  if (tokens.length === 0) {
    return {
      rule,
      status: "applies",
      conditions: [],
      unresolvedConditions: [],
      noConditions: [],
      invalidTokens: [],
    };
  }

  const noConditions = tokens.filter((k) => answers[k] === "no");
  if (noConditions.length > 0) {
    return {
      rule,
      status: "hidden",
      conditions: tokens,
      unresolvedConditions: tokens.filter((k) => answers[k] !== "yes" && answers[k] !== "no"),
      noConditions,
      invalidTokens: [],
    };
  }

  const unresolvedConditions = tokens.filter((k) => answers[k] !== "yes");
  if (unresolvedConditions.length === 0) {
    return {
      rule,
      status: "applies",
      conditions: tokens,
      unresolvedConditions: [],
      noConditions: [],
      invalidTokens: [],
    };
  }

  return {
    rule,
    status: "may_apply",
    conditions: tokens,
    unresolvedConditions,
    noConditions: [],
    invalidTokens: [],
  };
}

export interface GroupedLegalRules {
  applies: EvaluatedLegalRule[];
  mayApply: EvaluatedLegalRule[];
  hidden: EvaluatedLegalRule[];
  unknown: EvaluatedLegalRule[];
}

export function groupLegalRules(
  rules: readonly LegalRuleRow[],
  category: LegalCategory,
  selectedState: string,
  answers: LegalConditionAnswers,
): GroupedLegalRules {
  const stateLower = selectedState.trim().toLowerCase();
  const filtered = rules
    .filter((rule) => {
      if (rule.category !== category) return false;
      const ruleState = rule.state.trim().toLowerCase();
      if (stateLower === "all") {
        return ruleState === "all";
      }
      return ruleState === "all" || ruleState === stateLower;
    })
    .slice()
    .sort((a, b) => a.step_order - b.step_order || a.title.localeCompare(b.title));

  const grouped: GroupedLegalRules = {
    applies: [],
    mayApply: [],
    hidden: [],
    unknown: [],
  };

  for (const rule of filtered) {
    const evaluated = evaluateRuleApplicability(rule, answers);
    if (evaluated.status === "applies") {
      grouped.applies.push(evaluated);
    } else if (evaluated.status === "may_apply") {
      grouped.mayApply.push(evaluated);
    } else if (evaluated.status === "hidden") {
      grouped.hidden.push(evaluated);
    } else {
      grouped.unknown.push(evaluated);
    }
  }

  return grouped;
}

export function getAvailableStates(rules: readonly LegalRuleRow[]): string[] {
  const states = new Set<string>();
  for (const rule of rules) {
    const trimmed = rule.state.trim();
    if (trimmed && trimmed.toUpperCase() !== "ALL") {
      states.add(trimmed);
    }
  }
  return ["ALL", ...Array.from(states).sort((a, b) => a.localeCompare(b))];
}

/**
 * Map a free-text business_type (e.g. "Perfume & cosmetics (D2C)") to a DB category.
 * Perfume maps to cosmetics per approved spec.
 */
export function inferLegalCategory(businessType: string): LegalCategory | null {
  const text = businessType.trim().toLowerCase();
  if (!text) return null;
  if (
    text.includes("perfume") ||
    text.includes("fragrance") ||
    text.includes("cosmetic") ||
    text.includes("skincare") ||
    text.includes("beauty") ||
    text.includes("attar")
  ) {
    return "cosmetics";
  }
  if (
    text.includes("apparel") ||
    text.includes("clothing") ||
    text.includes("fashion") ||
    text.includes("garment") ||
    text.includes("textile")
  ) {
    return "apparel";
  }
  if (
    text.includes("food") ||
    text.includes("beverage") ||
    text.includes("snack") ||
    text.includes("bakery") ||
    text.includes("nutrition") ||
    text.includes("spice")
  ) {
    return "food";
  }
  return null;
}

export function inferStateOption(city: string, availableStates: readonly string[]): string {
  const lower = city.trim().toLowerCase();
  if (!lower) return "ALL";
  for (const state of availableStates) {
    if (state !== "ALL" && lower.includes(state.toLowerCase())) {
      return state;
    }
  }
  return "ALL";
}

export function computeLegalProgress(
  rules: readonly EvaluatedLegalRule[],
  doneByRuleId: Record<string, boolean>,
): { done: number; total: number; percent: number } {
  const total = rules.length;
  if (total === 0) {
    return { done: 0, total: 0, percent: 0 };
  }
  const done = rules.filter((item) => doneByRuleId[item.rule.id] === true).length;
  return {
    done,
    total,
    percent: Math.round((done / total) * 100),
  };
}
