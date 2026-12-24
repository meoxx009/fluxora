import {
  FaqSection,
  FinalCtaSection,
  Footer,
  HeroSection,
  HonestyStrip,
  HowItWorksSection,
  MarqueeSection,
  ModulesSection,
  Navbar,
  PricingSection,
  ProblemSection,
  SimulatorPreviewSection,
} from "@/components/marketing";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar />
      <main id="main-content">
        <HeroSection />
        <MarqueeSection />
        <ProblemSection />
        <HowItWorksSection />
        <ModulesSection />
        <SimulatorPreviewSection />
        <HonestyStrip />
        <PricingSection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <Footer />
    </div>
  );
}
