"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Mail } from "lucide-react";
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
import { safeInternalRedirect } from "@/lib/auth-helpers";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export function LoginForm({
  nextPath,
  initialErrorCode,
}: {
  nextPath?: string;
  initialErrorCode?: string;
}) {
  const router = useRouter();
  const inFlightRef = React.useRef(false);
  const resendInFlightRef = React.useRef(false);
  const loginCooldown = useAuthCooldown("fluxora:auth_cd:login");
  const resendCooldown = useAuthCooldown("fluxora:auth_cd:resend");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{ email?: string; password?: string }>({});
  const [mappedError, setMappedError] = React.useState<MappedAuthError | null>(() =>
    initialErrorCode ? mapAuthError({ code: initialErrorCode }, "callback") : null,
  );
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [resendMessage, setResendMessage] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || loading || loginCooldown.isCoolingDown) return;

    setMappedError(null);
    setResendMessage(null);
    setFieldErrors({});

    const normalizedEmail = normalizeEmail(email);
    const parsed = LoginSchema.safeParse({ email: normalizedEmail, password });
    if (!parsed.success) {
      const nextErrors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "password") {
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
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        const mapped = mapAuthError(error, "login");
        logAuthEvent("login", { category: mapped.category, status: error.status });
        if (mapped.retryAfterSeconds) {
          loginCooldown.startCooldown(mapped.retryAfterSeconds);
        }
        setMappedError(mapped);
        return;
      }

      if (!data.session) {
        const mapped = mapAuthError({ code: "session_missing" }, "login");
        logAuthEvent("login", { category: mapped.category, hasSession: false });
        setMappedError(mapped);
        return;
      }

      logAuthEvent("login", { hasUser: Boolean(data.user), hasSession: true });
      const target = safeInternalRedirect(nextPath, "/app");
      router.replace(target);
      router.refresh();
    } catch {
      const mapped = mapAuthError({ message: "Failed to fetch" }, "login");
      logAuthEvent("login", { category: mapped.category });
      setMappedError(mapped);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (resendInFlightRef.current || resending || resendCooldown.isCoolingDown) return;
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setFieldErrors({ email: "Enter your email address above first." });
      return;
    }
    resendInFlightRef.current = true;
    setResending(true);
    setResendMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/app` },
      });
      if (error) {
        const mapped = mapAuthError(error, "resend");
        if (mapped.retryAfterSeconds) {
          resendCooldown.startCooldown(mapped.retryAfterSeconds);
        }
        setMappedError(mapped);
        return;
      }
      setResendMessage("Confirmation email sent again. Check your inbox and spam folder.");
    } catch {
      setMappedError(mapAuthError({ message: "Failed to fetch" }, "resend"));
    } finally {
      resendInFlightRef.current = false;
      setResending(false);
    }
  }

  return (
    <Card className="rounded-xl border-ice shadow-md">
      <CardHeader className="gap-1.5">
        <p className="type-label text-ink-muted">Welcome back</p>
        <h1 className="type-h2 text-ink">Log in to FLUXORA</h1>
        <CardDescription>Access your saved D2C ideas and workspace.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {mappedError && (
          <Banner variant="danger" title={mappedError.title}>
            <div className="flex flex-col gap-2">
              <p>{mappedError.message}</p>
              {loginCooldown.isCoolingDown && (
                <p className="type-numeric text-xs">
                  Retry available in {loginCooldown.remainingSeconds}s.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                {mappedError.canResendVerification && (
                  <button
                    type="button"
                    disabled={resending || resendCooldown.isCoolingDown}
                    onClick={handleResendVerification}
                    className="inline-flex cursor-pointer items-center gap-1 underline underline-offset-4 disabled:opacity-50"
                  >
                    <Mail className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
                    {resending
                      ? "Sending…"
                      : resendCooldown.isCoolingDown
                        ? `Resend in ${resendCooldown.remainingSeconds}s`
                        : "Resend verification email"}
                  </button>
                )}
                {mappedError.suggestForgotPassword && (
                  <Link href="/forgot-password" className="underline underline-offset-4">
                    Forgot password?
                  </Link>
                )}
              </div>
            </div>
          </Banner>
        )}

        {resendMessage && <Banner variant="info">{resendMessage}</Banner>}

        {/* Direct frictionless Google OAuth above email/password login */}
        <div className="flex flex-col gap-2">
          <GoogleAuthButton
            mode="login"
            nextPath={nextPath}
            disabled={loading}
            onError={(err) => setMappedError(err)}
          />
          <p className="text-center text-xs text-ink-muted">
            Existing Google accounts sign in directly using Supabase PKCE.
          </p>
        </div>

        <div className="relative flex items-center gap-3 py-1" aria-hidden="true">
          <span className="h-px flex-1 bg-ice" />
          <span className="type-label text-[10px] text-ink-muted">OR</span>
          <span className="h-px flex-1 bg-ice" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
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
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              placeholder="Enter your password"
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

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-ink-muted underline underline-offset-4 hover:text-obsidian"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            loadingLabel="Logging in…"
            disabled={loginCooldown.isCoolingDown}
            className="mt-1 w-full"
          >
            {loginCooldown.isCoolingDown
              ? `Try again in ${loginCooldown.remainingSeconds}s`
              : "Log in"}
          </Button>

          <p className="type-small text-center text-ink-muted">
            New to FLUXORA?{" "}
            <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
              Create an account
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
