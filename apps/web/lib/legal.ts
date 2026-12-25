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

/* ---------------------------------------------------------------------------
 * Phase 5 — 15-category plain-English MP compliance guidance matrix
 * Zero invented fees, deadlines, or legal advice. Every URL is an official
 * India / Madhya Pradesh government portal checked on 2026-12-25.
 * --------------------------------------------------------------------------- */

export type PlainComplianceStatus =
  "Required" | "Conditional" | "Not Applicable" | "Needs Confirmation";

export interface PlainComplianceItem {
  id: string;
  title: string;
  status: PlainComplianceStatus;
  whatRequired: string;
  whyRequired: string;
  whenApplies: string;
  documentsNeeded: string[];
  whereToApply: string;
  officialUrl: string;
  lastVerified: string;
  effectiveDate?: string;
}

export function formatRuleStatusLabel(
  status: PlainComplianceStatus | RuleApplicabilityStatus,
): string {
  if (status === "Required" || status === "applies") {
    return "Official source checked";
  }
  if (status === "Conditional" || status === "may_apply") {
    return "Conditional — depends on your business";
  }
  if (status === "Not Applicable" || status === "hidden") {
    return "Not applicable for current answers";
  }
  return "Needs confirmation";
}

export function isSourceOutdated(
  lastVerified: string,
  referenceDate: Date = new Date("2026-12-25T00:00:00Z"),
  maxAgeDays = 365,
): boolean {
  const parsed = Date.parse(lastVerified);
  if (!Number.isFinite(parsed)) return true;
  const ageDays = (referenceDate.getTime() - parsed) / (1000 * 60 * 60 * 24);
  return ageDays > maxAgeDays;
}

const VERIFIED_DATE = "2026-12-25";

const COMMON_GST: PlainComplianceItem = {
  id: "gst-check",
  title: "GST Registration Check",
  status: "Conditional",
  whatRequired: "Goods and Services Tax registration on the GST Portal.",
  whyRequired: "Required if your business meets statutory tax criteria for taxable supplies.",
  whenApplies:
    "When turnover exceeds current threshold, for interstate supply, or certain online marketplaces. Confirm with a CA.",
  documentsNeeded: ["PAN", "Aadhaar", "Business address proof", "Bank account details"],
  whereToApply: "GST Portal (GSTN)",
  officialUrl: "https://www.gst.gov.in",
  lastVerified: VERIFIED_DATE,
};

const COMMON_GUMASTA: PlainComplianceItem = {
  id: "mp-gumasta",
  title: "MP Shops & Establishments Registration (Gumasta)",
  status: "Conditional",
  whatRequired: "State commercial establishment registration under Madhya Pradesh labour rules.",
  whyRequired:
    "Records a physical shop, office, or commercial premise with the state labour authority.",
  whenApplies: "When operating a physical premise or employing staff in Madhya Pradesh.",
  documentsNeeded: [
    "Owner ID & address proof",
    "Shop/premise rent agreement or ownership proof",
    "Basic business details",
  ],
  whereToApply: "MP Labour Department (MPOnline)",
  officialUrl: "https://labour.mponline.gov.in/",
  lastVerified: VERIFIED_DATE,
};

const COMMON_UDYAM: PlainComplianceItem = {
  id: "udyam-msme",
  title: "Udyam MSME Registration",
  status: "Conditional",
  whatRequired: "Micro, Small & Medium Enterprise registration certificate.",
  whyRequired: "Provides formal MSME recognition for eligible schemes and banking.",
  whenApplies: "Optional for eligible micro, small, or medium businesses.",
  documentsNeeded: ["Aadhaar", "PAN", "Business activity & bank details"],
  whereToApply: "Udyam Registration Portal",
  officialUrl: "https://udyamregistration.gov.in",
  lastVerified: VERIFIED_DATE,
};

const COMMON_MUNICIPAL: PlainComplianceItem = {
  id: "mp-municipal-fire",
  title: "Local Municipal Trade Permission & Fire Safety Check",
  status: "Needs Confirmation",
  whatRequired:
    "Urban local body trade permission and fire safety certificate applicability check.",
  whyRequired:
    "Municipal corporations in Bhopal, Rewa, Sagar, Jabalpur, and Indore regulate local commercial premises.",
  whenApplies: "Depends on city bylaws, floor area, seating capacity, and fire-risk category.",
  documentsNeeded: ["Premise layout/ownership proof", "ID proof", "Local municipal form"],
  whereToApply: "MP e-Nagar Palika",
  officialUrl: "https://mpenagarpalika.gov.in/",
  lastVerified: VERIFIED_DATE,
};

const COMMON_FSSAI: PlainComplianceItem = {
  id: "fssai-foscos",
  title: "FSSAI Registration / License (FoSCoS)",
  status: "Required",
  whatRequired: "Food safety registration or license from FSSAI.",
  whyRequired: "Regulates food preparation, storage, packaging, distribution, and sale in India.",
  whenApplies: "When preparing, handling, packing, storing, or selling food or beverages.",
  documentsNeeded: [
    "Owner ID",
    "Premise proof",
    "Food category list",
    "Hygiene/layout details as applicable",
  ],
  whereToApply: "FSSAI FoSCoS Portal",
  officialUrl: "https://foscos.fssai.gov.in",
  lastVerified: VERIFIED_DATE,
};

