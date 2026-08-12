/**
 * Company detail page — BUILD_PLAN.md Prompt 5.
 *
 * Server-rendered, per BUILD_PLAN's explicit instruction: this is the
 * page most likely to be linked and shared, so it needs real HTML and
 * real meta/OG tags rather than a client-side fetch behind a spinner.
 *
 * Sections land one at a time (snapshot header first). The remaining
 * ones — financials, DuPont, shareholding, valuation history, corporate
 * actions, news, peers, custom compare, candlestick chart — are already
 * served by the API and get added with their own components.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { CompanyActions } from "@/components/CompanyActions";
import { CorporateActionsTimeline } from "@/components/CorporateActionsTimeline";
import { Disclaimer } from "@/components/Disclaimer";
import { DuPontBreakdown } from "@/components/DuPontBreakdown";
import { NewsFeed } from "@/components/NewsFeed";
import { Observations } from "@/components/Observations";
import { PeerComparison } from "@/components/PeerComparison";
import { PriceChart } from "@/components/PriceChart";
import { FinancialsTable } from "@/components/FinancialsTable";
import { ShareholdingTrend } from "@/components/ShareholdingTrend";
import { SnapshotHeader } from "@/components/SnapshotHeader";
import { ValuationHistory } from "@/components/ValuationHistory";
import { fetchCompanyDetail, fetchPriceSeries } from "@/lib/api";

type PageProps = {
  params: Promise<{ symbol: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { symbol } = await params;
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    return { title: "Company not found · IndiScreener" };
  }

  // Deliberately factual and free of any signal language — this text is
  // what gets syndicated into link previews, and CLAUDE.md rule 4's
  // informational-only posture has to hold there too, where the on-page
  // disclaimer isn't visible.
  const description = [
    `${company.name} (${company.symbol})`,
    company.industry,
    "fundamentals, financials and shareholding data. Informational only — not investment advice.",
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title: `${company.name} (${company.symbol}) · IndiScreener`,
    description,
    openGraph: {
      title: `${company.name} (${company.symbol})`,
      description,
      type: "website",
    },
  };
}

export default async function CompanyDetailPage({ params }: PageProps) {
  const { symbol } = await params;
  // Fetched together rather than sequentially -- the chart's first
  // render shouldn't wait on the detail request to finish.
  const [company, priceSeries] = await Promise.all([
    fetchCompanyDetail(symbol),
    fetchPriceSeries(symbol, "1y"),
  ]);

  if (!company) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <SnapshotHeader company={company} />

      {/* A client island on a server-rendered page: only this strip is
          interactive, so the HTML a crawler receives is unchanged. */}
      <div className="pt-6">
        <CompanyActions symbol={company.symbol} name={company.name} />
      </div>
      <Observations
        observations={company.observations}
        roceThresholdPct={company.roce_observation_threshold_pct}
      />
      <PriceChart symbol={company.symbol} initialSeries={priceSeries} />
      <FinancialsTable financials={company.financials} />
      <DuPontBreakdown dupont={company.dupont} />
      <ShareholdingTrend shareholding={company.shareholding} />
      <ValuationHistory
        history={company.valuation_history}
        computed={company.valuation_history_computed}
      />
      <CorporateActionsTimeline actions={company.corporate_actions} />
      <PeerComparison
        peers={company.peers}
        industry={company.industry}
        percentiles={company.peer_percentiles}
      />
      <NewsFeed news={company.news} />
      <Disclaimer />
    </main>
  );
}
