export type AuthErrorCategory =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "user_already_exists"
  | "weak_password"
  | "email_address_invalid"
  | "over_request_rate_limit"
  | "over_email_send_rate_limit"
  | "over_sms_send_rate_limit"
  | "provider_disabled"
  | "access_denied"
  | "otp_expired"
  | "session_missing"
  | "network_error"
  | "unexpected_auth_error";

export interface MappedAuthError {
  category: AuthErrorCategory;
  title: string;
  message: string;
  canResendVerification?: boolean;
  suggestLogin?: boolean;
  suggestForgotPassword?: boolean;
  isRateLimit?: boolean;
  isEmailRateLimit?: boolean;
  retryAfterSeconds?: number;
}

interface SupabaseLikeError {
  message?: string;
  code?: string;
  status?: number;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Safely parse a Retry-After header value (delta-seconds or HTTP-date).
 * Returns null when absent/invalid so UI never fabricates a reset time.
 */
export function parseRetryAfterSeconds(rawHeader: string | null | undefined): number | null {
  if (!rawHeader) return null;
  const trimmed = rawHeader.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const secs = Number.parseInt(trimmed, 10);
    return Number.isFinite(secs) && secs > 0 ? Math.min(secs, 3600) : null;
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = Math.ceil((dateMs - Date.now()) / 1000);
    return delta > 0 ? Math.min(delta, 3600) : null;
  }
  return null;
}

/**
 * Centralized Supabase Auth error mapper.
 * Separates email-send limits from general IP/request limits and never exposes raw server objects.
 */
export function mapAuthError(
  error: SupabaseLikeError | null | undefined,
  operation: "signup" | "login" | "oauth" | "resend" | "reset" | "update_password" | "callback",
  retryAfterSeconds?: number | null,
): MappedAuthError {
  const code = (error?.code ?? "").toLowerCase();
  const msg = (error?.message ?? "").toLowerCase();
  const status = error?.status;
  const safeRetry =
    typeof retryAfterSeconds === "number" && retryAfterSeconds > 0 ? retryAfterSeconds : undefined;

  if (
    code === "over_email_send_rate_limit" ||
    msg.includes("email rate limit") ||
    msg.includes("over email send")
  ) {
    return {
      category: "over_email_send_rate_limit",
      title: "Confirmation email limit reached",
      message: "Confirmation email limit reached. Please try again later or contact support.",
      isRateLimit: true,
      isEmailRateLimit: true,
      retryAfterSeconds: safeRetry,
    };
  }

  if (code === "over_sms_send_rate_limit" || msg.includes("sms rate limit")) {
    return {
      category: "over_sms_send_rate_limit",
      title: "Too many attempts",
      message: "Too many attempts. Please try again after the indicated cooldown.",
      isRateLimit: true,
      retryAfterSeconds: safeRetry,
    };
  }

  if (code === "over_request_rate_limit" || status === 429 || msg.includes("rate limit")) {
    return {
      category: "over_request_rate_limit",
      title: "Too many attempts",
      message: safeRetry
        ? "Too many attempts. Please try again after the indicated cooldown."
        : "Too many attempts. Please wait before trying again.",
      isRateLimit: true,
      retryAfterSeconds: safeRetry,
    };
  }

  if (
    code === "provider_disabled" ||
    msg.includes("provider is not enabled") ||
    msg.includes("unsupported provider")
  ) {
    return {
      category: "provider_disabled",
      title: "Google sign-in not enabled",
      message:
        "Google sign-in is not enabled on this Supabase project yet. Enable the Google provider in Supabase Dashboard or continue with email.",
    };
  }

  if (code === "access_denied" || msg.includes("access_denied") || msg.includes("user cancelled")) {
    return {
      category: "access_denied",
      title: "Sign-in cancelled",
      message: "Google sign-in was cancelled before finishing. You can try again anytime.",
    };
  }

  if (
    code === "email_not_confirmed" ||
    msg.includes("email not confirmed") ||
    msg.includes("email needs verification")
  ) {
    return {
      category: "email_not_confirmed",
      title: "Email not verified yet",
      message: "Please verify your email before continuing.",
      canResendVerification: true,
    };
  }

  if (
    code === "invalid_credentials" ||
    code === "invalid_grant" ||
    msg.includes("invalid login credentials")
  ) {
    return {
      category: "invalid_credentials",
      title: "Sign in failed",
      message: "Email or password is incorrect.",
      suggestForgotPassword: true,
    };
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    msg.includes("already registered") ||
    msg.includes("already exists")
  ) {
    return {
      category: "user_already_exists",
      title: "Account already exists",
      message:
        "An account with this email already exists. Try logging in or use Forgot password to recover access.",
      suggestLogin: true,
      suggestForgotPassword: true,
    };
  }

  if (code === "weak_password" || msg.includes("password should be at least")) {
    return {
      category: "weak_password",
      title: "Password too weak",
      message: "Choose a stronger password with at least 8 characters.",
    };
  }

  if (
    code === "email_address_invalid" ||
    code === "validation_failed" ||
    (msg.includes("email") && msg.includes("invalid"))
  ) {
    return {
      category: "email_address_invalid",
      title: "Invalid email address",
      message:
        "Please enter a real, valid email address (reserved test domains like example.com are rejected by Supabase Auth).",
    };
  }

  if (code === "otp_expired" || msg.includes("expired") || msg.includes("invalid token")) {
    return {
      category: "otp_expired",
      title: "Link expired",
      message:
        "This verification or recovery link has expired or was already used. Request a new link below.",
      canResendVerification: operation === "callback" || operation === "resend",
    };
  }

  if (code === "session_missing" || msg.includes("auth session missing")) {
    return {
      category: "session_missing",
      title: "Session missing",
      message: "Your session could not be established. Please request a fresh link or log in.",
    };
  }

  if (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("load failed") ||
    status === 0
  ) {
    return {
      category: "network_error",
      title: "Connection issue",
      message: "Unable to connect. Check your internet connection and try again.",
    };
  }

  return {
    category: "unexpected_auth_error",
    title: operation === "signup" ? "Sign up failed" : "Authentication failed",
    message:
      error?.message?.trim() || "Something went wrong during authentication. Please try again.",
  };
}

/**
 * Safe dev-only diagnostic logger for auth errors.
 * NEVER logs passwords, access/refresh tokens, keys, or raw Authorization headers.
 */
export function logAuthEvent(
  operation: string,
  meta: {
    category?: AuthErrorCategory;
    status?: number;
    hasSession?: boolean;
    hasUser?: boolean;
    callbackCompleted?: boolean;
  },
): void {
  if (process.env.NODE_ENV === "production" || !meta.category) return;
  console.warn("[auth]", { operation, ...meta });
}
