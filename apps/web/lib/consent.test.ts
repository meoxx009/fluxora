import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { hasCurrentConsent, recordConsent } from "./consent";

describe("consent helpers", () => {
  it("records consent with upsert ON CONFLICT (user_id, policy_version) DO NOTHING", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ upsert });
    const fakeClient = { from } as unknown as SupabaseClient;

    const result = await recordConsent(fakeClient, "user-123", "v1.0");

    expect(result.error).toBeNull();
    expect(from).toHaveBeenCalledWith("consents");
    expect(upsert).toHaveBeenCalledWith(
      { user_id: "user-123", policy_version: "v1.0" },
      { onConflict: "user_id,policy_version", ignoreDuplicates: true },
    );
  });

  it("checks current consent by both user_id and policy_version", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { id: "c-1" }, error: null });
    const eqVersion = vi.fn().mockReturnValue({ maybeSingle });
    const eqUser = vi.fn().mockReturnValue({ eq: eqVersion });
    const select = vi.fn().mockReturnValue({ eq: eqUser });
    const from = vi.fn().mockReturnValue({ select });
    const fakeClient = { from } as unknown as SupabaseClient;

    const accepted = await hasCurrentConsent(fakeClient, "user-123", "v1.0");

    expect(accepted).toBe(true);
    expect(from).toHaveBeenCalledWith("consents");
    expect(eqUser).toHaveBeenCalledWith("user_id", "user-123");
    expect(eqVersion).toHaveBeenCalledWith("policy_version", "v1.0");
  });

  it("returns false when no matching consent row exists", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqVersion = vi.fn().mockReturnValue({ maybeSingle });
    const eqUser = vi.fn().mockReturnValue({ eq: eqVersion });
    const select = vi.fn().mockReturnValue({ eq: eqUser });
    const from = vi.fn().mockReturnValue({ select });
    const fakeClient = { from } as unknown as SupabaseClient;

    expect(await hasCurrentConsent(fakeClient, "user-123", "v1.0")).toBe(false);
  });
});
