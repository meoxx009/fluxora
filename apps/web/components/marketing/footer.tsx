import Link from "next/link";

import { NAV_LINKS } from "@/content/landing";

export function Footer() {
  return (
    <footer className="border-t border-ice bg-canvas py-14 text-ink">
      <div className="container-marketing flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="flex flex-col gap-3 md:col-span-5">
            <Link
              href="/"
              className="inline-flex min-h-10 w-fit items-center gap-2.5 rounded-sm font-display text-lg font-bold tracking-tight text-obsidian"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0 text-obsidian"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  opacity="0.3"
                />
                <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="12" cy="12" r="2.5" fill="currentColor" />
              </svg>
              FLUXORA
            </Link>
            <p className="type-small max-w-sm text-ink-muted">
              Intelligent decisions. Beautifully presented. A decision brain for India&apos;s
              first-time D2C founders (₹50K–₹5L).
            </p>
          </div>

          <div className="flex flex-col gap-2 md:col-span-3">
            <p className="type-label text-ink-muted">Explore</p>
            <nav aria-label="Footer explore" className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="type-small inline-flex min-h-9 w-fit items-center text-ink-muted transition-colors hover:text-obsidian motion-reduce:transition-none"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>

          <div className="flex flex-col gap-2 md:col-span-4">
            <p className="type-label text-ink-muted">Workspace</p>
            <nav aria-label="Footer workspace" className="flex flex-col gap-1">
              <Link
                href="/demo"
                className="type-small inline-flex min-h-9 w-fit items-center font-medium text-obsidian underline-offset-4 hover:underline"
              >
                Guest demo (offline sample)
              </Link>
              <Link
                href="/login"
                className="type-small inline-flex min-h-9 w-fit items-center text-ink-muted transition-colors hover:text-obsidian motion-reduce:transition-none"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="type-small inline-flex min-h-9 w-fit items-center text-ink-muted transition-colors hover:text-obsidian motion-reduce:transition-none"
              >
                Create account
              </Link>
            </nav>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-ice pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            Prototype by <span className="font-semibold text-obsidian">Team Byte Brains</span>. Not
            production-ready.
          </p>
          <p>Estimates are not guarantees. Legal information is guidance, not legal advice.</p>
        </div>
      </div>
    </footer>
  );
}
