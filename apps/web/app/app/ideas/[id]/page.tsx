import { notFound, redirect } from "next/navigation";

import {
  BusinessOverviewDashboard,
  type SwitchableBusinessItem,
} from "@/components/app/business-overview-dashboard";
import type { DashboardSnapshotInput } from "@/lib/business-dashboard";
import type { BusinessCategoryId, BusinessStageId, MpCityId } from "@/lib/business-foundation";
import { coerceStoredFinanceInputs } from "@/lib/finance-form";
import { coerceSavedSimulation } from "@/lib/simulator-form";
import { createSupabaseServerClient, getServerUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getServerUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/app/ideas/${id}`)}`);
  }

  const supabase = await createSupabaseServerClient();

  const [
    ideaRes,
    allIdeasRes,
    finRes,
    simRes,
    radarRes,
    progRes,
    condRes,
    suppliersRes,
    shortlistRes,
  ] = await Promise.all([
    supabase
      .from("ideas")
      .select(
        "id, title, business_type, city, budget_inr, category_id, city_id, district, business_stage, stage_profile, selected_opportunity, updated_at",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("ideas")
      .select("id, title, business_stage")
      .order("updated_at", { ascending: false }),
    supabase
      .from("finance_inputs")
      .select("inputs, outputs, updated_at")
      .eq("idea_id", id)
      .maybeSingle(),
    supabase
      .from("simulations")
      .select("id, name, assumptions, result, created_at")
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
    supabase.from("legal_conditions").select("answers").eq("idea_id", id).maybeSingle(),
    supabase.from("suppliers").select("city, category, product"),
    supabase.from("supplier_shortlist").select("supplier_id").eq("idea_id", id),
  ]);

  const idea = ideaRes.data;
  if (!idea) {
    notFound();
  }

  const isSample =
    (idea.selected_opportunity as { provenance?: string } | null)?.provenance === "sample";

  const availableBusinesses: SwitchableBusinessItem[] = (allIdeasRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    stageLabel: typeof row.business_stage === "string" ? row.business_stage.toUpperCase() : "IDEA",
  }));

  const rawSim = (simRes.data ?? [])[0] ?? null;
  const parsedSim = rawSim ? coerceSavedSimulation(rawSim) : null;

  const rawRadar = (radarRes.data ?? [])[0] ?? null;
  const radarObj =
    rawRadar?.results && typeof rawRadar.results === "object"
      ? (rawRadar.results as {
          niches?: Array<{ opportunity_score?: number | null; title?: string }>;
          trends_fetched_at?: string | null;
        })
      : null;
  const radarNiches = Array.isArray(radarObj?.niches) ? radarObj.niches : [];
  const topNiche = radarNiches[0] ?? null;

  const progRows = progRes.data ?? [];
  const answersObj =
    condRes.data?.answers && typeof condRes.data.answers === "object"
      ? (condRes.data.answers as Record<string, unknown>)
      : {};

  const supplierIndex = (suppliersRes.data ?? []) as Array<{
    city: string;
    category: string;
    product: string | null;
  }>;

  const rawProfile =
    idea.stage_profile && typeof idea.stage_profile === "object"
      ? (idea.stage_profile as Record<string, unknown>)
      : {};
  const toOptNum = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const ongoingActuals =
    idea.business_stage === "ongoing" &&
    (toOptNum(rawProfile.current_monthly_revenue_inr) !== null ||
      toOptNum(rawProfile.current_monthly_costs_inr) !== null ||
      toOptNum(rawProfile.active_customers) !== null)
      ? {
          monthlyRevenue: toOptNum(rawProfile.current_monthly_revenue_inr),
          monthlyExpenses: toOptNum(rawProfile.current_monthly_costs_inr),
          activeCustomers: toOptNum(rawProfile.active_customers),
        }
      : null;

  const snapshot: DashboardSnapshotInput = {
    idea: {
      id: idea.id,
      title: idea.title,
      businessType: idea.business_type,
      city: idea.city,
      district: idea.district ?? null,
      budgetInr: idea.budget_inr,
      categoryId: (idea.category_id as BusinessCategoryId | null) ?? null,
      cityId: (idea.city_id as MpCityId | null) ?? null,
      businessStage: (idea.business_stage as BusinessStageId | null) ?? "idea",
      durationMonths: toOptNum(rawProfile.business_duration_months),
      isSample,
      updatedAt: idea.updated_at ?? null,
    },
    basePath: `/app/ideas/${idea.id}`,
    financeInputs: finRes.error ? null : coerceStoredFinanceInputs(finRes.data?.inputs),
    financeUpdatedAt: typeof finRes.data?.updated_at === "string" ? finRes.data.updated_at : null,
    simulation: parsedSim
      ? {
          id: parsedSim.id,
          name: parsedSim.name,
          createdAt: parsedSim.created_at,
          p10: parsedSim.result.p10Profit,
          p50: parsedSim.result.p50Profit,
          p90: parsedSim.result.p90Profit,
          probProfitPositive: parsedSim.result.probProfitPositive,
        }
      : null,
    radar: {
      hasRun: Boolean(rawRadar),
      createdAt: rawRadar?.created_at ?? null,
      nicheCount: radarNiches.length,
      topScore: typeof topNiche?.opportunity_score === "number" ? topNiche.opportunity_score : null,
      topTitle: typeof topNiche?.title === "string" ? topNiche.title : null,
      trendsFetchedAt:
        typeof radarObj?.trends_fetched_at === "string" ? radarObj.trends_fetched_at : null,
    },
    legal: {
      rulesTotal: progRows.length,
      rulesDone: progRows.filter((r) => r.done === true).length,
      conditionsAnswered: Object.keys(answersObj).length,
    },
    suppliers: {
      shortlistedCount: (shortlistRes.data ?? []).length,
      directoryTotal: supplierIndex.length,
      supplierIndex,
    },
    ongoingActuals,
  };

  return (
    <BusinessOverviewDashboard
      mode="app"
      snapshot={snapshot}
      availableBusinesses={availableBusinesses}
    />
  );
}
