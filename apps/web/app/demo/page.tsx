import { BusinessOverviewDashboard } from "@/components/app/business-overview-dashboard";
import { DEMO_IDEA } from "@/content/demo";
import type { DashboardSnapshotInput } from "@/lib/business-dashboard";
import type { BusinessStageId } from "@/lib/business-foundation";
import { getDemoFinanceInputs } from "@/lib/finance-form";
import {
  buildSimulatorInputs,
  getDemoBoundsState,
  ZERO_SCENARIO_OVERRIDES,
} from "@/lib/simulator-form";
import { runSimulation } from "@/lib/simulator";

export const dynamic = "force-dynamic";

function resolveDemoStage(raw?: string | string[]): BusinessStageId {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "planning" || val === "ongoing") return val;
  return "idea";
}

export default async function DemoOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string | string[] }>;
}) {
  const params = await searchParams;
  const stage = resolveDemoStage(params.stage);
  const demoInputs = getDemoFinanceInputs();

  const simRun =
    stage === "planning"
      ? runSimulation(
          buildSimulatorInputs(demoInputs, getDemoBoundsState(), ZERO_SCENARIO_OVERRIDES),
        )
      : null;

  const snapshot: DashboardSnapshotInput = {
    idea: {
      id: "demo-idea",
      title: "Beauty & Fragrance D2C (Sample)",
      businessType: DEMO_IDEA.businessType,
      city: "Bhopal",
      district: "Bhopal",
      budgetInr: 200000,
      categoryId: "beauty_personal_care",
      cityId: "bhopal",
      businessStage: stage,
      isSample: true,
      updatedAt: null,
    },
    basePath: "/demo",
    financeInputs: stage === "ongoing" ? null : demoInputs,
    financeUpdatedAt: null,
    simulation:
      simRun && simRun.ok
        ? {
            id: "demo-sim",
            name: "Sample base case",
            createdAt: "2026-12-25T00:00:00.000Z",
            p10: simRun.value.p10Profit,
            p50: simRun.value.p50Profit,
            p90: simRun.value.p90Profit,
            probProfitPositive: simRun.value.probProfitPositive,
          }
        : null,
    radar: { hasRun: false, nicheCount: 0 },
    legal: { rulesTotal: 0, rulesDone: 0, conditionsAnswered: 0 },
    suppliers: { shortlistedCount: 0, directoryTotal: 0, supplierIndex: [] },
    ongoingActuals: null,
  };

  return <BusinessOverviewDashboard mode="demo" snapshot={snapshot} />;
}
