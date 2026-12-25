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
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui";
import { ContextualAiPanel } from "@/components/app/contextual-ai-panel";
import {
  MOQ_FILTER_OPTIONS,
  MP_CITIES,
  SUPPLIER_CATEGORIES,
  SUPPLIER_CATEGORY_LABELS,
  SUPPLIER_DISCLAIMER,
  SUPPLIER_SORT_OPTIONS,
  deriveSourceStatus,
  filterSuppliers,
  formatOptionalSupplierField,
  getSupplierCities,
  getSupplierStates,
  inferSupplierCategory,
  type MoqFilter,
  type SupplierCategory,
  type SupplierRow,
  type SupplierSortKey,
} from "@/lib/suppliers";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import {
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";

export interface SupplierShortlistProps {
  mode: "demo" | "app";
  ideaId?: string;
  userId?: string;
  ideaTitle: string;
  businessType: string;
  initialCategoryId?: BusinessCategoryId | null;
  initialCityId?: MpCityId | null;
  businessStage?: BusinessStageId | null;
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
  initialCategoryId = null,
  initialCityId = null,
  businessStage = null,
  suppliers,
  initialShortlistedIds = [],
  loadError = null,
}: SupplierShortlistProps) {
  const inferredCategory = React.useMemo(() => inferSupplierCategory(businessType), [businessType]);
  const initialCityName = React.useMemo(
    () => (initialCityId ? (getCityById(initialCityId)?.name ?? "ALL") : "ALL"),
    [initialCityId],
  );
  const [category, setCategory] = React.useState<SupplierCategory | "all">(inferredCategory);
  const [selectedState, setSelectedState] = React.useState<string>("ALL");
  const [selectedCity, setSelectedCity] = React.useState<string>(initialCityName);
  const [moqFilter, setMoqFilter] = React.useState<MoqFilter>("all");
  const [sortBy, setSortBy] = React.useState<SupplierSortKey>("name_asc");
  const [search, setSearch] = React.useState<string>("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [pageState, setPageState] = React.useState<{ sig: string; page: number }>({
    sig: "",
    page: 1,
  });
  const [shortlistedOnly, setShortlistedOnly] = React.useState<boolean>(false);
  const [compareIds, setCompareIds] = React.useState<string[]>([]);
  const SUPPLIERS_PAGE_SIZE = 12;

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
          search: debouncedSearch,
          shortlistedOnly,
          sort: sortBy,
        },
        shortlistedIds,
      ),
    [
      suppliers,
      category,
      selectedState,
      selectedCity,
      moqFilter,
      debouncedSearch,
      shortlistedOnly,
      sortBy,
      shortlistedIds,
    ],
  );

  const filterSig = `${category}|${selectedState}|${selectedCity}|${moqFilter}|${debouncedSearch}|${shortlistedOnly}|${sortBy}`;
  const totalPages = Math.max(1, Math.ceil(filtered.length / SUPPLIERS_PAGE_SIZE));
  const currentPage = pageState.sig === filterSig ? Math.min(pageState.page, totalPages) : 1;
  const paginatedSuppliers = React.useMemo(() => {
    const start = (currentPage - 1) * SUPPLIERS_PAGE_SIZE;
    return filtered.slice(start, start + SUPPLIERS_PAGE_SIZE);
  }, [filtered, currentPage]);

  const comparedSuppliers = React.useMemo(
    () => suppliers.filter((s) => compareIds.includes(s.id)),
    [suppliers, compareIds],
  );

  const handleToggleCompare = (supplierId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(supplierId)) return prev.filter((id) => id !== supplierId);
      if (prev.length >= 3) return [...prev.slice(1), supplierId];
      return [...prev, supplierId];
    });
  };

  const handleStateChange = (nextState: string) => {
    setSelectedState(nextState);
    setSelectedCity("ALL");
  };

  const handleResetFilters = () => {
    setCategory(inferredCategory);
    setSelectedState("ALL");
    setSelectedCity("ALL");
    setMoqFilter("all");
    setSortBy("name_asc");
    setSearch("");
    setShortlistedOnly(false);
    setCompareIds([]);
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

            <div className="flex flex-col gap-1.5 sm:w-44">
              <label htmlFor="supplier-sort" className="type-small font-medium text-ink">
                Sort by
              </label>
              <select
                id="supplier-sort"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SupplierSortKey)}
                className="min-h-11 w-full rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {SUPPLIER_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-ink-muted">MP quick filter:</span>
            {["ALL", ...MP_CITIES].map((cityName) => (
              <button
                key={cityName}
                type="button"
                onClick={() => setSelectedCity(cityName)}
                className={cn(
                  "min-h-8 rounded-full border px-3 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                  selectedCity.toLowerCase() === cityName.toLowerCase()
                    ? "border-ink bg-ink text-linen"
                    : "border-ice bg-surface text-ink hover:bg-cotton",
                )}
              >
                {cityName === "ALL" ? "All cities" : cityName}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {comparedSuppliers.length > 0 && (
        <Card data-testid="supplier-compare-panel">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <CardTitle className="font-display text-lg text-ink">
                Compare selected suppliers ({comparedSuppliers.length}/3)
              </CardTitle>
              <CardDescription>
                Side-by-side public source fields only — no ratings or quality guarantees.
              </CardDescription>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setCompareIds([])}>
              Clear
            </Button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead>
                <tr className="border-b border-ice text-ink-muted">
                  <th className="py-2 pr-3 font-medium">Field</th>
                  {comparedSuppliers.map((s) => (
                    <th key={s.id} className="py-2 pr-3 font-semibold text-ink">
                      {s.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ice">
                <tr>
                  <td className="py-2 pr-3 text-ink-muted">City</td>
                  {comparedSuppliers.map((s) => (
                    <td key={s.id} className="py-2 pr-3 text-ink">
                      {formatOptionalSupplierField(s.city)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-ink-muted">MOQ</td>
                  {comparedSuppliers.map((s) => (
                    <td key={s.id} className="type-numeric py-2 pr-3 text-ink">
                      {formatOptionalSupplierField(s.moq)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-ink-muted">Price range</td>
                  {comparedSuppliers.map((s) => (
                    <td key={s.id} className="type-numeric py-2 pr-3 text-ink">
                      {formatOptionalSupplierField(s.price_range)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-ink-muted">Phone</td>
                  {comparedSuppliers.map((s) => (
                    <td key={s.id} className="py-2 pr-3 text-ink">
                      {formatOptionalSupplierField(s.phone)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2 pr-3 text-ink-muted">Source status</td>
                  {comparedSuppliers.map((s) => (
                    <td key={s.id} className="py-2 pr-3 text-ink">
                      {deriveSourceStatus(s)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {suppliers.length === 0 ? (
        <EmptyState
          data-testid="supplier-empty-state"
          icon={<Bookmark className="size-5" strokeWidth={1.5} />}
          title="No curated suppliers available yet"
          reason={
            <>
              <code>public.suppliers</code> has no imported records. FLUXORA never invents suppliers
              or unverified directory listings.
            </>
          }
          guidance={
            <>
              Curate verified entries in <code>data/suppliers.csv</code> (template at{" "}
              <code>data/suppliers.template.csv</code>) and run the validating importer to populate
              this directory.
            </>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          data-testid="supplier-filtered-empty"
          icon={<Search className="size-5" strokeWidth={1.5} />}
          title="No suppliers match your filters"
          reason="The active search term, category, state, city, or MOQ filter returned no directory entries."
          guidance="Broaden or reset your filters to browse all imported suppliers."
          action={
            <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
              Reset filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {paginatedSuppliers.map((supplier) => {
              const isShortlisted = shortlistedIds.has(supplier.id);
              const isCompared = compareIds.includes(supplier.id);
              const isSaving = savingSupplierId === supplier.id;
              const moqText = formatOptionalSupplierField(supplier.moq);
              const priceText = formatOptionalSupplierField(supplier.price_range);
              const sourceStatus = deriveSourceStatus(supplier);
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
                        <Badge
                          variant={sourceStatus === "Official Website Found" ? "powder" : "neutral"}
                          className="tracking-normal normal-case"
                        >
                          {sourceStatus}
                        </Badge>
                        {locationParts && (
                          <span className="text-xs text-ink-muted">{locationParts}</span>
                        )}
                      </div>
                      <CardTitle className="font-display text-lg text-ink">
                        {supplier.name}
                      </CardTitle>
                      <CardDescription>{supplier.product ?? "Product not listed"}</CardDescription>
                    </div>

                    <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                      <button
                        type="button"
                        aria-pressed={isCompared}
                        onClick={() => handleToggleCompare(supplier.id)}
                        className={cn(
                          "inline-flex min-h-11 shrink-0 items-center justify-center rounded-md border px-2.5 py-2 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                          isCompared
                            ? "border-ink bg-cotton text-ink"
                            : "border-ice bg-surface text-ink hover:bg-cotton",
                        )}
                      >
                        {isCompared ? "Comparing" : "Compare"}
                      </button>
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
                            <BookmarkCheck
                              className="size-4"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            Shortlisted
                          </>
                        ) : (
                          <>
                            <Bookmark className="size-4" strokeWidth={1.5} aria-hidden="true" />
                            Shortlist
                          </>
                        )}
                      </button>
                    </div>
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
          {totalPages > 1 && (
            <nav
              aria-label="Supplier directory pagination"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ice bg-surface px-4 py-2.5 text-xs"
            >
              <span className="type-numeric text-ink-muted">
                Page <strong className="text-ink">{currentPage}</strong> of{" "}
                <strong className="text-ink">{totalPages}</strong> ({filtered.length} suppliers)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    setPageState({ sig: filterSig, page: Math.max(1, currentPage - 1) })
                  }
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setPageState({ sig: filterSig, page: Math.min(totalPages, currentPage + 1) })
                  }
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}

      <ContextualAiPanel
        mode={mode}
        target="module_suppliers"
        title="Supplier Fit AI Explanation"
        description="Explains why listed or shortlisted suppliers may fit your business without claiming quality verification."
        ideaId={ideaId}
        categoryId={initialCategoryId}
        cityId={initialCityId}
        businessStage={businessStage}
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
