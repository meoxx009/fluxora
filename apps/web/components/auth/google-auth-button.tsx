"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { logAuthEvent, mapAuthError, type MappedAuthError } from "@/lib/auth-errors";
import { safeInternalRedirect } from "@/lib/auth-helpers";
import { getPublicEnv } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export interface GoogleAuthButtonProps {
  mode: "signup" | "login";
  nextPath?: string;
  disabled?: boolean;
  onError: (mapped: MappedAuthError) => void;
  className?: string;
}

export function GoogleAuthButton({
  mode,
  nextPath,
  disabled = false,
  onError,
  className,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const inFlightRef = React.useRef(false);

  const label = mode === "signup" ? "Sign up with Google" : "Continue with Google";

  async function handleGoogleAuth() {
    if (inFlightRef.current || disabled || loading) return;

    inFlightRef.current = true;
    setLoading(true);
    try {
      const env = getPublicEnv();
      // Check CORS-safe Supabase Auth /settings before navigating so users never hit raw JSON 400.
      const settingsRes = await fetch(
        `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/settings`,
        { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY }, cache: "no-store" },
      ).catch(() => null);
      if (settingsRes && settingsRes.ok) {
        const settingsJson = (await settingsRes.json().catch(() => null)) as {
          external?: { google?: boolean };
        } | null;
        if (settingsJson?.external?.google === false) {
          const mapped = mapAuthError({ code: "provider_disabled" }, "oauth");
          logAuthEvent("oauth_google", { category: mapped.category });
          onError(mapped);
          inFlightRef.current = false;
          setLoading(false);
          return;
        }
      }

      const supabase = createSupabaseBrowserClient();
      const target = safeInternalRedirect(nextPath, "/app");
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        const mapped = mapAuthError(
          error ?? { code: "provider_disabled", message: "Google OAuth URL was not returned." },
          "oauth",
        );
        logAuthEvent("oauth_google", { category: mapped.category, status: error?.status });
        onError(mapped);
        inFlightRef.current = false;
        setLoading(false);
        return;
      }

      window.location.assign(data.url);
    } catch {
      const mapped = mapAuthError({ message: "Failed to fetch" }, "oauth");
      logAuthEvent("oauth_google", { category: mapped.category });
      onError(mapped);
      inFlightRef.current = false;
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      data-google-auth-button={mode}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={handleGoogleAuth}
      className={cn(
        "inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-ice bg-canvas px-5 text-sm font-semibold text-obsidian shadow-sm transition-[background-color,border-color,transform] duration-150 ease-out hover:border-obsidian/35 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obsidian active:scale-[0.985] disabled:pointer-events-none disabled:opacity-55 motion-reduce:transition-none",
        className,
      )}
    >
      {loading ? (
        <Loader2
          className="size-4 animate-spin text-obsidian motion-reduce:animate-none"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      ) : (
        <GoogleMark />
      )}
      <span>{loading ? "Redirecting to Google…" : label}</span>
    </button>
  );
}
