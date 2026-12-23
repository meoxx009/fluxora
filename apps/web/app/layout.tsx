import type { Metadata } from "next";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: "FLUXORA — Simulate before you invest.",
  description:
    "Decision brain for first-time D2C founders in India. Test profit, cost scenarios, and legal steps before spending money.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
