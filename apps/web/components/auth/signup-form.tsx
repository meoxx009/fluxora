"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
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
  const signupCooldown = useAuthCooldown("fluxora:auth_cd:signup");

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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || loading || signupCooldown.isCoolingDown) return;

    setMappedError(null);
    setFieldErrors({});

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
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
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

      // Confirm Email is OFF on hosted Supabase: signup MUST return a real active session.
      // Never fake login or show a "Verify your email" success screen if session is missing.
      if (!data.session || !data.user) {
        logAuthEvent("signup", {
          category: "session_missing",
          hasUser: Boolean(data.user),
          hasSession: false,
        });
        setMappedError({
          category: "session_missing",
          title: "Session not established",
          message:
            "Your account was created, but an automatic session was not returned. Please check Supabase Confirm Email configuration or try logging in.",
          suggestLogin: true,
        });
        return;
      }

      // Record accepted consent immediately with the real authenticated user ID.
      const { error: consentError } = await recordConsent(
        supabase,
        data.user.id,
        CURRENT_POLICY_VERSION,
      );
      if (consentError) {
        logAuthEvent("signup_consent", { category: "unexpected_auth_error", hasUser: true });
      }

      // Refresh SSR state so middleware and Server Components immediately see the new cookie session.
      router.refresh();
      router.replace("/app");
    } catch {
      const mapped = mapAuthError({ message: "Failed to fetch" }, "signup");
      logAuthEvent("signup", { category: mapped.category });
      setMappedError(mapped);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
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

        {/* Direct frictionless Google OAuth — zero checkbox or form field gating */}
        <div className="flex flex-col gap-2">
          <GoogleAuthButton
            mode="signup"
            nextPath="/app"
            disabled={loading}
            onError={(err) => setMappedError(err)}
          />
          <p className="text-center text-xs leading-relaxed text-ink-muted">
            Policy {CURRENT_POLICY_VERSION} Terms of Service &amp; Privacy Policy apply. Google
            sign-in does not verify age or pre-record consent.
          </p>
        </div>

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
