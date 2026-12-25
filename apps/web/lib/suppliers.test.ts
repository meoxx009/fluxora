import { describe, expect, it } from "vitest";

import {
  MP_CITIES,
  SUPPLIER_DISCLAIMER,
  deriveSourceStatus,
  filterSuppliers,
  formatOptionalSupplierField,
  getSupplierCities,
  getSupplierStates,
  inferSupplierCategory,
  matchesMoqFilter,
  parseMoqNumber,
  sortSuppliers,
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
    phone: overrides.phone ?? null,
    address: overrides.address ?? null,
    source_status: overrides.source_status ?? null,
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
    expect(inferSupplierCategory("Restaurant & cafe")).toBe("food");
    expect(inferSupplierCategory("Unknown")).toBe("all");
  });

  it("derives honest source statuses without quality claims across missing phone/website", () => {
    expect(deriveSourceStatus(makeSupplier({ website: "https://example.invalid" }))).toBe(
      "Official Website Found",
    );
    expect(deriveSourceStatus(makeSupplier({ website: null, phone: null, address: null }))).toBe(
      "Contact Information Unavailable",
    );
    expect(deriveSourceStatus(makeSupplier({ website: null, phone: "0755-0000000" }))).toBe(
      "Public Listing Found",
    );
    expect(deriveSourceStatus(makeSupplier({ source_status: "Needs Rechecking" }))).toBe(
      "Needs Rechecking",
    );
  });

  it("filters and sorts cleanly across all five MP cities and handles empty results", () => {
    const mpRows = MP_CITIES.map((city, idx) =>
      makeSupplier({
        id: `mp-${idx}`,
        name: `Supplier ${city}`,
        state: "Madhya Pradesh",
        city,
        added_on: `2026-12-${String(10 + idx).padStart(2, "0")}`,
      }),
    );

    expect(sortSuppliers(mpRows, "city_asc").map((r) => r.city)).toEqual([
      "Bhopal",
      "Indore",
      "Jabalpur",
      "Rewa",
      "Sagar",
    ]);
    expect(sortSuppliers(mpRows, "newest")[0]?.city).toBe("Indore");

    for (const city of MP_CITIES) {
      const found = filterSuppliers(
        mpRows,
        {
          category: "all",
          state: "Madhya Pradesh",
          city,
          moq: "all",
          search: "",
          shortlistedOnly: false,
        },
        new Set(),
      );
      expect(found).toHaveLength(1);
      expect(found[0]?.city).toBe(city);
    }

    const empty = filterSuppliers(
      mpRows,
      {
        category: "apparel",
        state: "Madhya Pradesh",
        city: "Rewa",
        moq: "all",
        search: "",
        shortlistedOnly: false,
      },
      new Set(),
    );
    expect(empty).toHaveLength(0);
  });
});
