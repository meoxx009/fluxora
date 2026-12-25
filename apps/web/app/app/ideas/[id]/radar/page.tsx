import { notFound, redirect } from "next/navigation";

import { RadarWorkspace } from "@/components/app/radar-workspace";
import type { BusinessCategoryId, BusinessStageId, MpCityId } from "@/lib/business-foundation";
import type { RadarRunResponse } from "@/lib/radar-types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaRadarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/app/ideas/${id}/radar`);
  }

  const { data: idea } = await supabase
    .from("ideas")
    .select(
      "id, title, business_type, city, budget_inr, category_id, city_id, district, business_stage",
    )
    .eq("id", id)
    .maybeSingle();

  if (!idea) {
    notFound();
  }

  const [{ data: latestRow }, suppliersRes] = await Promise.all([
    supabase
      .from("radar_results")
      .select("id, idea_id, results, created_at")
      .eq("idea_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("suppliers").select("city, category, product"),
  ]);

  const supplierIndex = (suppliersRes.data ?? []) as Array<{
    city: string;
    category: string;
    product: string | null;
  }>;

  const initialResult =
    latestRow && latestRow.results && typeof latestRow.results === "object"
      ? ({
          ...(latestRow.results as RadarRunResponse),
          id: latestRow.id,
          idea_id: latestRow.idea_id,
          created_at: latestRow.created_at,
        } satisfies RadarRunResponse)
      : null;

  return (
    <RadarWorkspace
      mode="app"
      ideaId={idea.id}
      ideaTitle={idea.title}
      businessType={idea.business_type}
      city={idea.city}
      budgetInr={idea.budget_inr}
      initialCategoryId={(idea.category_id as BusinessCategoryId | null) ?? null}
      initialCityId={(idea.city_id as MpCityId | null) ?? null}
      initialStage={(idea.business_stage as BusinessStageId | null) ?? null}
      initialResult={initialResult}
      supplierIndex={supplierIndex}
    />
  );
}
