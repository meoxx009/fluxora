import { z } from "zod";

const FORBIDDEN_PUBLIC_NAME = /^NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|GEMINI)[A-Z0-9_]*$/;

const FeatureFlagsSchema = z.object({
  radarLive: z.boolean(),
  aiExplain: z.boolean(),
  pdfExport: z.boolean(),
  phase2Teasers: z.boolean(),
});

export type FeatureFlags = z.infer<typeof FeatureFlagsSchema>;

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().trim().min(1).url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().min(1),
  NEXT_PUBLIC_API_URL: z.string().trim().min(1).url(),
  NEXT_PUBLIC_FLAGS: z
    .string()
    .trim()
    .min(1)
    .transform((raw, ctx): FeatureFlags => {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(raw);
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "must be valid JSON" });
        return z.NEVER;
      }
      const result = FeatureFlagsSchema.safeParse(parsedJson);
      if (!result.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "must contain boolean keys: radarLive, aiExplain, pdfExport, phase2Teasers",
        });
        return z.NEVER;
      }
      return result.data;
    }),
});

export type PublicEnv = z.infer<typeof PublicEnvSchema>;

/**
 * Validates browser-safe NEXT_PUBLIC_* environment variables (ARCHITECTURE.md §10).
 * Never includes environment variable values in thrown error messages.
 */
export function parsePublicEnv(raw: Record<string, string | undefined>): PublicEnv {
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_PUBLIC_NAME.test(key)) {
      throw new Error(
        `Invalid web environment configuration: forbidden public variable name "${key}". Never expose SERVICE_ROLE, SECRET, or GEMINI variables to the browser.`,
      );
    }
  }

  const candidate = {
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_API_URL: raw.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_FLAGS: raw.NEXT_PUBLIC_FLAGS,
  };

  const result = PublicEnvSchema.safeParse(candidate);
  if (!result.success) {
    const names = Array.from(
      new Set(
        result.error.issues.map((issue) => {
          const field = String(issue.path[0] ?? "unknown");
          return raw[field] === undefined || raw[field]?.trim() === ""
            ? `${field} (missing)`
            : `${field} (invalid)`;
        }),
      ),
    );
    throw new Error(
      `Invalid web environment configuration. Check: ${names.join(", ")}. See apps/web/.env.example.`,
    );
  }

  return result.data;
}

let cachedPublicEnv: PublicEnv | null = null;

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) {
    return cachedPublicEnv;
  }
  cachedPublicEnv = parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_FLAGS: process.env.NEXT_PUBLIC_FLAGS,
  });
  return cachedPublicEnv;
}
