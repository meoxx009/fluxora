"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";

export default function AppWorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 py-12">
      <Card>
        <CardHeader className="gap-2">
          <div className="inline-flex size-10 items-center justify-center rounded-full border border-ice bg-linen text-ink">
            <AlertTriangle className="size-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <CardTitle className="font-display text-2xl text-ink">
            Something went wrong loading this workspace
          </CardTitle>
          <CardDescription>
            Your saved data is safe. Retry loading this screen or return to all ideas.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => reset()}>
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/app">Back to all ideas</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
