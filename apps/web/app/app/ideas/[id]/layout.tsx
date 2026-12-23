import { notFound, redirect } from "next/navigation";

import { AppShell } from "@/components/app";
import { LogoutButton } from "@/components/auth/logout-button";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/app/ideas/${id}`)}`);
  }

  const [{ data: idea }, { data: profile }] = await Promise.all([
    supabase.from("ideas").select("id, title").eq("id", id).maybeSingle(),
    supabase.from("profiles").select("full_name").eq("user_id", user.id).maybeSingle(),
  ]);

  if (!idea) {
    notFound();
  }

  const userLabel = profile?.full_name || user.email || "Founder";

  return (
    <AppShell
      basePath={`/app/ideas/${idea.id}`}
      ideaName={idea.title}
      isDemo={false}
      userLabel={userLabel}
      userAction={<LogoutButton />}
      backHref="/app"
      backLabel="All ideas"
    >
      {children}
    </AppShell>
  );
}
