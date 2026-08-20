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
import { StockDetailTabs } from "@/components/StockDetailTabs";
import {
  fetchCompanyAnalyst,
  fetchCompanyDetail,
  fetchCompanyForecasts,
  fetchCompanyForensics,
  fetchCompanySegments,
  fetchCompanyValuationBands,
  fetchCompanyValuationModels,
  fetchPriceSeries,
} from "@/lib/api";

type PageProps = {
  params: Promise<{ slug: string }>;
};

function parseSymbolFromSlug(slug: string): string {
  const decoded = decodeURIComponent(slug).trim();
  const parts = decoded.split(/-(?=[a-z])/);
  return (parts[0] || decoded).toUpperCase();
}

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

  // Parallel server fetch of core company detail, price series, forensics, DCF model, valuation bands, analyst consensus, forecasts, and business segments
  const [company, priceSeries, forensics, valuationModels, valuationBands, analyst, forecasts, segments] = await Promise.all([
    fetchCompanyDetail(symbol),
    fetchPriceSeries(symbol, "1y").catch(() => null),
    fetchCompanyForensics(symbol).catch(() => null),
    fetchCompanyValuationModels(symbol).catch(() => null),
    fetchCompanyValuationBands(symbol).catch(() => null),
    fetchCompanyAnalyst(symbol).catch(() => null),
    fetchCompanyForecasts(symbol).catch(() => null),
    fetchCompanySegments(symbol).catch(() => null),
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
    <main id="main-content" className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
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

      {/* Tabbed sections */}
      <StockDetailTabs
        company={company}
        priceSeries={priceSeries}
        forensics={forensics}
        valuationModels={valuationModels}
        valuationBands={valuationBands}
        analyst={analyst}
        forecasts={forecasts}
        segments={segments}
      />

      <div className="mt-12">
        <Disclaimer />
      </div>
    </main>
  );
}
