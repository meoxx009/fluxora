import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DemoModeBanner,
} from "@/components/ui";

export default function DemoPlaceholderPage() {
  return (
    <main className="min-h-screen bg-linen py-12 text-ink md:py-20">
      <div className="container-marketing flex max-w-2xl flex-col gap-6">
        <DemoModeBanner />
        <Card>
          <CardHeader>
            <p className="type-label text-ink-muted">Guest Demo · Scheduled for T2.5</p>
            <CardTitle className="font-display text-2xl">
              Interactive demo workspace is coming next.
            </CardTitle>
            <CardDescription>
              The offline Jaipur perfume example (₹2,00,000 budget) will load here in Phase 2 once
              the Finance Planner and Decision Simulator logic are built in Phase 1.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="primary">
              <Link href="/">
                <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Back to landing page
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
