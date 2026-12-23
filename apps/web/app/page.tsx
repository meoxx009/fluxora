import {
  FaqSection,
  FinalCtaSection,
  Footer,
  HeroSection,
  HonestyStrip,
  HowItWorksSection,
  ModulesSection,
  Navbar,
  ProblemSection,
} from "@/components/marketing";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-linen text-ink">
      <Navbar />
      <main id="main-content">
        <HeroSection />
        <ProblemSection />
        <HowItWorksSection />
        <ModulesSection />
        <HonestyStrip />
        <FaqSection />
        <FinalCtaSection />
      </main>
      <Footer />
    </div>
  );
}
