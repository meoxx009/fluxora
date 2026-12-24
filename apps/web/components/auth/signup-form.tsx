"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Mail } from "lucide-react";
import { z } from "zod";

import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import {
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  Input,
} from "@/components/ui";
import { useAuthCooldown } from "@/hooks/use-auth-cooldown";
import {
  logAuthEvent,
  mapAuthError,
  normalizeEmail,
  type MappedAuthError,
} from "@/lib/auth-errors";
import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";
import { recordConsent } from "@/lib/consent";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const SignupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name (at least 2 characters)."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters for your password."),
  ageConfirmed: z.literal(true, {
    message: "You must confirm that you are 18 years of age or older to create an account.",
  }),
  consent: z.literal(true, {
    message: "Please accept the Privacy Policy and Terms to continue.",
  }),
});

export function SignupForm() {
  const router = useRouter();
  const inFlightRef = React.useRef(false);
  const resendInFlightRef = React.useRef(false);
  const signupCooldown = useAuthCooldown("fluxora:auth_cd:signup");
  const resendCooldown = useAuthCooldown("fluxora:auth_cd:resend");

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [ageConfirmed, setAgeConfirmed] = React.useState(false);
  const [consent, setConsent] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    fullName?: string;
    email?: string;
    password?: string;
    ageConfirmed?: string;
    consent?: string;
  }>({});
  const [mappedError, setMappedError] = React.useState<MappedAuthError | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [verificationSent, setVerificationSent] = React.useState(false);
  const [pendingEmail, setPendingEmail] = React.useState("");
  const [resending, setResending] = React.useState(false);
  const [resendMessage, setResendMessage] = React.useState<string | null>(null);
  const [resendError, setResendError] = React.useState<string | null>(null);

  // Enforce mandatory 18+ and Privacy/Terms checkboxes BEFORE starting Google signup.
  function validateConsentsForGoogle(): boolean {
    setMappedError(null);
    const nextErrors: typeof fieldErrors = {};
    if (!ageConfirmed) {
      nextErrors.ageConfirmed =
        "You must confirm that you are 18 years of age or older to create an account.";
    }
    if (!consent) {
      nextErrors.consent = "Please accept the Privacy Policy and Terms to continue.";
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || loading || signupCooldown.isCoolingDown) return;

    setMappedError(null);
    setFieldErrors({});
    setResendMessage(null);
    setResendError(null);

    const normalizedEmail = normalizeEmail(email);
    const parsed = SignupSchema.safeParse({
      fullName,
      email: normalizedEmail,
      password,
      ageConfirmed,
      consent,
    });
    if (!parsed.success) {
      const nextErrors: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (
          key === "fullName" ||
          key === "email" ||
          key === "password" ||
          key === "ageConfirmed" ||
          key === "consent"
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=/app`;
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: callbackUrl,
          data: {
            full_name: parsed.data.fullName,
            age_confirmed_18_plus: true,
            consent_policy_version: CURRENT_POLICY_VERSION,
          },
        },
      });

      if (error) {
        const mapped = mapAuthError(error, "signup");
        logAuthEvent("signup", { category: mapped.category, status: error.status });
        if (mapped.retryAfterSeconds) {
          signupCooldown.startCooldown(mapped.retryAfterSeconds);
        }
        setMappedError(mapped);
        return;
      }

      // Supabase returns empty identities[] for already-registered emails when enumeration protection is ON.
      const isDuplicateMasked =
        data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
      if (isDuplicateMasked) {
        logAuthEvent("signup", {
          category: "user_already_exists",
          hasUser: true,
          hasSession: false,
        });
        setMappedError(mapAuthError({ code: "user_already_exists" }, "signup"));
        return;
      }

      // MODE A: Confirm Email OFF -> immediate real authenticated session + auto redirect!
      if (data.session && data.user) {
        logAuthEvent("signup", { hasUser: true, hasSession: true });
        await recordConsent(supabase, data.user.id, CURRENT_POLICY_VERSION);
        router.replace("/app");
        router.refresh();
        return;
      }

      // MODE B: Confirm Email ON -> honest verification-pending screen with Resend option.
      logAuthEvent("signup", { hasUser: Boolean(data.user), hasSession: false });
      setPendingEmail(parsed.data.email);
      setVerificationSent(true);
    } catch {
      const mapped = mapAuthError({ message: "Failed to fetch" }, "signup");
      logAuthEvent("signup", { category: mapped.category });
      setMappedError(mapped);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!pendingEmail || resendInFlightRef.current || resending || resendCooldown.isCoolingDown) {
      return;
    }
    resendInFlightRef.current = true;
    setResending(true);
    setResendMessage(null);
    setResendError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=/app`;
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: callbackUrl },
      });
      if (error) {
        const mapped = mapAuthError(error, "resend");
        logAuthEvent("resend_confirmation", { category: mapped.category, status: error.status });
        if (mapped.retryAfterSeconds) {
          resendCooldown.startCooldown(mapped.retryAfterSeconds);
        }
        setResendError(mapped.message);
        return;
      }
      setResendMessage("Confirmation email sent again. Check your inbox and spam folder.");
    } catch {
      setResendError("Unable to connect. Check your internet connection and try again.");
    } finally {
      resendInFlightRef.current = false;
      setResending(false);
    }
  }

  if (verificationSent) {
    return (
      <Card className="rounded-xl border-ice shadow-md">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-powder text-obsidian">
            <CheckCircle2 className="size-5" strokeWidth={1.6} aria-hidden="true" />
          </span>
          <h1 className="type-h2 text-obsidian">Verify your email to continue</h1>
          <CardDescription>
            Your account was created for <strong className="text-obsidian">{pendingEmail}</strong>,
            and email confirmation is currently required before logging in. Open the link we sent to
            activate your session automatically (policy {CURRENT_POLICY_VERSION} will be saved on
            confirmation).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {resendMessage && <Banner variant="info">{resendMessage}</Banner>}
          {resendError && <Banner variant="danger">{resendError}</Banner>}

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="primary"
              loading={resending}
              loadingLabel="Sending…"
              disabled={resendCooldown.isCoolingDown}
              onClick={handleResendConfirmation}
            >
              <Mail className="size-4" strokeWidth={1.6} aria-hidden="true" />
              {resendCooldown.isCoolingDown
                ? `Resend in ${resendCooldown.remainingSeconds}s`
                : "Resend confirmation email"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setVerificationSent(false);
                setResendMessage(null);
                setResendError(null);
              }}
            >
              Change email
            </Button>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-ice pt-3 text-sm">
            <Link href="/login" className="font-medium text-obsidian underline underline-offset-4">
              Go to log in
            </Link>
            <Link
              href="/demo"
              className="text-ink-muted underline underline-offset-4 hover:text-ink"
            >
              Explore demo meanwhile
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border-ice shadow-md">
      <CardHeader className="gap-1.5">
        <p className="type-label text-ink-muted">Create your workspace</p>
        <h1 className="type-h2 text-ink">Sign up for FLUXORA</h1>
        <CardDescription>
          Designed with privacy principles: consent, minimal data, and delete option.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {mappedError && (
          <Banner variant="danger" title={mappedError.title}>
            <div className="flex flex-col gap-2">
              <p>{mappedError.message}</p>
              {signupCooldown.isCoolingDown && (
                <p className="type-numeric text-xs">
                  Retry available in {signupCooldown.remainingSeconds}s.
                </p>
              )}
              {(mappedError.suggestLogin || mappedError.suggestForgotPassword) && (
                <div className="flex flex-wrap gap-3 text-xs font-medium">
                  {mappedError.suggestLogin && (
                    <Link href="/login" className="underline underline-offset-4">
                      Go to log in
                    </Link>
                  )}
                  {mappedError.suggestForgotPassword && (
                    <Link href="/forgot-password" className="underline underline-offset-4">
                      Forgot password?
                    </Link>
                  )}
                </div>
              )}
            </div>
          </Banner>
        )}

        {/* Google OAuth option (enforces 18+ and privacy consent checkboxes first) */}
        <GoogleAuthButton
          mode="signup"
          nextPath="/app"
          disabled={loading}
          beforeStart={validateConsentsForGoogle}
          onError={(err) => setMappedError(err)}
        />

        <div className="relative flex items-center gap-3 py-1" aria-hidden="true">
          <span className="h-px flex-1 bg-ice" />
          <span className="type-label text-[10px] text-ink-muted">OR</span>
          <span className="h-px flex-1 bg-ice" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <Input
            label="Full name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={fieldErrors.fullName}
            placeholder="Your name"
            required
          />

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            placeholder="you@brand.in"
            required
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              helperText="Minimum 8 characters."
              placeholder="Create a strong password"
              className="pr-12"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-[30px] right-1 inline-flex size-10 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="size-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Eye className="size-4" strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex flex-col gap-1.5 rounded-lg border border-ice bg-surface-subtle p-3">
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                id="signup-age-confirm"
                type="checkbox"
                checked={ageConfirmed}
                onChange={(e) => {
                  setAgeConfirmed(e.target.checked);
                  if (e.target.checked) {
                    setFieldErrors((prev) => ({ ...prev, ageConfirmed: undefined }));
                  }
                }}
                required
                aria-required="true"
                aria-invalid={fieldErrors.ageConfirmed ? true : undefined}
                aria-describedby={fieldErrors.ageConfirmed ? "signup-age-error" : undefined}
                className="mt-1 size-4 shrink-0 accent-obsidian"
              />
              <span className="type-small text-ink">
                I confirm that I am 18 years of age or older.
              </span>
            </label>
            {fieldErrors.ageConfirmed && (
              <p
                id="signup-age-error"
                role="alert"
                aria-live="polite"
                className="text-xs font-medium text-danger"
              >
                {fieldErrors.ageConfirmed}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 rounded-lg border border-ice bg-surface-subtle p-3">
            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (e.target.checked) {
                    setFieldErrors((prev) => ({ ...prev, consent: undefined }));
                  }
                }}
                required
                aria-required="true"
                aria-invalid={fieldErrors.consent ? true : undefined}
                className="mt-1 size-4 shrink-0 accent-obsidian"
              />
              <span className="type-small text-ink">
                I accept the Privacy Policy and Terms ({CURRENT_POLICY_VERSION}). I understand
                estimates are not guarantees and legal info is guidance, not advice.
              </span>
            </label>
            {fieldErrors.consent && (
              <p role="alert" aria-live="polite" className="text-xs font-medium text-danger">
                {fieldErrors.consent}
              </p>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            loadingLabel="Creating account…"
            disabled={signupCooldown.isCoolingDown}
            className="mt-1 w-full"
          >
            {signupCooldown.isCoolingDown
              ? `Try again in ${signupCooldown.remainingSeconds}s`
              : "Create account"}
          </Button>

          <p className="type-small text-center text-ink-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-ink underline underline-offset-4">
              Log in
            </Link>
          </p>

          <p className="border-t border-ice pt-3 text-center text-sm text-ink-muted">
            Want to explore first?{" "}
            <Link href="/demo" className="font-medium text-obsidian underline underline-offset-4">
              Try the demo.
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
