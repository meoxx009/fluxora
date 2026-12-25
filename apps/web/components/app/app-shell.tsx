"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button, DemoModeBanner, ProvenanceBadge } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ProfileMenu } from "./profile-menu";
import { WORKSPACE_NAV_ITEMS, getWorkspaceHref } from "./workspace-nav";

function FluxoraWordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      title={compact ? "FLUXORA Home" : undefined}
      className="inline-flex min-h-10 items-center gap-2.5 rounded-full font-display text-lg font-bold tracking-tight text-obsidian"
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-obsidian"
      >
        <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
        <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="2.5" fill="currentColor" />
      </svg>
      {!compact && <span>FLUXORA</span>}
    </Link>
  );
}

function getActiveItem(basePath: string, pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const normalizedBase = basePath.replace(/\/+$/, "");
  return (
    WORKSPACE_NAV_ITEMS.find((item) => {
      const href = getWorkspaceHref(basePath, item);
      return item.slug === "overview" ? normalizedPath === normalizedBase : normalizedPath === href;
    }) ?? WORKSPACE_NAV_ITEMS[0]!
  );
}

interface SidebarNavProps {
  basePath: string;
  pathname: string;
  collapsed?: boolean;
  isSettingsPage?: boolean;
  onNavigate?: () => void;
}

