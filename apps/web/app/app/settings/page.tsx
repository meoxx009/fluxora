import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ProfileMenu } from "@/components/app/profile-menu";
import { SettingsWorkspace } from "@/components/app/settings-workspace";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings — FLUXORA",
  description: "Manage your FLUXORA profile, appearance, accessibility, data, and security.",
};

export default async function AppSettingsPage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/app/settings");
  }

  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("user_id", user.id)
    .maybeSingle();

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

          <ProfileMenu
            mode="auth"
            displayName={displayName}
            email={user.email}
            settingsHref="/app/settings"
          />
        </div>
      </header>

      <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 lg:px-8">
        <React.Suspense fallback={null}>
          <SettingsWorkspace
            mode="auth"
            userId={user.id}
            fullName={profile?.full_name ?? null}
            email={user.email ?? null}
            emailConfirmed={Boolean(user.email_confirmed_at)}
            backHref="/app"
            backLabel="Back to ideas"
          />
        </React.Suspense>
      </main>
    </div>
  );
}
