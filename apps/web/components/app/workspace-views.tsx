import Link from "next/link";
import { ArrowRight, CircleDashed, Clock } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ProvenanceBadge,
  Skeleton,
} from "@/components/ui";
import { DEMO_IDEA, DEMO_INPUT_GROUPS } from "@/content/demo";
import {
  WORKSPACE_MODULES,
  getWorkspaceHref,
  getWorkspaceModule,
  type WorkspaceSlug,
} from "./workspace-nav";

export function WorkspaceOverview({ basePath }: { basePath: string }) {
  const financeHref = `${basePath.replace(/\/+$/, "")}/finance`;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="type-label text-ink-muted">Overview · Guest workspace</p>
        <h1 className="type-h1 text-ink">{DEMO_IDEA.name}</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          Sample business inputs loaded offline. Walk through each module to preview the decision
          flow — calculations arrive in Phase 1.
        </p>
      </div>

      {/* Top row: Next step card + 6-step module progress */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="border-ink bg-ink text-linen shadow-md xl:col-span-5">
          <CardHeader className="gap-3">
            <p className="type-label text-powder">Next step</p>
            <CardTitle className="font-display text-2xl text-linen">Open Finance Planner</CardTitle>
            <CardDescription className="text-linen/80">
              Review the unit economics module placeholder. Interactive margin, break-even, and
              payback calculations are next in Phase 1 (T1.1 &amp; T1.4).
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Button asChild variant="secondary" size="lg" className="focus-visible:outline-linen">
              <Link href={financeHref}>
                Go to Finance Planner
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle className="font-display text-xl">Six-step launch checklist</CardTitle>
            <CardDescription>
              Every module starts as &ldquo;Not started&rdquo; in this UI-only preview.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {WORKSPACE_MODULES.map((item, idx) => {
                const Icon = item.Icon;
                return (
                  <li key={item.slug}>
                    <Link
                      href={getWorkspaceHref(basePath, item)}
                      className="flex min-h-11 flex-col gap-1.5 rounded-lg border border-ice bg-linen/60 px-3.5 py-3 transition-colors hover:bg-cotton motion-reduce:transition-none"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="type-numeric inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-ice bg-surface text-xs text-ink">
                          {idx + 1}
                        </span>
                        <Icon
                          className="size-4 shrink-0 text-ink-muted"
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        <span className="type-small font-medium text-ink">{item.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 pl-8.5 text-xs text-ink-muted">
                        <CircleDashed className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                        Not started
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </div>

      {/* Idea summary inputs card (NO computed outputs) */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-xl">Sample idea inputs</CardTitle>
            <CardDescription>
              Editable assumptions &amp; sample profile only. Profit, break-even, and P10/P50/P90
              outputs are not calculated yet.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <ProvenanceBadge provenance="sample" />
            <ProvenanceBadge provenance="assumption" />
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {DEMO_INPUT_GROUPS.map((group) => (
            <div key={group.group} className="rounded-lg border border-ice bg-linen/50 p-4">
              <p className="type-label mb-3 text-ink-muted">{group.group}</p>
              <ul className="divide-y divide-ice">
                {group.fields.map((field) => (
                  <li
                    key={field.label}
                    className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="type-small font-medium text-ink">{field.label}</p>
                      <p className="text-xs text-ink-muted">{field.note}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
                      <span className="type-numeric text-sm text-ink">{field.value}</span>
                      <ProvenanceBadge
                        provenance={field.provenance}
                        className="px-2 py-0.5 text-[10px]"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function ModulePlaceholderView({
  slug,
  basePath,
}: {
  slug: Exclude<WorkspaceSlug, "overview">;
  basePath: string;
}) {
  const mod = getWorkspaceModule(slug);
  const Icon = mod.Icon;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={mod.hero ? "powder" : "neutral"}>
            {mod.hero ? "Hero module" : "MVP module"}
          </Badge>
          <Badge variant="assumption" className="gap-1.5 tracking-normal normal-case">
            <Clock className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            {mod.phaseNote}
          </Badge>
        </div>
        <h1 className="type-h1 text-ink">{mod.label}</h1>
        <p className="type-body max-w-2xl text-ink-muted">{mod.purpose}</p>
      </div>

      {/* Clean empty state — no fake charts, no fake numbers */}
      <Card variant="warm" className="border-ice">
        <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-ice bg-surface text-ink">
              <Icon className="size-6" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div className="flex max-w-xl flex-col gap-1">
              <h2 className="font-display text-xl font-semibold text-ink">{mod.emptyTitle}</h2>
              <p className="type-small text-ink-muted">{mod.emptyDescription}</p>
            </div>
          </div>
          <Button asChild variant="outline" size="md" className="shrink-0">
            <Link href={basePath}>Back to overview</Link>
          </Button>
        </CardContent>
      </Card>

      {/* Skeleton layout preview for future module content (opacity pulse only) */}
      <div
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        role="status"
        aria-label={`Preview layout placeholder for ${mod.label}`}
      >
        <Card className="lg:col-span-2">
          <CardHeader>
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Skeleton className="h-28 w-full rounded-lg" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="col-span-2 h-14 w-full sm:col-span-1" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-3/4" />
          </CardContent>
        </Card>
        <span className="sr-only">Module content is not implemented yet.</span>
      </div>
    </div>
  );
}
