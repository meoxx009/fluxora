import { redirect } from "next/navigation";

import { SimulatorWorkspace } from "@/components/app/simulator-workspace";
import { coerceStoredFinanceInputs } from "@/lib/finance-form";
import { coerceSavedSimulation, type SavedSimulationRecord } from "@/lib/simulator-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaSimulatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/app/ideas/${id}/simulator`)}`);
  }

  const [{ data: finRow, error: finErr }, { data: simRows, error: simErr }, { data: ideaRow }] =
    await Promise.all([
      supabase.from("finance_inputs").select("inputs").eq("idea_id", id).maybeSingle(),
      supabase
        .from("simulations")
        .select("id, name, assumptions, result, created_at")
        .eq("idea_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("ideas")
        .select("category_id, city_id, business_stage")
        .eq("id", id)
        .maybeSingle(),
    ]);

  const initialScenarios: SavedSimulationRecord[] = (simRows ?? [])
    .map((row) => coerceSavedSimulation(row))
    .filter((item): item is SavedSimulationRecord => item !== null);

  const loadError =
    finErr || simErr
      ? "Unable to fetch saved Finance or Simulator data. You can retry by reloading."
      : null;

  return (
    <SimulatorWorkspace
      mode="app"
      ideaId={id}
      userId={user.id}
      financeInputs={finErr ? null : coerceStoredFinanceInputs(finRow?.inputs)}
      initialScenarios={initialScenarios}
      categoryId={ideaRow?.category_id ?? null}
      cityId={ideaRow?.city_id ?? null}
      businessStage={ideaRow?.business_stage ?? null}
      loadError={loadError}
    />
  );
}
