import * as React from "react";
import type { Metadata } from "next";

import { SettingsWorkspace } from "@/components/app/settings-workspace";

export const metadata: Metadata = {
  title: "Settings — Guest Demo — FLUXORA",
  description: "Adjust appearance, accessibility, and local preferences in FLUXORA guest demo.",
};

export default function DemoSettingsPage() {
  return (
    <React.Suspense fallback={null}>
      <SettingsWorkspace mode="guest" backHref="/demo" backLabel="Back to demo overview" />
    </React.Suspense>
  );
}
