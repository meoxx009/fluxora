"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Accessibility,
  Database,
  LogIn,
  LogOut,
  Palette,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui";
import { clearGuestPreferences } from "@/lib/preferences";
import { clearUserSessionCache } from "@/lib/session-cache";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { usePreferences } from "@/components/preferences/preferences-provider";
import { cn } from "@/lib/utils";

export interface ProfileMenuProps {
  mode: "guest" | "auth";
  displayName?: string | null;
  email?: string | null;
  settingsHref: string;
}

function getInitials(mode: "guest" | "auth", displayName?: string | null, email?: string | null) {
  if (mode === "guest") return "GD";
  const src = (displayName || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function ProfileMenu({ mode, displayName, email, settingsHref }: ProfileMenuProps) {
  const router = useRouter();
  const { resetPreferences } = usePreferences();
  const [open, setOpen] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  const initials = getInitials(mode, displayName, email);
  const headerName = mode === "guest" ? "GUEST DEMO" : displayName || email || "Founder";

  // Outside-click & Escape handling for desktop popover
  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      // Clear local preference & session caches on logout so next user never sees stale data.
      clearGuestPreferences();
      clearUserSessionCache();
      setOpen(false);
      setMobileOpen(false);
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleResetDemo() {
    await resetPreferences();
    setOpen(false);
    setMobileOpen(false);
    router.refresh();
  }

  const menuLinks = (close: () => void) => (
    <div className="flex flex-col gap-0.5 py-1">
      <Link
        href={settingsHref}
        onClick={close}
        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
      >
        <Settings className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
        <span>Profile &amp; Settings</span>
      </Link>
      <Link
        href={`${settingsHref}?tab=appearance`}
        onClick={close}
        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
      >
        <Palette className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
        <span>Appearance</span>
      </Link>
      <Link
        href={`${settingsHref}?tab=accessibility`}
        onClick={close}
        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
      >
        <Accessibility
          className="size-4 shrink-0 text-ink-muted"
          strokeWidth={1.6}
          aria-hidden="true"
        />
        <span>Accessibility</span>
      </Link>
      <Link
        href={`${settingsHref}?tab=data`}
        onClick={close}
        className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
      >
        <Database className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
        <span>Data &amp; Privacy</span>
      </Link>
      {mode === "auth" && (
        <Link
          href={`${settingsHref}?tab=security`}
          onClick={close}
          className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <Shield className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
          <span>Security</span>
        </Link>
      )}
    </div>
  );

  const menuFooter = (close: () => void) =>
    mode === "auth" ? (
      <div className="flex flex-col gap-0.5 border-t border-ice pt-2">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
        >
          <LogOut className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
          <span>{signingOut ? "Signing out…" : "Sign out"}</span>
        </button>
        <Link
          href={`${settingsHref}?tab=data#danger-zone`}
          onClick={close}
          className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/5"
        >
          <Trash2 className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span>Delete account</span>
        </Link>
      </div>
    ) : (
      <div className="flex flex-col gap-0.5 border-t border-ice pt-2">
        <button
          type="button"
          onClick={handleResetDemo}
          className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <RotateCcw
            className="size-4 shrink-0 text-ink-muted"
            strokeWidth={1.6}
            aria-hidden="true"
          />
          <span>Reset demo data</span>
        </button>
        <Link
          href="/"
          onClick={close}
          className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
        >
          <LogOut className="size-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
          <span>Exit demo</span>
        </Link>
        <div className="mt-1 grid grid-cols-2 gap-2 px-1 pb-1">
          <Link
            href="/login"
            onClick={close}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-ice px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            <LogIn className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
            Log in
          </Link>
          <Link
            href="/signup"
            onClick={close}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-obsidian px-3 text-xs font-medium text-canvas transition-colors hover:bg-ink"
          >
            <UserPlus className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
            Sign up
          </Link>
        </div>
      </div>
    );

  return (
    <div ref={containerRef} className="relative">
      {/* Desktop trigger button — avoids modal aria-hidden blocking popover */}
      <button
        ref={triggerRef}
        type="button"
        data-profile-menu-trigger="true"
        aria-label="Open profile and settings menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "hidden size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border text-xs font-bold tracking-tight transition-[background-color,border-color,transform] duration-100 ease-out active:scale-95 motion-reduce:transition-none sm:inline-flex",
          mode === "auth"
            ? "border-obsidian bg-obsidian text-canvas hover:bg-ink"
            : "border-ice bg-surface-subtle text-obsidian hover:border-obsidian/40",
        )}
      >
        {mode === "guest" ? (
          <User className="size-4" strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <span className="font-mono-num">{initials}</span>
        )}
      </button>

      {/* Mobile trigger button */}
      <button
        type="button"
        data-profile-menu-mobile-trigger="true"
        aria-label="Open profile and settings menu"
        aria-haspopup="dialog"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen(true)}
        className={cn(
          "inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border text-xs font-bold tracking-tight transition-[background-color,border-color,transform] duration-100 ease-out active:scale-95 motion-reduce:transition-none sm:hidden",
          mode === "auth"
            ? "border-obsidian bg-obsidian text-canvas hover:bg-ink"
            : "border-ice bg-surface-subtle text-obsidian hover:border-obsidian/40",
        )}
      >
        {mode === "guest" ? (
          <User className="size-4" strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <span className="font-mono-num">{initials}</span>
        )}
      </button>

      {/* Desktop anchored popover */}
      {open && (
        <div
          role="menu"
          data-profile-menu-panel="desktop"
          aria-label="Profile and settings"
          className="absolute right-0 z-50 mt-2 hidden w-72 rounded-2xl border border-ice bg-canvas p-3 shadow-lg sm:block"
        >
          <div className="flex items-center gap-3 border-b border-ice px-2 pb-3">
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                mode === "auth"
                  ? "bg-obsidian text-lime"
                  : "border border-ice bg-surface-subtle text-obsidian",
              )}
            >
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold text-obsidian">{headerName}</p>
              {mode === "auth" && email ? (
                <p className="truncate text-xs text-ink-muted">{email}</p>
              ) : (
                <Badge variant="neutral" className="mt-0.5 text-[10px] tracking-normal normal-case">
                  Offline sample mode
                </Badge>
              )}
            </div>
          </div>

          {menuLinks(() => setOpen(false))}
          {menuFooter(() => setOpen(false))}
        </div>
      )}

      {/* Mobile bottom sheet */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-obsidian/45 sm:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            data-profile-menu-panel="mobile"
            className="fixed right-0 bottom-0 left-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-ice bg-canvas p-4 shadow-lg sm:hidden"
          >
            <div className="mb-3 flex items-center justify-between border-b border-ice pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    mode === "auth"
                      ? "bg-obsidian text-lime"
                      : "border border-ice bg-surface-subtle text-obsidian",
                  )}
                >
                  {initials}
                </span>
                <div className="min-w-0">
                  <DialogPrimitive.Title className="truncate font-display text-sm font-bold text-obsidian">
                    {headerName}
                  </DialogPrimitive.Title>
                  {mode === "auth" && email ? (
                    <p className="truncate text-xs text-ink-muted">{email}</p>
                  ) : (
                    <p className="text-xs text-ink-muted">Guest demo (local preferences only)</p>
                  )}
                </div>
              </div>
              <DialogPrimitive.Close
                aria-label="Close profile menu"
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-obsidian"
              >
                <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            {menuLinks(() => setMobileOpen(false))}
            {menuFooter(() => setMobileOpen(false))}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
