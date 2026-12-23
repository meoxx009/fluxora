"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DemoModeBanner,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  ProvenanceBadge,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useToast } from "@/hooks/use-toast";

export function UiShowcase() {
  const { toast } = useToast();
  const [priceToggle, setPriceToggle] = React.useState(true);
  const [reducedNote, setReducedNote] = React.useState(false);

  return (
    <section
      id="components"
      className="border-t border-ice bg-linen py-12 md:py-16"
      aria-labelledby="components-heading"
    >
      <div className="container-marketing flex flex-col gap-10">
        <div className="flex flex-col gap-2">
          <p className="type-label text-ink-muted">04 · Base UI Components (T0.5)</p>
          <h2 id="components-heading" className="type-h2">
            Radix primitives &amp; honesty indicators
          </h2>
          <p className="type-body max-w-2xl text-ink-muted">
            Temporary showcase for visual, keyboard, and accessibility review. Replaced by the
            landing page in Phase 5.
          </p>
        </div>

        {/* Priority: Demo-mode banner + Status banners */}
        <div className="flex flex-col gap-3">
          <p className="type-label text-ink-muted">Demo-mode &amp; status banners</p>
          <DemoModeBanner
            action={
              <Button variant="outline" size="sm">
                Learn more
              </Button>
            }
          />
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <Banner variant="info" title="Info">
              Google Trends shows relative interest, not exact demand.
            </Banner>
            <Banner variant="warning" title="Contribution margin warning">
              Not viable at this selling price. Raise price or reduce unit cost.
            </Banner>
            <Banner variant="danger" title="Request failed">
              Unable to reach live signals. Showing sample fallback data.
            </Banner>
          </div>
        </div>

        {/* Priority: Provenance Badges */}
        <Card>
          <CardHeader>
            <CardTitle>Badges &amp; provenance labels</CardTitle>
            <CardDescription>
              Every number displays its source using icon + text + outline (never color alone).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <ProvenanceBadge provenance="live" />
            <ProvenanceBadge provenance="cached" />
            <ProvenanceBadge provenance="sample" />
            <ProvenanceBadge provenance="assumption" />
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="powder">Best range</Badge>
            <Badge variant="taupe">Worst range</Badge>
          </CardContent>
        </Card>

        {/* Buttons */}
        <Card>
          <CardHeader>
            <CardTitle>Buttons</CardTitle>
            <CardDescription>
              Primary, secondary, outline, ghost, destructive — default, loading, and disabled
              states.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">
                Get started
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <Button variant="secondary">Try live demo</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Delete account</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="outline">
                Small
              </Button>
              <Button size="md" variant="primary">
                Medium
              </Button>
              <Button size="lg" variant="secondary">
                Large
              </Button>
              <Button variant="primary" loading loadingLabel="Running…">
                Run simulation
              </Button>
              <Button variant="outline" disabled>
                Disabled
              </Button>
              <Button size="icon" variant="outline" aria-label="Sparkles action">
                <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card variant="basic">
            <CardHeader>
              <CardTitle>Basic card</CardTitle>
              <CardDescription>Elevated white surface on Soft Ivory.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="type-small text-ink-muted">Static container with subtle Ice border.</p>
            </CardContent>
          </Card>

          <Card variant="interactive">
            <CardHeader>
              <CardTitle>Interactive card</CardTitle>
              <CardDescription>Hover lift &amp; soft shadow increase.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="type-small text-ink-muted">
                Respects reduced motion (no transform shift).
              </p>
            </CardContent>
          </Card>

          <Card variant="warm">
            <CardHeader>
              <CardTitle>Warm card</CardTitle>
              <CardDescription>Warm Ivory background (SURFACE_ALT).</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="type-small text-ink-muted">Ideal for highlights and notes.</p>
            </CardContent>
          </Card>

          <Card variant="kpi">
            <CardHeader className="pb-2">
              <p className="type-label text-ink-muted">Likely profit (P50)</p>
              <p className="type-numeric text-3xl text-ink">₹35,000</p>
            </CardHeader>
            <CardFooter className="justify-between pt-2">
              <ProvenanceBadge provenance="sample" />
            </CardFooter>
          </Card>
        </div>

        {/* Inputs & Switches */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Inputs</CardTitle>
              <CardDescription>Default, helper, error (aria-live), and disabled.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Input
                label="Selling price (₹)"
                placeholder="e.g. 999"
                helperText="Price per unit before GST."
              />
              <Input
                label="Email address"
                type="email"
                defaultValue="invalid-email"
                error="Enter a valid email address."
              />
              <Input label="Business city" defaultValue="Jaipur" disabled />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Toggle switches</CardTitle>
              <CardDescription>Powder Blue track when on, Ice Silver when off.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <label htmlFor="toggle-price" className="type-small font-medium text-ink">
                    Price +10% scenario
                  </label>
                  <p className="text-xs text-ink-muted">
                    Currently {priceToggle ? "enabled" : "disabled"}.
                  </p>
                </div>
                <Switch id="toggle-price" checked={priceToggle} onCheckedChange={setPriceToggle} />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <label htmlFor="toggle-notes" className="type-small font-medium text-ink">
                    Show methodology notes
                  </label>
                  <p className="text-xs text-ink-muted">
                    Currently {reducedNote ? "visible" : "hidden"}.
                  </p>
                </div>
                <Switch id="toggle-notes" checked={reducedNote} onCheckedChange={setReducedNote} />
              </div>

              <div className="flex items-center justify-between gap-4">
                <label htmlFor="toggle-disabled" className="type-small font-medium text-ink-muted">
                  Disabled switch
                </label>
                <Switch id="toggle-disabled" disabled />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Card>
          <CardHeader>
            <CardTitle>Tabs</CardTitle>
            <CardDescription>Keyboard arrow navigation across panels.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="founder">
              <TabsList aria-label="Audience preview">
                <TabsTrigger value="founder">Founder</TabsTrigger>
                <TabsTrigger value="institution">Institution</TabsTrigger>
                <TabsTrigger value="student" disabled>
                  Coming soon
                </TabsTrigger>
              </TabsList>
              <TabsContent value="founder">
                <p className="type-small text-ink-muted">
                  Free 1-idea report and proposed pay-per-report range (₹199–499, not
                  market-tested).
                </p>
              </TabsContent>
              <TabsContent value="institution">
                <p className="type-small text-ink-muted">
                  Custom cohort screening license for incubators and E-cells.
                </p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Dialog + Toast + Skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Dialog &amp; Toast</CardTitle>
              <CardDescription>
                Human-approval confirmation modal and live toast notifications.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="primary">Open confirmation dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Generate your Blueprint?</DialogTitle>
                    <DialogDescription>
                      This uses your saved Finance and Simulator results. Estimates are ranges, not
                      guaranteed outcomes.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button
                        variant="primary"
                        onClick={() =>
                          toast({
                            variant: "success",
                            title: "Confirmation recorded",
                            description: "This is a T0.5 UI preview toast (no PDF generated).",
                          })
                        }
                      >
                        <CheckCircle2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                        Confirm
                      </Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    title: "Scenario saved",
                    description: "Base scenario updated (sample toast preview).",
                  })
                }
              >
                Show toast
              </Button>
              <Button
                variant="destructive"
                onClick={() =>
                  toast({
                    variant: "destructive",
                    title: "Action blocked",
                    description: "Destructive toast preview with AA contrast.",
                  })
                }
              >
                Error toast
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skeleton loaders</CardTitle>
              <CardDescription>Opacity pulse only; static under reduced motion.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3" role="status" aria-label="Loading preview">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="h-16 w-full rounded-lg" />
              <span className="sr-only">Loading sample opportunity card…</span>
            </CardContent>
          </Card>
        </div>

        {/* Accordion */}
        <Card>
          <CardHeader>
            <CardTitle>Accordion</CardTitle>
            <CardDescription>
              Smooth height transition with reduced-motion fallback.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible defaultValue="q1">
              <AccordionItem value="q1">
                <AccordionTrigger>Are profit figures guaranteed?</AccordionTrigger>
                <AccordionContent>
                  No. Every simulation shows ranges (P10, P50, P90) based on editable assumptions,
                  never guaranteed profit.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="q2">
                <AccordionTrigger>Is the legal checklist legal advice?</AccordionTrigger>
                <AccordionContent>
                  No. Rules are deterministic guidance with official links and last-verified dates.
                  Always confirm with a CA or lawyer.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="q3">
                <AccordionTrigger>Does guest demo mode work offline from APIs?</AccordionTrigger>
                <AccordionContent>
                  Yes. Demo mode uses offline sample data for the Jaipur perfume example and always
                  labels itself clearly.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
