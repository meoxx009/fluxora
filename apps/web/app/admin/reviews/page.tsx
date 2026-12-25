import { redirect } from "next/navigation";

import { AdminReviewsDashboard } from "@/components/app/admin-reviews-dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/reviews");
  }

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <AdminReviewsDashboard userEmail={user.email ?? ""} />
    </main>
  );
}
