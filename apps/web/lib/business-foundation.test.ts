import { describe, expect, it } from "vitest";

import {
  BUSINESS_CATEGORIES,
  BUSINESS_CATEGORY_IDS,
  BUSINESS_STAGES,
  BUSINESS_STAGE_IDS,
  MP_CITY_IDS,
  SUPPORTED_CITIES,
  buildDependentQueryParams,
  getCategoryById,
  getCityById,
  getStageById,
  mapLegacyBusinessTypeToCategoryId,
  mapLegacyCityToCityId,
  validateStageProfile,
} from "./business-foundation";

describe("business-foundation (Phase 1 multi-business & 5-city foundation)", () => {
  it("exposes exactly 15 unique validated business categories", () => {
    expect(BUSINESS_CATEGORIES).toHaveLength(15);
    const ids = new Set(BUSINESS_CATEGORIES.map((c) => c.id));
    expect(ids.size).toBe(15);
    expect([...ids].sort()).toEqual([...BUSINESS_CATEGORY_IDS].sort());

    for (const cat of BUSINESS_CATEGORIES) {
      expect(cat.name.length).toBeGreaterThan(2);
      expect(cat.description.length).toBeGreaterThan(10);
      expect(cat.subcategories.length).toBeGreaterThanOrEqual(1);
      expect(cat.supplier_keywords.length).toBeGreaterThanOrEqual(1);
      expect(cat.financial_input_fields.length).toBeGreaterThanOrEqual(1);
      expect(cat.radar_keywords.length).toBeGreaterThanOrEqual(1);
      expect(cat.ai_config.focus_areas.length).toBeGreaterThanOrEqual(1);
      expect(cat.ai_config.risk_themes.length).toBeGreaterThanOrEqual(1);
      expect(cat.ai_config.data_caveats.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("supports all 5 Madhya Pradesh cities with separate district field", () => {
    expect(SUPPORTED_CITIES).toHaveLength(5);
    expect(SUPPORTED_CITIES.map((c) => c.id).sort()).toEqual([...MP_CITY_IDS].sort());
    for (const city of SUPPORTED_CITIES) {
      expect(city.state).toBe("Madhya Pradesh");
      expect(city.country).toBe("India");
      expect(city.district.length).toBeGreaterThan(0);
    }
  });

  it("defines IDEA, PLANNING, and ONGOING lifecycle stages with distinct required fields", () => {
    expect(BUSINESS_STAGES).toHaveLength(3);
    expect(BUSINESS_STAGES.map((s) => s.id)).toEqual([...BUSINESS_STAGE_IDS]);
    expect(getStageById("idea")?.required_fields).toContain("target_customers");
    expect(getStageById("planning")?.required_fields).toContain("investment_readiness");
    expect(getStageById("ongoing")?.required_fields).toContain("current_monthly_revenue_inr");
  });

  it("updates all dependent queries when switching city or category by stable ID", () => {
    const q1 = buildDependentQueryParams({
      categoryId: "clothing_fashion",
      cityId: "indore",
      stage: "idea",
    });
    const q2 = buildDependentQueryParams({
      categoryId: "pharmacy_medical",
      cityId: "rewa",
      stage: "ongoing",
    });

    expect(q1.cityId).toBe("indore");
    expect(q1.district).toBe("Indore");
    expect(q1.legalLegacyCategory).toBe("apparel");
    expect(q1.radarKeywords).not.toEqual(q2.radarKeywords);

    expect(q2.cityId).toBe("rewa");
    expect(q2.district).toBe("Rewa");
    expect(q2.legalLegacyCategory).toBeNull();
    expect(q2.legalMappingStatus).toBe("pending_rules");
    expect(q2.stage).toBe("ongoing");
  });

  it("rejects invalid category/city IDs cleanly", () => {
    expect(getCategoryById("nonexistent")).toBeNull();
    expect(getCityById("mumbai")).toBeNull();
    expect(() =>
      buildDependentQueryParams({
        categoryId: "invalid" as (typeof BUSINESS_CATEGORY_IDS)[number],
        cityId: "bhopal",
        stage: "idea",
      }),
    ).toThrow();
  });

  it("validates stage-specific profiles for IDEA, PLANNING, and ONGOING", () => {
    expect(
      validateStageProfile("idea", {
        proposed_business: "Tiffin hub",
        target_customers: "College students",
        city_id: "bhopal",
        budget_inr: 150000,
        offering: "Daily homestyle meals",
      }).success,
    ).toBe(true);

    expect(
      validateStageProfile("planning", {
        investment_readiness: "partial",
        launch_timeline_months: 4,
        supplier_needs: "Packaging boxes and grains",
        expected_monthly_costs_inr: 45000,
      }).success,
    ).toBe(true);

    expect(
      validateStageProfile("ongoing", {
        current_monthly_revenue_inr: 200000,
        current_monthly_costs_inr: 150000,
        current_margin_pct: 25,
        current_monthly_sales: 400,
        active_customers: 180,
        business_duration_months: 14,
      }).success,
    ).toBe(true);

    expect(validateStageProfile("idea", { proposed_business: "A" }).success).toBe(false);
  });

  it("maps legacy free-text business types and MP cities backward-compatibly", () => {
    expect(mapLegacyBusinessTypeToCategoryId("Perfume & cosmetics (D2C)")).toBe(
      "beauty_personal_care",
    );
    expect(mapLegacyBusinessTypeToCategoryId("Apparel boutique")).toBe("clothing_fashion");
    expect(mapLegacyCityToCityId("Indore, Madhya Pradesh")).toBe("indore");
    expect(mapLegacyCityToCityId("Jaipur, Rajasthan")).toBeNull();
  });
});
