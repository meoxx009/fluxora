import { z } from "zod";

import {
  BUSINESS_CATEGORIES,
  BUSINESS_CATEGORY_IDS,
  BUSINESS_STAGE_IDS,
  MP_CITY_IDS,
  SUPPORTED_CITIES,
  getCategoryById,
  getCityById,
  type BusinessCategory,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
  type SupportedCity,
} from "./business-foundation";

export const CATEGORY_EMPTY_MESSAGE = "No matching business category found." as const;
export const CITY_EMPTY_MESSAGE =
  "Currently FLUXORA supports Bhopal, Rewa, Sagar, Jabalpur, and Indore." as const;

export const MAX_BUSINESS_DURATION_MONTHS = 600;

export type DurationUnit = "months" | "years";
export type DurationPreset = "3" | "6" | "12" | "custom";
export type InvestmentReadiness = "saved" | "partial" | "seeking_funding";

export const BUSINESS_STAGE_OPTIONS: ReadonlyArray<{
  id: BusinessStageId;
  label: string;
  description: string;
}> = [
  {
    id: "idea",
    label: "Just Exploring an Idea",
    description: "Evaluating a concept before spending capital.",
  },
  {
    id: "planning",
    label: "Preparing to Start",
    description: "Budgeting, sourcing suppliers, and planning launch.",
  },
  {
    id: "ongoing",
    label: "Already Running",
    description: "Operating business tracking real performance.",
  },
];

export const DURATION_QUICK_OPTIONS: ReadonlyArray<{ value: DurationPreset; label: string }> = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
  { value: "custom", label: "Custom duration" },
];

export const INVESTMENT_READINESS_OPTIONS: ReadonlyArray<{
  value: InvestmentReadiness;
  label: string;
}> = [
  { value: "saved", label: "Capital saved" },
  { value: "partial", label: "Partially saved" },
  { value: "seeking_funding", label: "Seeking funding" },
];

export function normalizeDurationToMonths(
  value: number | string,
  unit: DurationUnit,
): { ok: true; months: number } | { ok: false; error: string } {
  const numeric = typeof value === "string" ? Number(value.trim()) : value;
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return { ok: false, error: "Enter a positive operating duration." };
  }
  const months = Math.round(unit === "years" ? numeric * 12 : numeric);
  if (months < 1) {
    return { ok: false, error: "Operating duration must be at least 1 month." };
  }
  if (months > MAX_BUSINESS_DURATION_MONTHS) {
    return {
      ok: false,
      error: `Operating duration must be ${MAX_BUSINESS_DURATION_MONTHS} months (50 years) or fewer.`,
    };
  }
  return { ok: true, months };
}

export function formatDurationLabel(months: number | null | undefined): string | null {
  if (typeof months !== "number" || !Number.isFinite(months) || months < 1) return null;
  const rounded = Math.round(months);
  if (rounded < 12) {
    return `${rounded} ${rounded === 1 ? "month" : "months"}`;
  }
  const years = Math.floor(rounded / 12);
  const rem = rounded % 12;
  const yearText = `${years} ${years === 1 ? "year" : "years"}`;
  if (rem === 0) return yearText;
  return `${yearText} ${rem} ${rem === 1 ? "month" : "months"}`;
}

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
  business_stage: z
    .enum(BUSINESS_STAGE_IDS, {
      message: "Select your current business stage.",
    })
    .default("idea"),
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
  business_stage: BusinessStageId;
  stage_profile?: Record<string, unknown>;
  /** Legacy compatibility display fields kept synchronized from canonical contract. */
  business_type: string;
  city: string;
  budget_inr: number;
}

export interface CanonicalIdeaInput {
  title: string;
  category_id: string;
  city_id: string;
  budget_inr: string | number;
  business_stage?: string;
  // Planning fields (optional)
  launch_timeline_months?: string | number;
  investment_readiness?: string;
  // Ongoing duration & optional current metrics
  duration_preset?: DurationPreset | "";
  duration_custom_value?: string | number;
  duration_custom_unit?: DurationUnit;
  current_monthly_revenue_inr?: string | number;
  current_monthly_costs_inr?: string | number;
  active_customers?: string | number;
}

