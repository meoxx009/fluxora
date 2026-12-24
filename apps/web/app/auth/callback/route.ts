import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { mapAuthError } from "@/lib/auth-errors";
import { CURRENT_POLICY_VERSION, safeInternalRedirect } from "@/lib/auth-helpers";
import { recordConsent } from "@/lib/consent";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const providerError = searchParams.get("error");
  const providerErrorDesc = searchParams.get("error_description");
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeInternalRedirect(searchParams.get("next"), "/app");

  if (providerError) {
    const mapped = mapAuthError(
      { code: providerError, message: providerErrorDesc ?? providerError },
      "callback",
    );
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped.category)}`);
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const mapped = mapAuthError(error, "callback");
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped.category)}`);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) {
      const mapped = mapAuthError(error, "callback");
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mapped.category)}`);
    }
  } else {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Only record consent automatically when email signup explicitly passed the current policy version.
  // OAuth signups stay behind the server-side ConsentGate until explicitly accepted.
  if (user && user.user_metadata?.consent_policy_version === CURRENT_POLICY_VERSION) {
    await recordConsent(supabase, user.id, CURRENT_POLICY_VERSION);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