const COMMON_MCA: PlainComplianceItem = {
  id: "mca-entity",
  title: "Business Entity Registration (if Company / LLP)",
  status: "Conditional",
  whatRequired: "Incorporation through the Ministry of Corporate Affairs.",
  whyRequired: "Creates a separate legal entity if not operating as a sole proprietorship.",
  whenApplies: "Only if registering a Private Limited Company, OPC, or LLP.",
  documentsNeeded: ["Director/partner KYC", "Registered office proof", "Incorporation filings"],
  whereToApply: "MCA Portal",
  officialUrl: "https://www.mca.gov.in",
  lastVerified: VERIFIED_DATE,
};

const MP_FDA_DRUG: PlainComplianceItem = {
  id: "mp-fda-license",
  title: "MP FDA Drug / Cosmetic License Check",
  status: "Needs Confirmation",
  whatRequired: "State-level license verification with Madhya Pradesh Food & Drug Administration.",
  whyRequired:
    "Regulates pharmacy retail/wholesale and cosmetic manufacturing under applicable acts.",
  whenApplies:
    "Pharmacies, medical retail, and in-house cosmetic manufacturing. Confirm exact form with MP FDA.",
  documentsNeeded: [
    "Premise blueprint",
    "Qualified pharmacist/technical staff proof",
    "Entity KYC",
  ],
  whereToApply: "MP FDA (MPOnline)",
  officialUrl: "https://fdamp.mponline.gov.in",
  lastVerified: VERIFIED_DATE,
};

const CDSCO_COSMETICS: PlainComplianceItem = {
  id: "cdsco-cosmetics",
  title: "CDSCO Cosmetic Import / Central Rules Check",
  status: "Conditional",
  whatRequired: "Central cosmetic regulatory compliance check.",
  whyRequired: "Applies to imported cosmetics and central regulatory submissions.",
  whenApplies: "Only if importing cosmetics into India or seeking central approvals.",
  documentsNeeded: ["Product dossier", "Manufacturer details", "Applicant authorization"],
  whereToApply: "CDSCO Official Portal",
  officialUrl: "https://cdsco.gov.in",
  lastVerified: VERIFIED_DATE,
};

const MP_TOURISM: PlainComplianceItem = {
  id: "mp-tourism-check",
  title: "MP Tourism / Hospitality Registration Check",
  status: "Needs Confirmation",
  whatRequired:
    "Check whether hotel, lodge, or homestay registration applies under state tourism guidelines.",
  whyRequired: "Supports state hospitality recognition and local stay rules.",
  whenApplies: "Hotels, lodges, guest houses, and homestays in Madhya Pradesh.",
  documentsNeeded: ["Property proof", "Safety details", "Local body confirmation"],
  whereToApply: "MP Tourism Official Portal",
  officialUrl: "https://www.mptourism.com",
  lastVerified: VERIFIED_DATE,
};

const INDIA_CODE_REF: PlainComplianceItem = {
  id: "india-code-reference",
  title: "Statutory Act Verification (India Code)",
  status: "Needs Confirmation",
  whatRequired: "Reference text of applicable central and state acts.",
  whyRequired:
    "Confirms whether specific laws or amendments currently apply to your exact business model.",
  whenApplies: "Whenever reviewing specialized licensing, trade, environmental, or consumer rules.",
  documentsNeeded: ["Consult qualified CA or lawyer for legal interpretation"],
  whereToApply: "India Code Digital Repository",
  officialUrl: "https://www.indiacode.nic.in",
  lastVerified: VERIFIED_DATE,
};

export const CATEGORY_COMPLIANCE_GUIDES: Record<string, readonly PlainComplianceItem[]> = {
  food_restaurants: [COMMON_FSSAI, COMMON_GST, COMMON_GUMASTA, COMMON_MUNICIPAL, COMMON_UDYAM],
  general_kirana: [COMMON_FSSAI, COMMON_GST, COMMON_GUMASTA, COMMON_MUNICIPAL, COMMON_UDYAM],
  clothing_fashion: [COMMON_GUMASTA, COMMON_GST, COMMON_MCA, COMMON_UDYAM],
  hotels_lodges: [MP_TOURISM, COMMON_MUNICIPAL, COMMON_GUMASTA, COMMON_GST, COMMON_FSSAI],
  snacks_cafes: [COMMON_FSSAI, COMMON_MUNICIPAL, COMMON_GST, COMMON_GUMASTA],
  mess_tiffin: [COMMON_FSSAI, COMMON_GUMASTA, COMMON_MUNICIPAL, COMMON_GST],
  beauty_personal_care: [MP_FDA_DRUG, CDSCO_COSMETICS, COMMON_GUMASTA, COMMON_GST, COMMON_UDYAM],
  electronics_mobile: [COMMON_GUMASTA, COMMON_GST, COMMON_MUNICIPAL, COMMON_UDYAM, INDIA_CODE_REF],
  pharmacy_medical: [MP_FDA_DRUG, COMMON_GST, COMMON_GUMASTA, COMMON_MUNICIPAL],
  stationery_books: [COMMON_GUMASTA, COMMON_GST, COMMON_MUNICIPAL, COMMON_UDYAM],
  dairy_sweets: [COMMON_FSSAI, COMMON_MUNICIPAL, COMMON_GUMASTA, COMMON_GST],
  hardware_building: [COMMON_GUMASTA, COMMON_GST, COMMON_MUNICIPAL, COMMON_UDYAM],
  automobile_services: [COMMON_GUMASTA, COMMON_MUNICIPAL, COMMON_GST, INDIA_CODE_REF],
  home_furniture: [COMMON_GUMASTA, COMMON_GST, COMMON_MUNICIPAL, COMMON_UDYAM],
  ecommerce_online: [COMMON_GST, COMMON_UDYAM, COMMON_MCA, INDIA_CODE_REF],
};
