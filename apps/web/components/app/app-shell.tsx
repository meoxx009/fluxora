"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { Menu, User, X } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Badge, Button, DemoModeBanner, ProvenanceBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { WORKSPACE_NAV_ITEMS, getWorkspaceHref } from "./workspace-nav";

function FluxoraWordmark() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-2.5 rounded-sm font-display text-lg font-bold tracking-tight text-ink"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-ink"
      >
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
        <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.25" fill="currentColor" />
      </svg>
      <span>FLUXORA</span>
    </Link>
  );
}

interface SidebarNavProps {
  basePath: string;
  pathname: string;
  onNavigate?: () => void;
}

function SidebarNav({ basePath, pathname, onNavigate }: SidebarNavProps) {
  return (
    <nav aria-label="Workspace modules" className="flex flex-col gap-1">
      {WORKSPACE_NAV_ITEMS.map((item) => {
        const href = getWorkspaceHref(basePath, item);
        const normalizedPath = pathname.replace(/\/+$/, "") || "/";
        const isActive =
          item.slug === "overview"
            ? normalizedPath === basePath.replace(/\/+$/, "")
            : normalizedPath === href;
        const Icon = item.Icon;

        return (
          <Link
            key={item.slug}
            href={href}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "type-small flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-2 font-medium transition-colors duration-150 ease-out motion-reduce:transition-none",
              isActive
                ? "bg-ink text-linen shadow-sm"
                : "text-ink-muted hover:bg-cotton hover:text-ink",
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.hero && (
              <span
                className={cn(
                  "type-label shrink-0 rounded-full px-1.5 py-0.5 text-[10px]",
                  isActive ? "bg-powder text-ink" : "bg-powder/60 text-ink",
                )}
              >
                Core
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export interface AppShellProps {
  basePath: string;
  ideaName: string;
  isDemo?: boolean;
  userLabel?: string;
  userAction?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  statusArea?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared product workspace shell reused by guest `/demo/*` now
 * and authenticated `/app/ideas/[id]/*` in Phase 2.
 */
export function AppShell({
  basePath,
  ideaName,
  isDemo = false,
  userLabel = "Guest",
  userAction,
  backHref,
  backLabel,
  statusArea,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const prefersReduced = useHydratedReducedMotion();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-linen text-ink">
      {/* Skip-to-content link for keyboard users */}
      <a
        href="#workspace-main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm font-medium text-linen focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-offset-2 focus:outline-powder"
      >
        Skip to content
      </a>

      {/* Desktop fixed left sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-ice bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-ice px-4">
          <FluxoraWordmark />
        </div>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
          {backHref && (
            <Link
              href={backHref}
              className="type-small inline-flex min-h-9 items-center rounded-md px-3 font-medium text-ink-muted transition-colors hover:bg-cotton hover:text-ink"
            >
              ← {backLabel ?? "All ideas"}
            </Link>
          )}
          <SidebarNav basePath={basePath} pathname={pathname} />
          <div className="mt-auto rounded-lg border border-card-border bg-linen p-3.5">
            <p className="type-label text-ink-muted">Workspace</p>
            <p className="type-small mt-1 font-medium text-ink">{ideaName}</p>
            <p className="mt-1 text-xs text-ink-muted">
              {isDemo ? "Offline sample inputs only. No live backend calls." : "Saved workspace."}
            </p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-ice bg-linen/95 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile drawer trigger (Radix Dialog handles focus trap, Esc, restore focus) */}
            <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DialogPrimitive.Trigger asChild>
                <button
                  type="button"
                  aria-label="Open workspace navigation"
                  className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-card-border bg-surface text-ink transition-colors hover:bg-cotton motion-reduce:transition-none lg:hidden"
                >
                  <Menu className="size-5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </DialogPrimitive.Trigger>

              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
                <DialogPrimitive.Content
                  aria-describedby={undefined}
                  className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-ice bg-surface shadow-lg duration-250 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left motion-reduce:animate-none"
                >
                  <DialogPrimitive.Title className="sr-only">
                    Workspace navigation
                  </DialogPrimitive.Title>
                  <div className="flex h-16 items-center justify-between border-b border-ice px-4">
                    <FluxoraWordmark />
                    <DialogPrimitive.Close
                      aria-label="Close workspace navigation"
                      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-cotton hover:text-ink motion-reduce:transition-none"
                    >
                      <X className="size-5" strokeWidth={1.5} aria-hidden="true" />
                    </DialogPrimitive.Close>
                  </div>
                  <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-4">
                    {backHref && (
                      <Link
                        href={backHref}
                        onClick={() => setDrawerOpen(false)}
                        className="type-small inline-flex min-h-11 items-center rounded-md px-3 font-medium text-ink-muted transition-colors hover:bg-cotton hover:text-ink"
                      >
                        ← {backLabel ?? "All ideas"}
                      </Link>
                    )}
                    <SidebarNav
                      basePath={basePath}
                      pathname={pathname}
                      onNavigate={() => setDrawerOpen(false)}
                    />
                  </div>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>

            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-ink sm:text-base">
                {ideaName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex sm:items-center sm:gap-2">
              {statusArea ?? (isDemo ? <ProvenanceBadge provenance="sample" /> : null)}
            </div>
            <Badge variant="neutral" className="gap-1.5 tracking-normal normal-case">
              <User className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="max-w-36 truncate">{userLabel}</span>
            </Badge>
            {userAction}
          </div>
        </header>

        {/* Always-visible Demo banner on /demo routes */}
        {isDemo && (
          <div className="border-b border-ice bg-linen px-4 py-3 sm:px-6">
            <DemoModeBanner
              message="Sample data — Finance Planner and Decision Simulator run live offline in your browser; other modules are placeholders."
              action={
                <Button asChild variant="primary" size="sm">
                  <Link href="/signup">Sign up to save your own idea</Link>
                </Button>
              }
            />
          </div>
        )}

        {/* Workspace content with subtle route-level fade/slide */}
        <main id="workspace-main" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: prefersReduced ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReduced ? 0.12 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}
