"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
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
import { safeInternalRedirect } from "@/lib/auth-helpers";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = LoginSchema.safeParse({ email, password });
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

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setFormError(error.message);
        return;
      }

      const target = safeInternalRedirect(nextPath, "/app");
      router.replace(target);
      router.refresh();
    } catch {
      setFormError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="rounded-xl border-ice shadow-md">
      <CardHeader className="gap-1.5">
        <p className="type-label text-ink-muted">Welcome back</p>
        <h1 className="type-h2 text-ink">Log in to FLUXORA</h1>
        <CardDescription>Access your saved D2C ideas and workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {formError && (
            <Banner variant="danger" title="Sign in failed">
              {formError}
            </Banner>
          )}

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

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            loadingLabel="Logging in…"
            className="mt-2 w-full"
          >
            Log in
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
