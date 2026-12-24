"use client";

import { Reveal } from "@/components/motion";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui";
import { FAQ_ITEMS } from "@/content/landing";

export function FaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-mt-24 border-t border-ice bg-canvas py-16 md:py-24"
    >
      <div className="container-marketing grid grid-cols-1 gap-10 lg:grid-cols-12">
        <Reveal className="flex flex-col gap-3 lg:col-span-4">
          <p className="type-label text-ink-muted">FAQ</p>
          <h2 id="faq-heading" className="type-h2 text-obsidian">
            Honest answers up front
          </h2>
          <p className="type-body text-ink-muted">
            What FLUXORA does, what it does not promise, and how every number is labelled.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="lg:col-span-8">
          <div className="rounded-2xl border border-ice bg-canvas px-6 py-2 shadow-sm">
            <Accordion type="single" collapsible defaultValue={FAQ_ITEMS[0]?.id}>
              {FAQ_ITEMS.map((item) => (
                <AccordionItem key={item.id} value={item.id}>
                  <AccordionTrigger>{item.question}</AccordionTrigger>
                  <AccordionContent>{item.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
