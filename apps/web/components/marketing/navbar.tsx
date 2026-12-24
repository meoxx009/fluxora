"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";

import { useHydratedReducedMotion } from "@/components/motion/use-hydrated-reduced-motion";
import { Button } from "@/components/ui";
import { NAV_LINKS } from "@/content/landing";
import { cn } from "@/lib/utils";

function FluxoraMark() {
  return (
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
  );
}

export function Navbar() {
  const prefersReduced = useHydratedReducedMotion();
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [activeHref, setActiveHref] = React.useState<string>("");

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = NAV_LINKS.map((l) => l.href.replace(/^#/, ""));
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveHref(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={cn(
          "mx-auto flex min-h-14 max-w-[1200px] items-center justify-between gap-4 rounded-full border px-4 py-1.5 transition-[background-color,border-color,box-shadow] duration-250 ease-out motion-reduce:transition-none sm:px-5",
          scrolled
            ? "border-card-border-strong bg-canvas/85 shadow-md backdrop-blur-md"
            : "border-ice bg-canvas/92 shadow-sm backdrop-blur-sm",
        )}
      >
        <Link
          href="/"
          data-cursor-label="HOME"
          className="inline-flex min-h-10 items-center gap-2.5 rounded-full pr-2 font-display text-base font-bold tracking-tight text-obsidian sm:text-lg"
        >
          <FluxoraMark />
          <span>FLUXORA</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const isActive = activeHref === link.href;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "group relative inline-flex min-h-10 items-center px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none",
                  isActive ? "text-obsidian" : "text-ink-muted hover:text-obsidian",
                )}
              >
                <span className="relative">
                  {link.label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -bottom-1 left-0 h-[1.5px] w-full origin-left bg-obsidian transition-transform duration-200 ease-out motion-reduce:transition-none",
                      isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100",
                    )}
                  />
                </span>
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild variant="primary" size="sm" data-cursor-label="OPEN">
            <Link href="/demo">
              Try the demo
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-ice bg-canvas text-obsidian transition-colors hover:bg-surface-subtle motion-reduce:transition-none lg:hidden"
        >
          {menuOpen ? (
            <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Menu className="size-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: prefersReduced ? 0.08 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-2 max-w-[1200px] overflow-hidden rounded-2xl border border-ice bg-canvas p-3 shadow-lg lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link, index) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  initial={prefersReduced ? undefined : { opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: prefersReduced ? 0 : index * 0.04, duration: 0.2 }}
                  className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-base font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  {link.label}
                </motion.a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-ice pt-3">
                <Button asChild variant="outline" size="md" className="w-full">
                  <Link href="/login" onClick={() => setMenuOpen(false)}>
                    Sign in
                  </Link>
                </Button>
                <Button asChild variant="primary" size="md" className="w-full">
                  <Link href="/demo" onClick={() => setMenuOpen(false)}>
                    Try demo
                    <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
