import Link from "next/link";
import { redirect } from "next/navigation";

import { ProfileMenu } from "@/components/app/profile-menu";
import { IdeasDashboard, type IdeaSummary } from "@/components/app/ideas-dashboard";
import { Button } from "@/components/ui";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const user = await getServerUser();

  if (!user) {
    redirect("/login?next=/app");
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: profile }, { data: ideas }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("ideas")
      .select(
        "id, title, business_type, city, budget_inr, category_id, city_id, district, business_stage, stage_profile, selected_opportunity, created_at, updated_at",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100),
  ]);

  const displayName = profile?.full_name || user.email || "Founder";

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-ice bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-[1400px] items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link
            href="/app"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-full font-display text-lg font-bold tracking-tight text-obsidian"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-obsidian"
            >
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="currentColor"
                strokeWidth="1.5"
                opacity="0.3"
              />
              <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="12" cy="12" r="2.5" fill="currentColor" />
            </svg>
            <span>FLUXORA</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/demo">Guest demo</Link>
            </Button>
            <ProfileMenu
              mode="auth"
              displayName={displayName}
              email={user.email}
              settingsHref="/app/settings"
            />
          </div>
        </div>
      </header>

      <main
        className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8"
        style={{ paddingBlock: "var(--ws-main-py, 2rem)" }}
      >
        <IdeasDashboard initialIdeas={(ideas ?? []) as IdeaSummary[]} userId={user.id} />
      </main>
    </div>
  );
}
