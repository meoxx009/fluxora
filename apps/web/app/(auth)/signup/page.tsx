import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

import { Badge, Button, Card, CardContent, CardDescription, CardHeader } from "@/components/ui";

export default function SignupPlaceholderPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-4 py-16 text-ink">
      <Card className="w-full max-w-lg rounded-xl border-ice shadow-md">
        <CardHeader className="gap-3">
          <div className="flex items-center justify-between gap-3">
            <Badge variant="assumption">Phase 2 · T2.2</Badge>
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-powder text-ink">
              <Compass className="size-5" strokeWidth={1.5} aria-hidden="true" />
            </span>
          </div>
          <h1 className="type-h2 text-ink">Account sign-up is coming in Phase 2</h1>
          <CardDescription>
            Authentication, consent tracking, and saving your own ideas to Supabase will launch in
            task T2.2. Until then, explore the offline guest demo workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="primary">
            <Link href="/demo">
              <ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Back to demo
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Landing page</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
