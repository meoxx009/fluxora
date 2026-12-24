import { SupplierShortlist } from "@/components/app/supplier-shortlist";
import { DEMO_IDEA } from "@/content/demo";
import type { SupplierRow } from "@/lib/suppliers";

export const dynamic = "force-dynamic";

async function loadPublicSuppliers(): Promise<SupplierRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return [];
  }

  try {
    const endpoint =
      `${url.replace(/\/$/, "")}/rest/v1/suppliers` +
      `?select=id,name,category,state,city,product,moq,price_range,website,source_link,added_on` +
      `&order=category.asc,name.asc`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return [];
    }
    const rows = (await res.json()) as unknown;
    return Array.isArray(rows) ? (rows as SupplierRow[]) : [];
  } catch {
    // Demo mode must always work offline (MEMORY.md D8).
    return [];
  }
}

export default async function DemoSuppliersPage() {
  const suppliers = await loadPublicSuppliers();
  return (
    <SupplierShortlist
      mode="demo"
      ideaTitle={DEMO_IDEA.name}
      businessType={DEMO_IDEA.businessType}
      suppliers={suppliers}
    />
  );
}
