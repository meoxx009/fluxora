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
import { mapAuthError } from "@/lib/auth-errors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const ResetSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters for your new password."),
    confirm: z.string(),
  })
  .refine((data) => data.password === data.confirm, {
    path: ["confirm"],
    message: "Passwords do not match.",
  });

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{ password?: string; confirm?: string }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const parsed = ResetSchema.safeParse({ password, confirm });
    if (!parsed.success) {
      const next: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "password" || key === "confirm") next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (error) {
        setSubmitError(mapAuthError(error, "update_password").message);
        return;
      }
      setDone(true);
      window.setTimeout(() => {
        router.replace("/app");
        router.refresh();
      }, 900);
    } catch {
      setSubmitError(mapAuthError({ message: "Failed to fetch" }, "update_password").message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <Card className="rounded-xl border-ice shadow-md">
        <CardHeader className="items-start gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-full bg-powder text-obsidian">
            <CheckCircle2 className="size-5" strokeWidth={1.6} aria-hidden="true" />
          </span>
          <h1 className="type-h2 text-obsidian">Password updated</h1>
          <CardDescription>Redirecting you to your FLUXORA workspace…</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="primary">
            <Link href="/app">Go to workspace</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl border-ice shadow-md">
      <CardHeader className="gap-1.5">
        <p className="type-label text-ink-muted">Security</p>
        <h1 className="type-h2 text-obsidian">Set a new password</h1>
        <CardDescription>Choose a strong password for your FLUXORA account.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {submitError && <Banner variant="danger">{submitError}</Banner>}

          <div className="relative">
            <Input
              label="New password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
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

          <Input
            label="Confirm new password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={fieldErrors.confirm}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            loadingLabel="Updating password…"
            className="w-full"
          >
            Update password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
