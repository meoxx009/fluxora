import Link from "next/link";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas text-ink lg:grid-cols-2">
      {/* Left form column */}
      <main className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-16">
        <header>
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
              <circle
                cx="12"
                cy="12"
                r="9.5"
                stroke="currentColor"
                strokeWidth="1.5"
                opacity="0.35"
              />
              <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="12" cy="12" r="2.25" fill="currentColor" />
            </svg>
            <span>FLUXORA</span>
          </Link>
        </header>

        <div className="mx-auto w-full max-w-md py-10">{children}</div>

        <footer className="text-xs text-ink-muted">
          Estimates are not guarantees. Legal information is guidance, not legal advice.
        </footer>
      </main>

      {/* Right Obsidian brand panel */}
      <aside
        data-cursor-theme="dark"
        className="relative hidden overflow-hidden bg-obsidian p-12 text-canvas lg:flex lg:flex-col lg:justify-between"
      >
        <svg
          viewBox="0 0 520 520"
          fill="none"
          aria-hidden="true"
          className="animate-orbit pointer-events-none absolute -right-24 -bottom-24 h-[520px] w-[520px] text-powder opacity-15"
        >
          <circle cx="260" cy="260" r="240" stroke="currentColor" strokeWidth="1" />
          <circle
            cx="260"
            cy="260"
            r="186"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="6 10"
          />
          <circle cx="260" cy="260" r="132" stroke="currentColor" strokeWidth="1" />
          <circle cx="260" cy="20" r="5" fill="currentColor" />
        </svg>

        <p className="type-label relative z-10 inline-flex items-center gap-2 text-lime">
          <span aria-hidden="true" className="size-2 rounded-full bg-lime" />
          Decision brain · India D2C founders
        </p>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="type-h1 text-canvas">Simulate before you invest.</p>
          <p className="type-body text-canvas/80">
            Save ideas, inspect unit economics, and keep compliance checklists in one calm workspace
            protected by row-level security.
          </p>
        </div>

        <p className="type-small relative z-10 text-canvas/75">
          FLUXORA — Decision intelligence for founders.
        </p>
      </aside>
    </div>
  );
}
