"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  Info,
  Loader2,
} from "lucide-react";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import { CategoryComplianceGuide } from "@/components/app/category-compliance-guide";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import {
  CONDITION_LABEL_BY_KEY,
  LEGAL_CATEGORIES,
  LEGAL_CATEGORY_LABELS,
  LEGAL_CONDITIONS,
  computeLegalProgress,
  getAvailableStates,
  groupLegalRules,
  inferLegalCategory,
  inferStateOption,
  type EvaluatedLegalRule,
  type LegalCategory,
  type LegalConditionAnswer,
  type LegalConditionAnswers,
  type LegalConditionKey,
  type LegalRuleRow,
} from "@/lib/legal";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import {
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";

export interface LegalChecklistProps {
  mode: "demo" | "app";
  ideaId?: string;
  userId?: string;
  ideaTitle: string;
  businessType: string;
  city: string;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  businessStage?: BusinessStageId | null;
  rules: LegalRuleRow[];
  initialDoneByRuleId?: Record<string, boolean>;
  initialAnswers?: LegalConditionAnswers;
  loadError?: string | null;
}

const ANSWER_OPTIONS: ReadonlyArray<{ value: LegalConditionAnswer; label: string }> = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "not_sure", label: "Not sure" },
];

export function LegalChecklist({
  mode,
  ideaId,
  userId,
  ideaTitle,
  businessType,
  city,
  initialCategoryId = null,
  initialCityId = null,
  businessStage = null,
  rules,
  initialDoneByRuleId = {},
  initialAnswers = {},
  loadError = null,
}: LegalChecklistProps) {
  const availableStates = React.useMemo(() => getAvailableStates(rules), [rules]);
  const inferredCategory = React.useMemo(() => inferLegalCategory(businessType), [businessType]);
  const [category, setCategory] = React.useState<LegalCategory>(inferredCategory ?? "cosmetics");
  const [selectedState, setSelectedState] = React.useState<string>(() =>
    inferStateOption(city, availableStates),
  );
  const [answers, setAnswers] = React.useState<LegalConditionAnswers>(initialAnswers);
  const [doneByRuleId, setDoneByRuleId] =
    React.useState<Record<string, boolean>>(initialDoneByRuleId);
  const [showHidden, setShowHidden] = React.useState(false);

  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savingRuleId, setSavingRuleId] = React.useState<string | null>(null);

  const grouped = React.useMemo(
    () => groupLegalRules(rules, category, selectedState, answers),
    [rules, category, selectedState, answers],
  );

  const progress = React.useMemo(
    () => computeLegalProgress(grouped.applies, doneByRuleId),
    [grouped.applies, doneByRuleId],
  );

  const answeredCount = React.useMemo(
    () => Object.keys(answers).filter((k) => Boolean(answers[k as LegalConditionKey])).length,
    [answers],
  );

  const persistAnswers = React.useCallback(
    async (nextAnswers: LegalConditionAnswers, prevAnswers: LegalConditionAnswers) => {
      if (mode !== "app" || !ideaId || !userId) return;
      setSaveState("saving");
      setSaveError(null);
      try {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.from("legal_conditions").upsert(
          {
            idea_id: ideaId,
            user_id: userId,
            answers: nextAnswers,
          },
          { onConflict: "idea_id" },
        );
        if (error) {
          throw new Error(error.message);
        }
        setSaveState("saved");
      } catch (err) {
        setAnswers(prevAnswers);
        setSaveState("error");
        setSaveError(
          err instanceof Error
            ? `${err.message} — reverted to your previous answers.`
            : "Could not save your condition answers — reverted.",
        );
      }
    },
    [mode, ideaId, userId],
  );

  const handleConditionChange = (key: LegalConditionKey, value: LegalConditionAnswer | null) => {
    const prev = answers;
    const next: LegalConditionAnswers = { ...answers };
    if (value === null) {
      delete next[key];
    } else {
      next[key] = value;
    }
    setAnswers(next);
    void persistAnswers(next, prev);
  };

  const handleClearAnswers = () => {
    const prev = answers;
    setAnswers({});
    void persistAnswers({}, prev);
  };

  const handleToggleRule = async (ruleId: string, nextDone: boolean) => {
    const prev = doneByRuleId;
    setDoneByRuleId({ ...doneByRuleId, [ruleId]: nextDone });

    if (mode !== "app" || !ideaId || !userId) return;
    setSavingRuleId(ruleId);
    setSaveState("saving");
    setSaveError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("legal_progress").upsert(
        {
          idea_id: ideaId,
          user_id: userId,
          rule_id: ruleId,
          done: nextDone,
        },
        { onConflict: "idea_id,rule_id" },
      );
      if (error) {
        throw new Error(error.message);
      }
      setSaveState("saved");
    } catch (err) {
      setDoneByRuleId(prev);
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Could not save checklist progress.");
    } finally {
      setSavingRuleId(null);
    }
  };

  const hasAnyRulesInDb = rules.length > 0;
  const hasAnyFilteredRules =
    grouped.applies.length > 0 ||
    grouped.mayApply.length > 0 ||
    grouped.hidden.length > 0 ||
    grouped.unknown.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="type-label text-ink-muted">Legal &amp; Compliance</p>
          <Badge variant="neutral" className="tracking-normal normal-case">
            {ideaTitle}
          </Badge>
          {mode === "app" && saveState === "saving" && (
            <Badge variant="neutral" className="gap-1.5 tracking-normal normal-case">
              <Loader2
                className="size-3.5 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Saving…
            </Badge>
          )}
          {mode === "app" && saveState === "saved" && (
            <Badge variant="neutral" className="gap-1.5 tracking-normal normal-case">
              <CheckCircle2 className="size-3.5 text-ink" strokeWidth={1.5} aria-hidden="true" />
              Saved
            </Badge>
          )}
        </div>
        <h1 className="type-h1 text-ink">Legal &amp; Compliance checklist</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          Rule-based registrations and filings by business category, state, and stated operating
          conditions.
        </p>
        <div
          className="mt-1 flex flex-col gap-1.5 text-xs text-ink-muted"
          data-testid="legal-disclaimer-note"
        >
          <p className="flex items-start gap-1.5">
            <Info
              className="mt-0.5 size-3.5 shrink-0 text-ink-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>
              Requirements depend on your business and location. Confirm applicability with the
              relevant authority.
            </span>
          </p>
          <details className="pl-5">
            <summary className="cursor-pointer font-medium text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
              About data sources &amp; provenance
            </summary>
            <p className="mt-1 max-w-2xl leading-relaxed text-ink-muted">
              Rules come strictly from the team-verified <code>legal_rules</code> dataset with
              official government links and <code>last_verified</code> dates — never generated by
              AI. This checklist is informational guidance and does not guarantee legal compliance.
            </p>
          </details>
        </div>
      </div>

      {loadError && (
        <Banner variant="danger" title="Could not load legal data">
          <p className="type-small text-ink-muted">{loadError}</p>
        </Banner>
      )}

      {saveState === "error" && saveError && (
        <Banner variant="danger" title="Save failed">
          <p className="type-small text-ink-muted">{saveError}</p>
        </Banner>
      )}

      <Card>
        <CardHeader className="gap-2">
          <CardTitle className="font-display text-xl">Category &amp; state</CardTitle>
          <CardDescription>
            {inferredCategory
              ? `Auto-selected "${LEGAL_CATEGORY_LABELS[inferredCategory]}" from "${businessType}". You can switch below.`
              : `Could not auto-detect category from "${businessType}". Choose a category below.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="legal-category" className="type-small font-medium text-ink">
              Business category
            </label>
            <select
              id="legal-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as LegalCategory)}
              className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {LEGAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {LEGAL_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="legal-state" className="type-small font-medium text-ink">
              State
            </label>
            <select
              id="legal-state"
              value={selectedState}
              onChange={(event) => setSelectedState(event.target.value)}
              className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {availableStates.map((st) => (
                <option key={st} value={st}>
                  {st === "ALL" ? "All-India rules only (ALL)" : `${st} + All-India rules`}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle className="font-display text-xl">Your business conditions</CardTitle>
            <CardDescription>
              Default is unanswered ({answeredCount}/{LEGAL_CONDITIONS.length} answered). A rule is
              hidden only if at least one of its conditions is explicitly <strong>No</strong>. If
              all are <strong>Yes</strong>, it moves to <strong>Applies</strong>; otherwise it stays
              under <strong>May apply — answer these questions</strong>.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleClearAnswers}
            disabled={answeredCount === 0}
            className="shrink-0 self-start"
          >
            Clear answers
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {LEGAL_CONDITIONS.map((cond) => {
              const current = answers[cond.key] ?? null;
              return (
                <div
                  key={cond.key}
                  className="flex flex-col gap-2.5 rounded-lg border border-ice bg-linen/70 p-3.5"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="type-small font-medium text-ink">{cond.label}</span>
                    <span className="text-xs text-ink-muted">{cond.helper}</span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={cond.label}
                    className="grid grid-cols-3 gap-1.5"
                    data-testid={`condition-group-${cond.key}`}
                  >
                    {ANSWER_OPTIONS.map((opt) => {
                      const active = current === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`condition-${cond.key}-${opt.value}`}
                          onClick={() => handleConditionChange(cond.key, active ? null : opt.value)}
                          className={cn(
                            "min-h-11 rounded-md border px-2 py-2 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                            active
                              ? "border-ink bg-ink text-linen"
                              : "border-ice bg-surface text-ink hover:bg-cotton",
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {mode === "demo" && (
            <p className="type-small mt-3 text-ink-muted">
              Demo mode keeps answers in your browser session only — no database writes are made.
            </p>
          )}
        </CardContent>
      </Card>

      {!hasAnyRulesInDb ? (
        <Card data-testid="legal-empty-state">
          <CardHeader className="gap-2">
            <CardTitle className="font-display text-xl">
              No verified legal rules imported yet
            </CardTitle>
            <CardDescription className="max-w-2xl">
              <code>public.legal_rules</code> is currently empty. FLUXORA never invents legal rules
              or official links. Once your team finishes verifying <code>data/legal_rules.csv</code>{" "}
              (template at <code>data/legal_rules.template.csv</code>), run the validating import
              script to populate this checklist.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="type-small text-ink-muted">
              Your condition answers above are ready
              {mode === "app" ? " and saved to this idea" : ""} — rules will sort into{" "}
              <strong>Applies</strong> and <strong>May apply — answer these questions</strong>{" "}
              automatically once imported.
            </p>
          </CardContent>
        </Card>
      ) : !hasAnyFilteredRules ? (
        <Card data-testid="legal-filtered-empty">
          <CardHeader className="gap-2">
            <CardTitle className="font-display text-xl">
              No rules match {LEGAL_CATEGORY_LABELS[category]} · {selectedState}
            </CardTitle>
            <CardDescription>
              Try switching the category or state filter above. Rules appear here only after being
              imported from your team-verified CSV.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="font-display text-xl">
                  Applies ({grouped.applies.length})
                </CardTitle>
                <span className="type-numeric type-small font-medium text-ink">
                  {progress.done}/{progress.total} completed ({progress.percent}%)
                </span>
              </div>
              <CardDescription>
                Unconditional steps and rules where every stated condition is answered{" "}
                <strong>Yes</strong>.
              </CardDescription>
              {progress.total > 0 && (
                <div
                  role="progressbar"
                  aria-valuenow={progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Applicable legal checklist progress"
                  className="h-2.5 w-full overflow-hidden rounded-pill bg-ice"
                >
                  <div
                    className="h-full origin-left rounded-pill bg-ink transition-transform duration-250 ease-out motion-reduce:transition-none"
                    style={{ transform: `scaleX(${progress.percent / 100})` }}
                  />
                </div>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {grouped.applies.length === 0 ? (
                <p className="type-small text-ink-muted">
                  No rules are currently confirmed as &ldquo;Applies&rdquo;. Answer the condition
                  questions above or review &ldquo;May apply&rdquo; below.
                </p>
              ) : (
                grouped.applies.map((item) => (
                  <LegalRuleCard
                    key={item.rule.id}
                    evaluated={item}
                    done={doneByRuleId[item.rule.id] === true}
                    saving={savingRuleId === item.rule.id}
                    onToggle={handleToggleRule}
                  />
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="gap-1">
              <CardTitle className="flex items-center gap-2 font-display text-xl">
                <HelpCircle
                  className="size-5 text-ink-muted"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                May apply — answer these questions ({grouped.mayApply.length})
              </CardTitle>
              <CardDescription>
                These rules stay visible until every condition is confirmed <strong>Yes</strong>{" "}
                (moves to Applies) or at least one is explicitly <strong>No</strong> (hidden).
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {grouped.mayApply.length === 0 ? (
                <p className="type-small text-ink-muted">
                  No pending conditional rules for this category and state.
                </p>
              ) : (
                grouped.mayApply.map((item) => (
                  <LegalRuleCard
                    key={item.rule.id}
                    evaluated={item}
                    done={doneByRuleId[item.rule.id] === true}
                    saving={savingRuleId === item.rule.id}
                    onToggle={handleToggleRule}
                  />
                ))
              )}
            </CardContent>
          </Card>

          {grouped.hidden.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <CardTitle className="font-display text-lg">
                    Hidden by your &ldquo;No&rdquo; answers ({grouped.hidden.length})
                  </CardTitle>
                  <CardDescription>
                    Saved checklist ticks are preserved even while a rule is hidden.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowHidden((prev) => !prev)}
                  aria-expanded={showHidden}
                >
                  {showHidden ? (
                    <>
                      Hide
                      <ChevronUp className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      Show
                      <ChevronDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </>
                  )}
                </Button>
              </CardHeader>
              {showHidden && (
                <CardContent className="flex flex-col gap-3">
                  {grouped.hidden.map((item) => (
                    <LegalRuleCard
                      key={item.rule.id}
                      evaluated={item}
                      done={doneByRuleId[item.rule.id] === true}
                      saving={savingRuleId === item.rule.id}
                      onToggle={handleToggleRule}
                    />
                  ))}
                </CardContent>
              )}
            </Card>
          )}

          {grouped.unknown.length > 0 && (
            <Banner
              variant="warning"
              title={`${grouped.unknown.length} rule(s) skipped due to unrecognized condition tags.`}
            >
              <p className="type-small text-ink-muted">
                Fix the <code>applies_if</code> column in your CSV and re-run the import validator.
              </p>
            </Banner>
          )}
        </div>
      )}

      <CategoryComplianceGuide initialCategory={initialCategoryId ?? "food_restaurants"} />

      <ContextualAiPanel
        mode={mode}
        target="module_legal"
        title="Legal Checklist AI Explanation"
        description="Explains your deterministic checklist status in plain English without inventing legal rules."
        ideaId={ideaId}
        categoryId={initialCategoryId}
        cityId={initialCityId}
        businessStage={businessStage}
        contextData={{
          title: ideaTitle,
          business_type: businessType,
          city,
          category,
          state: selectedState,
          rules_total: progress.total,
          rules_done: progress.done,
          answered_conditions: answeredCount,
        }}
        demoSummaryLines={[
          `Checklist progress: ${progress.done}/${progress.total} applicable step(s) ticked.`,
          "Legal information is guidance, not legal advice.",
        ]}
      />
    </div>
  );
}

function LegalRuleCard({
  evaluated,
  done,
  saving,
  onToggle,
}: {
  evaluated: EvaluatedLegalRule;
  done: boolean;
  saving: boolean;
  onToggle: (ruleId: string, nextDone: boolean) => void;
}) {
  const { rule, conditions, unresolvedConditions, noConditions } = evaluated;

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 transition-colors motion-reduce:transition-none",
        done ? "border-powder bg-powder/20" : "border-ice bg-surface",
      )}
      data-testid={`legal-rule-${rule.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={`Mark "${rule.title}" as ${done ? "not done" : "done"}`}
            disabled={saving}
            onClick={() => onToggle(rule.id, !done)}
            className={cn(
              "mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-md border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
              done
                ? "border-ink bg-ink text-linen"
                : "border-ice bg-linen text-ink hover:bg-cotton",
            )}
          >
            {done && <Check className="size-4" strokeWidth={2} aria-hidden="true" />}
          </button>

          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="type-numeric inline-flex items-center rounded-pill border border-ice bg-cotton px-2 py-0.5 text-xs font-medium text-ink">
                Step {rule.step_order}
              </span>
              <span className="type-label text-ink-muted">{rule.state}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-ink">{rule.title}</h3>
            <p className="type-small text-ink-muted">{rule.description}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ice pt-3 text-xs text-ink-muted">
        <span>
          Authority: <strong className="font-medium text-ink">{rule.authority}</strong>
        </span>
        <span className="type-numeric">
          last_verified: <strong className="font-medium text-ink">{rule.last_verified}</strong>
        </span>
        <a
          href={rule.official_link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1 font-medium text-ink underline underline-offset-4 hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Official link
          <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>

      {conditions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {conditions.map((key) => {
            const isNo = noConditions.includes(key);
            const isUnresolved = unresolvedConditions.includes(key);
            return (
              <Badge
                key={key}
                variant="neutral"
                className={cn(
                  "max-w-full shrink text-left leading-snug tracking-normal break-words whitespace-normal normal-case",
                  isNo && "border-taupe bg-linen",
                  isUnresolved && "border-ice bg-cotton",
                )}
              >
                {CONDITION_LABEL_BY_KEY[key]}
                {isNo ? " · No" : isUnresolved ? " · Answer needed" : " · Yes"}
              </Badge>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function LegalChecklistSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading legal checklist">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-40 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}
