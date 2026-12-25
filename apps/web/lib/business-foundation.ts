import { z } from "zod";
import rawFoundation from "../../../packages/types/business-foundation.json";

export const BUSINESS_CATEGORY_IDS = [
  "food_restaurants",
  "general_kirana",
  "clothing_fashion",
  "hotels_lodges",
  "snacks_cafes",
  "mess_tiffin",
  "beauty_personal_care",
  "electronics_mobile",
  "pharmacy_medical",
  "stationery_books",
  "dairy_sweets",
  "hardware_building",
  "automobile_services",
  "home_furniture",
  "ecommerce_online",
] as const;

export const MP_CITY_IDS = ["bhopal", "rewa", "sagar", "jabalpur", "indore"] as const;

export const BUSINESS_STAGE_IDS = ["idea", "planning", "ongoing"] as const;

export type BusinessCategoryId = (typeof BUSINESS_CATEGORY_IDS)[number];
export type MpCityId = (typeof MP_CITY_IDS)[number];
export type BusinessStageId = (typeof BUSINESS_STAGE_IDS)[number];

const LegalMappingSchema = z.object({
  legacy_category: z.enum(["cosmetics", "apparel", "food"]).nullable(),
  status: z.enum(["mapped", "mapped_partial", "pending_rules"]),
  notes: z.string().min(1),
});

const AiConfigSchema = z.object({
  focus_areas: z.array(z.string().min(1)).min(1),
  risk_themes: z.array(z.string().min(1)).min(1),
  data_caveats: z.array(z.string().min(1)).min(1),
});

export const BusinessCategorySchema = z.object({
  id: z.enum(BUSINESS_CATEGORY_IDS),
  name: z.string().min(1),
  description: z.string().min(1),
  subcategories: z.array(z.string().min(1)).min(1),
  supplier_keywords: z.array(z.string().min(1)).min(1),
  financial_input_fields: z.array(z.string().min(1)).min(1),
  legal_mapping: LegalMappingSchema,
  radar_keywords: z.array(z.string().min(1)).min(1),
  ai_config: AiConfigSchema,
});

export const CitySchema = z.object({
  id: z.enum(MP_CITY_IDS),
  name: z.string().min(1),
  district: z.string().min(1),
  state: z.literal("Madhya Pradesh"),
  country: z.literal("India"),
});

export const StageSchema = z.object({
  id: z.enum(BUSINESS_STAGE_IDS),
  label: z.enum(["IDEA", "PLANNING", "ONGOING"]),
  title: z.string().min(1),
  description: z.string().min(1),
  required_fields: z.array(z.string().min(1)).min(1),
});

const FoundationSchema = z.object({
  schema_version: z.string().min(1),
  state_default: z.literal("Madhya Pradesh"),
  categories: z.array(BusinessCategorySchema).length(15),
  cities: z.array(CitySchema).length(5),
  stages: z.array(StageSchema).length(3),
});

export type BusinessCategory = z.infer<typeof BusinessCategorySchema>;
export type SupportedCity = z.infer<typeof CitySchema>;
export type BusinessStage = z.infer<typeof StageSchema>;

/** Validated single-source foundation loaded from packages/types/business-foundation.json. */
export const BUSINESS_FOUNDATION = FoundationSchema.parse(rawFoundation);
export const BUSINESS_CATEGORIES = BUSINESS_FOUNDATION.categories;
export const SUPPORTED_CITIES = BUSINESS_FOUNDATION.cities;
export const BUSINESS_STAGES = BUSINESS_FOUNDATION.stages;

// Stage-specific validated onboarding/analysis profile schemas (zero fake calculated outputs).
export const IdeaStageProfileSchema = z.object({
  proposed_business: z.string().trim().min(2).max(160),
  target_customers: z.string().trim().min(2).max(240),
  city_id: z.enum(MP_CITY_IDS),
  budget_inr: z.number().finite().positive(),
  offering: z.string().trim().min(2).max(240),
});

export const PlanningStageProfileSchema = z.object({
  investment_readiness: z.enum(["saved", "partial", "seeking_funding"]),
  launch_timeline_months: z.number().int().min(1).max(60),
  supplier_needs: z.string().trim().min(2).max(300),
  expected_monthly_costs_inr: z.number().finite().nonnegative(),
});

export const OngoingStageProfileSchema = z.object({
  current_monthly_revenue_inr: z.number().finite().nonnegative(),
  current_monthly_costs_inr: z.number().finite().nonnegative(),
  current_margin_pct: z.number().finite().min(-100).max(100),
  current_monthly_sales: z.number().int().nonnegative(),
  active_customers: z.number().int().nonnegative(),
  business_duration_months: z.number().int().min(1).max(600),
});

