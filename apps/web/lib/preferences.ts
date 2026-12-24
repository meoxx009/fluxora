import { z } from "zod";

export const PREFERENCES_STORAGE_KEY = "fluxora:prefs:v1";

export const FontFamilySchema = z.enum(["brand", "inter"]);
export const FontSizeSchema = z.enum(["small", "default", "large"]);
export const DensitySchema = z.enum(["compact", "comfortable"]);

export const UserPreferencesSchema = z.object({
  fontFamily: FontFamilySchema.default("brand"),
  fontSize: FontSizeSchema.default("default"),
  reduceMotion: z.boolean().default(false),
  highContrast: z.boolean().default(false),
  density: DensitySchema.default("comfortable"),
});

export type FontFamilyPref = z.infer<typeof FontFamilySchema>;
export type FontSizePref = z.infer<typeof FontSizeSchema>;
export type DensityPref = z.infer<typeof DensitySchema>;
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const DEFAULT_PREFERENCES: UserPreferences = {
  fontFamily: "brand",
  fontSize: "default",
  reduceMotion: false,
  highContrast: false,
  density: "comfortable",
};

export const FONT_SIZE_SCALE: Record<FontSizePref, { label: string; pct: string }> = {
  small: { label: "Small", pct: "90%" },
  default: { label: "Default", pct: "100%" },
  large: { label: "Large", pct: "112.5%" },
};

/**
 * Safely parse preferences from localStorage or Supabase user_metadata.
 * Unknown/corrupted values gracefully fall back to DEFAULT_PREFERENCES.
 */
export function parsePreferences(raw: unknown): UserPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFERENCES };
  const result = UserPreferencesSchema.safeParse(raw);
  if (result.success) return result.data;
  const obj = raw as Record<string, unknown>;
  return {
    fontFamily: FontFamilySchema.safeParse(obj.fontFamily).success
      ? (obj.fontFamily as FontFamilyPref)
      : DEFAULT_PREFERENCES.fontFamily,
    fontSize: FontSizeSchema.safeParse(obj.fontSize).success
      ? (obj.fontSize as FontSizePref)
      : DEFAULT_PREFERENCES.fontSize,
    reduceMotion: typeof obj.reduceMotion === "boolean" ? obj.reduceMotion : false,
    highContrast: typeof obj.highContrast === "boolean" ? obj.highContrast : false,
    density: DensitySchema.safeParse(obj.density).success
      ? (obj.density as DensityPref)
      : DEFAULT_PREFERENCES.density,
  };
}

export function loadGuestPreferences(): UserPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return parsePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveGuestPreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function clearGuestPreferences(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

/**
 * Apply visual preferences directly to <html> attributes so CSS tokens respond immediately
 * without requiring a page reload.
 */
export function applyPreferencesToDocument(prefs: UserPreferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.fontFamily = prefs.fontFamily;
  root.dataset.fontSize = prefs.fontSize;
  root.dataset.reduceMotion = prefs.reduceMotion ? "true" : "false";
  root.dataset.highContrast = prefs.highContrast ? "true" : "false";
  root.dataset.density = prefs.density;
}
