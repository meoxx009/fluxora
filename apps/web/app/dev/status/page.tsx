import { notFound } from "next/navigation";

import { DevStatusPanel } from "@/components/dev-status-panel";

export default function DevStatusPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-linen px-4 py-12 text-ink">
      <DevStatusPanel />
    </main>
  );
}
