"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FlaskConical, Pencil, Plus, Search, Trash2 } from "lucide-react";

import {
  BusinessCategoryCombobox,
  CityDistrictCombobox,
} from "@/components/app/business-selectors";
import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Input,
  ProvenanceBadge,
} from "@/components/ui";
import {
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";
import {
  BUSINESS_STAGE_OPTIONS,
  CANONICAL_SAMPLE_IDEAS,
  DURATION_QUICK_OPTIONS,
  INVESTMENT_READINESS_OPTIONS,
  buildCanonicalIdeaDbPayload,
  formatDurationLabel,
  normalizeDurationToMonths,
  type CanonicalSampleIdea,
  type DurationPreset,
  type DurationUnit,
} from "@/lib/business-selectors";
import { cn } from "@/lib/utils";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useToast } from "@/hooks/use-toast";

export interface IdeaSummary {
  id: string;
  title: string;
  business_type: string;
  city: string;
  budget_inr: number;
  category_id?: BusinessCategoryId | null;
  city_id?: MpCityId | null;
  district?: string | null;
  business_stage?: BusinessStageId | null;
  stage_profile?: Record<string, unknown> | null;
  selected_opportunity: { provenance?: string; label?: string } | null;
  created_at: string;
  updated_at: string;
}

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const IDEA_SELECT_COLS =
  "id, title, business_type, city, budget_inr, category_id, city_id, district, business_stage, stage_profile, selected_opportunity, created_at, updated_at";

