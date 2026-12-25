"use client";

import * as React from "react";
import { Compass, Layers, Sparkles } from "lucide-react";

import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  ProvenanceBadge,
} from "@/components/ui";
import {
  BUSINESS_CATEGORIES,
  SUPPORTED_CITIES,
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";
import { formatInr } from "@/lib/finance";
import {
  buildOngoingPerformanceSummary,
  buildSignalIntegrityList,
  discoverBusinessIdeas,
  type CommitmentMode,
  type RiskTolerance,
} from "@/lib/stage-radar";
import { cn } from "@/lib/utils";

export interface StageRadarPanelProps {
  mode: "demo" | "app";
  ideaId?: string;
  ideaTitle: string;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  initialStage?: BusinessStageId | null;
  budgetInr: number;
}

export function StageRadarPanel({
  mode,
  ideaId,
  ideaTitle,
  initialCategoryId = null,
  initialCityId = null,
  initialStage = "idea",
  budgetInr,
}: StageRadarPanelProps) {
  const [activeTab, setActiveTab] = React.useState<"stage" | "discover">("stage");
  const [stage, setStage] = React.useState<BusinessStageId>(initialStage ?? "idea");
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId>(
    initialCategoryId ?? "snacks_cafes",
  );
  const [cityId, setCityId] = React.useState<MpCityId>(initialCityId ?? "bhopal");

  // Stage-specific contextual inputs (no separate chatbot)
  const [offering, setOffering] = React.useState("");
  const [targetCustomers, setTargetCustomers] = React.useState("");
  const [experience, setExperience] = React.useState("");
  const [launchMonths, setLaunchMonths] = React.useState("3");
  const [ongoingRev, setOngoingRev] = React.useState("");
  const [ongoingExp, setOngoingExp] = React.useState("");

  // Explore-from-scratch (`explore_from_scratch`) preferences
  const [discCity, setDiscCity] = React.useState<MpCityId>(initialCityId ?? "bhopal");
  const [discBudget, setDiscBudget] = React.useState(String(budgetInr || 200000));
  const [discInterests, setDiscInterests] = React.useState<BusinessCategoryId[]>([
    initialCategoryId ?? "snacks_cafes",
  ]);
  const [discExperience, setDiscExperience] = React.useState("");
  const [discCommitment, setDiscCommitment] = React.useState<CommitmentMode>("full_time");
  const [discRisk, setDiscRisk] = React.useState<RiskTolerance>("medium");

  const category = getCategoryById(categoryId);
  const city = getCityById(cityId);

  const toggleInterest = (id: BusinessCategoryId) => {
    setDiscInterests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const discovered = React.useMemo(
    () =>
      discoverBusinessIdeas({
        cityId: discCity,
        budgetInr: Number(discBudget) || 0,
        interestCategoryIds: discInterests,
        experience: discExperience,
        commitment: discCommitment,
        riskTolerance: discRisk,
      }),
    [discCity, discBudget, discInterests, discExperience, discCommitment, discRisk],
  );

  const ongoingSummary = React.useMemo(
    () =>
      buildOngoingPerformanceSummary({
        categoryId,
        revenue: ongoingRev.trim() ? Number(ongoingRev) : null,
        expenses: ongoingExp.trim() ? Number(ongoingExp) : null,
      }),
    [categoryId, ongoingRev, ongoingExp],
  );

  const signalIntegrity = React.useMemo(
    () =>
      buildSignalIntegrityList({
        stage,
        categoryId,
        cityId,
      }),
    [stage, categoryId, cityId],
  );

  const aiTarget =
    stage === "idea" ? "stage_idea" : stage === "planning" ? "stage_planning" : "stage_ongoing";

  const stageContextData: Record<string, unknown> =
    stage === "idea"
      ? {
          proposed_business: ideaTitle,
          offering: offering || undefined,
          target_customers: targetCustomers || undefined,
          city_id: cityId,
          budget_inr: budgetInr,
          experience: experience || undefined,
        }
      : stage === "planning"
        ? {
            proposed_business: ideaTitle,
            launch_timeline_months: Number(launchMonths) || 3,
            investment_readiness: "partial",
            supplier_needs: (category?.supplier_keywords ?? []).join(", "),
            expected_monthly_costs_inr: undefined,
            city_id: cityId,
            budget_inr: budgetInr,
          }
        : {
            current_monthly_revenue_inr: ongoingSummary.revenue,
            current_monthly_costs_inr: ongoingSummary.expenses,
            current_margin_pct:
              ongoingSummary.marginPct !== null
                ? Number(ongoingSummary.marginPct.toFixed(1))
                : null,
            city_id: cityId,
          };

  return (
    <div className="flex flex-col gap-5" data-testid="stage-radar-panel">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("stage")}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            activeTab === "stage"
              ? "border-ink bg-ink text-linen"
              : "border-ice bg-surface text-ink hover:bg-cotton",
          )}
        >
          <Layers className="size-4" strokeWidth={1.5} aria-hidden="true" />
          Stage-Aware Analysis
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("discover")}
          data-testid="tab-discover-idea"
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
            activeTab === "discover"
              ? "border-ink bg-ink text-linen"
              : "border-ice bg-surface text-ink hover:bg-cotton",
          )}
        >
          <Compass className="size-4" strokeWidth={1.5} aria-hidden="true" />
          Discover My Business Idea
        </button>
      </div>

      {activeTab === "stage" ? (
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-display text-xl text-ink">
                    Business Stage Intelligence
                  </CardTitle>
                  <Badge variant="powder" className="uppercase">
                    {stage}
                  </Badge>
                </div>
                <CardDescription>
                  Tailored guidance for IDEA, PLANNING, and ONGOING businesses — zero fake
                  historical revenue for new ideas.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Business stage">
                {(["idea", "planning", "ongoing"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStage(s)}
                    className={cn(
                      "min-h-9 rounded-md border px-3 text-xs font-semibold uppercase",
                      stage === s
                        ? "border-ink bg-ink text-linen"
                        : "border-ice bg-surface text-ink hover:bg-cotton",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor="stage-cat" className="type-small font-medium text-ink">
                    Business Category
                  </label>
                  <select
                    id="stage-cat"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value as BusinessCategoryId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink"
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="stage-city" className="type-small font-medium text-ink">
                    City (Madhya Pradesh)
                  </label>
                  <select
                    id="stage-city"
                    value={cityId}
                    onChange={(e) => setCityId(e.target.value as MpCityId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink"
                  >
                    {SUPPORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {stage === "idea" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Input
                    label="Proposed offering"
                    value={offering}
                    onChange={(e) => setOffering(e.target.value)}
                    placeholder="e.g. Specialty coffee & snacks"
                  />
                  <Input
                    label="Target customers"
                    value={targetCustomers}
                    onChange={(e) => setTargetCustomers(e.target.value)}
                    placeholder="e.g. College students"
                  />
                  <Input
                    label="Your experience / skills"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="e.g. First-time founder"
                  />
                </div>
              )}

              {stage === "planning" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Planned launch timeline (months)"
                    type="number"
                    min={1}
                    max={60}
                    value={launchMonths}
                    onChange={(e) => setLaunchMonths(e.target.value)}
                  />
                  <div className="rounded-lg border border-ice bg-linen/50 p-3 text-xs text-ink-muted">
                    <p className="font-semibold text-ink">Key supplier keywords</p>
                    <p className="mt-1">{(category?.supplier_keywords ?? []).join(", ")}</p>
                  </div>
                </div>
              )}

              {stage === "ongoing" && (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      label="Actual monthly revenue (₹)"
                      type="number"
                      min={0}
                      value={ongoingRev}
                      onChange={(e) => setOngoingRev(e.target.value)}
                      placeholder="Enter real figure"
                    />
                    <Input
                      label="Actual monthly expenses (₹)"
                      type="number"
                      min={0}
                      value={ongoingExp}
                      onChange={(e) => setOngoingExp(e.target.value)}
                      placeholder="Enter real figure"
                    />
                  </div>
                  {ongoingSummary.missingNote ? (
                    <Banner variant="info" title="Real operating figures needed">
                      <p className="type-small text-ink-muted">{ongoingSummary.missingNote}</p>
                    </Banner>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-ice bg-linen/60 p-3">
                        <p className="type-label text-ink-muted">Profit / loss</p>
                        <p className="type-numeric text-lg font-semibold text-ink">
                          {formatInr(ongoingSummary.profit ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-ice bg-linen/60 p-3">
                        <p className="type-label text-ink-muted">Net margin</p>
                        <p className="type-numeric text-lg font-semibold text-ink">
                          {ongoingSummary.marginPct !== null
                            ? `${ongoingSummary.marginPct.toFixed(1)}%`
                            : "—"}
                        </p>
                      </div>
                      <div className="rounded-lg border border-ice bg-linen/60 p-3">
                        <p className="type-label text-ink-muted">Focus mode</p>
                        <p className="text-sm font-semibold text-ink">
                          {ongoingSummary.isLoss ? "Loss recovery" : "Profit & growth"}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {signalIntegrity.map((sig) => (
                  <div
                    key={sig.key}
                    className="flex flex-col gap-1 rounded-lg border border-ice bg-linen/40 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">{sig.label}</span>
                      {(sig.status === "live" ||
                        sig.status === "cached" ||
                        sig.status === "sample" ||
                        sig.status === "assumption") && <ProvenanceBadge provenance={sig.status} />}
                    </div>
                    <p className="font-semibold text-ink">{sig.displayValue}</p>
                    <p className="text-[11px] text-ink-muted">{sig.note}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <ContextualAiPanel
            mode={mode}
            target={aiTarget}
            title={`${stage.toUpperCase()} Stage AI Analysis`}
            description={`Grounded ${stage}-stage explanation for ${category?.name ?? "your business"} in ${city?.name ?? "your city"}.`}
            ideaId={ideaId}
            categoryId={categoryId}
            cityId={cityId}
            businessStage={stage}
            contextData={stageContextData}
            demoSummaryLines={[
              `Stage: ${stage.toUpperCase()} · ${category?.name ?? ""} · ${city?.name ?? ""}.`,
              `Stated budget: ${formatInr(budgetInr)}.`,
              "Sourced signals are kept distinct from user assumptions.",
            ]}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-5" data-testid="discover-idea-panel">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="size-4 text-ink" strokeWidth={1.5} aria-hidden="true" />
                <CardTitle className="font-display text-xl text-ink">
                  Discover My Business Idea
                </CardTitle>
                <Badge variant="neutral" className="tracking-normal normal-case">
                  Explore from scratch
                </Badge>
              </div>
              <CardDescription>
                Answer 6 quick questions to shortlist 3–5 suitable ideas across FLUXORA&apos;s 15
                categories and 5 Madhya Pradesh cities. Financial estimates use deterministic sample
                assumptions — never fabricated demand.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-city" className="type-small font-medium text-ink">
                    1. Preferred city
                  </label>
                  <select
                    id="disc-city"
                    value={discCity}
                    onChange={(e) => setDiscCity(e.target.value as MpCityId)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink"
                  >
                    {SUPPORTED_CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="2. Available budget (₹)"
                  type="number"
                  min={10000}
                  step={10000}
                  value={discBudget}
                  onChange={(e) => setDiscBudget(e.target.value)}
                />

                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-commit" className="type-small font-medium text-ink">
                    5. Time commitment
                  </label>
                  <select
                    id="disc-commit"
                    value={discCommitment}
                    onChange={(e) => setDiscCommitment(e.target.value as CommitmentMode)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="disc-risk" className="type-small font-medium text-ink">
                    6. Risk comfort
                  </label>
                  <select
                    id="disc-risk"
                    value={discRisk}
                    onChange={(e) => setDiscRisk(e.target.value as RiskTolerance)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="low">Low risk</option>
                    <option value="medium">Medium risk</option>
                    <option value="high">High risk</option>
                  </select>
                </div>
              </div>

              <Input
                label="4. Experience or skills (optional)"
                value={discExperience}
                onChange={(e) => setDiscExperience(e.target.value)}
                placeholder="e.g. cooking, retail, cafe, clothing, repair"
              />

              <div className="flex flex-col gap-1.5">
                <span className="type-small font-medium text-ink">
                  3. Business interests (pick any)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BUSINESS_CATEGORIES.map((cat) => {
                    const active = discInterests.includes(cat.id);
                    return (
                      <Button
                        key={cat.id}
                        type="button"
                        size="sm"
                        variant={active ? "primary" : "outline"}
                        onClick={() => toggleInterest(cat.id)}
                      >
                        {cat.name}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {discovered.map((item) => (
              <Card key={item.categoryId} data-testid={`discovered-${item.categoryId}`}>
                <CardHeader className="gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="powder" className="type-numeric">
                        Fit {item.fitScore}/100
                      </Badge>
                      <Badge variant="neutral" className="tracking-normal normal-case">
                        {item.cityName}, MP
                      </Badge>
                    </div>
                    <ProvenanceBadge provenance="assumption" />
                  </div>
                  <CardTitle className="font-display text-lg text-ink">{item.name}</CardTitle>
                  <CardDescription>{item.targetCustomers}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-ice bg-linen/60 p-3">
                    <div>
                      <p className="text-ink-muted">Sample startup</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.estimatedStartupInr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Sample monthly profit</p>
                      <p className="type-numeric font-semibold text-ink">
                        {formatInr(item.estimatedMonthlyProfitInr)}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">Why it may suit you</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                      {item.fitReasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">First validation steps</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-muted">
                      {item.validationTasks.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
