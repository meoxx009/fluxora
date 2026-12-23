import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CircleDashed } from "lucide-react";

import { WORKSPACE_MODULES, getWorkspaceHref } from "@/components/app/workspace-nav";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ProvenanceBadge,
} from "@/components/ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export const dynamic = "force-dynamic";

export default async function IdeaOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const { data: idea } = await supabase
    .from("ideas")
    .select("id, title, business_type, city, budget_inr, selected_opportunity")
    .eq("id", id)
    .maybeSingle();

  if (!idea) {
    notFound();
  }

  const basePath = `/app/ideas/${idea.id}`;
  const isSample =
    (idea.selected_opportunity as { provenance?: string } | null)?.provenance === "sample";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="type-label text-ink-muted">Idea workspace</p>
          {isSample && <ProvenanceBadge provenance="sample" />}
        </div>
        <h1 className="type-h1 text-ink">{idea.title}</h1>
        <p className="type-body max-w-2xl text-ink-muted">
          {idea.business_type} · {idea.city} · Initial budget ₹
          {INR_FORMATTER.format(idea.budget_inr)}.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="border-ink bg-ink text-linen shadow-md xl:col-span-5">
          <CardHeader className="gap-3">
            <p className="type-label text-powder">Next step</p>
            <CardTitle className="font-display text-2xl text-linen">Open Finance Planner</CardTitle>
            <CardDescription className="text-linen/80">
              Interactive margin, break-even, and payback calculations arrive next in Phase 1 (T1.1
              &amp; T1.4).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="lg" className="focus-visible:outline-linen">
              <Link href={`${basePath}/finance`}>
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
              Every module starts as &ldquo;Not started&rdquo; until Phase 1–4 logic is added.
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
    </div>
  );
}
