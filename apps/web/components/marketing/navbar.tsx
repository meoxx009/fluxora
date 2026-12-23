"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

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
      className="shrink-0 text-ink"
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
      <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.25" fill="currentColor" />
    </svg>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-[background-color,border-color,box-shadow] duration-250 ease-out motion-reduce:transition-none",
        scrolled
          ? "border-ice bg-linen/90 shadow-sm backdrop-blur-md"
          : "border-transparent bg-linen",
      )}
    >
      <div className="container-marketing flex min-h-16 items-center justify-between gap-4 py-2">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-sm font-display text-lg font-bold tracking-tight text-ink"
        >
          <FluxoraMark />
          <span>FLUXORA</span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="type-small inline-flex min-h-11 items-center rounded-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink motion-reduce:transition-none"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:block">
          <Button asChild variant="primary" size="md">
            <Link href="/demo">
              Try the demo
              <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <button
          type="button"
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-card-border bg-surface text-ink transition-colors hover:bg-cotton motion-reduce:transition-none md:hidden"
        >
          {menuOpen ? (
            <X className="size-5" strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Menu className="size-5" strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-ice bg-linen px-4 pt-2 pb-4 shadow-md md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="type-body inline-flex min-h-11 items-center rounded-md px-3 font-medium text-ink hover:bg-cotton"
              >
                {link.label}
              </a>
            ))}
            <div className="pt-2">
              <Button asChild variant="primary" size="md" className="w-full">
                <Link href="/demo" onClick={() => setMenuOpen(false)}>
                  Try the demo
                  <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
