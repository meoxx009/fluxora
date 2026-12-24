import { describe, expect, it } from "vitest";

import { mapAuthError, normalizeEmail } from "./auth-errors";
import { safeInternalRedirect } from "./auth-helpers";

describe("auth-errors & auth-helpers", () => {
  it("normalizes email by trimming and lowercasing", () => {
    expect(normalizeEmail("  Founder@Brand.IN ")).toBe("founder@brand.in");
  });

  it("maps email_not_confirmed with resend guidance", () => {
    const mapped = mapAuthError(
      { code: "email_not_confirmed", message: "Email not confirmed", status: 400 },
      "login",
    );
    expect(mapped.category).toBe("email_not_confirmed");
    expect(mapped.canResendVerification).toBe(true);
  });

  it("maps invalid_credentials cleanly with forgot-password hint", () => {
    const mapped = mapAuthError(
      { code: "invalid_credentials", message: "Invalid login credentials", status: 400 },
      "login",
    );
    expect(mapped.category).toBe("invalid_credentials");
    expect(mapped.suggestForgotPassword).toBe(true);
    expect(mapped.message).toMatch(/incorrect/i);
  });

  it("maps user_already_exists, weak_password, email_address_invalid, and rate limits", () => {
    expect(mapAuthError({ code: "user_already_exists" }, "signup").category).toBe(
      "user_already_exists",
    );
    expect(mapAuthError({ code: "weak_password" }, "signup").category).toBe("weak_password");
    expect(mapAuthError({ code: "email_address_invalid" }, "signup").category).toBe(
      "email_address_invalid",
    );
    expect(mapAuthError({ status: 429, message: "rate limit" }, "resend").category).toBe(
      "over_request_rate_limit",
    );
  });

  it("maps otp_expired, session_missing, and network failures", () => {
    expect(mapAuthError({ code: "otp_expired" }, "callback").category).toBe("otp_expired");
    expect(mapAuthError({ message: "Auth session missing!" }, "update_password").category).toBe(
      "session_missing",
    );
    expect(mapAuthError({ message: "Failed to fetch" }, "login").category).toBe("network_error");
  });

  it("prevents open redirects in safeInternalRedirect", () => {
    expect(safeInternalRedirect("/app", "/app")).toBe("/app");
    expect(safeInternalRedirect("/app/ideas/123?tab=1", "/app")).toBe("/app/ideas/123?tab=1");
    expect(safeInternalRedirect("https://evil.example/phish", "/app")).toBe("/app");
    expect(safeInternalRedirect("//evil.example", "/app")).toBe("/app");
    expect(safeInternalRedirect("/\\evil.example", "/app")).toBe("/app");
    expect(safeInternalRedirect(null, "/app")).toBe("/app");
  });
});
