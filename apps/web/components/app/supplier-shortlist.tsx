"use client";

import * as React from "react";
import { Bookmark, BookmarkCheck, CheckCircle2, ExternalLink, Loader2, Search } from "lucide-react";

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
  Skeleton,
} from "@/components/ui";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import {
  MOQ_FILTER_OPTIONS,
  SUPPLIER_CATEGORIES,
  SUPPLIER_CATEGORY_LABELS,
  SUPPLIER_DISCLAIMER,
  filterSuppliers,
  formatOptionalSupplierField,
  getSupplierCities,
  getSupplierStates,
  inferSupplierCategory,
  type MoqFilter,
  type SupplierCategory,
  type SupplierRow,
} from "@/lib/suppliers";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface SupplierShortlistProps {
  mode: "demo" | "app";
  ideaId?: string;
  userId?: string;
  ideaTitle: string;
  businessType: string;
  suppliers: SupplierRow[];
  initialShortlistedIds?: string[];
  loadError?: string | null;
}

export function SupplierShortlist({
  mode,
  ideaId,
  userId,
  ideaTitle,
  businessType,
  suppliers,
  initialShortlistedIds = [],
  loadError = null,
}: SupplierShortlistProps) {
  const inferredCategory = React.useMemo(() => inferSupplierCategory(businessType), [businessType]);
  const [category, setCategory] = React.useState<SupplierCategory | "all">(inferredCategory);
  const [selectedState, setSelectedState] = React.useState<string>("ALL");
  const [selectedCity, setSelectedCity] = React.useState<string>("ALL");
  const [moqFilter, setMoqFilter] = React.useState<MoqFilter>("all");
  const [search, setSearch] = React.useState<string>("");
  const [shortlistedOnly, setShortlistedOnly] = React.useState<boolean>(false);

  const [shortlistedIds, setShortlistedIds] = React.useState<Set<string>>(
    () => new Set(initialShortlistedIds),
  );
  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savingSupplierId, setSavingSupplierId] = React.useState<string | null>(null);

  const availableStates = React.useMemo(() => getSupplierStates(suppliers), [suppliers]);
  const availableCities = React.useMemo(
    () => getSupplierCities(suppliers, selectedState),
    [suppliers, selectedState],
  );

  const filtered = React.useMemo(
    () =>
      filterSuppliers(
        suppliers,
        {
          category,
          state: selectedState,
          city: selectedCity,
          moq: moqFilter,
          search,
          shortlistedOnly,
        },
        shortlistedIds,
      ),
    [
      suppliers,
      category,
      selectedState,
      selectedCity,
      moqFilter,
      search,
      shortlistedOnly,
      shortlistedIds,
    ],
  );

  const handleStateChange = (nextState: string) => {
    setSelectedState(nextState);
    setSelectedCity("ALL");
  };

  const handleResetFilters = () => {
    setCategory(inferredCategory);
    setSelectedState("ALL");
    setSelectedCity("ALL");
    setMoqFilter("all");
    setSearch("");
    setShortlistedOnly(false);
  };

  const handleToggleShortlist = async (supplierId: string) => {
    const isCurrentlyShortlisted = shortlistedIds.has(supplierId);
    const prev = new Set(shortlistedIds);
    const next = new Set(shortlistedIds);
    if (isCurrentlyShortlisted) {
      next.delete(supplierId);
    } else {
      next.add(supplierId);
    }
    setShortlistedIds(next);

    if (mode !== "app" || !ideaId || !userId) return;

    setSavingSupplierId(supplierId);
    setSaveState("saving");
    setSaveError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (isCurrentlyShortlisted) {
        const { error } = await supabase
          .from("supplier_shortlist")
          .delete()
          .eq("idea_id", ideaId)
          .eq("supplier_id", supplierId);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("supplier_shortlist").upsert(
          {
            idea_id: ideaId,
            user_id: userId,
            supplier_id: supplierId,
          },
          { onConflict: "idea_id,supplier_id" },
        );
        if (error) throw new Error(error.message);
      }
      setSaveState("saved");
    } catch (err) {
      setShortlistedIds(prev);
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : "Could not update supplier shortlist.");
    } finally {
      setSavingSupplierId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="type-label text-ink-muted">Suppliers</p>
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
        <h1 className="type-h1 text-ink">Supplier Shortlist</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          Public-source directory filtered by category, state, city, and MOQ. Shortlist candidates
          for your idea without ratings or quality claims.
        </p>
      </div>

      <Banner variant="info" title={SUPPLIER_DISCLAIMER} data-testid="supplier-disclaimer-banner">
        <p className="type-small text-ink-muted">
          Every listing includes its original source link and collection date. Contact suppliers
          directly and verify quality, compliance, and pricing independently.
        </p>
      </Banner>

      {loadError && (
        <Banner variant="danger" title="Could not load suppliers">
          <p className="type-small text-ink-muted">{loadError}</p>
        </Banner>
      )}

      {saveState === "error" && saveError && (
        <Banner variant="danger" title="Save failed">
          <p className="type-small text-ink-muted">{saveError}</p>
        </Banner>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle className="font-display text-xl">Filter &amp; search</CardTitle>
            <CardDescription>
              Shortlisted for this idea:{" "}
              <strong className="type-numeric text-ink">{shortlistedIds.size}</strong>
              {mode === "demo" ? " (session only — no database writes in demo mode)." : "."}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleResetFilters}
            className="shrink-0 self-start"
          >
            Reset filters
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="supplier-category" className="type-small font-medium text-ink">
                Category
              </label>
              <select
                id="supplier-category"
                value={category}
                onChange={(event) => setCategory(event.target.value as SupplierCategory | "all")}
                className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <option value="all">All categories</option>
                {SUPPLIER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {SUPPLIER_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="supplier-state" className="type-small font-medium text-ink">
                State
              </label>
              <select
                id="supplier-state"
                value={selectedState}
                onChange={(event) => handleStateChange(event.target.value)}
                className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {availableStates.map((st) => (
                  <option key={st} value={st}>
                    {st === "ALL" ? "All states" : st}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="supplier-city" className="type-small font-medium text-ink">
                City
              </label>
              <select
                id="supplier-city"
                value={selectedCity}
                onChange={(event) => setSelectedCity(event.target.value)}
                className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c === "ALL" ? "All cities" : c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="supplier-moq" className="type-small font-medium text-ink">
                MOQ
              </label>
              <select
                id="supplier-moq"
                value={moqFilter}
                onChange={(event) => setMoqFilter(event.target.value as MoqFilter)}
                className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {MOQ_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="supplier-search" className="type-small font-medium text-ink">
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <Input
                  id="supplier-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Name, product, or city"
                  className="pl-9"
                />
              </div>
            </div>

            <button
              type="button"
              role="checkbox"
              aria-checked={shortlistedOnly}
              onClick={() => setShortlistedOnly((prev) => !prev)}
              data-testid="supplier-shortlisted-only-toggle"
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                shortlistedOnly
                  ? "border-ink bg-ink text-linen"
                  : "border-ice bg-surface text-ink hover:bg-cotton",
              )}
            >
              <Bookmark className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Shortlisted only ({shortlistedIds.size})
            </button>
          </div>
        </CardContent>
      </Card>

      {suppliers.length === 0 ? (
        <Card data-testid="supplier-empty-state">
          <CardHeader className="gap-2">
            <CardTitle className="font-display text-xl">
              No curated suppliers imported yet
            </CardTitle>
            <CardDescription className="max-w-2xl">
              <code>public.suppliers</code> is currently empty. FLUXORA never invents suppliers or
              unverified listings. Once your team finishes curating <code>data/suppliers.csv</code>{" "}
              (template at <code>data/suppliers.template.csv</code>
              ), run the validating import script to populate this directory.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : filtered.length === 0 ? (
        <Card data-testid="supplier-filtered-empty">
          <CardHeader className="gap-2">
            <CardTitle className="font-display text-xl">No suppliers match your filters</CardTitle>
            <CardDescription>
              Try clearing your search text, switching category/state/city, or resetting the MOQ
              filter.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((supplier) => {
            const isShortlisted = shortlistedIds.has(supplier.id);
            const isSaving = savingSupplierId === supplier.id;
            const moqText = formatOptionalSupplierField(supplier.moq);
            const priceText = formatOptionalSupplierField(supplier.price_range);
            const locationParts = [supplier.city, supplier.state].filter(Boolean).join(", ");

            return (
              <Card
                key={supplier.id}
                className={cn(isShortlisted && "border-powder bg-powder/15")}
                data-testid={`supplier-card-${supplier.id}`}
              >
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" className="tracking-normal normal-case">
                        {SUPPLIER_CATEGORY_LABELS[supplier.category] ?? supplier.category}
                      </Badge>
                      {locationParts && (
                        <span className="text-xs text-ink-muted">{locationParts}</span>
                      )}
                    </div>
                    <CardTitle className="font-display text-lg text-ink">{supplier.name}</CardTitle>
                    <CardDescription>{supplier.product ?? "Product not listed"}</CardDescription>
                  </div>

                  <button
                    type="button"
                    aria-pressed={isShortlisted}
                    disabled={isSaving}
                    onClick={() => void handleToggleShortlist(supplier.id)}
                    data-testid={`supplier-shortlist-btn-${supplier.id}`}
                    className={cn(
                      "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                      isShortlisted
                        ? "border-ink bg-ink text-linen"
                        : "border-ice bg-surface text-ink hover:bg-cotton",
                    )}
                  >
                    {isShortlisted ? (
                      <>
                        <BookmarkCheck className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        Shortlisted
                      </>
                    ) : (
                      <>
                        <Bookmark className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        Shortlist
                      </>
                    )}
                  </button>
                </CardHeader>

                <CardContent className="flex flex-col gap-3">
                  <dl className="grid grid-cols-2 gap-3 rounded-lg border border-ice bg-linen/70 p-3 text-xs">
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-ink-muted">MOQ</dt>
                      <dd className="type-numeric font-medium text-ink">{moqText}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-ink-muted">Price range</dt>
                      <dd className="type-numeric font-medium text-ink">{priceText}</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ice pt-2 text-xs text-ink-muted">
                    <span className="type-numeric">
                      Collected:{" "}
                      <strong className="font-medium text-ink">{supplier.added_on}</strong>
                    </span>
                    <a
                      href={supplier.source_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 font-medium text-ink underline underline-offset-4 hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      Source link
                      <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                    </a>
                    {supplier.website && (
                      <a
                        href={supplier.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-1 font-medium text-ink underline underline-offset-4 hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        Website
                        <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ContextualAiPanel
        mode={mode}
        target="module_suppliers"
        title="Supplier Fit AI Explanation"
        description="Explains why listed or shortlisted suppliers may fit your business without claiming quality verification."
        ideaId={ideaId}
        contextData={{
          title: ideaTitle,
          business_type: businessType,
          category,
          state: selectedState,
          city: selectedCity,
          available_count: filtered.length,
          shortlisted_count: shortlistedIds.size,
        }}
        demoSummaryLines={[
          `${filtered.length} supplier(s) match your current filters; ${shortlistedIds.size} shortlisted.`,
          "Curated from public sources. Not a quality guarantee.",
        ]}
      />
    </div>
  );
}

export function SupplierShortlistSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading supplier shortlist">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-10 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <Skeleton className="h-44 w-full rounded-lg" />
      <Skeleton className="h-56 w-full rounded-lg" />
    </div>
  );
}
