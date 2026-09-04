/**
 * Company detail page — BUILD_PLAN.md Prompt 5 + V2 Upgrade Phase 2.
 *
 * Server-rendered, per BUILD_PLAN's explicit instruction: this is the
 * page most likely to be linked and shared, so it needs real HTML and
 * real meta/OG tags rather than a client-side fetch behind a spinner.
 *
 * Header, action bar, and observations are persistently visible, while
 * the remaining sections are organized into 5 structured tabs via StockDetailTabs
 * with URL hash synchronization (#overview, #financials, etc.).
 */

import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";

import { CompanyActions } from "@/components/CompanyActions";
import { Disclaimer } from "@/components/Disclaimer";
import { Observations } from "@/components/Observations";
import { SnapshotHeader } from "@/components/SnapshotHeader";
import { StockDetailDossier } from "@/components/StockDetailDossier";
import {
  fetchCompanyAnalyst,
  fetchCompanyDetail,
  fetchCompanyForecasts,
  fetchCompanyForensics,
  fetchCompanySnapshotScores,
  fetchCompanyValuationBands,
  fetchCompanyValuationModels,
  fetchCompanyWhatChanged,
  fetchPriceSeries,
} from "@/lib/api";
import { parseSymbolFromSlug } from "@/lib/slugify";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    return { title: "Company Not Found" };
  }

  const description = [
    `${company.name} (${company.symbol})`,
    company.industry,
    "fundamentals, financials and shareholding data. Informational only — not investment advice.",
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    title: `${company.name} (${company.symbol})`,
    description,
    openGraph: {
      title: `${company.name} (${company.symbol})`,
      description,
      type: "website",
      siteName: "TheScreener",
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

  // Parallel server fetch of core company detail, price series, forensics, DCF model, valuation bands, analyst consensus, and forecasts.
  // Business segments (segmental_revenue.py) is deliberately not fetched here -- IndianAPI has no
  // structured segment revenue/EBIT/growth data (only prose segment names in the company overview
  // text), so that service's numbers are fabricated. Unwired pending a real data source; see
  // CHANGE_LEDGER.md Cycle 6.
  const [company, priceSeries, forensics, valuationModels, valuationBands, analyst, forecasts, whatChanged, snapshotScores] = await Promise.all([
    fetchCompanyDetail(symbol),
    fetchPriceSeries(symbol, "1y").catch(() => null),
    fetchCompanyForensics(symbol).catch(() => null),
    fetchCompanyValuationModels(symbol).catch(() => null),
    fetchCompanyValuationBands(symbol).catch(() => null),
    fetchCompanyAnalyst(symbol).catch(() => null),
    fetchCompanyForecasts(symbol).catch(() => null),
    fetchCompanyWhatChanged(symbol).catch(() => null),
    fetchCompanySnapshotScores(symbol).catch(() => null),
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
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, "\\u003c") }}
      />

      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-text-secondary">
        <Link href="/" className="hover:text-text-primary transition-colors">
          Home
        </Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <Link href="/screener" className="hover:text-text-primary transition-colors">
          Stocks
        </Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <span className="text-text-primary font-medium" aria-current="page">
          {company.symbol}
        </span>
      </nav>

      <SnapshotHeader company={company} />

      {/* Action buttons and neutral observations */}
      <div className="pt-4 pb-2 flex flex-col gap-4">
        <CompanyActions symbol={company.symbol} name={company.name} />
        <Observations
          observations={company.observations}
          roceThresholdPct={company.roce_observation_threshold_pct}
        />
      </div>

      {/* Full-Width Continuous Dossier with Sticky Horizontal Navigation */}
      <StockDetailDossier
        company={company}
        priceSeries={priceSeries}
        forensics={forensics}
        valuationModels={valuationModels}
        valuationBands={valuationBands}
        analyst={analyst}
        forecasts={forecasts}
        whatChanged={whatChanged}
        snapshotScores={snapshotScores}
      />

      <div className="mt-6">
        <Disclaimer />
      </div>
    </main>
  );
}
