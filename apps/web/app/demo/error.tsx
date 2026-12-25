"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";

export default function DemoWorkspaceError({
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
            Unable to display the demo view
          </CardTitle>
          <CardDescription>
            Retry this offline preview or return to the guest demo overview.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button type="button" onClick={() => reset()}>
            <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/demo">Back to demo overview</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
