import { LegalChecklist } from "@/components/app/legal-checklist";
import { DEMO_IDEA } from "@/content/demo";
import type { LegalRuleRow } from "@/lib/legal";

export const dynamic = "force-dynamic";

async function loadPublicLegalRules(): Promise<LegalRuleRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return [];
  }

  try {
    const endpoint =
      `${url.replace(/\/$/, "")}/rest/v1/legal_rules` +
      `?select=id,category,state,step_order,title,description,authority,official_link,applies_if,last_verified` +
      `&order=category.asc,state.asc,step_order.asc`;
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
    return Array.isArray(rows) ? (rows as LegalRuleRow[]) : [];
  } catch {
    // Demo mode must always work offline (MEMORY.md D8).
    return [];
  }
}

export default async function DemoLegalPage() {
  const rules = await loadPublicLegalRules();
  return (
    <LegalChecklist
      mode="demo"
      ideaTitle={DEMO_IDEA.name}
      businessType={DEMO_IDEA.businessType}
      city={DEMO_IDEA.city}
      rules={rules}
    />
  );
}
