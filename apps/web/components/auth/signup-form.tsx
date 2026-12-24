"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { z } from "zod";

import {
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  Input,
} from "@/components/ui";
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
  const [formError, setFormError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [verificationSent, setVerificationSent] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = SignupSchema.safeParse({ fullName, email, password, ageConfirmed, consent });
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
        setFormError(error.message);
        return;
      }

      if (data.session && data.user) {
        const { error: consentError } = await recordConsent(
          supabase,
          data.user.id,
          CURRENT_POLICY_VERSION,
        );
        if (consentError) {
          setFormError("Account created, but consent could not be saved. Log in to accept.");
          return;
        }
        router.replace("/app");
        router.refresh();
        return;
      }

      setVerificationSent(true);
    } catch {
      setFormError("Unable to create your account right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (verificationSent) {
    return (
      <Card className="rounded-xl border-ice shadow-md">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-powder text-ink">
            <CheckCircle2 className="size-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h1 className="type-h2 text-ink">Check your email</h1>
          <CardDescription>
            We sent a verification link to your inbox. Once confirmed, your consent (
            {CURRENT_POLICY_VERSION}) and profile are saved automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="primary">
            <Link href="/login">Go to log in</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/demo">Explore demo meanwhile</Link>
          </Button>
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
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <Banner variant="danger" title="Sign up failed">
              {formError}
            </Banner>
          )}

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
                onChange={(e) => setAgeConfirmed(e.target.checked)}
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
                onChange={(e) => setConsent(e.target.checked)}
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
            className="mt-1 w-full"
          >
            Create account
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
