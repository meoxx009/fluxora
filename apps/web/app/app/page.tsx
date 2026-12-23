import Link from "next/link";
import { redirect } from "next/navigation";
import { User } from "lucide-react";

import { LogoutButton } from "@/components/auth/logout-button";
import { IdeasDashboard, type IdeaSummary } from "@/components/app/ideas-dashboard";
import { Badge, Button } from "@/components/ui";
import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  // Ensure a consent record exists if user signed up via email confirmation.
  const { data: existingConsent } = await supabase
    .from("consents")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);
  if (!existingConsent || existingConsent.length === 0) {
    const policyVersion =
      typeof user.user_metadata?.consent_policy_version === "string"
        ? user.user_metadata.consent_policy_version
        : CURRENT_POLICY_VERSION;
    await supabase.from("consents").insert({ user_id: user.id, policy_version: policyVersion });
  }

  const [{ data: profile }, { data: ideas }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("ideas")
      .select(
        "id, title, business_type, city, budget_inr, selected_opportunity, created_at, updated_at",
      )
      .order("created_at", { ascending: false }),
  ]);

  const displayName = profile?.full_name || user.email || "Founder";

  return (
    <div className="min-h-screen bg-linen text-ink">
      <header className="sticky top-0 z-30 border-b border-ice bg-linen/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-[1400px] items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link
            href="/app"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-sm font-display text-lg font-bold tracking-tight text-ink"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-ink"
            >
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="currentColor"
                strokeWidth="1.5"
                opacity="0.35"
              />
              <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="12" cy="12" r="2.25" fill="currentColor" />
            </svg>
            <span>FLUXORA</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/demo">Guest demo</Link>
            </Button>
            <Badge variant="neutral" className="gap-1.5 tracking-normal normal-case">
              <User className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="max-w-36 truncate">{displayName}</span>
            </Badge>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        <IdeasDashboard initialIdeas={(ideas ?? []) as IdeaSummary[]} userId={user.id} />
      </main>
    </div>
  );
}
