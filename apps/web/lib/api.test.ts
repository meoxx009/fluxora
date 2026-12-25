import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiFetchRaw, apiRequest } from "./api";
import {
  clearClientAiCache,
  requestBusinessInsight,
  stableSerialize,
  type AnalysisTarget,
} from "./ai-types";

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

function fakeAiResponse(target: AnalysisTarget, label: string) {
  return {
    target,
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
  };
}

describe("Central API client error classification, retries & AI cache", () => {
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

  it("retries transient 503 once and NEVER retries 401 or 429", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const okRes = await apiRequest<{ ok: boolean }>("/api/v1/ai/analyze", {
      retries: 1,
      retryDelayMs: 0,
    });
    expect(okRes.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    await expect(
      apiRequest("/api/v1/ai/analyze", { retries: 2, retryDelayMs: 0 }),
    ).rejects.toMatchObject({ kind: "unauthorized" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429 }));
    await expect(
      apiRequest("/api/v1/ai/analyze", { retries: 2, retryDelayMs: 0 }),
    ).rejects.toMatchObject({ kind: "rate_limited" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("supports raw binary PDF downloads via apiFetchRaw and cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      apiRequest("/api/v1/ai/analyze", { externalSignal: controller.signal }),
    ).rejects.toBeInstanceOf(ApiError);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } }),
    );
    const raw = await apiFetchRaw("/api/v1/blueprint/pdf", {
      method: "POST",
      accessToken: "tok",
    });
    expect(raw.status).toBe(200);
    expect(await raw.text()).toBe("%PDF-1.4");
  });

  it("serializes nested context deterministically and deduplicates concurrent AI calls across all 6 modules + 3 stages", async () => {
    expect(stableSerialize({ b: 2, a: { y: 1, x: 2 } })).toBe(
      stableSerialize({ a: { x: 2, y: 1 }, b: 2 }),
    );
    expect(stableSerialize({ a: { x: 2 } })).not.toBe(stableSerialize({ a: { x: 3 } }));

    const targets: AnalysisTarget[] = [
      "module_radar",
      "module_finance",
      "module_simulator",
      "module_legal",
      "module_suppliers",
      "module_blueprint",
      "stage_idea",
      "stage_planning",
      "stage_ongoing",
    ];

    const fetchMock = vi.spyOn(globalThis, "fetch");
    for (const target of targets) {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify(fakeAiResponse(target, `ok-${target}`)), { status: 200 }),
      );
      const req = {
        target,
        idea_id: "idea-1",
        context_data: { metric: 100, nested: { city: "bhopal" } },
      };
      // Fire 2 simultaneous requests -> must share 1 network call!
      const [r1, r2] = await Promise.all([
        requestBusinessInsight(req, "tok-a", { userScope: "user-a" }),
        requestBusinessInsight(req, "tok-a", { userScope: "user-a" }),
      ]);
      expect(r1.label).toBe(`ok-${target}`);
      expect(r2.label).toBe(`ok-${target}`);
    }
    expect(fetchMock).toHaveBeenCalledTimes(targets.length);
  });

  it("caches AI responses per user scope and invalidates on nested input changes", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(fakeAiResponse("module_finance", "User A")), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(fakeAiResponse("module_finance", "User B")), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(fakeAiResponse("module_finance", "User A changed")), {
          status: 200,
        }),
      );

    const a1 = await requestBusinessInsight(
      { target: "module_finance", idea_id: "idea-1", context_data: { nested: { p: 100 } } },
      "tok-a",
      { userScope: "user-a" },
    );
    const a2 = await requestBusinessInsight(
      { target: "module_finance", idea_id: "idea-1", context_data: { nested: { p: 100 } } },
      "tok-a",
      { userScope: "user-a" },
    );
    const b1 = await requestBusinessInsight(
      { target: "module_finance", idea_id: "idea-1", context_data: { nested: { p: 100 } } },
      "tok-b",
      { userScope: "user-b" },
    );
    const aChanged = await requestBusinessInsight(
      { target: "module_finance", idea_id: "idea-1", context_data: { nested: { p: 999 } } },
      "tok-a",
      { userScope: "user-a" },
    );

    expect(a1.label).toBe("User A");
    expect(a2.cache_hit).toBe(true);
    expect(b1.label).toBe("User B");
    expect(aChanged.label).toBe("User A changed");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("propagates X-Request-ID and blocks blind retries on non-idempotent POST", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("{}", { status: 503, headers: { "X-Request-ID": "srv-req-1" } }),
      );

    await expect(
      apiRequest("/api/v1/reviews", { method: "POST", retries: 2, retryDelayMs: 0 }),
    ).rejects.toMatchObject({ kind: "server", status: 503, requestId: "srv-req-1" });

    // POST must NOT be blindly retried when retryNonIdempotent is false (default).
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const reqInit = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(reqInit?.headers).get("X-Request-ID")).toBeTruthy();
  });
});
