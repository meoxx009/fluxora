import { redirect } from "next/navigation";

import { FinancePlanner } from "@/components/app/finance-planner";
import { coerceStoredFinanceInputs } from "@/lib/finance-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaFinancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/app/ideas/${id}/finance`)}`);
  }

  const [{ data, error }, { data: idea }] = await Promise.all([
    supabase.from("finance_inputs").select("inputs, updated_at").eq("idea_id", id).maybeSingle(),
    supabase
      .from("ideas")
      .select("category_id, city_id, business_stage")
      .eq("id", id)
      .maybeSingle(),
  ]);

  return (
    <FinancePlanner
      mode="app"
      ideaId={id}
      userId={user.id}
      initialCategoryId={idea?.category_id ?? null}
      initialCityId={idea?.city_id ?? null}
      businessStage={idea?.business_stage ?? null}
      initialInputs={error ? null : coerceStoredFinanceInputs(data?.inputs)}
      initialUpdatedAt={typeof data?.updated_at === "string" ? data.updated_at : null}
      loadError={error ? "Unable to fetch saved finance inputs. You can retry by reloading." : null}
    />
  );
}
