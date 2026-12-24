"use client";

import * as React from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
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
import { useAuthCooldown } from "@/hooks/use-auth-cooldown";
import { mapAuthError, normalizeEmail } from "@/lib/auth-errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const ForgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export function ForgotPasswordForm() {
  const inFlightRef = React.useRef(false);
  const cooldown = useAuthCooldown("fluxora:auth_cd:reset");

  const [email, setEmail] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current || loading || cooldown.isCoolingDown) return;

    setFieldError(null);
    setSubmitError(null);

    const normalizedEmail = normalizeEmail(email);
    const parsed = ForgotSchema.safeParse({ email: normalizedEmail });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo,
      });
      if (error) {
        const mapped = mapAuthError(error, "reset");
        if (mapped.retryAfterSeconds) {
          cooldown.startCooldown(mapped.retryAfterSeconds);
        }
        setSubmitError(mapped.message);
        return;
      }
      setSent(true);
    } catch {
      setSubmitError(mapAuthError({ message: "Failed to fetch" }, "reset").message);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <Card className="rounded-xl border-ice shadow-md">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-powder text-obsidian">
            <MailCheck className="size-5" strokeWidth={1.6} aria-hidden="true" />
          </span>
          <h1 className="type-h2 text-obsidian">Check your inbox</h1>
          <CardDescription>
            If an account exists for that email, we sent a password recovery link. Open it to set a
            new password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="primary">
            <Link href="/login">Back to log in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border-ice shadow-md">
      <CardHeader className="gap-1.5">
        <p className="type-label text-ink-muted">Account recovery</p>
        <h1 className="type-h2 text-obsidian">Forgot your password?</h1>
        <CardDescription>
          Enter your email and we will send a secure password reset link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {submitError && (
            <Banner variant="danger">
              <div className="flex flex-col gap-1">
                <p>{submitError}</p>
                {cooldown.isCoolingDown && (
                  <p className="type-numeric text-xs">
                    Retry available in {cooldown.remainingSeconds}s.
                  </p>
                )}
              </div>
            </Banner>
          )}

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldError ?? undefined}
            placeholder="you@brand.in"
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            loadingLabel="Sending link…"
            disabled={cooldown.isCoolingDown}
            className="w-full"
          >
            {cooldown.isCoolingDown
              ? `Try again in ${cooldown.remainingSeconds}s`
              : "Send reset link"}
          </Button>

          <p className="type-small text-center text-ink-muted">
            Remembered it?{" "}
            <Link href="/login" className="font-medium text-obsidian underline underline-offset-4">
              Log in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
