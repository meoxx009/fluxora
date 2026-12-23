import type { SupabaseClient } from "@supabase/supabase-js";

import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";

/**
 * Check whether the authenticated user has explicitly recorded consent for the given policy version.
 */
export async function hasCurrentConsent(
  supabase: SupabaseClient,
  userId: string,
  policyVersion: string = CURRENT_POLICY_VERSION,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("consents")
    .select("id")
    .eq("user_id", userId)
    .eq("policy_version", policyVersion)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return Boolean(data?.id);
}

/**
 * Idempotently record explicit user consent using ON CONFLICT (user_id, policy_version) DO NOTHING
 * so duplicate submits or concurrent requests never create a second row or overwrite accepted_at.
 */
export async function recordConsent(
  supabase: SupabaseClient,
  userId: string,
  policyVersion: string = CURRENT_POLICY_VERSION,
): Promise<{ error: Error | null }> {
  const { error } = await supabase
    .from("consents")
    .upsert(
      { user_id: userId, policy_version: policyVersion },
      { onConflict: "user_id,policy_version", ignoreDuplicates: true },
    );

  return { error: error ? new Error(error.message) : null };
}
