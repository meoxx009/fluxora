import { RadarWorkspace } from "@/components/app/radar-workspace";
import { DEMO_IDEA } from "@/content/demo";
import type { RadarRunResponse } from "@/lib/radar-types";

export const dynamic = "force-dynamic";

async function loadCachedDemoRadar(): Promise<RadarRunResponse | null> {
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
  try {
    // Strictly cache-only endpoint: NEVER calls SerpApi or consumes quota.
    const res = await fetch(
      `${apiBase}/api/v1/radar/cached?category=cosmetics&budget_inr=200000&city=${encodeURIComponent(DEMO_IDEA.city)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      },
    );
    if (!res.ok) return null;
    return (await res.json()) as RadarRunResponse;
  } catch {
    // Guest /demo must always work offline (MEMORY.md D8).
    return null;
  }
}

export default async function DemoRadarPage() {
  const initialResult = await loadCachedDemoRadar();
  return (
    <RadarWorkspace
      mode="demo"
      ideaTitle={DEMO_IDEA.name}
      businessType={DEMO_IDEA.businessType}
      city={DEMO_IDEA.city}
      budgetInr={200000}
      initialResult={initialResult}
    />
  );
}
