import { describe, expect, it } from "vitest";

import {
  SUPPLIER_DISCLAIMER,
  filterSuppliers,
  formatOptionalSupplierField,
  getSupplierCities,
  getSupplierStates,
  inferSupplierCategory,
  matchesMoqFilter,
  parseMoqNumber,
  type SupplierRow,
} from "./suppliers";

function makeSupplier(overrides: Partial<SupplierRow> = {}): SupplierRow {
  return {
    id: overrides.id ?? "s-1",
    name: overrides.name ?? "Synthetic Supplier",
    category: overrides.category ?? "cosmetics",
    state: overrides.state ?? "Rajasthan",
    city: overrides.city ?? "Jaipur",
    product: overrides.product ?? "Glass bottles",
    moq: "moq" in overrides ? (overrides.moq ?? null) : "100 units",
    price_range: "price_range" in overrides ? (overrides.price_range ?? null) : "₹20–₹35/unit",
    website: overrides.website ?? null,
    source_link: overrides.source_link ?? "https://example.invalid/source",
    added_on: overrides.added_on ?? "2026-12-20",
  };
}

describe("suppliers.ts", () => {
  it("exports the exact required honesty disclaimer", () => {
    expect(SUPPLIER_DISCLAIMER).toBe("Curated from public sources. Not a quality guarantee.");
  });

  it("displays blank MOQ and price range as 'Not listed', never 0", () => {
    expect(formatOptionalSupplierField(null)).toBe("Not listed");
    expect(formatOptionalSupplierField("")).toBe("Not listed");
    expect(formatOptionalSupplierField("   ")).toBe("Not listed");
    expect(formatOptionalSupplierField("100 units")).toBe("100 units");
    expect(parseMoqNumber(null)).toBeNull();
    expect(parseMoqNumber("")).toBeNull();
    expect(parseMoqNumber("1,000 pcs")).toBe(1000);
  });

  it("filters accurately by MOQ bucket without treating blank as 0", () => {
    expect(matchesMoqFilter(null, "not_listed")).toBe(true);
    expect(matchesMoqFilter(null, "listed")).toBe(false);
    expect(matchesMoqFilter(null, "lte_100")).toBe(false);
    expect(matchesMoqFilter("50 units", "lte_100")).toBe(true);
    expect(matchesMoqFilter("250 pcs", "101_500")).toBe(true);
    expect(matchesMoqFilter("1,000 units", "gt_500")).toBe(true);
  });

  it("filters by category, state, city, MOQ, search, and shortlisted flag", () => {
    const rows = [
      makeSupplier({
        id: "1",
        name: "Alpha Glass",
        category: "cosmetics",
        state: "Rajasthan",
        city: "Jaipur",
        product: "Perfume bottles",
        moq: "100 units",
      }),
      makeSupplier({
        id: "2",
        name: "Beta Textiles",
        category: "apparel",
        state: "Gujarat",
        city: "Surat",
        product: "Cotton fabric",
        moq: null,
        price_range: null,
      }),
      makeSupplier({
        id: "3",
        name: "Gamma Spices",
        category: "food",
        state: "Delhi",
        city: "New Delhi",
        product: "Whole spices",
        moq: "600 kg",
      }),
    ];

    expect(getSupplierStates(rows)).toEqual(["ALL", "Delhi", "Gujarat", "Rajasthan"]);
    expect(getSupplierCities(rows, "Rajasthan")).toEqual(["ALL", "Jaipur"]);

    const found = filterSuppliers(
      rows,
      {
        category: "cosmetics",
        state: "Rajasthan",
        city: "Jaipur",
        moq: "lte_100",
        search: "bottle",
        shortlistedOnly: true,
      },
      new Set(["1"]),
    );
    expect(found.map((r) => r.id)).toEqual(["1"]);

    const unshortlisted = filterSuppliers(
      rows,
      {
        category: "all",
        state: "ALL",
        city: "ALL",
        moq: "not_listed",
        search: "",
        shortlistedOnly: false,
      },
      new Set(),
    );
    expect(unshortlisted.map((r) => r.id)).toEqual(["2"]);
  });

  it("infers supplier category from idea business_type", () => {
    expect(inferSupplierCategory("Perfume & cosmetics (D2C)")).toBe("cosmetics");
    expect(inferSupplierCategory("Apparel brand")).toBe("apparel");
    expect(inferSupplierCategory("Packaged food")).toBe("food");
    expect(inferSupplierCategory("Unknown")).toBe("all");
  });
});
