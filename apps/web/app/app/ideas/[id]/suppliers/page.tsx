import { notFound, redirect } from "next/navigation";

import { SupplierShortlist } from "@/components/app/supplier-shortlist";
import type { SupplierRow } from "@/lib/suppliers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function IdeaSuppliersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/app/ideas/${id}/suppliers`);
  }

  const { data: idea } = await supabase
    .from("ideas")
    .select("id, title, business_type, city, category_id, city_id, business_stage")
    .eq("id", id)
    .maybeSingle();

  if (!idea) {
    notFound();
  }

  const [suppliersRes, shortlistRes] = await Promise.all([
    supabase
      .from("suppliers")
      .select(
        "id, name, category, state, city, product, moq, price_range, website, source_link, added_on",
      )
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("supplier_shortlist").select("supplier_id").eq("idea_id", id),
  ]);

  const suppliers = (suppliersRes.data ?? []) as SupplierRow[];
  const shortlistedIds = (shortlistRes.data ?? [])
    .map((row) => row.supplier_id)
    .filter((val): val is string => typeof val === "string");

  const loadError = suppliersRes.error?.message || shortlistRes.error?.message || null;

  return (
    <SupplierShortlist
      mode="app"
      ideaId={idea.id}
      userId={user.id}
      ideaTitle={idea.title}
      businessType={idea.business_type}
      initialCategoryId={idea.category_id ?? null}
      initialCityId={idea.city_id ?? null}
      businessStage={idea.business_stage ?? null}
      suppliers={suppliers}
      initialShortlistedIds={shortlistedIds}
      loadError={loadError}
    />
  );
}
