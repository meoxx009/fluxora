import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORIES } from "./business-foundation";
import {
  CATEGORY_COMPLIANCE_GUIDES,
  LEGAL_CONDITION_KEYS,
  LEGAL_DISCLAIMER,
  computeLegalProgress,
  evaluateRuleApplicability,
  formatRuleStatusLabel,
  getAvailableStates,
  groupLegalRules,
  inferLegalCategory,
  inferStateOption,
  isSourceOutdated,
  parseAppliesIf,
  sanitizeConditionAnswers,
  type LegalRuleRow,
} from "./legal";

function makeRule(overrides: Partial<LegalRuleRow> = {}): LegalRuleRow {
  return {
    id: overrides.id ?? "rule-1",
    category: overrides.category ?? "cosmetics",
    state: overrides.state ?? "ALL",
    step_order: overrides.step_order ?? 1,
    title: overrides.title ?? "Synthetic Test Rule",
    description: overrides.description ?? "Synthetic description for unit test only.",
    authority: overrides.authority ?? "Synthetic Authority",
    official_link: overrides.official_link ?? "https://example.invalid/test",
    applies_if: overrides.applies_if ?? null,
    last_verified: overrides.last_verified ?? "2026-12-20",
  };
}

describe("legal.ts", () => {
  it("exports the exact required disclaimer text", () => {
    expect(LEGAL_DISCLAIMER).toBe("Guidance, not legal advice. Confirm with a CA or lawyer.");
  });

  it("contains exactly the 11 approved applies_if condition tokens", () => {
    expect(LEGAL_CONDITION_KEYS).toEqual([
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
    ]);
  });

  it("parses valid applies_if tokens and rejects unknown or empty segments", () => {
    expect(parseAppliesIf(null)).toEqual({ tokens: [], invalidTokens: [] });
    expect(parseAppliesIf("   ")).toEqual({ tokens: [], invalidTokens: [] });
    expect(parseAppliesIf("sells_online; interstate_sales")).toEqual({
      tokens: ["sells_online", "interstate_sales"],
      invalidTokens: [],
    });
    expect(parseAppliesIf("sells_online;unknown_rule;;")).toEqual({
      tokens: ["sells_online"],
      invalidTokens: ["unknown_rule", "(empty segment)", "(empty segment)"],
    });
  });

  it("evaluates Yes / No / Not sure / unanswered per approved semantics", () => {
    const unconditional = makeRule({ applies_if: null });
    expect(evaluateRuleApplicability(unconditional, {}).status).toBe("applies");

    const rule = makeRule({ applies_if: "sells_online;interstate_sales" });

    // Default unanswered -> may_apply
    expect(evaluateRuleApplicability(rule, {}).status).toBe("may_apply");
    // Partial yes + unanswered -> may_apply
    expect(evaluateRuleApplicability(rule, { sells_online: "yes" }).status).toBe("may_apply");
    // Yes + not_sure -> may_apply
    const notSureEval = evaluateRuleApplicability(rule, {
      sells_online: "yes",
      interstate_sales: "not_sure",
    });
    expect(notSureEval.status).toBe("may_apply");
    expect(notSureEval.unresolvedConditions).toEqual(["interstate_sales"]);

    // All yes -> applies
    expect(
      evaluateRuleApplicability(rule, {
        sells_online: "yes",
        interstate_sales: "yes",
      }).status,
    ).toBe("applies");

    // At least one explicit No -> hidden (even if the other is unanswered or yes)
    const hiddenEval = evaluateRuleApplicability(rule, {
      sells_online: "no",
    });
    expect(hiddenEval.status).toBe("hidden");
    expect(hiddenEval.noConditions).toEqual(["sells_online"]);

    // Unknown token at runtime -> unknown (never crashes or evaluates free text)
    const badRule = makeRule({ applies_if: "revenue > 40L" });
    expect(evaluateRuleApplicability(badRule, {}).status).toBe("unknown");
  });

  it("filters by category and state (ALL + selected) and groups rules", () => {
    const rules = [
      makeRule({ id: "r1", category: "cosmetics", state: "ALL", step_order: 2, applies_if: null }),
      makeRule({
        id: "r2",
        category: "cosmetics",
        state: "Rajasthan",
        step_order: 1,
        applies_if: "sells_online",
      }),
      makeRule({
        id: "r3",
        category: "cosmetics",
        state: "Delhi",
        step_order: 1,
        applies_if: null,
      }),
      makeRule({
        id: "r4",
        category: "apparel",
        state: "ALL",
        step_order: 1,
        applies_if: null,
      }),
      makeRule({
        id: "r5",
        category: "cosmetics",
        state: "ALL",
        step_order: 3,
        applies_if: "imports_goods",
      }),
    ];

    const grouped = groupLegalRules(rules, "cosmetics", "Rajasthan", {
      imports_goods: "no",
    });
    expect(grouped.applies.map((g) => g.rule.id)).toEqual(["r1"]);
    expect(grouped.mayApply.map((g) => g.rule.id)).toEqual(["r2"]);
    expect(grouped.hidden.map((g) => g.rule.id)).toEqual(["r5"]);
    expect(grouped.unknown).toEqual([]);

    expect(getAvailableStates(rules)).toEqual(["ALL", "Delhi", "Rajasthan"]);
    expect(inferStateOption("Jaipur, Rajasthan", getAvailableStates(rules))).toBe("Rajasthan");
  });

  it("maps perfume/cosmetics, apparel, and food categories cleanly", () => {
    expect(inferLegalCategory("Perfume & cosmetics (D2C)")).toBe("cosmetics");
    expect(inferLegalCategory("Attar brand")).toBe("cosmetics");
    expect(inferLegalCategory("Cotton apparel")).toBe("apparel");
    expect(inferLegalCategory("Packaged food & snacks")).toBe("food");
    expect(inferLegalCategory("SaaS tool")).toBeNull();
  });

  it("sanitizes persisted condition answers and computes progress", () => {
    const cleaned = sanitizeConditionAnswers({
      sells_online: "yes",
      interstate_sales: "not_sure",
      imports_goods: "maybe",
      bogus_key: "yes",
    });
    expect(cleaned).toEqual({
      sells_online: "yes",
      interstate_sales: "not_sure",
    });

    const evaluated = [
      evaluateRuleApplicability(makeRule({ id: "a" }), {}),
      evaluateRuleApplicability(makeRule({ id: "b" }), {}),
    ];
    expect(computeLegalProgress(evaluated, { a: true, b: false })).toEqual({
      done: 1,
      total: 2,
      percent: 50,
    });
    expect(computeLegalProgress([], {})).toEqual({ done: 0, total: 0, percent: 0 });
  });

  it("covers all 15 business categories with official https links and valid dates", () => {
    for (const cat of BUSINESS_CATEGORIES) {
      const items = CATEGORY_COMPLIANCE_GUIDES[cat.id];
      expect(items && items.length > 0).toBe(true);
      for (const item of items ?? []) {
        expect(item.officialUrl.startsWith("https://")).toBe(true);
        expect(item.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(item.whatRequired.length).toBeGreaterThan(5);
        expect(item.whyRequired.length).toBeGreaterThan(5);
        expect(item.whenApplies.length).toBeGreaterThan(5);
        expect(item.documentsNeeded.length).toBeGreaterThan(0);
      }
    }
  });

  it("formats honest plain-English statuses and detects outdated sources", () => {
    expect(formatRuleStatusLabel("Required")).toBe("Official source checked");
    expect(formatRuleStatusLabel("Conditional")).toBe("Conditional — depends on your business");
    expect(formatRuleStatusLabel("Needs Confirmation")).toBe("Needs confirmation");
    expect(formatRuleStatusLabel("Not Applicable")).toBe("Not applicable for current answers");

    expect(isSourceOutdated("2026-12-25", new Date("2026-12-25T00:00:00Z"))).toBe(false);
    expect(isSourceOutdated("2024-01-01", new Date("2026-12-25T00:00:00Z"))).toBe(true);
    expect(isSourceOutdated("not-a-date")).toBe(true);
  });
});
