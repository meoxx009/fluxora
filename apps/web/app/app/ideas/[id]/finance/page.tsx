import { redirect } from "next/navigation";

import { FinancePlanner } from "@/components/app/finance-planner";
import { coerceStoredFinanceInputs } from "@/lib/finance-form";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaFinancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/app/ideas/${id}/finance`)}`);
  }

  const { data, error } = await supabase
    .from("finance_inputs")
    .select("inputs, updated_at")
    .eq("idea_id", id)
    .maybeSingle();

  return (
    <FinancePlanner
      mode="app"
      ideaId={id}
      userId={user.id}
      initialInputs={error ? null : coerceStoredFinanceInputs(data?.inputs)}
      initialUpdatedAt={typeof data?.updated_at === "string" ? data.updated_at : null}
      loadError={error ? "Unable to fetch saved finance inputs. You can retry by reloading." : null}
    />
  );
}
