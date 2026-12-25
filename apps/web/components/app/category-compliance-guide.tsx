"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";

import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { BUSINESS_CATEGORIES, type BusinessCategoryId } from "@/lib/business-foundation";
import { CATEGORY_COMPLIANCE_GUIDES, formatRuleStatusLabel, isSourceOutdated } from "@/lib/legal";

export function CategoryComplianceGuide({
  initialCategory = "food_restaurants",
}: {
  initialCategory?: BusinessCategoryId;
}) {
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId>(initialCategory);
  const items = CATEGORY_COMPLIANCE_GUIDES[categoryId] ?? [];

  return (
    <Card data-testid="category-compliance-guide">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="font-display text-xl text-ink">
            India &amp; Madhya Pradesh Guide (15 Business Categories)
          </CardTitle>
          <CardDescription>
            Simple-English checklist linking directly to official government portals. Guidance, not
            legal advice.
          </CardDescription>
        </div>

        <div className="flex flex-col gap-1 sm:w-64">
          <label htmlFor="compliance-category-select" className="type-small font-medium text-ink">
            Business category
          </label>
          <select
            id="compliance-category-select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value as BusinessCategoryId)}
            className="min-h-11 rounded-md border border-ice bg-surface px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {BUSINESS_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {items.length === 0 ? (
          <p className="type-small text-ink-muted">
            No confirmed guidance entries listed yet for this category. Confirm with a qualified CA
            or lawyer.
          </p>
        ) : (
          items.map((item) => {
            const outdated = isSourceOutdated(item.lastVerified);
            const label = outdated
              ? "Needs confirmation — recheck portal"
              : formatRuleStatusLabel(item.status);
            return (
              <article
                key={`${categoryId}-${item.id}`}
                className="flex flex-col gap-3 rounded-lg border border-ice bg-linen/50 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={item.status === "Required" && !outdated ? "powder" : "neutral"}
                    className="tracking-normal normal-case"
                  >
                    {label}
                  </Badge>
                  <span className="type-numeric text-xs text-ink-muted">
                    Last checked: {item.lastVerified}
                  </span>
                </div>

                <h3 className="font-display text-base font-semibold text-ink">{item.title}</h3>

                <dl className="grid grid-cols-1 gap-2.5 text-xs md:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink">What is required?</dt>
                    <dd className="text-ink-muted">{item.whatRequired}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Why is it required?</dt>
                    <dd className="text-ink-muted">{item.whyRequired}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">When does it apply?</dt>
                    <dd className="text-ink-muted">{item.whenApplies}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-ink">Documents typically needed</dt>
                    <dd className="text-ink-muted">{item.documentsNeeded.join(", ")}</dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ice pt-2 text-xs">
                  <span className="text-ink-muted">
                    Where to apply: <strong className="text-ink">{item.whereToApply}</strong>
                  </span>
                  <a
                    href={item.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-medium text-ink underline underline-offset-4 hover:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    Official application link
                    <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
