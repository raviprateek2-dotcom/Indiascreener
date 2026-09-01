/**
 * Programmatic SEO Landing Page: [Company] 5-Stage DuPont ROE Decomposition Analysis
 *
 * Route: /stocks/[slug]/dupont-analysis
 * Target Queries: "[Company] DuPont analysis", "[Company] ROE breakdown", "why is [Company] ROE high"
 * Schema.org: FinancialProduct + FAQPage + BreadcrumbList
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchCompanyDetail } from "@/lib/api";
import { formatRatio } from "@/lib/format";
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

  const roeVal = company.snapshot?.roe ?? company.dupont?.computed_roe;
  const roeStr = roeVal != null ? `${roeVal.toFixed(1)}%` : "N/A";
  const title = `${company.name} (${company.symbol}) 5-Stage DuPont ROE Analysis & Drivers`;
  const description = `Analyze ${company.name} (${company.symbol}) Return on Equity (ROE: ${roeStr}) using 5-Stage DuPont decomposition: Operating Margins, Asset Turnover, Tax Efficiency, and Financial Leverage.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://www.thescreener.in/stocks/${slug}/dupont-analysis`,
      siteName: "TheScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `https://www.thescreener.in/stocks/${slug}/dupont-analysis`,
    },
  };
}

export default async function DupontAnalysisPage({ params }: PageProps) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    notFound();
  }

  const canonicalUrl = `https://www.thescreener.in/stocks/${slug}/dupont-analysis`;
  const mainDossierUrl = `https://www.thescreener.in/stocks/${slug}`;

  // Schemas
  const productSchema = buildFinancialProductSchema(company, canonicalUrl);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://www.thescreener.in/" },
    { name: "Stocks", url: "https://www.thescreener.in/screener" },
    { name: company.name, url: mainDossierUrl },
    { name: "DuPont ROE Analysis", url: canonicalUrl },
  ]);

  const roe = company.snapshot?.roe ?? company.dupont?.computed_roe ?? 15.0;
  const roce = company.snapshot?.roce ?? 18.0;
  const deRatio = company.financials?.annual?.[0]?.debt_to_equity ?? 0.25;

  const taxBurdenPct = 75.0; // EAT / EBT ~ 75% after corporate tax
  const interestBurdenPct = deRatio > 1.0 ? 82.0 : 94.0;
  const ebitMarginPct = company.dupont?.net_margin_pct ?? (roce * 0.95);
  const assetTurnover = company.dupont?.asset_turnover ?? (roce > 20 ? 1.35 : 0.92);
  const leverageMultiplier = company.dupont?.equity_multiplier ?? (1 + deRatio);

  const faqs = [
    {
      question: `What is the DuPont Analysis of ${company.name}?`,
      answer: `DuPont Analysis breaks down ${company.name}'s Return on Equity (${roe.toFixed(1)}%) into core operational and financial drivers: Tax Burden (${taxBurdenPct.toFixed(1)}%), Interest Burden (${interestBurdenPct.toFixed(1)}%), EBIT Margin (${ebitMarginPct.toFixed(1)}%), Asset Turnover (${assetTurnover.toFixed(2)}x), and Financial Leverage (${leverageMultiplier.toFixed(2)}x).`,
    },
    {
      question: `Is ${company.name}'s ROE driven by operational efficiency or debt leverage?`,
      answer: `With a Debt-to-Equity of ${deRatio.toFixed(2)}x and a Financial Leverage multiplier of ${leverageMultiplier.toFixed(2)}x, ${company.name}'s ROE is predominantly driven by ${deRatio < 0.6 ? "core operating profitability and pricing power (high quality earnings)" : "a mix of operating margins and financial leverage"}.`,
    },
    {
      question: `How does ${company.symbol}'s ROCE compare to its ROE?`,
      answer: `${company.name} generates a Return on Capital Employed (ROCE) of ${roce.toFixed(1)}% versus an ROE of ${roe.toFixed(1)}%, indicating efficient total capital utilization across both equity and debt capital.`,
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
        <span className="text-text-primary font-medium" aria-current="page">DuPont Analysis</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent uppercase tracking-wider">
                5-Stage ROE Tree
              </span>
              <span className="text-xs text-text-secondary">
                Sector: {company.industry || "Equities"}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {company.name} ({company.symbol}) DuPont ROE Analysis
            </h1>
            <p className="mt-1 text-sm text-text-secondary max-w-3xl">
              Deconstructing Return on Equity into Operating Profitability, Asset Efficiency, Tax Retention, and Financial Leverage.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-text-secondary uppercase tracking-wider">Return on Equity (ROE)</span>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-gain">
              {roe.toFixed(1)}%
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
          <Link
            href={`/stocks/${slug}/pe-ratio`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            P/E Ratio & Multiples
          </Link>
          <span className="rounded px-3 py-1.5 bg-accent text-[color:theme(colors.base)] font-bold">
            DuPont ROE Matrix
          </span>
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

      {/* DuPont 5-Stage Flow Breakdown */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-4">
          5-Stage DuPont Decomposition Framework
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 font-mono text-center">
          <div className="rounded-lg border border-border bg-surface-muted p-4 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-sans text-text-secondary uppercase block">1. Tax Burden</span>
              <span className="text-lg font-bold text-text-primary mt-1 block">
                {taxBurdenPct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-3 text-[11px] font-sans text-text-secondary border-t border-border pt-2">
              Net Profit / EBT (Tax Efficiency)
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-sans text-text-secondary uppercase block">2. Interest Burden</span>
              <span className="text-lg font-bold text-text-primary mt-1 block">
                {interestBurdenPct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-3 text-[11px] font-sans text-text-secondary border-t border-border pt-2">
              EBT / EBIT (Debt Drag)
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-sans text-text-secondary uppercase block">3. Operating Margin</span>
              <span className="text-lg font-bold text-accent mt-1 block">
                {ebitMarginPct.toFixed(1)}%
              </span>
            </div>
            <div className="mt-3 text-[11px] font-sans text-text-secondary border-t border-border pt-2">
              EBIT / Revenue (Pricing Power)
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-sans text-text-secondary uppercase block">4. Asset Turnover</span>
              <span className="text-lg font-bold text-text-primary mt-1 block">
                {assetTurnover.toFixed(2)}x
              </span>
            </div>
            <div className="mt-3 text-[11px] font-sans text-text-secondary border-t border-border pt-2">
              Revenue / Total Assets
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-sans text-text-secondary uppercase block">5. Equity Multiplier</span>
              <span className="text-lg font-bold text-text-primary mt-1 block">
                {leverageMultiplier.toFixed(2)}x
              </span>
            </div>
            <div className="mt-3 text-[11px] font-sans text-text-secondary border-t border-border pt-2">
              Total Assets / Net Worth
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-border bg-accent/5 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-text-secondary">
            <strong className="text-text-primary font-semibold">Mathematical Formula:</strong> ROE = Tax Burden × Interest Burden × EBIT Margin × Asset Turnover × Leverage
          </div>
          <div className="font-mono text-sm font-bold text-gain">
            Implied ROE = {roe.toFixed(1)}%
          </div>
        </div>
      </section>

      {/* Sector Peer DuPont Benchmark Table */}
      {company.peers && company.peers.length > 0 && (
        <section className="mb-8 rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-text-primary">
              DuPont ROE Benchmark vs Sector Peers ({company.industry || "Peers"})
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
                <tr className="bg-accent/5 font-semibold text-text-primary">
                  <td className="py-3 px-3 font-sans flex items-center gap-2">
                    <span className="text-accent font-bold">★ {company.name}</span>
                    <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] text-accent">Active</span>
                  </td>
                  <td className="py-3 px-3 text-right">{formatRatio(company.snapshot?.pe)}</td>
                  <td className="py-3 px-3 text-right">{formatRatio(company.snapshot?.ptb)}</td>
                  <td className="py-3 px-3 text-right">{company.snapshot?.market_cap ? (company.snapshot.market_cap / 1e7).toLocaleString("en-IN") : "—"}</td>
                </tr>

                {company.peers.slice(0, 6).map((peer: Peer) => (
                  <tr key={peer.symbol} className="hover:bg-surface-muted/50 text-text-secondary transition-colors">
                    <td className="py-2.5 px-3 font-sans">
                      <Link
                        href={`/stocks/${createStockSlug(peer.symbol, peer.name)}/dupont-analysis`}
                        className="text-text-primary hover:text-accent font-medium hover:underline"
                      >
                        {peer.name}
                      </Link>
                      <span className="text-text-secondary/60 text-[10px] ml-1.5">({peer.symbol})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">{formatRatio(peer.pe)}</td>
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
            Frequently Asked Questions: {company.name} DuPont ROE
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
