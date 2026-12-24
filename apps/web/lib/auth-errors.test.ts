import { describe, expect, it } from "vitest";

import { mapAuthError, normalizeEmail, parseRetryAfterSeconds } from "./auth-errors";
import { safeInternalRedirect } from "./auth-helpers";

describe("auth-errors & auth-helpers", () => {
  it("normalizes email by trimming and lowercasing", () => {
    expect(normalizeEmail("  Founder@Brand.IN ")).toBe("founder@brand.in");
  });

  it("separates email-send rate limit from general request rate limit", () => {
    const emailLimit = mapAuthError({ code: "over_email_send_rate_limit", status: 429 }, "signup");
    expect(emailLimit.category).toBe("over_email_send_rate_limit");
    expect(emailLimit.isEmailRateLimit).toBe(true);
    expect(emailLimit.message).toBe(
      "Confirmation email limit reached. Please try again later or contact support.",
    );

    const reqLimit = mapAuthError({ code: "over_request_rate_limit", status: 429 }, "login", 60);
    expect(reqLimit.category).toBe("over_request_rate_limit");
    expect(reqLimit.isRateLimit).toBe(true);
    expect(reqLimit.retryAfterSeconds).toBe(60);
    expect(reqLimit.message).toBe(
      "Too many attempts. Please try again after the indicated cooldown.",
    );

    const smsLimit = mapAuthError({ code: "over_sms_send_rate_limit", status: 429 }, "login");
    expect(smsLimit.category).toBe("over_sms_send_rate_limit");
  });

  it("maps provider_disabled and access_denied cleanly for Google OAuth", () => {
    expect(mapAuthError({ code: "provider_disabled" }, "oauth").category).toBe("provider_disabled");
    expect(
      mapAuthError({ message: "Unsupported provider: provider is not enabled" }, "oauth").category,
    ).toBe("provider_disabled");
    expect(mapAuthError({ code: "access_denied" }, "callback").category).toBe("access_denied");
  });

  it("maps email_not_confirmed with resend guidance", () => {
    const mapped = mapAuthError(
      { code: "email_not_confirmed", message: "Email not confirmed", status: 400 },
      "login",
    );
    expect(mapped.category).toBe("email_not_confirmed");
    expect(mapped.canResendVerification).toBe(true);
    expect(mapped.message).toBe("Please verify your email before continuing.");
  });

  it("maps invalid_credentials cleanly with forgot-password hint", () => {
    const mapped = mapAuthError(
      { code: "invalid_credentials", message: "Invalid login credentials", status: 400 },
      "login",
    );
    expect(mapped.category).toBe("invalid_credentials");
    expect(mapped.suggestForgotPassword).toBe(true);
    expect(mapped.message).toBe("Email or password is incorrect.");
  });

  it("maps user_already_exists, weak_password, email_address_invalid, otp_expired, session_missing, and network_error", () => {
    expect(mapAuthError({ code: "user_already_exists" }, "signup").category).toBe(
      "user_already_exists",
    );
    expect(mapAuthError({ code: "weak_password" }, "signup").category).toBe("weak_password");
    expect(mapAuthError({ code: "email_address_invalid" }, "signup").category).toBe(
      "email_address_invalid",
    );
    expect(mapAuthError({ code: "otp_expired" }, "callback").category).toBe("otp_expired");
    expect(mapAuthError({ message: "Auth session missing!" }, "update_password").category).toBe(
      "session_missing",
    );
    expect(mapAuthError({ message: "Failed to fetch" }, "login").category).toBe("network_error");
  });

  it("parses Retry-After seconds safely without fabricating values", () => {
    expect(parseRetryAfterSeconds("45")).toBe(45);
    expect(parseRetryAfterSeconds("0")).toBeNull();
    expect(parseRetryAfterSeconds("invalid")).toBeNull();
    expect(parseRetryAfterSeconds(null)).toBeNull();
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
