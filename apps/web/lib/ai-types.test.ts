import { describe, expect, it } from "vitest";

import { STRUCTURED_SECTION_LABELS, buildDemoFallbackInsight } from "./ai-types";

describe("Contextual AI types & offline demo fallback", () => {
  it("defines all 8 canonical structured business insight sections", () => {
    expect(STRUCTURED_SECTION_LABELS.map((s) => s.title)).toEqual([
      "Business Summary",
      "Current Situation",
      "Key Findings",
      "Opportunities",
      "Risks",
      "Recommended Actions",
      "Expected Impact",
      "Next Steps",
    ]);
  });

  it("builds honest offline demo fallback without claiming live AI success", () => {
    const res = buildDemoFallbackInsight("module_legal", "Legal Checklist", [
      "Checklist progress: 0/0 ticked.",
    ]);
    expect(res.source).toBe("template_fallback");
    expect(res.model).toBeNull();
    expect(res.error_code).toBe("demo_offline");
    expect(res.usage.fallback_used).toBe(true);
    expect(res.structured.risks[0]).toContain("not legal advice");
  });

  it("maps target tiers consistently across complex, general, and fast buckets", () => {
    expect(buildDemoFallbackInsight("stage_idea", "Idea", []).tier).toBe("complex");
    expect(buildDemoFallbackInsight("module_blueprint", "Blueprint", []).tier).toBe("complex");
    expect(buildDemoFallbackInsight("module_finance", "Finance", []).tier).toBe("general");
    expect(buildDemoFallbackInsight("module_radar", "Radar", []).tier).toBe("fast");
  });
});
