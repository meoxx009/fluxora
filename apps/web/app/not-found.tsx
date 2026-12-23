import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { Button, Card, CardContent, CardDescription, CardHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-4 py-16 text-ink">
      <Card className="w-full max-w-md rounded-xl border-ice text-center shadow-md">
        <CardHeader className="items-center gap-3">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-powder text-ink">
            <Compass className="size-6" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <p className="type-label text-ink-muted">404 · Page not found</p>
          <h1 className="type-h2 text-ink">This route doesn&apos;t exist.</h1>
          <CardDescription>
            The page you requested may have moved or isn&apos;t part of the current prototype yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-3">
          <Button asChild variant="primary">
            <Link href="/demo">Open demo</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Home
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
