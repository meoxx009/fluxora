import { describe, expect, it } from "vitest";

import { classifySupabaseKey, evaluateEnvFiles } from "../../../scripts/env-check-core.mjs";

const COMPLETE_WEB = [
  "NEXT_PUBLIC_SUPABASE_URL=https://abcd1234.supabase.co",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY=super-secret-anon-fixture-123",
  "NEXT_PUBLIC_API_URL=http://localhost:8000",
  'NEXT_PUBLIC_FLAGS={"radarLive":true,"aiExplain":true,"pdfExport":true,"phase2Teasers":true}',
].join("\n");

const COMPLETE_API = [
  "ENV=development",
  "ALLOWED_ORIGINS=http://localhost:3000",
  "SUPABASE_URL=https://abcd1234.supabase.co",
  "SUPABASE_JWT_SECRET=super-secret-jwt-fixture-456",
  "SUPABASE_JWKS_URL=",
  "SUPABASE_SERVICE_ROLE_KEY=super-secret-service-role-fixture-789",
  "GEMINI_API_KEY=super-secret-gemini-fixture-000",
  "GEMINI_MODEL=gemini-fixture-model",
].join("\n");

describe("evaluateEnvFiles", () => {
  it("passes with complete valid web and api fixtures and never prints any values", () => {
    const result = evaluateEnvFiles({ webContent: COMPLETE_WEB, apiContent: COMPLETE_API });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.report).toContain("NEXT_PUBLIC_SUPABASE_URL format: OK");
    expect(result.report).toContain("SUPABASE_URL format: OK");
    expect(result.report).toContain("SUPABASE URL match (web vs api): MATCH");
    expect(result.report).toContain("SUPABASE_JWKS_URL: EMPTY (OPTIONAL)");

    for (const secret of [
      "abcd1234",
      "super-secret-anon-fixture-123",
      "super-secret-jwt-fixture-456",
      "super-secret-service-role-fixture-789",
      "super-secret-gemini-fixture-000",
      "gemini-fixture-model",
    ]) {
      expect(result.report).not.toContain(secret);
      expect(result.errors.join("\n")).not.toContain(secret);
    }
  });

  it("allows SUPABASE_JWKS_URL to satisfy the JWT requirement when JWT secret is empty", () => {
    const apiWithJwks = COMPLETE_API.replace(
      "SUPABASE_JWT_SECRET=super-secret-jwt-fixture-456",
      "SUPABASE_JWT_SECRET=",
    ).replace(
      "SUPABASE_JWKS_URL=",
      "SUPABASE_JWKS_URL=https://abcd1234.supabase.co/auth/v1/.well-known/jwks.json",
    );

    const result = evaluateEnvFiles({ webContent: COMPLETE_WEB, apiContent: apiWithJwks });
    expect(result.ok).toBe(true);
    expect(result.report).toContain("SUPABASE_JWT_SECRET: EMPTY (OPTIONAL)");
    expect(result.report).toContain("SUPABASE_JWKS_URL: SET");
  });

  it("fails cleanly listing missing required names when secrets are empty or files missing", () => {
    const missingFiles = evaluateEnvFiles({ webContent: null, apiContent: null });
    expect(missingFiles.ok).toBe(false);
    expect(missingFiles.errors.join("\n")).toContain("Copy-Item apps\\web\\.env.example");
    expect(missingFiles.errors.join("\n")).toContain("Copy-Item apps\\api\\.env.example");

    const emptyJwtApi = COMPLETE_API.replace(
      "SUPABASE_JWT_SECRET=super-secret-jwt-fixture-456",
      "SUPABASE_JWT_SECRET=",
    );
    const missingJwt = evaluateEnvFiles({ webContent: COMPLETE_WEB, apiContent: emptyJwtApi });
    expect(missingJwt.ok).toBe(false);
    expect(missingJwt.errors.join("\n")).toContain("SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL");
  });

  it("flags BAD format, MISMATCH URLs, and forbidden web names without leaking values", () => {
    const badWeb = COMPLETE_WEB.replace(
      "https://abcd1234.supabase.co",
      "http://not-supabase-secret-host.local",
    ).concat("\nNEXT_PUBLIC_SERVICE_ROLE_LEAK=top-secret-value\n");

    const result = evaluateEnvFiles({ webContent: badWeb, apiContent: COMPLETE_API });

    expect(result.ok).toBe(false);
    expect(result.report).toContain("NEXT_PUBLIC_SUPABASE_URL format: BAD format");
    expect(result.report).toContain("SUPABASE URL match (web vs api): MISMATCH");
    expect(result.report).toContain("NEXT_PUBLIC_SERVICE_ROLE_LEAK: FORBIDDEN_NAME");
    expect(result.report).not.toContain("not-supabase-secret-host");
    expect(result.report).not.toContain("top-secret-value");
  });

  it("classifies Supabase key types and rejects publishable/anon service role keys without leaking values", () => {
    const fakeLegacySvc = `hdr.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.sig`;
    const fakeLegacyAnon = `hdr.${Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url")}.sig`;

    expect(classifySupabaseKey("sb_secret_fixture_123456")).toBe("secret");
    expect(classifySupabaseKey("sb_publishable_fixture_123456")).toBe("publishable");
    expect(classifySupabaseKey(fakeLegacySvc)).toBe("legacy service_role");
    expect(classifySupabaseKey(fakeLegacyAnon)).toBe("anon");
    expect(classifySupabaseKey("random-opaque-fixture")).toBe("unknown");

    const badApi = COMPLETE_API.replace(
      "SUPABASE_SERVICE_ROLE_KEY=super-secret-service-role-fixture-789",
      "SUPABASE_SERVICE_ROLE_KEY=sb_publishable_fixture_leak_check",
    );
    const res = evaluateEnvFiles({ webContent: COMPLETE_WEB, apiContent: badApi });
    expect(res.ok).toBe(false);
    expect(res.report).toContain("SUPABASE_SERVICE_ROLE_KEY type: publishable");
    expect(res.report).not.toContain("sb_publishable_fixture_leak_check");

    const goodApi = COMPLETE_API.replace(
      "SUPABASE_SERVICE_ROLE_KEY=super-secret-service-role-fixture-789",
      `SUPABASE_SERVICE_ROLE_KEY=${fakeLegacySvc}`,
    );
    const resOk = evaluateEnvFiles({ webContent: COMPLETE_WEB, apiContent: goodApi });
    expect(resOk.ok).toBe(true);
    expect(resOk.report).toContain("SUPABASE_SERVICE_ROLE_KEY type: legacy service_role");
    expect(resOk.report).not.toContain(fakeLegacySvc);
  });
});
