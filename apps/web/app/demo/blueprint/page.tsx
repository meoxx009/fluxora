import { BlueprintWorkspace } from "@/components/app/blueprint-workspace";
import { DEMO_IDEA } from "@/content/demo";
import type { BlueprintPreviewData } from "@/lib/blueprint-types";

export default function DemoBlueprintPage() {
  const demoPreview: BlueprintPreviewData = {
    idea: {
      id: DEMO_IDEA.id,
      title: DEMO_IDEA.name,
      business_type: DEMO_IDEA.businessType,
      city: DEMO_IDEA.city,
      budget_inr: 200000,
    },
    finance: { done: false, updated_at: null, inputs: null, outputs: null },
    simulation: { done: false, out_of_date: false, out_of_date_note: null, latest: null },
    radar: { done: false, created_at: null, results: null },
    legal: {
      done: false,
      rules_total: 0,
      rules_done: 0,
      conditions_answered: 0,
      conditions_updated_at: null,
      note: "Not done yet — sign up to save progress and export a Blueprint PDF.",
    },
    suppliers: {
      done: false,
      shortlisted_count: 0,
      items: [],
      note: "Not done yet — sign up to shortlist suppliers and export a Blueprint PDF.",
    },
  };

  return <BlueprintWorkspace mode="demo" data={demoPreview} />;
}
