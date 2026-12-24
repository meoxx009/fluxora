export type AuthErrorCategory =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "user_already_exists"
  | "weak_password"
  | "email_address_invalid"
  | "over_request_rate_limit"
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
 * Centralized Supabase Auth error mapper.
 * Produces clear, user-safe guidance without leaking sensitive account existence details
 * or mapping every failure to "Invalid login credentials."
 */
export function mapAuthError(
  error: SupabaseLikeError | null | undefined,
  operation: "signup" | "login" | "resend" | "reset" | "update_password" | "callback",
): MappedAuthError {
  const code = (error?.code ?? "").toLowerCase();
  const msg = (error?.message ?? "").toLowerCase();
  const status = error?.status;

  if (
    code === "email_not_confirmed" ||
    msg.includes("email not confirmed") ||
    msg.includes("email needs verification")
  ) {
    return {
      category: "email_not_confirmed",
      title: "Email not verified yet",
      message:
        "Your account was created, but your email still needs verification. Check your inbox (and spam folder) or resend the confirmation link below.",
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
      message:
        "Email or password is incorrect. If you just signed up, verify your email first or reset your password.",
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

  if (
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    status === 429 ||
    msg.includes("rate limit")
  ) {
    return {
      category: "over_request_rate_limit",
      title: "Too many attempts",
      message:
        "Email or sign-in rate limit reached. Please wait a couple of minutes before trying again.",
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
      message: "Could not reach the authentication service. Check your connection and retry.",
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
 * Safe dev-only diagnostic logger for auth operations.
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
