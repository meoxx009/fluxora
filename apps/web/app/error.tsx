"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button, Card, CardContent, CardDescription, CardHeader } from "@/components/ui";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-4 py-16 text-ink">
      <Card className="w-full max-w-md rounded-xl border-ice text-center shadow-md">
        <CardHeader className="items-center gap-3">
          <span className="inline-flex size-12 items-center justify-center rounded-full border border-danger bg-danger/10 text-ink">
            <AlertTriangle className="size-6" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <p className="type-label text-ink-muted">Something went wrong</p>
          <h1 className="type-h2 text-ink">We couldn&apos;t load this view.</h1>
          <CardDescription>
            Try again in a moment, or return to the FLUXORA home page.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-3">
          <Button variant="primary" onClick={reset}>
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back home</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
