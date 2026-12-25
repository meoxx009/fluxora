import {
  DecisionPhilosophySection,
  FaqSection,
  FinalCtaSection,
  FloatingReviewsWidget,
  Footer,
  HeroSection,
  HonestyStrip,
  HowItWorksSection,
  MarqueeSection,
  Navbar,
  ProblemSection,
  ReviewsSection,
  ReviewsWidgetProvider,
} from "@/components/marketing";

export default function HomePage() {
  return (
    <ReviewsWidgetProvider>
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
          <ReviewsSection />
        </main>
        <Footer />
        <FloatingReviewsWidget />
      </div>
    </ReviewsWidgetProvider>
  );
}
