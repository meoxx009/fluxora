"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { LogoutButton } from "@/components/auth/logout-button";
import { Banner, Button, Card, CardContent, CardDescription, CardHeader } from "@/components/ui";
import { CURRENT_POLICY_VERSION } from "@/lib/auth-helpers";
import { recordConsent } from "@/lib/consent";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface ConsentGateProps {
  userId: string;
}

export function ConsentGate({ userId }: ConsentGateProps) {
  const router = useRouter();
  const [accepted, setAccepted] = React.useState(false);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setSubmitError(null);

    if (!accepted) {
      setFieldError("Please accept the Privacy Policy and Terms to continue.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await recordConsent(supabase, userId, CURRENT_POLICY_VERSION);
      if (error) {
        setSubmitError("Could not save your consent right now. Please try again.");
        return;
      }
      router.refresh();
    } catch {
      setSubmitError("Could not save your consent right now. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-linen px-4 py-12 text-ink">
      <main className="w-full max-w-lg">
        <Card className="rounded-xl shadow-md">
          <CardHeader className="items-start gap-3">
            <span className="inline-flex size-11 items-center justify-center rounded-full bg-powder text-ink">
              <ShieldCheck className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="type-label text-ink-muted">Privacy &amp; terms consent</p>
            <h1 className="type-h2 text-ink">Review and accept to continue</h1>
            <CardDescription>
              Before entering your FLUXORA workspace, confirm that you accept policy version{" "}
              {CURRENT_POLICY_VERSION}. Designed with privacy principles: consent, minimal data, and
              delete option.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {submitError && (
                <Banner variant="danger" title="Consent not saved">
                  {submitError}
                </Banner>
              )}

              <div className="flex flex-col gap-1.5 rounded-lg border border-card-border bg-cotton/60 p-3.5">
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    id="consent-gate-checkbox"
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => {
                      setAccepted(e.target.checked);
                      if (e.target.checked) setFieldError(null);
                    }}
                    aria-invalid={fieldError ? true : undefined}
                    className="mt-1 size-4 shrink-0 accent-ink"
                  />
                  <span className="type-small text-ink">
                    I accept the Privacy Policy and Terms ({CURRENT_POLICY_VERSION}). I understand
                    estimates are ranges, not guarantees, and legal info is guidance, not advice.
                  </span>
                </label>
                {fieldError && (
                  <p role="alert" aria-live="polite" className="text-xs font-medium text-danger">
                    {fieldError}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={saving}
                  loadingLabel="Saving…"
                  className="w-full sm:w-auto"
                >
                  Continue
                </Button>
                <LogoutButton />
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
