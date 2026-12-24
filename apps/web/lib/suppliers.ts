/**
 * Pure Supplier Shortlist helpers (RULES.md #6, #14).
 * Zero ratings, zero "verified" claims, zero fabricated suppliers.
 */

export const SUPPLIER_DISCLAIMER = "Curated from public sources. Not a quality guarantee." as const;

export const SUPPLIER_CATEGORIES = ["cosmetics", "apparel", "food"] as const;
export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number];

export const SUPPLIER_CATEGORY_LABELS: Record<SupplierCategory, string> = {
  cosmetics: "Cosmetics (incl. perfume)",
  apparel: "Apparel",
  food: "Food",
};

export type MoqFilter = "all" | "listed" | "not_listed" | "lte_100" | "101_500" | "gt_500";

export const MOQ_FILTER_OPTIONS: ReadonlyArray<{ value: MoqFilter; label: string }> = [
  { value: "all", label: "Any MOQ" },
  { value: "listed", label: "MOQ listed" },
  { value: "not_listed", label: "Not listed" },
  { value: "lte_100", label: "100 or fewer units" },
  { value: "101_500", label: "101 – 500 units" },
  { value: "gt_500", label: "Over 500 units" },
];

export interface SupplierRow {
  id: string;
  name: string;
  category: SupplierCategory;
  state: string | null;
  city: string | null;
  product: string | null;
  moq: string | null;
  price_range: string | null;
  website: string | null;
  source_link: string;
  added_on: string;
}

export interface SupplierFilters {
  category: SupplierCategory | "all";
  state: string;
  city: string;
  moq: MoqFilter;
  search: string;
  shortlistedOnly: boolean;
}

/**
 * Blank MOQ or price range ALWAYS displays "Not listed", never 0.
 */
export function formatOptionalSupplierField(value: string | null | undefined): string {
  const cleaned = (value ?? "").trim();
  return cleaned.length > 0 ? cleaned : "Not listed";
}

/**
 * Extract the leading numeric MOQ quantity for range filtering only.
 * Returns null if blank or non-numeric (never converts blank to 0).
 */
export function parseMoqNumber(moq: string | null | undefined): number | null {
  const cleaned = (moq ?? "").trim();
  if (!cleaned) return null;
  const match = cleaned.replace(/,/g, "").match(/\d+/);
  if (!match) return null;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function inferSupplierCategory(businessType: string): SupplierCategory | "all" {
  const text = businessType.trim().toLowerCase();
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
  return "all";
}

export function getSupplierStates(suppliers: readonly SupplierRow[]): string[] {
  const set = new Set<string>();
  for (const row of suppliers) {
    const val = (row.state ?? "").trim();
    if (val) set.add(val);
  }
  return ["ALL", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function getSupplierCities(
  suppliers: readonly SupplierRow[],
  selectedState: string,
): string[] {
  const stateLower = selectedState.trim().toLowerCase();
  const set = new Set<string>();
  for (const row of suppliers) {
    if (stateLower !== "all" && (row.state ?? "").trim().toLowerCase() !== stateLower) {
      continue;
    }
    const val = (row.city ?? "").trim();
    if (val) set.add(val);
  }
  return ["ALL", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
}

export function matchesMoqFilter(moq: string | null | undefined, filter: MoqFilter): boolean {
  if (filter === "all") return true;
  const cleaned = (moq ?? "").trim();
  if (filter === "not_listed") return cleaned.length === 0;
  if (filter === "listed") return cleaned.length > 0;
  const num = parseMoqNumber(cleaned);
  if (num === null) return false;
  if (filter === "lte_100") return num <= 100;
  if (filter === "101_500") return num >= 101 && num <= 500;
  return num > 500;
}

export function filterSuppliers(
  suppliers: readonly SupplierRow[],
  filters: SupplierFilters,
  shortlistedIds: ReadonlySet<string>,
): SupplierRow[] {
  const stateLower = filters.state.trim().toLowerCase();
  const cityLower = filters.city.trim().toLowerCase();
  const query = filters.search.trim().toLowerCase();

  return suppliers
    .filter((row) => {
      if (filters.shortlistedOnly && !shortlistedIds.has(row.id)) return false;
      if (filters.category !== "all" && row.category !== filters.category) return false;
      if (stateLower !== "all" && (row.state ?? "").trim().toLowerCase() !== stateLower) {
        return false;
      }
      if (cityLower !== "all" && (row.city ?? "").trim().toLowerCase() !== cityLower) {
        return false;
      }
      if (!matchesMoqFilter(row.moq, filters.moq)) return false;
      if (query) {
        const haystack = [row.name, row.product, row.city, row.state, row.category]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name));
}
