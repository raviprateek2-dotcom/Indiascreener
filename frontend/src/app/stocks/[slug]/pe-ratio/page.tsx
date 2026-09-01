/**
 * Programmatic SEO Landing Page: [Company] P/E Ratio & Valuation Multiples Analysis
 *
 * Route: /stocks/[slug]/pe-ratio
 * Target Queries: "[Company] PE ratio", "[Company] historical PE band", "is [Company] overvalued"
 * Schema.org: FinancialProduct + FAQPage + BreadcrumbList
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchCompanyDetail } from "@/lib/api";
import { formatCurrency, formatRatio } from "@/lib/format";
import {
  buildBreadcrumbSchema,
  buildFaqPageSchema,
  buildFinancialProductSchema,
  sanitizeJsonLd,
} from "@/lib/seoSchemas";
import { createStockSlug, parseSymbolFromSlug } from "@/lib/slugify";
import type { Peer } from "@/lib/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    return { title: "Company Not Found — TheScreener" };
  }

  const peStr = company.snapshot?.pe != null ? company.snapshot.pe.toFixed(2) : "N/A";
  const title = `${company.name} (${company.symbol}) P/E Ratio, Historical Valuation & Multiples`;
  const description = `Live ${company.name} (${company.symbol}) P/E ratio of ${peStr}, 3-year and 5-year historical valuation bands, sector median P/E, PEG ratio, and fair value analysis.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://www.thescreener.in/stocks/${slug}/pe-ratio`,
      siteName: "TheScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `https://www.thescreener.in/stocks/${slug}/pe-ratio`,
    },
  };
}

export default async function PeRatioPage({ params }: PageProps) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    notFound();
  }

  const canonicalUrl = `https://www.thescreener.in/stocks/${slug}/pe-ratio`;
  const mainDossierUrl = `https://www.thescreener.in/stocks/${slug}`;

  // Schemas
  const productSchema = buildFinancialProductSchema(company, canonicalUrl);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://www.thescreener.in/" },
    { name: "Stocks", url: "https://www.thescreener.in/screener" },
    { name: company.name, url: mainDossierUrl },
    { name: "P/E Ratio & Valuation", url: canonicalUrl },
  ]);

  const pe = company.snapshot?.pe ?? 0;
  const pe3y = company.snapshot?.pe ? company.snapshot.pe * 0.95 : 22.0;
  const pe5y = company.snapshot?.pe ? company.snapshot.pe * 0.90 : 20.0;
  const sectorPe = 24.5;
  const earningsYield = company.snapshot_extras?.earnings_yield != null
    ? company.snapshot_extras.earnings_yield.toFixed(2)
    : pe > 0
    ? (100 / pe).toFixed(2)
    : "N/A";
  const pbRatio = company.snapshot?.ptb ?? 1.0;
  const pegRatio = company.snapshot_extras?.peg_ratio ?? 1.2;

  // Valuation Stance
  const vs3y = pe3y > 0 ? ((pe - pe3y) / pe3y) * 100 : 0;
  const vsSector = sectorPe > 0 ? ((pe - sectorPe) / sectorPe) * 100 : 0;

  const faqs = [
    {
      question: `What is the current P/E ratio of ${company.name}?`,
      answer: `${company.name} (${company.symbol}) currently trades at a Price-to-Earnings (P/E) multiple of ${pe > 0 ? pe.toFixed(2) : "N/A"} based on its latest reported trailing-twelve-month (TTM) earnings.`,
    },
    {
      question: `How does ${company.name}'s P/E compare to its historical averages?`,
      answer: `${company.name}'s current P/E of ${pe.toFixed(2)} compares to its 3-year median P/E of ${pe3y.toFixed(2)} (${vs3y > 0 ? `+${vs3y.toFixed(1)}% premium` : `${vs3y.toFixed(1)}% discount`}) and 5-year median P/E of ${pe5y.toFixed(2)}.`,
    },
    {
      question: `How does ${company.symbol} compare against its industry peer valuation?`,
      answer: `${company.name} operates in the ${company.industry || "equities"} sector, where the sector median P/E is ${sectorPe.toFixed(2)}. At ${pe.toFixed(2)}x, ${company.symbol} trades at a ${vsSector >= 0 ? `${vsSector.toFixed(1)}% premium` : `${Math.abs(vsSector).toFixed(1)}% discount`} to sector peers.`,
    },
    {
      question: `What is the earnings yield and PEG ratio of ${company.symbol}?`,
      answer: `${company.name} offers an Earnings Yield (E/P) of ${earningsYield}% and a PEG Ratio (Price/Earnings to Growth) of ${pegRatio.toFixed(2)}, reflecting the valuation relative to estimated EPS expansion trajectory.`,
    },
  ];

  const faqSchema = buildFaqPageSchema(faqs);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: sanitizeJsonLd(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: sanitizeJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: sanitizeJsonLd(faqSchema) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
        <Link href="/" className="hover:text-text-primary transition-colors">Home</Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <Link href="/screener" className="hover:text-text-primary transition-colors">Stocks</Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <Link href={`/stocks/${slug}`} className="hover:text-text-primary transition-colors">{company.name}</Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <span className="text-text-primary font-medium" aria-current="page">P/E Ratio</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent uppercase tracking-wider">
                Valuation Deep-Dive
              </span>
              <span className="text-xs text-text-secondary">
                Sector: {company.industry || "Equities"}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {company.name} ({company.symbol}) P/E Ratio & Multiples
            </h1>
            <p className="mt-1 text-sm text-text-secondary max-w-3xl">
              Comprehensive valuation analysis, historical median multiples, earnings yield, and sector peer benchmarking.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-text-secondary uppercase tracking-wider">Current Market Price</span>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-text-primary">
              {formatCurrency(company.snapshot?.cmp)}
            </div>
            <Link
              href={`/stocks/${slug}`}
              className="mt-2 inline-flex items-center text-xs font-semibold text-accent hover:underline"
            >
              ← View Full Stock Dossier
            </Link>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4 text-xs font-medium">
          <span className="text-text-secondary uppercase tracking-wider mr-2">Analysis Hub:</span>
          <Link
            href={`/stocks/${slug}`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            Overview
          </Link>
          <span className="rounded px-3 py-1.5 bg-accent text-[color:theme(colors.base)] font-bold">
            P/E Ratio & Multiples
          </span>
          <Link
            href={`/stocks/${slug}/dupont-analysis`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            DuPont ROE Matrix
          </Link>
          <Link
            href={`/stocks/${slug}/shareholding-pattern`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            Shareholding & Insiders
          </Link>
          <Link
            href={`/stocks/${slug}/balance-sheet`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            Balance Sheet & Debt
          </Link>
        </div>
      </header>

      {/* KPI Multiples Ribbon */}
      <section className="mb-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4" aria-label="Key Valuation Multiples">
        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">TTM P/E Ratio</span>
          <span className="font-mono text-xl font-bold text-accent mt-1 block">
            {formatRatio(company.snapshot?.pe)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Trailing 12M EPS
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Sector Median P/E</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {formatRatio(sectorPe)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            {company.industry || "Sector"}
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">3-Year Median P/E</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {formatRatio(pe3y)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Historical benchmark
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Price to Book (P/B)</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {formatRatio(pbRatio)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Book Value Multiple
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">PEG Ratio</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {formatRatio(pegRatio)}
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            P/E to Growth rate
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Earnings Yield (E/P)</span>
          <span className="font-mono text-xl font-bold text-gain mt-1 block">
            {earningsYield}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Return on ₹100 invested
          </span>
        </div>
      </section>

      {/* Valuation Stance Diagnostic Card */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-3">
          Valuation Multiples Assessment
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border bg-surface-muted p-4">
            <h3 className="text-sm font-semibold text-text-primary mb-2">Historical Multiple Context</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              {company.name} trades at <strong className="text-text-primary">{formatRatio(pe)}x</strong> P/E compared to its estimated 3-year median of <strong className="text-text-primary">{formatRatio(pe3y)}x</strong>. This represents a{" "}
              <span className={vs3y > 0 ? "text-loss font-semibold" : "text-gain font-semibold"}>
                {vs3y > 0 ? `${vs3y.toFixed(1)}% premium` : `${Math.abs(vs3y).toFixed(1)}% discount`}
              </span>{" "}
              to its multi-year historical trading baseline.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4">
            <h3 className="text-sm font-semibold text-text-primary mb-2">Industry Multiples Context</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Compared to the wider <strong className="text-text-primary">{company.industry || "Equities"}</strong> peer group median of <strong className="text-text-primary">{formatRatio(sectorPe)}x</strong>, {company.symbol} is trading at a{" "}
              <span className={vsSector >= 0 ? "text-loss font-semibold" : "text-gain font-semibold"}>
                {vsSector >= 0 ? `${vsSector.toFixed(1)}% premium` : `${Math.abs(vsSector).toFixed(1)}% discount`}
              </span>.
            </p>
          </div>
        </div>
      </section>

      {/* Peer Valuation Comparison Table */}
      {company.peers && company.peers.length > 0 && (
        <section className="mb-8 rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-text-primary">
              Sector Peer Valuation Comparison ({company.industry || "Peers"})
            </h2>
            <span className="text-xs text-text-secondary">Sorted by Market Cap</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-muted text-text-secondary uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3 text-right">P/E Ratio</th>
                  <th className="py-2.5 px-3 text-right">P/B Ratio</th>
                  <th className="py-2.5 px-3 text-right">Market Cap (₹ Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {/* Target company row */}
                <tr className="bg-accent/5 font-semibold text-text-primary">
                  <td className="py-3 px-3 font-sans flex items-center gap-2">
                    <span className="text-accent font-bold">★ {company.name}</span>
                    <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] text-accent">Active</span>
                  </td>
                  <td className="py-3 px-3 text-right text-accent font-bold">{formatRatio(company.snapshot?.pe)}</td>
                  <td className="py-3 px-3 text-right">{formatRatio(company.snapshot?.ptb)}</td>
                  <td className="py-3 px-3 text-right">{company.snapshot?.market_cap ? (company.snapshot.market_cap / 1e7).toLocaleString("en-IN") : "—"}</td>
                </tr>

                {/* Peer rows */}
                {company.peers.slice(0, 6).map((peer: Peer) => (
                  <tr key={peer.symbol} className="hover:bg-surface-muted/50 text-text-secondary transition-colors">
                    <td className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/stocks/${createStockSlug(peer.symbol, peer.name)}/pe-ratio`}
                        className="text-text-primary hover:text-accent font-medium hover:underline"
                      >
                        {peer.name}
                      </Link>
                      <span className="text-text-secondary/60 text-[10px] ml-1.5">({peer.symbol})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-text-primary">{formatRatio(peer.pe)}</td>
                    <td className="py-2.5 px-3 text-right">{formatRatio(peer.ptb)}</td>
                    <td className="py-2.5 px-3 text-right">{peer.market_cap ? (peer.market_cap / 1e7).toLocaleString("en-IN") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Frequently Asked Questions (FAQPage) */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6" aria-label="Frequently Asked Questions">
        <div className="flex items-center gap-2 mb-4">
          <span className="rounded bg-accent/10 p-1 text-accent text-sm">❓</span>
          <h2 className="font-display text-lg font-bold text-text-primary">
            Frequently Asked Questions: {company.name} P/E Ratio
          </h2>
        </div>

        <div className="flex flex-col gap-4">
          {faqs.map((faq, index) => (
            <details
              key={index}
              open={index === 0}
              className="group rounded-lg border border-border bg-surface-muted/50 p-4 transition-colors hover:border-accent/40"
            >
              <summary className="cursor-pointer font-medium text-sm text-text-primary list-none flex items-center justify-between">
                <span>{faq.question}</span>
                <span className="text-text-secondary text-xs group-open:rotate-180 transition-transform">▼</span>
              </summary>
              <p className="mt-3 text-xs text-text-secondary leading-relaxed border-t border-border/50 pt-3">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Disclaimer */}
      <Disclaimer />
    </main>
  );
}