export function IdeasDashboard({
  initialIdeas,
  userId,
}: {
  initialIdeas: IdeaSummary[];
  userId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [ideas, setIdeas] = React.useState<IdeaSummary[]>(initialIdeas);
  const [searchQuery, setSearchQuery] = React.useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  const filteredIdeas = React.useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return ideas;
    return ideas.filter(
      (idea) =>
        idea.title.toLowerCase().includes(q) ||
        idea.business_type.toLowerCase().includes(q) ||
        idea.city.toLowerCase().includes(q) ||
        (idea.business_stage ?? "idea").toLowerCase().includes(q),
    );
  }, [ideas, debouncedSearch]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<IdeaSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<IdeaSummary | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [seedingSample, setSeedingSample] = React.useState(false);
  const inFlightRef = React.useRef(false);

  // Create form fields (canonical IDs — zero free-text category or city)
  const [title, setTitle] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId | "">("");
  const [cityId, setCityId] = React.useState<MpCityId | "">("");
  const [budget, setBudget] = React.useState("200000");
  const [businessStage, setBusinessStage] = React.useState<BusinessStageId>("idea");
  // Planning-only fields
  const [launchTimelineMonths, setLaunchTimelineMonths] = React.useState("");
  const [investmentReadiness, setInvestmentReadiness] = React.useState("");
  // Ongoing-only fields
  const [durationPreset, setDurationPreset] = React.useState<DurationPreset>("6");
  const [durationCustomValue, setDurationCustomValue] = React.useState("2");
  const [durationCustomUnit, setDurationCustomUnit] = React.useState<DurationUnit>("years");
  const [ongoingRev, setOngoingRev] = React.useState("");
  const [ongoingCosts, setOngoingCosts] = React.useState("");
  const [ongoingCustomers, setOngoingCustomers] = React.useState("");

  // Edit form fields
  const [editTitle, setEditTitle] = React.useState("");
  const [editCategoryId, setEditCategoryId] = React.useState<BusinessCategoryId | "">("");
  const [editCityId, setEditCityId] = React.useState<MpCityId | "">("");

  function resetCreateForm() {
    setTitle("");
    setCategoryId("");
    setCityId("");
    setBudget("200000");
    setBusinessStage("idea");
    setLaunchTimelineMonths("");
    setInvestmentReadiness("");
    setDurationPreset("6");
    setDurationCustomValue("2");
    setDurationCustomUnit("years");
    setOngoingRev("");
    setOngoingCosts("");
    setOngoingCustomers("");
    setFormError(null);
    setFieldErrors({});
  }

  const normalizedCustomPreview =
    businessStage === "ongoing" && durationPreset === "custom"
      ? normalizeDurationToMonths(durationCustomValue, durationCustomUnit)
      : null;

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) return;
    setFormError(null);
    setFieldErrors({});

    const built = buildCanonicalIdeaDbPayload({
      title,
      category_id: categoryId,
      city_id: cityId,
      budget_inr: budget,
      business_stage: businessStage,
      launch_timeline_months: businessStage === "planning" ? launchTimelineMonths : undefined,
      investment_readiness: businessStage === "planning" ? investmentReadiness : undefined,
      duration_preset: businessStage === "ongoing" ? durationPreset : undefined,
      duration_custom_value:
        businessStage === "ongoing" && durationPreset === "custom"
          ? durationCustomValue
          : undefined,
      duration_custom_unit:
        businessStage === "ongoing" && durationPreset === "custom" ? durationCustomUnit : undefined,
      current_monthly_revenue_inr: businessStage === "ongoing" ? ongoingRev : undefined,
      current_monthly_costs_inr: businessStage === "ongoing" ? ongoingCosts : undefined,
      active_customers: businessStage === "ongoing" ? ongoingCustomers : undefined,
    });
    if (!built.ok) {
      setFieldErrors(built.fieldErrors);
      setFormError(Object.values(built.fieldErrors)[0] ?? "Check your idea details.");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          ...built.data,
        })
        .select(IDEA_SELECT_COLS)
        .single();

      if (error || !data) {
        setFormError(error?.message ?? "Could not create idea.");
        return;
      }

      setIdeas((prev) => [data as IdeaSummary, ...prev]);
      resetCreateForm();
      setCreateOpen(false);
      toast({ variant: "success", title: "Idea created", description: data.title });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSeedSample(sample: CanonicalSampleIdea = CANONICAL_SAMPLE_IDEAS[0]!) {
    if (inFlightRef.current) return;
    const built = buildCanonicalIdeaDbPayload({
      title: `${sample.title} (Sample)`,
      category_id: sample.category_id,
      city_id: sample.city_id,
      budget_inr: sample.budget_inr,
    });
    if (!built.ok) return;

    inFlightRef.current = true;
    setSeedingSample(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          ...built.data,
          selected_opportunity: {
            provenance: "sample",
            label: `Sample: ${built.data.business_type} in ${built.data.district}, Madhya Pradesh`,
          },
        })
        .select(IDEA_SELECT_COLS)
        .single();

      if (error || !data) {
        toast({
          variant: "destructive",
          title: "Could not add sample idea",
          description: error?.message ?? "Please try again.",
        });
        return;
      }

      setIdeas((prev) => [data as IdeaSummary, ...prev]);
      toast({
        variant: "success",
        title: "Sample idea added",
        description: `${built.data.title} — labelled Sample data.`,
      });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSeedingSample(false);
    }
  }

  function openEditModal(idea: IdeaSummary) {
    setFormError(null);
    setFieldErrors({});
    setEditTitle(idea.title);
    setEditCategoryId(idea.category_id ?? "");
    setEditCityId(idea.city_id ?? "");
    setEditTarget(idea);
  }

  async function handleEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || inFlightRef.current) return;
    setFormError(null);
    setFieldErrors({});

    const built = buildCanonicalIdeaDbPayload({
      title: editTitle,
      category_id: editCategoryId,
      city_id: editCityId,
      budget_inr: editTarget.budget_inr,
    });
    if (!built.ok) {
      setFieldErrors(built.fieldErrors);
      setFormError(Object.values(built.fieldErrors)[0] ?? "Select valid name, category, and city.");
      return;
    }

    const previousIdeas = ideas;
    const targetId = editTarget.id;
    const optimisticIdea: IdeaSummary = {
      ...editTarget,
      title: built.data.title,
      category_id: built.data.category_id,
      city_id: built.data.city_id,
      district: built.data.district,
      business_type: built.data.business_type,
      city: built.data.city,
    };

    // Optimistic update for safe reversible rename/detail edit (never used for delete).
    setIdeas((prev) => prev.map((item) => (item.id === targetId ? optimisticIdea : item)));
    setEditTarget(null);
    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .update({
          title: built.data.title,
          category_id: built.data.category_id,
          city_id: built.data.city_id,
          district: built.data.district,
          business_type: built.data.business_type,
          city: built.data.city,
        })
        .eq("id", targetId)
        .select(IDEA_SELECT_COLS)
        .single();

      if (error || !data) {
        setIdeas(previousIdeas);
        toast({
          variant: "destructive",
          title: "Could not save changes — reverted",
          description: error?.message ?? "Please retry updating this idea.",
        });
        return;
      }

      setIdeas((prev) => prev.map((item) => (item.id === data.id ? (data as IdeaSummary) : item)));
      toast({ variant: "success", title: "Idea updated", description: data.title });
      router.refresh();
    } catch (err) {
      setIdeas(previousIdeas);
      toast({
        variant: "destructive",
        title: "Could not save changes — reverted",
        description: err instanceof Error ? err.message : "Network error while saving idea.",
      });
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("ideas").delete().eq("id", deleteTarget.id);
      if (error) {
        toast({
          variant: "destructive",
          title: "Could not delete idea",
          description: error.message,
        });
        return;
      }
      setIdeas((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      const deletedName = deleteTarget.title;
      setDeleteTarget(null);
      toast({ title: "Idea deleted", description: deletedName });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="type-label text-ink-muted">Your workspace</p>
          <h1 className="type-h1 text-ink">Ideas</h1>
          <p className="type-body text-ink-muted">
            Create, edit, or delete ideas using FLUXORA&apos;s 15 categories and 5 Madhya Pradesh
            cities.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            size="md"
            loading={seedingSample}
            loadingLabel="Adding sample…"
            onClick={() => void handleSeedSample(CANONICAL_SAMPLE_IDEAS[0])}
          >
            <FlaskConical className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Start from sample idea
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            data-testid="new-idea-button"
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            New idea
          </Button>
        </div>
      </div>

      {ideas.length === 0 ? (
        <EmptyState
          data-testid="ideas-empty-state"
          icon={<FlaskConical className="size-5" strokeWidth={1.5} />}
          title="No businesses or saved ideas yet"
          reason="Your workspace does not have any saved business records yet."
          guidance="Create your own business across 15 categories in Bhopal, Rewa, Sagar, Jabalpur, or Indore — or start from a clearly labelled sample idea."
          action={
            <>
              <Button
                variant="primary"
                onClick={() => {
                  resetCreateForm();
                  setCreateOpen(true);
                }}
              >
                <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Create your first idea
              </Button>
              {CANONICAL_SAMPLE_IDEAS.map((sample) => (
                <Button
                  key={sample.key}
                  variant="outline"
                  size="sm"
                  loading={seedingSample}
                  onClick={() => void handleSeedSample(sample)}
                >
                  Sample: {sample.title}
                </Button>
              ))}
            </>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {ideas.length >= 2 && (
            <div className="relative max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Search saved businesses"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search businesses by name, category, or city"
                className="min-h-11 pl-9"
                data-testid="ideas-search-input"
              />
            </div>
          )}

          {filteredIdeas.length === 0 ? (
            <EmptyState
              compact
              icon={<Search className="size-4" strokeWidth={1.5} />}
              title="No matching businesses"
              reason="No saved businesses match your current search query."
              guidance="Check spelling or clear the search filter to view all saved workspaces."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  Clear search
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredIdeas.map((idea) => {
                const isSample = idea.selected_opportunity?.provenance === "sample";
                const canonicalCategory = getCategoryById(idea.category_id);
                const canonicalCity = getCityById(idea.city_id);
                const isLegacyUnmapped = !canonicalCategory || !canonicalCity;
                const rawStage = (idea.business_stage ?? "idea").toUpperCase();
                const rawDuration =
                  idea.stage_profile &&
                  typeof idea.stage_profile.business_duration_months === "number"
                    ? formatDurationLabel(idea.stage_profile.business_duration_months)
                    : null;
                return (
                  <Card key={idea.id} variant="interactive" className="flex h-full flex-col">
                    <CardHeader className="gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant="neutral" className="tracking-normal normal-case">
                          {canonicalCity
                            ? `${canonicalCity.name}, ${canonicalCity.state}`
                            : idea.city}
                        </Badge>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="powder" className="text-[10px] uppercase">
                            {rawStage}
                          </Badge>
                          {isLegacyUnmapped && (
                            <Badge variant="taupe" className="tracking-normal normal-case">
                              Map category/city
                            </Badge>
                          )}
                          {isSample && <ProvenanceBadge provenance="sample" />}
                        </div>
                      </div>
                      <CardTitle className="font-display text-xl">{idea.title}</CardTitle>
                      <CardDescription>
                        {canonicalCategory ? canonicalCategory.name : idea.business_type}
                        {rawStage === "ONGOING" && rawDuration ? ` · Running ${rawDuration}` : ""}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="mt-auto pb-4">
                      <p className="type-label text-ink-muted">Initial budget</p>
                      <p className="type-numeric text-xl text-ink">
                        ₹{INR_FORMATTER.format(idea.budget_inr)}
                      </p>
                    </CardContent>
                    <CardFooter className="flex items-center justify-between gap-2 border-t border-ice pt-4">
                      <Button asChild variant="primary" size="sm">
                        <Link href={`/app/ideas/${idea.id}`}>
                          Open
                          <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        </Link>
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${idea.title}`}
                          onClick={() => openEditModal(idea)}
                        >
                          <Pencil className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${idea.title}`}
                          onClick={() => setDeleteTarget(idea)}
                        >
                          <Trash2
                            className="size-4 text-danger"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Idea Dialog — Canonical Category & City Comboboxes */}
      <Dialog
        open={createOpen}
        onOpenChange={(nextOpen) => {
          setCreateOpen(nextOpen);
          if (!nextOpen) resetCreateForm();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new idea</DialogTitle>
            <DialogDescription>
              Saved privately to your Supabase account under row-level security.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="flex flex-col gap-4" noValidate>
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic Cafe"
              error={fieldErrors.title}
              required
            />
            <BusinessCategoryCombobox
              id="create-idea-category"
              value={categoryId}
              inlineMenu
              onChange={(next) => {
                setCategoryId(next);
                setFieldErrors((prev) => ({ ...prev, category_id: "" }));
              }}
              error={fieldErrors.category_id || undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CityDistrictCombobox
                id="create-idea-city"
                value={cityId}
                inlineMenu
                onChange={(next) => {
                  setCityId(next);
                  setFieldErrors((prev) => ({ ...prev, city_id: "" }));
                }}
                error={fieldErrors.city_id || undefined}
              />
              <Input
                label="Budget (₹)"
                type="number"
                min={1000}
                step={1000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                error={fieldErrors.budget_inr}
                required
              />
            </div>

            {/* Required Business Stage selector */}
            <fieldset className="flex flex-col gap-2">
              <legend className="type-small font-medium text-ink">
                Business Stage <span className="text-danger">*</span>
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {BUSINESS_STAGE_OPTIONS.map((opt) => {
                  const selected = businessStage === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      data-testid={`stage-option-${opt.id}`}
                      onClick={() => {
                        setBusinessStage(opt.id);
                        setFieldErrors((prev) => ({
                          ...prev,
                          business_stage: "",
                          business_duration_months: "",
                        }));
                      }}
                      className={cn(
                        "flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                        selected
                          ? "border-ink bg-ink text-linen"
                          : "border-ice bg-surface text-ink hover:bg-cotton",
                      )}
                    >
                      <span className="font-semibold">{opt.label}</span>
                      <span
                        className={cn("text-[11px]", selected ? "text-linen/80" : "text-ink-muted")}
                      >
                        {opt.id.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
              {fieldErrors.business_stage && (
                <p className="text-xs text-danger">{fieldErrors.business_stage}</p>
              )}
            </fieldset>

            {/* Stage-specific conditional fields */}
            {businessStage === "planning" && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-ice bg-linen/50 p-3 sm:grid-cols-2">
                <Input
                  label="Launch timeline (months, optional)"
                  type="number"
                  min={1}
                  max={60}
                  value={launchTimelineMonths}
                  onChange={(e) => setLaunchTimelineMonths(e.target.value)}
                  placeholder="e.g. 3"
                  error={fieldErrors.launch_timeline_months}
                />
                <div className="flex flex-col gap-1">
                  <label htmlFor="create-readiness" className="type-small font-medium text-ink">
                    Investment readiness (optional)
                  </label>
                  <select
                    id="create-readiness"
                    value={investmentReadiness}
                    onChange={(e) => setInvestmentReadiness(e.target.value)}
                    className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <option value="">Not specified</option>
                    {INVESTMENT_READINESS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {businessStage === "ongoing" && (
              <div
                className="flex flex-col gap-3 rounded-lg border border-ice bg-linen/50 p-3"
                data-testid="ongoing-duration-section"
              >
                <div className="flex flex-col gap-2">
                  <p className="type-small font-medium text-ink">
                    How long has your business been running? <span className="text-danger">*</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {DURATION_QUICK_OPTIONS.map((opt) => {
                      const active = durationPreset === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          data-testid={`duration-preset-${opt.value}`}
                          onClick={() => {
                            setDurationPreset(opt.value);
                            setFieldErrors((prev) => ({ ...prev, business_duration_months: "" }));
                          }}
                          className={cn(
                            "min-h-9 rounded-md border px-3 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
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

                  {durationPreset === "custom" && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Input
                        label="Duration"
                        type="number"
                        min={1}
                        step="any"
                        value={durationCustomValue}
                        onChange={(e) => setDurationCustomValue(e.target.value)}
                        data-testid="duration-custom-value"
                      />
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="duration-custom-unit"
                          className="type-small font-medium text-ink"
                        >
                          Unit
                        </label>
                        <select
                          id="duration-custom-unit"
                          value={durationCustomUnit}
                          onChange={(e) => setDurationCustomUnit(e.target.value as DurationUnit)}
                          className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                        >
                          <option value="months">Months</option>
                          <option value="years">Years</option>
                        </select>
                      </div>
                      {normalizedCustomPreview?.ok && (
                        <p className="type-numeric col-span-2 text-xs text-ink-muted">
                          Stored as{" "}
                          <strong className="text-ink">
                            {normalizedCustomPreview.months} months
                          </strong>
                        </p>
                      )}
                    </div>
                  )}

                  {fieldErrors.business_duration_months && (
                    <p className="text-xs text-danger">{fieldErrors.business_duration_months}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-ice pt-2.5 sm:grid-cols-3">
                  <Input
                    label="Monthly revenue (₹, opt.)"
                    type="number"
                    min={0}
                    value={ongoingRev}
                    onChange={(e) => setOngoingRev(e.target.value)}
                    placeholder="Skip if unknown"
                    error={fieldErrors.current_monthly_revenue_inr}
                  />
                  <Input
                    label="Monthly expenses (₹, opt.)"
                    type="number"
                    min={0}
                    value={ongoingCosts}
                    onChange={(e) => setOngoingCosts(e.target.value)}
                    placeholder="Skip if unknown"
                    error={fieldErrors.current_monthly_costs_inr}
                  />
                  <Input
                    label="Active customers (opt.)"
                    type="number"
                    min={0}
                    step={1}
                    value={ongoingCustomers}
                    onChange={(e) => setOngoingCustomers(e.target.value)}
                    placeholder="Skip if unknown"
                    error={fieldErrors.active_customers}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                loadingLabel="Saving…"
                data-testid="submit-create-idea"
              >
                Create idea
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Idea Dialog — Update Name, Category & City Canonically */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit idea</DialogTitle>
            <DialogDescription>
              Update name, canonical business category, or Madhya Pradesh city. Saved historical
              financial snapshots are never altered.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="flex flex-col gap-4" noValidate>
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              error={fieldErrors.title}
              required
            />
            <BusinessCategoryCombobox
              id="edit-idea-category"
              value={editCategoryId}
              inlineMenu
              onChange={(next) => {
                setEditCategoryId(next);
                setFieldErrors((prev) => ({ ...prev, category_id: "" }));
              }}
              error={fieldErrors.category_id || undefined}
            />
            <CityDistrictCombobox
              id="edit-idea-city"
              value={editCityId}
              inlineMenu
              onChange={(next) => {
                setEditCityId(next);
                setFieldErrors((prev) => ({ ...prev, city_id: "" }));
              }}
              error={fieldErrors.city_id || undefined}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={submitting} loadingLabel="Saving…">
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Idea Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this idea?</DialogTitle>
            <DialogDescription>
              This removes &ldquo;{deleteTarget?.title}&rdquo; and its linked rows permanently.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              loading={submitting}
              loadingLabel="Deleting…"
              onClick={handleDelete}
            >
              Delete idea
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
