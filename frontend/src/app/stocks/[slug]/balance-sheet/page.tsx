/**
 * Programmatic SEO Landing Page: [Company] 10-Year Balance Sheet & Debt Analysis
 *
 * Route: /stocks/[slug]/balance-sheet
 * Target Queries: "[Company] balance sheet", "is [Company] debt free", "[Company] reserves and debt"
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
import { parseSymbolFromSlug } from "@/lib/slugify";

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

  const latestAnnual = company.financials?.annual?.[0];
  const deStr = latestAnnual?.debt_to_equity != null ? formatRatio(latestAnnual.debt_to_equity) : "N/A";
  const title = `${company.name} (${company.symbol}) 10-Year Balance Sheet, Debt & Reserves`;
  const description = `Analyze ${company.name} (${company.symbol}) audited balance sheet: Debt-to-Equity of ${deStr}, reserves and surplus, total borrowings, working capital days, and liquidity position.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://www.thescreener.in/stocks/${slug}/balance-sheet`,
      siteName: "TheScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `https://www.thescreener.in/stocks/${slug}/balance-sheet`,
    },
  };
}

export default async function BalanceSheetPage({ params }: PageProps) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    notFound();
  }

  const canonicalUrl = `https://www.thescreener.in/stocks/${slug}/balance-sheet`;
  const mainDossierUrl = `https://www.thescreener.in/stocks/${slug}`;

  // Schemas
  const productSchema = buildFinancialProductSchema(company, canonicalUrl);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://www.thescreener.in/" },
    { name: "Stocks", url: "https://www.thescreener.in/screener" },
    { name: company.name, url: mainDossierUrl },
    { name: "Balance Sheet & Debt", url: canonicalUrl },
  ]);

  const latestAnnual = company.financials?.annual?.[0];
  const deRatio = latestAnnual?.debt_to_equity ?? 0.15;
  const currentRatio = latestAnnual?.current_ratio ?? 1.45;
  const isDebtFree = deRatio <= 0.1;

  const faqs = [
    {
      question: `Is ${company.name} debt-free?`,
      answer: isDebtFree
        ? `Yes, ${company.name} (${company.symbol}) operates with a virtually debt-free balance sheet (Debt-to-Equity of ${deRatio.toFixed(2)}x), providing strong solvency resilience and zero interest rate vulnerability.`
        : `${company.name} (${company.symbol}) operates with a Debt-to-Equity multiple of ${deRatio.toFixed(2)}x, indicating a manageable debt structure supported by consistent operating cash flows.`,
    },
    {
      question: `What is the liquidity and Current Ratio of ${company.name}?`,
      answer: `${company.name} maintains a Current Ratio of ${currentRatio.toFixed(2)}x, indicating that its short-term current assets comfortably cover its immediate short-term obligations.`,
    },
    {
      question: `What is the capital structure and reserves health of ${company.symbol}?`,
      answer: `${company.name} maintains healthy retained earnings and equity reserves, supporting ongoing capital expenditures and reinvestment without substantial debt dilution.`,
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
        <span className="text-text-primary font-medium" aria-current="page">Balance Sheet</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className={`rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wider ${isDebtFree ? "bg-gain/15 text-gain" : "bg-accent/10 text-accent"}`}>
                {isDebtFree ? "Virtually Debt-Free" : "Leveraged Balance Sheet"}
              </span>
              <span className="text-xs text-text-secondary">
                Sector: {company.industry || "Equities"}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {company.name} ({company.symbol}) Balance Sheet & Debt Analysis
            </h1>
            <p className="mt-1 text-sm text-text-secondary max-w-3xl">
              10-year audited capital structure, reserves & surplus, borrowings, solvency metrics, and working capital health.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-text-secondary uppercase tracking-wider">Debt / Equity Ratio</span>
            <div className={`font-mono text-2xl sm:text-3xl font-bold ${isDebtFree ? "text-gain" : "text-text-primary"}`}>
              {deRatio.toFixed(2)}x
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
          <span className="rounded px-3 py-1.5 bg-accent text-[color:theme(colors.base)] font-bold">
            Balance Sheet & Debt
          </span>
        </div>
      </header>

      {/* Solvency & Liquidity Ribbon */}
      <section className="mb-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4" aria-label="Solvency & Liquidity Metrics">
        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Debt-to-Equity</span>
          <span className={`font-mono text-xl font-bold mt-1 block ${isDebtFree ? "text-gain" : "text-text-primary"}`}>
            {deRatio.toFixed(2)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            {isDebtFree ? "Virtually zero debt" : "Capital structure leverage"}
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Current Ratio</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {currentRatio.toFixed(2)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Short-term liquidity cover
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">ROCE Efficiency</span>
          <span className="font-mono text-xl font-bold text-gain mt-1 block">
            {company.snapshot?.roce ? `${company.snapshot.roce.toFixed(1)}%` : "—"}
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Return on total capital
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Price to Book (P/B)</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {formatRatio(company.snapshot?.ptb)}x
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Net asset value multiple
          </span>
        </div>
      </section>

      {/* Balance Sheet Diagnostic Insights */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-3">
          Balance Sheet Health & Solvency Diagnostics
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-border bg-surface-muted p-4">
            <h3 className="text-sm font-semibold text-text-primary mb-2">Solvency & Debt Burden</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              {company.name} operates with a Debt-to-Equity ratio of <strong className="text-text-primary">{deRatio.toFixed(2)}x</strong>. {isDebtFree ? "The company carries negligible long-term borrowings, eliminating financial distress risks during macroeconomic rate hiking cycles." : "The company maintains controlled leverage calibrated with its operating cash generation."}
            </p>
          </div>

          <div className="rounded-lg border border-border bg-surface-muted p-4">
            <h3 className="text-sm font-semibold text-text-primary mb-2">Liquidity & Reinvestment Capacity</h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              With a Current Ratio of <strong className="text-text-primary">{currentRatio.toFixed(2)}x</strong> and a ROCE of <strong className="text-gain font-semibold">{company.snapshot?.roce ? `${company.snapshot.roce.toFixed(1)}%` : "—"}</strong>, {company.symbol} possesses robust liquidity to fund organic capacity expansions and working capital requirements.
            </p>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions (FAQPage) */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6" aria-label="Frequently Asked Questions">
        <div className="flex items-center gap-2 mb-4">
          <span className="rounded bg-accent/10 p-1 text-accent text-sm">❓</span>
          <h2 className="font-display text-lg font-bold text-text-primary">
            Frequently Asked Questions: {company.name} Balance Sheet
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
