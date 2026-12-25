import {
  DecisionPhilosophySection,
  FaqSection,
  FinalCtaSection,
  Footer,
  HeroSection,
  HonestyStrip,
  HowItWorksSection,
  MarqueeSection,
  Navbar,
  ProblemSection,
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
        <HonestyStrip />
        <DecisionPhilosophySection />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <Footer />
    </div>
  );
}
