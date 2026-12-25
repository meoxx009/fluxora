import { z } from "zod";

import {
  BUSINESS_CATEGORIES,
  BUSINESS_CATEGORY_IDS,
  MP_CITY_IDS,
  SUPPORTED_CITIES,
  getCategoryById,
  getCityById,
  type BusinessCategory,
  type BusinessCategoryId,
  type MpCityId,
  type SupportedCity,
} from "./business-foundation";

export const CATEGORY_EMPTY_MESSAGE = "No matching business category found." as const;
export const CITY_EMPTY_MESSAGE =
  "Currently FLUXORA supports Bhopal, Rewa, Sagar, Jabalpur, and Indore." as const;

export interface CanonicalSampleIdea {
  key: "organic_cafe" | "fashion_boutique" | "tiffin_service";
  title: string;
  category_id: BusinessCategoryId;
  city_id: MpCityId;
  budget_inr: number;
}

export const CANONICAL_SAMPLE_IDEAS: readonly CanonicalSampleIdea[] = [
  {
    key: "organic_cafe",
    title: "Organic Cafe",
    category_id: "snacks_cafes",
    city_id: "bhopal",
    budget_inr: 200000,
  },
  {
    key: "fashion_boutique",
    title: "Fashion Boutique",
    category_id: "clothing_fashion",
    city_id: "indore",
    budget_inr: 250000,
  },
  {
    key: "tiffin_service",
    title: "Tiffin Service",
    category_id: "mess_tiffin",
    city_id: "jabalpur",
    budget_inr: 100000,
  },
];

export const CanonicalIdeaFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Enter an idea name (at least 2 characters).")
    .max(80, "Idea name must be 80 characters or fewer."),
  category_id: z.enum(BUSINESS_CATEGORY_IDS, {
    message: "Select a supported business category from the list.",
  }),
  city_id: z.enum(MP_CITY_IDS, {
    message: "Select one of the five supported Madhya Pradesh cities.",
  }),
  budget_inr: z.coerce
    .number()
    .int("Budget must be a whole number in ₹.")
    .min(1000, "Enter a budget of at least ₹1,000.")
    .max(50000000, "Enter a realistic startup budget."),
});

export function filterBusinessCategories(query: string): readonly BusinessCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return BUSINESS_CATEGORIES;
  return BUSINESS_CATEGORIES.filter(
    (cat) =>
      cat.name.toLowerCase().includes(q) ||
      cat.id.toLowerCase().includes(q) ||
      cat.description.toLowerCase().includes(q) ||
      cat.subcategories.some((sub) => sub.toLowerCase().includes(q)),
  );
}

export function filterSupportedCities(query: string): readonly SupportedCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return SUPPORTED_CITIES;
  return SUPPORTED_CITIES.filter(
    (city) =>
      city.name.toLowerCase().includes(q) ||
      city.id.toLowerCase().includes(q) ||
      city.district.toLowerCase().includes(q) ||
      city.state.toLowerCase().includes(q),
  );
}

export interface CanonicalIdeaDbPayload {
  title: string;
  category_id: BusinessCategoryId;
  city_id: MpCityId;
  district: string;
  business_stage: "idea";
  /** Legacy compatibility display fields kept synchronized from canonical contract. */
  business_type: string;
  city: string;
  budget_inr: number;
}

export function buildCanonicalIdeaDbPayload(input: {
  title: string;
  category_id: string;
  city_id: string;
  budget_inr: string | number;
}):
  { ok: true; data: CanonicalIdeaDbPayload } | { ok: false; fieldErrors: Record<string, string> } {
  const parsed = CanonicalIdeaFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const category = getCategoryById(parsed.data.category_id);
  const city = getCityById(parsed.data.city_id);
  if (!category || !city) {
    return {
      ok: false,
      fieldErrors: {
        form: "Selected category or city is not in FLUXORA's supported foundation.",
      },
    };
  }

  return {
    ok: true,
    data: {
      title: parsed.data.title,
      category_id: category.id,
      city_id: city.id,
      district: city.district,
      business_stage: "idea",
      business_type: category.name,
      city: `${city.name}, ${city.state}`,
      budget_inr: parsed.data.budget_inr,
    },
  };
}
