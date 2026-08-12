/**
 * Commodities -- BUILD_PLAN.md Prompt 6, explicitly "a supporting
 * element, not a core section". Sized accordingly: a compact strip, not
 * a section with its own heading hierarchy. Shows each symbol's
 * nearest-expiry contract only -- the full set of real contracts per
 * symbol lives on the dedicated /commodities page this links to.
 *
 * Each quote carries its own timestamp because commodities ingest on a
 * different cadence from equities, and a stale gold price shown beside
 * a live equity heatmap would otherwise read as equally current.
 */

import Link from "next/link";

import { EM_DASH, formatDate, formatRatio } from "@/lib/format";
import type { CommodityQuote } from "@/lib/types";

export function CommoditiesWidget({ commodities }: { commodities: CommodityQuote[] }) {
  if (commodities.length === 0) {
    return (
      <section className="pt-10" aria-labelledby="commodities-heading">
        <h2
          id="commodities-heading"
          className="text-label uppercase text-text-secondary"
        >
          Commodities
        </h2>
        <p className="pt-2 text-body text-text-secondary">
          No commodity prices have been ingested yet.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3 pt-10" aria-labelledby="commodities-heading">
      <div className="flex items-baseline justify-between">
        <h2 id="commodities-heading" className="text-label uppercase text-text-secondary">
          Commodities
        </h2>
        <Link
          href="/commodities"
          className="text-label text-text-secondary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
        >
          All contracts
        </Link>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {commodities.map((quote) => {
          const nearest = quote.contracts[0] ?? null;
          return (
            <div key={quote.symbol} className="flex flex-col gap-0.5">
              <dt className="text-label uppercase text-text-secondary">{quote.symbol}</dt>
              <dd className="text-body tabular-nums text-text-primary">
                {nearest?.price == null ? EM_DASH : formatRatio(nearest.price)}
              </dd>
              {/* Per-quote, not per-page: commodities ingest on their own
                  cadence and must not inherit the equity data's freshness. */}
              <dd className="text-label text-text-secondary">
                {nearest ? formatDate(nearest.as_of) : EM_DASH}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
