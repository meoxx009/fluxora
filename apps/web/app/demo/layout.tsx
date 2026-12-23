import type { Metadata } from "next";

import { AppShell } from "@/components/app";
import { DEMO_IDEA } from "@/content/demo";

export const metadata: Metadata = {
  title: "Demo Workspace — FLUXORA",
  description: "Explore FLUXORA's guest demo shell with sample Jaipur perfume inputs.",
};

export default function DemoLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <AppShell basePath="/demo" ideaName={DEMO_IDEA.name} isDemo userLabel="Guest">
      {children}
    </AppShell>
  );
}
