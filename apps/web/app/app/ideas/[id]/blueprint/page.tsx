import { notFound, redirect } from "next/navigation";

import { BlueprintWorkspace } from "@/components/app/blueprint-workspace";
import type { BlueprintPreviewData } from "@/lib/blueprint-types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaBlueprintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/app/ideas/${id}/blueprint`);
  }

  const { data: idea } = await supabase
    .from("ideas")
    .select("id, title, business_type, city, budget_inr")
    .eq("id", id)
    .maybeSingle();

  if (!idea) {
    notFound();
  }

  const [finRes, simRes, radarRes, progRes, condRes, supRes, shortlistRes] = await Promise.all([
    supabase
      .from("finance_inputs")
      .select("inputs, outputs, updated_at")
      .eq("idea_id", id)
      .maybeSingle(),
    supabase
      .from("simulations")
      .select("id, name, result, created_at")
      .eq("idea_id", id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("radar_results")
      .select("results, created_at")
      .eq("idea_id", id)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.from("legal_progress").select("rule_id, done").eq("idea_id", id),
    supabase.from("legal_conditions").select("answers, updated_at").eq("idea_id", id).maybeSingle(),
    supabase
      .from("suppliers")
      .select("id, name, city, product, moq, price_range, source_link, added_on"),
    supabase.from("supplier_shortlist").select("supplier_id").eq("idea_id", id),
  ]);

  const latestSim = (simRes.data ?? [])[0] ?? null;
  const latestRadar = (radarRes.data ?? [])[0] ?? null;
  const finDone = Boolean(finRes.data?.inputs);
  const outOfDate = Boolean(
    finDone &&
    latestSim?.created_at &&
    finRes.data?.updated_at &&
    new Date(finRes.data.updated_at).getTime() > new Date(latestSim.created_at).getTime(),
  );

  const progRows = progRes.data ?? [];
  const answersObj =
    condRes.data?.answers && typeof condRes.data.answers === "object"
      ? (condRes.data.answers as Record<string, unknown>)
      : {};
  const answeredCount = Object.keys(answersObj).length;
  const shortlistedSet = new Set((shortlistRes.data ?? []).map((r) => r.supplier_id));
  const shortlistedItems = (supRes.data ?? []).filter((s) => shortlistedSet.has(s.id));

  const preview: BlueprintPreviewData = {
    idea: {
      id: idea.id,
      title: idea.title,
      business_type: idea.business_type,
      city: idea.city,
      budget_inr: idea.budget_inr,
    },
    finance: {
      done: finDone,
      updated_at: finRes.data?.updated_at ?? null,
      inputs: (finRes.data?.inputs as Record<string, unknown> | null) ?? null,
      outputs: (finRes.data?.outputs as Record<string, unknown> | null) ?? null,
    },
    simulation: {
      done: Boolean(latestSim),
      out_of_date: outOfDate,
      out_of_date_note: outOfDate
        ? "Simulation is out of date — Finance inputs were updated after this simulation was saved."
        : null,
      latest: latestSim
        ? {
            id: latestSim.id,
            name: latestSim.name,
            created_at: latestSim.created_at,
            result: (latestSim.result as Record<string, unknown>) ?? {},
          }
        : null,
    },
    radar: {
      done: Boolean(latestRadar?.results),
      created_at: latestRadar?.created_at ?? null,
      results: (latestRadar?.results as BlueprintPreviewData["radar"]["results"]) ?? null,
    },
    legal: {
      done: progRows.length > 0 || answeredCount > 0,
      rules_total: progRows.length,
      rules_done: progRows.filter((r) => r.done === true).length,
      conditions_answered: answeredCount,
      conditions_updated_at: condRes.data?.updated_at ?? null,
      note:
        progRows.length === 0 && answeredCount === 0
          ? "Not done yet"
          : progRows.length === 0
            ? "Condition answers saved; no checklist ticks saved yet."
            : null,
    },
    suppliers: {
      done: shortlistedItems.length > 0,
      shortlisted_count: shortlistedItems.length,
      items: shortlistedItems,
      note:
        (supRes.data ?? []).length === 0
          ? "Not done yet — no curated suppliers imported yet."
          : shortlistedItems.length === 0
            ? "Not done yet — no suppliers shortlisted yet."
            : null,
    },
  };

  return <BlueprintWorkspace mode="app" data={preview} />;
}
