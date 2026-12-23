import { NextResponse, type NextRequest } from "next/server";

import { CURRENT_POLICY_VERSION, safeInternalRedirect } from "@/lib/auth-helpers";
import { recordConsent } from "@/lib/consent";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeInternalRedirect(searchParams.get("next"), "/app");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && user.user_metadata?.consent_policy_version === CURRENT_POLICY_VERSION) {
    await recordConsent(supabase, user.id, CURRENT_POLICY_VERSION);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