function SidebarNav({
  basePath,
  pathname,
  collapsed = false,
  isSettingsPage = false,
  onNavigate,
}: SidebarNavProps) {
  const activeItem = isSettingsPage ? null : getActiveItem(basePath, pathname);

  return (
    <nav aria-label="Workspace modules" className="flex flex-col gap-1">
      {WORKSPACE_NAV_ITEMS.map((item) => {
        const href = getWorkspaceHref(basePath, item);
        const isActive = activeItem !== null && item.slug === activeItem.slug;
        const Icon = item.Icon;

        return (
          <Link
            key={item.slug}
            href={href}
            title={collapsed ? item.label : undefined}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={cn(
              "type-small flex min-h-11 items-center rounded-xl py-2 font-medium transition-colors duration-150 ease-out motion-reduce:transition-none",
              collapsed ? "justify-center px-2" : "justify-between gap-2 px-3",
              isActive
                ? "bg-obsidian text-canvas shadow-sm"
                : "text-ink-muted hover:bg-surface-subtle hover:text-obsidian",
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon className="size-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && item.hero && (
              <span
                className={cn(
                  "type-label shrink-0 rounded-full px-1.5 py-0.5 text-[10px]",
                  isActive ? "bg-lime text-obsidian" : "bg-powder/55 text-obsidian",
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

const MOBILE_BOTTOM_SLUGS = ["overview", "finance", "simulator", "legal", "suppliers"] as const;

export interface AppShellProps {
  basePath: string;
  ideaName: string;
  isDemo?: boolean;
  userLabel?: string;
  userEmail?: string | null;
  userAction?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  statusArea?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Pure-white editorial workspace shell reused by guest `/demo/*` and authenticated `/app/ideas/[id]/*`.
 */
export function AppShell({
  basePath,
  ideaName,
  isDemo = false,
  userLabel = "Guest",
  userEmail = null,
  backHref,
  backLabel,
  statusArea,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const prefersReduced = useHydratedReducedMotion();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  const isSettingsPage = pathname.endsWith("/settings");
  const activeItem = getActiveItem(basePath, pathname);
  const settingsHref = isDemo ? "/demo/settings" : "/app/settings";
  const stepperItems = WORKSPACE_NAV_ITEMS.filter((item) => item.slug !== "overview");
  const bottomItems = WORKSPACE_NAV_ITEMS.filter((item) =>
    (MOBILE_BOTTOM_SLUGS as readonly string[]).includes(item.slug),
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Skip-to-content link for keyboard users */}
      <a
        href="#workspace-main"
        className="sr-only z-50 rounded-full bg-obsidian px-4 py-2 text-sm font-medium text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-offset-2 focus:outline-powder"
      >
        Skip to content
      </a>

      {/* Desktop collapsible white left sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-ice bg-canvas transition-[width] duration-200 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:flex lg:h-screen",
          collapsed ? "w-[76px]" : "w-[272px]",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-ice",
            collapsed ? "justify-center px-2" : "justify-between px-4",
          )}
        >
          <FluxoraWordmark compact={collapsed} />
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian"
            >
              <PanelLeftClose className="size-4" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-3.5">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mx-auto inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-ice text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian"
            >
              <PanelLeftOpen className="size-4" strokeWidth={1.6} aria-hidden="true" />
            </button>
          )}

          {backHref && !collapsed && (
            <Link
              href={backHref}
              className="type-small inline-flex min-h-9 items-center rounded-xl px-3 font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian"
            >
              ← {backLabel ?? "All ideas"}
            </Link>
          )}

          <SidebarNav
            basePath={basePath}
            pathname={pathname}
            collapsed={collapsed}
            isSettingsPage={isSettingsPage}
          />

          {!collapsed && (
            <div className="mt-auto rounded-xl border border-ice bg-surface-subtle p-3.5">
              <p className="type-label text-[10px] text-ink-muted">Workspace</p>
              <p className="type-small mt-1 font-semibold text-obsidian">{ideaName}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {isDemo ? "Offline sample inputs only. No backend calls." : "Saved workspace."}
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {/* Top bar with breadcrumbs */}
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-ice bg-canvas/95 px-4 py-2 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile drawer trigger */}
            <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DialogPrimitive.Trigger asChild>
                <button
                  type="button"
                  aria-label="Open workspace navigation"
                  className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ice bg-canvas text-obsidian transition-colors hover:bg-surface-subtle motion-reduce:transition-none lg:hidden"
                >
                  <Menu className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </DialogPrimitive.Trigger>

              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-obsidian/45 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
                <DialogPrimitive.Content
                  aria-describedby={undefined}
                  className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-ice bg-canvas shadow-lg duration-250 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:animate-in data-[state=open]:slide-in-from-left motion-reduce:animate-none"
                >
                  <DialogPrimitive.Title className="sr-only">
                    Workspace navigation
                  </DialogPrimitive.Title>
                  <div className="flex h-16 items-center justify-between border-b border-ice px-4">
                    <FluxoraWordmark />
                    <DialogPrimitive.Close
                      aria-label="Close workspace navigation"
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian motion-reduce:transition-none"
                    >
                      <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </DialogPrimitive.Close>
                  </div>
                  <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
                    {backHref && (
                      <Link
                        href={backHref}
                        onClick={() => setDrawerOpen(false)}
                        className="type-small inline-flex min-h-11 items-center rounded-xl px-3 font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-obsidian"
                      >
                        ← {backLabel ?? "All ideas"}
                      </Link>
                    )}
                    <SidebarNav
                      basePath={basePath}
                      pathname={pathname}
                      isSettingsPage={isSettingsPage}
                      onNavigate={() => setDrawerOpen(false)}
                    />
                  </div>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden truncate font-medium text-ink-muted sm:inline">
                {ideaName}
              </span>
              <ChevronRight
                className="hidden size-3.5 shrink-0 text-ink-muted sm:inline"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="truncate font-display font-semibold text-obsidian">
                {isSettingsPage
                  ? "Settings"
                  : activeItem.slug === "overview"
                    ? ideaName
                    : activeItem.label}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex sm:items-center sm:gap-2">
              {statusArea ?? (isDemo ? <ProvenanceBadge provenance="sample" /> : null)}
            </div>
            <ProfileMenu
              mode={isDemo ? "guest" : "auth"}
              displayName={isDemo ? "GUEST DEMO" : userLabel}
              email={isDemo ? null : userEmail}
              settingsHref={settingsHref}
            />
          </div>
        </header>

        {/* Compact horizontal workspace stepper (desktop/tablet) */}
        <div className="hidden border-b border-ice bg-canvas px-6 py-2 md:block">
          <div className="mx-auto flex max-w-[1400px] items-center gap-1.5 overflow-x-auto">
            {stepperItems.map((item, idx) => {
              const href = getWorkspaceHref(basePath, item);
              const isActive = !isSettingsPage && item.slug === activeItem.slug;
              return (
                <React.Fragment key={item.slug}>
                  <Link
                    href={href}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none",
                      isActive
                        ? "border-obsidian bg-obsidian text-canvas"
                        : "border-transparent text-ink-muted hover:border-ice hover:bg-surface-subtle hover:text-obsidian",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "inline-block size-1.5 rounded-full",
                        isActive ? "bg-lime" : "bg-ice",
                      )}
                    />
                    <span className="font-mono-num text-[10px]">{idx + 1}.</span>
                    <span>{item.shortLabel ?? item.label}</span>
                  </Link>
                  {idx < stepperItems.length - 1 && (
                    <span aria-hidden="true" className="h-px w-3 shrink-0 bg-ice" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Always-visible Demo banner on /demo routes */}
        {isDemo && (
          <div className="border-b border-ice bg-canvas px-4 py-3 sm:px-6">
            <DemoModeBanner
              message="Sample data — explore the Jaipur perfume example offline. Sign up to save your own idea and export a Blueprint PDF."
              action={
                <Button asChild variant="primary" size="sm">
                  <Link href="/signup">Sign up to save your own idea</Link>
                </Button>
              }
            />
          </div>
        )}

        {/* Workspace content — instant mount with subtle fast micro-settle */}
        <main
          id="workspace-main"
          className="flex-1 bg-canvas px-4 sm:px-6 lg:px-8"
          style={{ paddingBlock: "var(--ws-main-py, 2rem)" }}
        >
          <div className="mx-auto w-full max-w-[1400px]">
            <motion.div
              key={pathname}
              initial={prefersReduced ? false : { opacity: 0.96, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>

      {/* Mobile bottom tab bar (touch-friendly, pure white) */}
      <nav
        aria-label="Mobile workspace tabs"
        className="fixed right-0 bottom-0 left-0 z-30 flex items-stretch justify-around border-t border-ice bg-canvas/95 px-1 backdrop-blur-md lg:hidden"
      >
        {bottomItems.map((item) => {
          const href = getWorkspaceHref(basePath, item);
          const isActive = !isSettingsPage && item.slug === activeItem.slug;
          const Icon = item.Icon;
          return (
            <Link
              key={item.slug}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors motion-reduce:transition-none",
                isActive ? "text-obsidian" : "text-ink-muted",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-10 items-center justify-center rounded-full",
                  isActive ? "bg-obsidian text-lime" : "bg-transparent",
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="truncate">{item.shortLabel ?? item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