function parseOptionalNonNeg(raw: string | number | undefined): number | null | "invalid" {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "string" && raw.trim() === "") return null;
  const num = typeof raw === "string" ? Number(raw.trim()) : raw;
  if (!Number.isFinite(num) || num < 0) return "invalid";
  return num;
}

export function buildCanonicalIdeaDbPayload(
  input: CanonicalIdeaInput,
): { ok: true; data: CanonicalIdeaDbPayload } | { ok: false; fieldErrors: Record<string, string> } {
  const parsed = CanonicalIdeaFormSchema.safeParse({
    title: input.title,
    category_id: input.category_id,
    city_id: input.city_id,
    budget_inr: input.budget_inr,
    business_stage: input.business_stage ?? "idea",
  });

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

  const stage = parsed.data.business_stage;
  const stageProfile: Record<string, unknown> = {};
  const fieldErrors: Record<string, string> = {};

  if (stage === "planning") {
    if (
      input.launch_timeline_months !== undefined &&
      String(input.launch_timeline_months).trim() !== ""
    ) {
      const months = Number(input.launch_timeline_months);
      if (!Number.isInteger(months) || months < 1 || months > 60) {
        fieldErrors.launch_timeline_months = "Launch timeline must be between 1 and 60 months.";
      } else {
        stageProfile.launch_timeline_months = months;
      }
    }
    if (input.investment_readiness && input.investment_readiness.trim() !== "") {
      if (
        input.investment_readiness === "saved" ||
        input.investment_readiness === "partial" ||
        input.investment_readiness === "seeking_funding"
      ) {
        stageProfile.investment_readiness = input.investment_readiness;
      } else {
        fieldErrors.investment_readiness = "Select a valid investment readiness option.";
      }
    }
  } else if (stage === "ongoing") {
    const preset = input.duration_preset ?? "";
    if (!preset) {
      fieldErrors.business_duration_months = "Select how long your business has been running.";
    } else if (preset === "custom") {
      const normalized = normalizeDurationToMonths(
        input.duration_custom_value ?? "",
        input.duration_custom_unit ?? "months",
      );
      if (!normalized.ok) {
        fieldErrors.business_duration_months = normalized.error;
      } else {
        stageProfile.business_duration_months = normalized.months;
      }
    } else {
      const normalized = normalizeDurationToMonths(preset, "months");
      if (!normalized.ok) {
        fieldErrors.business_duration_months = normalized.error;
      } else {
        stageProfile.business_duration_months = normalized.months;
      }
    }

    const rev = parseOptionalNonNeg(input.current_monthly_revenue_inr);
    if (rev === "invalid") {
      fieldErrors.current_monthly_revenue_inr = "Monthly revenue must be 0 or higher.";
    } else if (rev !== null) {
      stageProfile.current_monthly_revenue_inr = rev;
    }

    const costs = parseOptionalNonNeg(input.current_monthly_costs_inr);
    if (costs === "invalid") {
      fieldErrors.current_monthly_costs_inr = "Monthly expenses must be 0 or higher.";
    } else if (costs !== null) {
      stageProfile.current_monthly_costs_inr = costs;
    }

    const cust = parseOptionalNonNeg(input.active_customers);
    if (cust === "invalid" || (cust !== null && !Number.isInteger(cust))) {
      fieldErrors.active_customers = "Active customers must be a whole number (0 or higher).";
    } else if (cust !== null) {
      stageProfile.active_customers = cust;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  const data: CanonicalIdeaDbPayload = {
    title: parsed.data.title,
    category_id: category.id,
    city_id: city.id,
    district: city.district,
    business_stage: stage,
    business_type: category.name,
    city: `${city.name}, ${city.state}`,
    budget_inr: parsed.data.budget_inr,
  };

  if (input.business_stage !== undefined || Object.keys(stageProfile).length > 0) {
    data.stage_profile = stageProfile;
  }

  return { ok: true, data };
}
