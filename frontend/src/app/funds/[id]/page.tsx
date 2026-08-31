/**
 * Fund detail -- BUILD_PLAN.md Prompt 6.
 *
 * Server-rendered with real meta tags, same reasoning as the company
 * page: fund pages get linked and shared.
 *
 * The rating appears here with its basis shown in full as visible text,
 * not a tooltip. This is the one place with room for it, and BUILD_PLAN's
 * requirement is that the qualification be present wherever the rating
 * is — a hover affordance doesn't exist on touch and isn't read aloud.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Delta } from "@/components/Delta";
import { Disclaimer } from "@/components/Disclaimer";
import { FundReturns } from "@/components/FundReturns";
import { FundSipSimulator } from "@/components/FundSipSimulator";
import { NavChart } from "@/components/NavChart";
import { PastPerformanceRating } from "@/components/PastPerformanceRating";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import { fetchFundDetail } from "@/lib/api";
import type { FundCategoryComparisonEntry } from "@/lib/types";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const fund = await fetchFundDetail(id);
  if (!fund) return { title: "Fund Not Found" };

  return {
    title: fund.scheme_name,
    description: `${fund.scheme_name} past returns from 1 month to 5 years. Informational only — not investment advice.`,
  };
}

function ComparisonRow({ entry }: { entry: FundCategoryComparisonEntry }) {
  const isRating = entry.metric === "star_rating";
  const formatValue = (v: number) => (isRating ? `${v.toFixed(1)} / 5` : formatPercent(v));

  return (
    <li className="flex flex-col gap-1 border-b border-border/40 py-3 last:border-b-0">
      <div className="flex items-baseline justify-between">
        <span className="text-body text-text-primary">{entry.display_name}</span>
        <span className="tabular-nums text-body text-text-primary">
          {formatValue(entry.value)}
        </span>
      </div>
      <p className="text-label text-text-secondary">
        Beats {entry.percentile.toFixed(0)}% of {entry.peer_count} category peers · category median{" "}
        {formatValue(entry.peer_median)}
      </p>
    </li>
  );
}

export default async function FundDetailPage({ params }: PageProps) {
  const { id } = await params;
  const fund = await fetchFundDetail(id);

  if (!fund) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <h1 className="font-display text-section-heading text-text-primary">
          {fund.scheme_name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {fund.day_change_pct != null ? <Delta value={fund.day_change_pct} /> : null}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-label uppercase text-text-secondary">
            {fund.scheme_type ? <span>{fund.scheme_type}</span> : null}
            {fund.isin ? <span className="tabular-nums">{fund.isin}</span> : null}
            {fund.asset_size != null ? (
              <span className="tabular-nums">AUM {formatCurrency(fund.asset_size)} Cr</span>
            ) : null}
            {fund.as_of_date ? <span>as of {formatDate(fund.as_of_date)}</span> : null}
          </div>
        </div>
      </header>

      <section className="flex flex-col gap-4 pt-8" aria-labelledby="returns-heading">
        <h2 id="returns-heading" className="font-display text-card-heading text-text-primary">
          Past returns
        </h2>
        <FundReturns fund={fund} />
        {/* Stated once, plainly, next to the numbers it qualifies. */}
        <p className="text-body text-text-secondary">
          These are historical returns for the periods shown. Past performance
          does not indicate future results.
        </p>
      </section>

      <section className="flex flex-col gap-3 pt-8" aria-labelledby="rating-heading">
        <h2 id="rating-heading" className="font-display text-card-heading text-text-primary">
          Rating
        </h2>
        <PastPerformanceRating rating={fund.star_rating} showBasis />
      </section>

      {fund.nav_points > 0 ? (
        <section className="flex flex-col gap-3 pt-8" aria-labelledby="nav-heading">
          <h2 id="nav-heading" className="font-display text-card-heading text-text-primary">
            NAV history
          </h2>
          <NavChart history={fund.nav_history} />
        </section>
      ) : null}

      {fund.category_comparison.length > 0 ? (
        <section className="flex flex-col gap-3 pt-8" aria-labelledby="comparison-heading">
          <h2 id="comparison-heading" className="font-display text-card-heading text-text-primary">
            Compared to category: {fund.scheme_type}
          </h2>
          <ul className="flex flex-col">
            {fund.category_comparison.map((entry) => (
              <ComparisonRow key={entry.metric} entry={entry} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pt-8">
        <FundSipSimulator fund={fund} />
      </section>

      <Disclaimer />
    </main>
  );
}