export type IdeaStageProfile = z.infer<typeof IdeaStageProfileSchema>;
export type PlanningStageProfile = z.infer<typeof PlanningStageProfileSchema>;
export type OngoingStageProfile = z.infer<typeof OngoingStageProfileSchema>;

export function getCategoryById(id: string | null | undefined): BusinessCategory | null {
  if (!id) return null;
  return BUSINESS_CATEGORIES.find((c) => c.id === id) ?? null;
}

export function getCityById(id: string | null | undefined): SupportedCity | null {
  if (!id) return null;
  return SUPPORTED_CITIES.find((c) => c.id === id) ?? null;
}

export function getStageById(id: string | null | undefined): BusinessStage | null {
  if (!id) return null;
  return BUSINESS_STAGES.find((s) => s.id === id) ?? null;
}

export function validateStageProfile(stage: BusinessStageId, data: unknown) {
  if (stage === "idea") return IdeaStageProfileSchema.safeParse(data);
  if (stage === "planning") return PlanningStageProfileSchema.safeParse(data);
  return OngoingStageProfileSchema.safeParse(data);
}

/**
 * Derive dependent query parameters strictly from stable IDs (never raw display names).
 * Changing the selected city or category cleanly updates all dependent module queries.
 */
export function buildDependentQueryParams(params: {
  categoryId: BusinessCategoryId;
  cityId: MpCityId;
  stage: BusinessStageId;
}) {
  const category = getCategoryById(params.categoryId);
  const city = getCityById(params.cityId);
  if (!category || !city) {
    throw new Error("Invalid categoryId or cityId provided to buildDependentQueryParams.");
  }
  return {
    categoryId: category.id,
    cityId: city.id,
    district: city.district,
    state: city.state,
    stage: params.stage,
    radarKeywords: [...category.radar_keywords],
    supplierKeywords: [...category.supplier_keywords],
    legalLegacyCategory: category.legal_mapping.legacy_category,
    legalMappingStatus: category.legal_mapping.status,
  };
}

/** Best-effort backward-compatible mapper for legacy free-text business_type rows. */
export function mapLegacyBusinessTypeToCategoryId(raw: string): BusinessCategoryId | null {
  const t = raw.trim().toLowerCase();
  if (!t) return null;
  if (t.includes("perfume") || t.includes("cosmetic") || t.includes("beauty") || t.includes("skin"))
    return "beauty_personal_care";
  if (
    t.includes("apparel") ||
    t.includes("clothing") ||
    t.includes("fashion") ||
    t.includes("kurti")
  )
    return "clothing_fashion";
  if (t.includes("kirana") || t.includes("grocery")) return "general_kirana";
  if (t.includes("hotel") || t.includes("lodge") || t.includes("homestay")) return "hotels_lodges";
  if (t.includes("cafe") || t.includes("snack") || t.includes("bakery") || t.includes("chai"))
    return "snacks_cafes";
  if (t.includes("mess") || t.includes("tiffin")) return "mess_tiffin";
  if (t.includes("dairy") || t.includes("sweet") || t.includes("mithai")) return "dairy_sweets";
  if (t.includes("restaurant") || t.includes("food") || t.includes("kitchen"))
    return "food_restaurants";
  if (t.includes("mobile") || t.includes("electronic")) return "electronics_mobile";
  if (t.includes("pharmacy") || t.includes("medical") || t.includes("chemist"))
    return "pharmacy_medical";
  if (t.includes("stationery") || t.includes("book")) return "stationery_books";
  if (t.includes("hardware") || t.includes("building") || t.includes("paint"))
    return "hardware_building";
  if (t.includes("auto") || t.includes("garage") || t.includes("car") || t.includes("bike"))
    return "automobile_services";
  if (t.includes("furniture") || t.includes("home decor")) return "home_furniture";
  if (
    t.includes("ecommerce") ||
    t.includes("e-commerce") ||
    t.includes("d2c") ||
    t.includes("online")
  )
    return "ecommerce_online";
  return null;
}

/** Best-effort backward-compatible mapper for legacy free-text city rows. */
export function mapLegacyCityToCityId(raw: string): MpCityId | null {
  const t = raw.trim().toLowerCase();
  for (const city of SUPPORTED_CITIES) {
    if (t.includes(city.id)) return city.id;
  }
  return null;
}
