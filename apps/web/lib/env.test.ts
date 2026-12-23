import { describe, expect, it } from "vitest";

import { parsePublicEnv } from "./env";

const VALID_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-placeholder-value",
  NEXT_PUBLIC_API_URL: "http://localhost:8000",
  NEXT_PUBLIC_FLAGS: '{"radarLive":true,"aiExplain":true,"pdfExport":true,"phase2Teasers":true}',
};

describe("parsePublicEnv", () => {
  it("parses a complete valid public env set", () => {
    const parsed = parsePublicEnv(VALID_ENV);

    expect(parsed.NEXT_PUBLIC_SUPABASE_URL).toBe("https://example.supabase.co");
    expect(parsed.NEXT_PUBLIC_API_URL).toBe("http://localhost:8000");
    expect(parsed.NEXT_PUBLIC_FLAGS).toEqual({
      radarLive: true,
      aiExplain: true,
      pdfExport: true,
      phase2Teasers: true,
    });
  });

  it("throws a clear error naming each missing required variable without printing values", () => {
    const requiredKeys = [
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "NEXT_PUBLIC_API_URL",
      "NEXT_PUBLIC_FLAGS",
    ] as const;

    for (const key of requiredKeys) {
      const env = { ...VALID_ENV, [key]: undefined };
      expect(() => parsePublicEnv(env)).toThrowError(key);
      expect(() => parsePublicEnv(env)).not.toThrowError("anon-placeholder-value");
    }
  });

  it("rejects invalid URL or flags JSON without leaking raw values", () => {
    const badUrl = { ...VALID_ENV, NEXT_PUBLIC_API_URL: "not-a-url-secret-token" };
    expect(() => parsePublicEnv(badUrl)).toThrowError(/NEXT_PUBLIC_API_URL \(invalid\)/);
    expect(() => parsePublicEnv(badUrl)).not.toThrowError("not-a-url-secret-token");

    const badFlags = { ...VALID_ENV, NEXT_PUBLIC_FLAGS: "{bad-json-value" };
    expect(() => parsePublicEnv(badFlags)).toThrowError(/NEXT_PUBLIC_FLAGS \(invalid\)/);
    expect(() => parsePublicEnv(badFlags)).not.toThrowError("bad-json-value");
  });

  it("rejects forbidden NEXT_PUBLIC_ variable names containing SERVICE_ROLE, SECRET, or GEMINI", () => {
    for (const badKey of [
      "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY",
      "NEXT_PUBLIC_JWT_SECRET",
      "NEXT_PUBLIC_GEMINI_API_KEY",
    ]) {
      expect(() => parsePublicEnv({ ...VALID_ENV, [badKey]: "never-expose-this" })).toThrowError(
        badKey,
      );
      expect(() =>
        parsePublicEnv({ ...VALID_ENV, [badKey]: "never-expose-this" }),
      ).not.toThrowError("never-expose-this");
    }
  });
});
