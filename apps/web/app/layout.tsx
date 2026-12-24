import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter, Space_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { MotionProvider } from "@/components/motion";
import { PreferencesProvider } from "@/components/preferences/preferences-provider";
import "../styles/globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FLUXORA — Intelligent Decisions. Beautifully Presented.",
  description:
    "Decision brain for first-time D2C founders in India. Test profit, cost scenarios, and legal steps before spending money.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-canvas font-body text-ink">
        <PreferencesProvider mode="guest">
          <MotionProvider>
            {children}
            <Toaster />
          </MotionProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
