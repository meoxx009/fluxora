/**
 * Pure Supplier Shortlist & Directory helpers (RULES.md #6, #14).
 * Zero ratings, zero "verified quality" claims, zero fabricated suppliers/phones/addresses.
 */

export const SUPPLIER_DISCLAIMER = "Curated from public sources. Not a quality guarantee." as const;

export const SUPPLIER_CATEGORIES = ["cosmetics", "apparel", "food"] as const;
export type SupplierCategory = (typeof SUPPLIER_CATEGORIES)[number];

export const SUPPLIER_CATEGORY_LABELS: Record<SupplierCategory, string> = {
  cosmetics: "Cosmetics (incl. perfume)",
  apparel: "Apparel",
  food: "Food",
};

export const SUPPLIER_SOURCE_STATUSES = [
  "Official Website Found",
  "Public Listing Found",
  "Contact Information Unavailable",
  "Recently Checked",
  "Needs Rechecking",
] as const;
export type SupplierSourceStatus = (typeof SUPPLIER_SOURCE_STATUSES)[number];

export type SupplierSortKey = "name_asc" | "name_desc" | "city_asc" | "newest";

export const SUPPLIER_SORT_OPTIONS: ReadonlyArray<{ value: SupplierSortKey; label: string }> = [
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "city_asc", label: "City (A–Z)" },
  { value: "newest", label: "Recently collected" },
];

export const MP_CITIES = ["Bhopal", "Rewa", "Sagar", "Jabalpur", "Indore"] as const;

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
  business_category_id?: string | null;
  district?: string | null;
  address?: string | null;
  phone?: string | null;
  source_type?: string | null;
  source_status?: SupplierSourceStatus | null;
  last_checked_on?: string | null;
  description?: string | null;
}

export interface SupplierFilters {
  category: SupplierCategory | "all";
  state: string;
  city: string;
  moq: MoqFilter;
  search: string;
  shortlistedOnly: boolean;
  sort?: SupplierSortKey;
}

/**
 * Blank MOQ, price range, phone, or address ALWAYS displays "Not listed", never 0.
 */
export function formatOptionalSupplierField(value: string | null | undefined): string {
  const cleaned = (value ?? "").trim();
  return cleaned.length > 0 ? cleaned : "Not listed";
}

/**
 * Honest source quality status badge — never claims product quality verification.
 */
export function deriveSourceStatus(supplier: SupplierRow): SupplierSourceStatus {
  if (supplier.source_status) {
    return supplier.source_status;
  }
  if (!supplier.phone && !supplier.website && !supplier.address) {
    return "Contact Information Unavailable";
  }
  if (supplier.website) {
    return "Official Website Found";
  }
  return "Public Listing Found";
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
    text.includes("spice") ||
    text.includes("restaurant") ||
    text.includes("cafe") ||
    text.includes("kirana") ||
    text.includes("tiffin") ||
    text.includes("mess") ||
    text.includes("dairy")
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

export function sortSuppliers(
  suppliers: readonly SupplierRow[],
  sort: SupplierSortKey = "name_asc",
): SupplierRow[] {
  const copy = suppliers.slice();
  if (sort === "name_desc") {
    return copy.sort((a, b) => b.name.localeCompare(a.name));
  }
  if (sort === "city_asc") {
    return copy.sort(
      (a, b) => (a.city ?? "").localeCompare(b.city ?? "") || a.name.localeCompare(b.name),
    );
  }
  if (sort === "newest") {
    return copy.sort(
      (a, b) => b.added_on.localeCompare(a.added_on) || a.name.localeCompare(b.name),
    );
  }
  return copy.sort((a, b) => a.name.localeCompare(b.name));
}

export function filterSuppliers(
  suppliers: readonly SupplierRow[],
  filters: SupplierFilters,
  shortlistedIds: ReadonlySet<string>,
): SupplierRow[] {
  const stateLower = filters.state.trim().toLowerCase();
  const cityLower = filters.city.trim().toLowerCase();
  const query = filters.search.trim().toLowerCase();

  const matched = suppliers.filter((row) => {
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
      const haystack = [
        row.name,
        row.product,
        row.city,
        row.district,
        row.state,
        row.category,
        row.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return sortSuppliers(matched, filters.sort ?? "name_asc");
}
