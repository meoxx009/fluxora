"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { PageTransition, shouldWrapRootTemplate } from "@/components/motion/page-transition";

/**
 * Subtle route entrance transition for public, auth, and standalone pages.
 * Workspace routes (/app/*, /demo/*) delegate to AppShell so persistent chrome stays steady
 * and content is never double-wrapped.
 */
export default function RootTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (!shouldWrapRootTemplate(pathname)) {
    return <>{children}</>;
  }
  return <PageTransition transitionKey={pathname}>{children}</PageTransition>;
}
