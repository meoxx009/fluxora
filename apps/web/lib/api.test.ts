import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRequest } from "./api";
import { clearClientAiCache, requestBusinessInsight } from "./ai-types";

const MOCK_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  NEXT_PUBLIC_API_URL: "https://api.example.invalid",
  NEXT_PUBLIC_FLAGS: JSON.stringify({
    radarLive: true,
    aiExplain: true,
    pdfExport: true,
    phase2Teasers: false,
  }),
};

describe("Central API client error classification & AI cache", () => {
  beforeEach(() => {
    clearClientAiCache();
    Object.assign(process.env, MOCK_ENV);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("classifies network, 401, 404, 429, 400, and 500 distinctly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(apiRequest("/api/v1/ai/analyze")).rejects.toMatchObject({
      name: "ApiError",
      kind: "network",
      retryable: true,
    });

    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    await expect(apiRequest("/api/v1/ai/analyze")).rejects.toMatchObject({
      kind: "unauthorized",
      status: 401,
      retryable: false,
    });

    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 404 }));
    await expect(apiRequest("/api/v1/missing")).rejects.toMatchObject({
      kind: "not_found",
      status: 404,
      retryable: false,
    });

    fetchMock.mockResolvedValueOnce(
      new Response("{}", { status: 429, headers: { "Retry-After": "12" } }),
    );
    await expect(apiRequest("/api/v1/ai/analyze")).rejects.toMatchObject({
      kind: "rate_limited",
      status: 429,
      retryAfterSeconds: 12,
      retryable: true,
    });

    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 400 }));
    await expect(apiRequest("/api/v1/ai/analyze")).rejects.toMatchObject({
      kind: "validation",
      status: 400,
      retryable: false,
    });

    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    await expect(apiRequest("/api/v1/ai/analyze")).rejects.toMatchObject({
      kind: "server",
      status: 500,
      retryable: true,
    });
  });

  it("handles caller AbortSignal cancellation cleanly", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      apiRequest("/api/v1/ai/analyze", { externalSignal: controller.signal }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("caches AI responses per user scope and invalidates when data changes", async () => {
    const makePayload = (profit: number) => ({
      target: "module_finance" as const,
      idea_id: "idea-1",
      context_data: { monthlyProfit: profit },
    });
    const fakeResponse = (label: string) => ({
      target: "module_finance",
      tier: "general",
      source: "gemini",
      label,
      model: "model-test",
      structured: {
        business_summary: label,
        current_situation: "Ok",
        key_findings: [],
        opportunities: [],
        risks: [],
        recommended_actions: [],
        expected_impact: "None",
        next_steps: [],
      },
      stage_details: null,
      missing_fields: [],
      sourced_vs_assumed: [],
      rejection_reason: null,
      error_code: null,
      retryable: false,
      usage: {
        prompt_tokens: 10,
        output_tokens: 10,
        total_tokens: 20,
        latency_ms: 500,
        attempts: 1,
        fallback_used: false,
      },
      generated_at: "2026-12-25T12:00:00Z",
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify(fakeResponse("User A")), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(fakeResponse("User B")), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(fakeResponse("User A changed")), { status: 200 }),
      );

    const a1 = await requestBusinessInsight(makePayload(100), "tok-a", { userScope: "user-a" });
    const a2 = await requestBusinessInsight(makePayload(100), "tok-a", { userScope: "user-a" });
    const b1 = await requestBusinessInsight(makePayload(100), "tok-b", { userScope: "user-b" });
    const aChanged = await requestBusinessInsight(makePayload(999), "tok-a", {
      userScope: "user-a",
    });

    expect(a1.label).toBe("User A");
    expect(a2.cache_hit).toBe(true);
    expect(b1.label).toBe("User B"); // strictly isolated from user-a
    expect(aChanged.label).toBe("User A changed"); // invalidated on changed input
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
