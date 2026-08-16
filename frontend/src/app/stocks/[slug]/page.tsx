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
import Link from "next/link";
import type { Metadata } from "next";

import { CompanyActions } from "@/components/CompanyActions";
import { Announcements } from "@/components/Announcements";
import { CorporateActionsTimeline } from "@/components/CorporateActionsTimeline";
import { Disclaimer } from "@/components/Disclaimer";
import { DividendHistory } from "@/components/DividendHistory";
import { NewsFeed } from "@/components/NewsFeed";
import { Observations } from "@/components/Observations";
import { PeerComparison } from "@/components/PeerComparison";
import { SnapshotExtrasSection } from "@/components/SnapshotExtras";
import { SnapshotHeader } from "@/components/SnapshotHeader";

import {
  PriceChart,
  FinancialsTable,
  DuPontBreakdown,
  ShareholdingTrend,
  ValuationHistory
} from "@/components/ClientDynamicComponents";
import { fetchCompanyDetail, fetchPriceSeries } from "@/lib/api";

type PageProps = {
  params: Promise<{ slug: string }>;
};

function parseSymbolFromSlug(slug: string): string {
  // If the slug is "TCS-tata-consultancy-services", it will return "TCS"
  // If the slug is just "TCS", it will return "TCS"
  return slug.split("-")[0].toUpperCase();
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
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
      siteName: "IndiScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary",
      title: `${company.name} (${company.symbol})`,
      description,
    },
  };
}

export default async function CompanyDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  // Fetched together rather than sequentially -- the chart's first
  // render shouldn't wait on the detail request to finish.
  const [company, priceSeries] = await Promise.all([
    fetchCompanyDetail(symbol),
    fetchPriceSeries(symbol, "1y"),
  ]);

  if (!company) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: company.name,
    tickerSymbol: company.symbol,
    url: `https://indiscreener.com/stocks/${slug}`,
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://indiscreener.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Stocks",
        item: "https://indiscreener.com/screener",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: company.name,
        item: `https://indiscreener.com/stocks/${slug}`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />

      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex items-center space-x-2 text-sm text-text-secondary">
          <li>
            <Link href="/" className="hover:text-text-primary transition-colors">
              Home
            </Link>
          </li>
          <li>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
          </li>
          <li>
            <Link href="/screener" className="hover:text-text-primary transition-colors">
              Stocks
            </Link>
          </li>
          <li>
            <span aria-hidden="true" className="mx-2">
              /
            </span>
          </li>
          <li className="text-text-primary font-medium" aria-current="page">
            {company.symbol}
          </li>
        </ol>
      </nav>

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
      <SnapshotExtrasSection extras={company.snapshot_extras} />
      <DuPontBreakdown dupont={company.dupont} />
      <ShareholdingTrend shareholding={company.shareholding} />
      <ValuationHistory
        history={company.valuation_history}
        computed={company.valuation_history_computed}
      />
      <DividendHistory records={company.dividend_history} />
      <Announcements records={company.announcements} />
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
