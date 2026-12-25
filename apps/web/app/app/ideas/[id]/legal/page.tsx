import { notFound, redirect } from "next/navigation";

import { LegalChecklist } from "@/components/app/legal-checklist";
import { sanitizeConditionAnswers, type LegalRuleRow } from "@/lib/legal";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaLegalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/app/ideas/${id}/legal`);
  }

  const { data: idea } = await supabase
    .from("ideas")
    .select("id, title, business_type, city, category_id, city_id, business_stage")
    .eq("id", id)
    .maybeSingle();

  if (!idea) {
    notFound();
  }

  const [rulesRes, progressRes, conditionsRes] = await Promise.all([
    supabase
      .from("legal_rules")
      .select(
        "id, category, state, step_order, title, description, authority, official_link, applies_if, last_verified",
      )
      .order("category", { ascending: true })
      .order("state", { ascending: true })
      .order("step_order", { ascending: true }),
    supabase.from("legal_progress").select("rule_id, done").eq("idea_id", id),
    supabase.from("legal_conditions").select("answers").eq("idea_id", id).maybeSingle(),
  ]);

  const rules = (rulesRes.data ?? []) as LegalRuleRow[];
  const doneByRuleId: Record<string, boolean> = {};
  for (const row of progressRes.data ?? []) {
    if (typeof row.rule_id === "string") {
      doneByRuleId[row.rule_id] = row.done === true;
    }
  }

  const loadError =
    rulesRes.error?.message || progressRes.error?.message || conditionsRes.error?.message || null;

  return (
    <LegalChecklist
      mode="app"
      ideaId={idea.id}
      userId={user.id}
      ideaTitle={idea.title}
      businessType={idea.business_type}
      city={idea.city}
      initialCategoryId={idea.category_id ?? null}
      initialCityId={idea.city_id ?? null}
      businessStage={idea.business_stage ?? null}
      rules={rules}
      initialDoneByRuleId={doneByRuleId}
      initialAnswers={sanitizeConditionAnswers(conditionsRes.data?.answers)}
      loadError={loadError}
    />
  );
}
