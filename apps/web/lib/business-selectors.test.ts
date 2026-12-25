import { describe, expect, it } from "vitest";

import { BUSINESS_CATEGORY_IDS, MP_CITY_IDS } from "./business-foundation";
import {
  CANONICAL_SAMPLE_IDEAS,
  CATEGORY_EMPTY_MESSAGE,
  CITY_EMPTY_MESSAGE,
  buildCanonicalIdeaDbPayload,
  filterBusinessCategories,
  filterSupportedCities,
  formatDurationLabel,
  normalizeDurationToMonths,
} from "./business-selectors";

describe("Canonical Business Category & City Selectors", () => {
  it("exposes exactly the 15 canonical business categories and searches cleanly", () => {
    const all = filterBusinessCategories("");
    expect(all).toHaveLength(15);
    expect(all.map((c) => c.id)).toEqual([...BUSINESS_CATEGORY_IDS]);

    expect(filterBusinessCategories("cafe").some((c) => c.id === "snacks_cafes")).toBe(true);
    expect(filterBusinessCategories("tiffin").some((c) => c.id === "mess_tiffin")).toBe(true);
    expect(filterBusinessCategories("unsupported-xyz-999")).toEqual([]);
    expect(CATEGORY_EMPTY_MESSAGE).toBe("No matching business category found.");
  });

  it("exposes exactly the 5 MP cities and rejects unsupported cities like Pune/Mumbai/Delhi", () => {
    const all = filterSupportedCities("");
    expect(all).toHaveLength(5);
    expect(all.map((c) => c.id)).toEqual([...MP_CITY_IDS]);
    expect(all.every((c) => c.state === "Madhya Pradesh" && c.country === "India")).toBe(true);

    expect(filterSupportedCities("bhopal").map((c) => c.id)).toEqual(["bhopal"]);
    expect(filterSupportedCities("pune")).toEqual([]);
    expect(filterSupportedCities("mumbai")).toEqual([]);
    expect(filterSupportedCities("delhi")).toEqual([]);
    expect(CITY_EMPTY_MESSAGE).toBe(
      "Currently FLUXORA supports Bhopal, Rewa, Sagar, Jabalpur, and Indore.",
    );
  });

  it("builds valid canonical payloads with automatic district mapping and rejects arbitrary IDs", () => {
    const ok = buildCanonicalIdeaDbPayload({
      title: "Organic Cafe",
      category_id: "snacks_cafes",
      city_id: "bhopal",
      budget_inr: "200000",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data).toEqual({
        title: "Organic Cafe",
        category_id: "snacks_cafes",
        city_id: "bhopal",
        district: "Bhopal",
        business_stage: "idea",
        business_type: "Snacks & Cafes",
        city: "Bhopal, Madhya Pradesh",
        budget_inr: 200000,
      });
    }

    expect(
      buildCanonicalIdeaDbPayload({
        title: "Bad Category",
        category_id: "Skincare & cosmetics",
        city_id: "bhopal",
        budget_inr: 100000,
      }).ok,
    ).toBe(false);

    expect(
      buildCanonicalIdeaDbPayload({
        title: "Bad City",
        category_id: "snacks_cafes",
        city_id: "pune",
        budget_inr: 100000,
      }).ok,
    ).toBe(false);

    expect(
      buildCanonicalIdeaDbPayload({
        title: "Missing Both",
        category_id: "",
        city_id: "",
        budget_inr: 100000,
      }).ok,
    ).toBe(false);
  });

  it("uses exclusively canonical supported category and city IDs for sample ideas", () => {
    expect(CANONICAL_SAMPLE_IDEAS.map((s) => `${s.title}:${s.category_id}:${s.city_id}`)).toEqual([
      "Organic Cafe:snacks_cafes:bhopal",
      "Fashion Boutique:clothing_fashion:indore",
      "Tiffin Service:mess_tiffin:jabalpur",
    ]);
    for (const sample of CANONICAL_SAMPLE_IDEAS) {
      const res = buildCanonicalIdeaDbPayload(sample);
      expect(res.ok).toBe(true);
    }
  });

  it("normalizes operating duration in months/years and rejects invalid values", () => {
    expect(normalizeDurationToMonths(3, "months")).toEqual({ ok: true, months: 3 });
    expect(normalizeDurationToMonths(6, "months")).toEqual({ ok: true, months: 6 });
    expect(normalizeDurationToMonths(12, "months")).toEqual({ ok: true, months: 12 });
    expect(normalizeDurationToMonths(2, "years")).toEqual({ ok: true, months: 24 });
    expect(normalizeDurationToMonths("1.5", "years")).toEqual({ ok: true, months: 18 });
    expect(normalizeDurationToMonths(0, "months").ok).toBe(false);
    expect(normalizeDurationToMonths(-5, "years").ok).toBe(false);
    expect(normalizeDurationToMonths(51, "years").ok).toBe(false);
    expect(formatDurationLabel(6)).toBe("6 months");
    expect(formatDurationLabel(12)).toBe("1 year");
    expect(formatDurationLabel(18)).toBe("1 year 6 months");
  });

  it("validates IDEA, PLANNING, and ONGOING payloads without requiring unknown history", () => {
    const planning = buildCanonicalIdeaDbPayload({
      title: "City Bakery",
      category_id: "snacks_cafes",
      city_id: "indore",
      budget_inr: 350000,
      business_stage: "planning",
      launch_timeline_months: "4",
      investment_readiness: "partial",
    });
    expect(planning.ok).toBe(true);
    if (planning.ok) {
      expect(planning.data.business_stage).toBe("planning");
      expect(planning.data.stage_profile).toEqual({
        launch_timeline_months: 4,
        investment_readiness: "partial",
      });
    }

    const ongoingMin = buildCanonicalIdeaDbPayload({
      title: "Running Cafe",
      category_id: "snacks_cafes",
      city_id: "rewa",
      budget_inr: 500000,
      business_stage: "ongoing",
      duration_preset: "custom",
      duration_custom_value: "2",
      duration_custom_unit: "years",
    });
    expect(ongoingMin.ok).toBe(true);
    if (ongoingMin.ok) {
      expect(ongoingMin.data.business_stage).toBe("ongoing");
      expect(ongoingMin.data.stage_profile).toEqual({ business_duration_months: 24 });
    }

    const missingDuration = buildCanonicalIdeaDbPayload({
      title: "Running Cafe",
      category_id: "snacks_cafes",
      city_id: "rewa",
      budget_inr: 500000,
      business_stage: "ongoing",
    });
    expect(missingDuration.ok).toBe(false);
  });
});
