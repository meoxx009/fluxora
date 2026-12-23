import Link from "next/link";

import { NAV_LINKS } from "@/content/landing";

export function Footer() {
  return (
    <footer className="border-t border-ink bg-ink py-12 text-linen">
      <div className="container-marketing flex flex-col gap-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div className="flex max-w-md flex-col gap-2">
            <Link
              href="/"
              className="inline-flex min-h-11 w-fit items-center rounded-sm font-display text-lg font-bold tracking-tight text-linen focus-visible:outline-linen"
            >
              FLUXORA
            </Link>
            <p className="type-small text-linen/80">
              Simulate before you invest. Decision brain for India&apos;s first-time D2C founders.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="type-small inline-flex min-h-11 items-center rounded-sm text-linen/80 transition-colors hover:text-linen focus-visible:outline-linen motion-reduce:transition-none"
              >
                {link.label}
              </a>
            ))}
            <Link
              href="/demo"
              className="type-small inline-flex min-h-11 items-center rounded-sm text-powder transition-colors hover:text-linen focus-visible:outline-linen motion-reduce:transition-none"
            >
              Try the demo
            </Link>
          </nav>
        </div>

        <div className="flex flex-col gap-2 border-t border-linen/15 pt-6 text-xs text-linen/75 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Prototype by <span className="font-medium text-linen">Team Byte Brains</span>. Not
            production-ready.
          </p>
          <p>Estimates are not guarantees. Legal information is guidance, not legal advice.</p>
        </div>
      </div>
    </footer>
  );
}
