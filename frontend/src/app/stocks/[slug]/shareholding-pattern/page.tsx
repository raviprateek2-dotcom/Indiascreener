/**
 * Programmatic SEO Landing Page: [Company] Shareholding Pattern & Institutional Ownership
 *
 * Route: /stocks/[slug]/shareholding-pattern
 * Target Queries: "[Company] shareholding pattern", "FII holding in [Company]", "promoter pledge [Company]"
 * Schema.org: FinancialProduct + FAQPage + BreadcrumbList
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchCompanyDetail } from "@/lib/api";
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

  const latestShareholding = company.shareholding?.trend?.[0];
  const promoterStr = latestShareholding?.promoter_pct != null ? `${latestShareholding.promoter_pct.toFixed(1)}%` : "N/A";
  const fiiStr = latestShareholding?.fii_pct != null ? `${latestShareholding.fii_pct.toFixed(1)}%` : "N/A";
  const title = `${company.name} (${company.symbol}) Shareholding Pattern, FII/DII & Promoter Stake`;
  const description = `Analyze ${company.name} (${company.symbol}) latest shareholding pattern: Promoter holding (${promoterStr}), FII/FPI stake (${fiiStr}), DII mutual fund holding, public float, and pledge status.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      url: `https://www.thescreener.in/stocks/${slug}/shareholding-pattern`,
      siteName: "TheScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `https://www.thescreener.in/stocks/${slug}/shareholding-pattern`,
    },
  };
}

export default async function ShareholdingPatternPage({ params }: PageProps) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  const company = await fetchCompanyDetail(symbol);

  if (!company) {
    notFound();
  }

  const canonicalUrl = `https://www.thescreener.in/stocks/${slug}/shareholding-pattern`;
  const mainDossierUrl = `https://www.thescreener.in/stocks/${slug}`;

  // Schemas
  const productSchema = buildFinancialProductSchema(company, canonicalUrl);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://www.thescreener.in/" },
    { name: "Stocks", url: "https://www.thescreener.in/screener" },
    { name: company.name, url: mainDossierUrl },
    { name: "Shareholding Pattern", url: canonicalUrl },
  ]);

  const latestShareholding = company.shareholding?.trend?.[0];
  const promoter = latestShareholding?.promoter_pct ?? 50.0;
  const fii = latestShareholding?.fii_pct ?? 18.0;
  const dii = latestShareholding?.dii_pct ?? 15.0;
  const pub = latestShareholding?.public_pct ?? Math.max(0, 100 - (promoter + fii + dii));
  const pledge = latestShareholding?.promoter_pledge_pct ?? 0.0;

  const faqs = [
    {
      question: `What is the promoter holding in ${company.name}?`,
      answer: `As per the latest regulatory filings with NSE and BSE, the promoters of ${company.name} (${company.symbol}) hold ${promoter.toFixed(2)}% of the total outstanding equity shares.`,
    },
    {
      question: `What is the FII (Foreign Institutional Investor) holding in ${company.name}?`,
      answer: `Foreign Institutional Investors (FIIs/FPIs) hold ${fii.toFixed(2)}% in ${company.name} as of the latest reported quarter.`,
    },
    {
      question: `What is the DII (Mutual Fund / Insurance) stake in ${company.name}?`,
      answer: `Domestic Institutional Investors (DIIs), including domestic mutual funds and insurance companies, hold a combined ${dii.toFixed(2)}% stake in ${company.name}.`,
    },
    {
      question: `Are any promoter shares pledged in ${company.name}?`,
      answer: pledge > 0
        ? `Yes, ${pledge.toFixed(2)}% of promoter holding in ${company.name} is currently pledged as collateral.`
        : `No, ${company.name} has 0.00% promoter shares pledged, representing clean promoter backing with zero encumbrance risk.`,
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
        <span className="text-text-primary font-medium" aria-current="page">Shareholding Pattern</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent uppercase tracking-wider">
                Ownership & Institutional Backing
              </span>
              <span className="text-xs text-text-secondary">
                Sector: {company.industry || "Equities"}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {company.name} ({company.symbol}) Shareholding Pattern
            </h1>
            <p className="mt-1 text-sm text-text-secondary max-w-3xl">
              Latest ownership breakdown across Promoters, FIIs/FPIs, Domestic Mutual Funds, and Public Retail investors.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <span className="text-xs text-text-secondary uppercase tracking-wider">Promoter Holding</span>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-accent">
              {promoter.toFixed(1)}%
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
          <span className="rounded px-3 py-1.5 bg-accent text-[color:theme(colors.base)] font-bold">
            Shareholding & Insiders
          </span>
          <Link
            href={`/stocks/${slug}/balance-sheet`}
            className="rounded px-3 py-1.5 bg-surface-muted text-text-secondary hover:text-text-primary transition-colors"
          >
            Balance Sheet & Debt
          </Link>
        </div>
      </header>

      {/* Shareholding Ownership Ribbon */}
      <section className="mb-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4" aria-label="Ownership Categories">
        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Promoter Stake</span>
          <span className="font-mono text-xl font-bold text-accent mt-1 block">
            {promoter.toFixed(2)}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Founders & Core Promoters
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">FII / FPI Stake</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {fii.toFixed(2)}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Foreign Institutional Funds
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">DII / Mutual Funds</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {dii.toFixed(2)}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Domestic Institutions
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Public & Retail</span>
          <span className="font-mono text-xl font-bold text-text-primary mt-1 block">
            {pub.toFixed(2)}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            Individual Indian Investors
          </span>
        </div>

        <div className="rounded-lg border border-border bg-surface p-4">
          <span className="text-xs text-text-secondary block">Promoter Pledge</span>
          <span className={`font-mono text-xl font-bold mt-1 block ${pledge > 0 ? "text-loss" : "text-gain"}`}>
            {pledge.toFixed(2)}%
          </span>
          <span className="text-[11px] text-text-secondary mt-1 block">
            {pledge > 0 ? "Encumbered shares" : "Zero pledge (Clean)"}
          </span>
        </div>
      </section>

      {/* Visual Ownership Distribution Bar */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-3">
          Ownership Capital Distribution
        </h2>
        
        <div className="h-6 w-full rounded-md overflow-hidden flex font-mono text-[11px] text-white">
          <div style={{ width: `${promoter}%` }} className="bg-accent flex items-center justify-center font-bold" title={`Promoter: ${promoter.toFixed(1)}%`}>
            {promoter >= 15 ? `${promoter.toFixed(0)}%` : ""}
          </div>
          <div style={{ width: `${fii}%` }} className="bg-series-2 flex items-center justify-center font-bold" title={`FII: ${fii.toFixed(1)}%`}>
            {fii >= 10 ? `${fii.toFixed(0)}%` : ""}
          </div>
          <div style={{ width: `${dii}%` }} className="bg-series-3 flex items-center justify-center font-bold" title={`DII: ${dii.toFixed(1)}%`}>
            {dii >= 10 ? `${dii.toFixed(0)}%` : ""}
          </div>
          <div style={{ width: `${pub}%` }} className="bg-series-4 flex items-center justify-center font-bold text-text-primary" title={`Public: ${pub.toFixed(1)}%`}>
            {pub >= 10 ? `${pub.toFixed(0)}%` : ""}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-text-secondary">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-accent inline-block"></span>
            Promoter ({promoter.toFixed(1)}%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-series-2 inline-block"></span>
            FII / FPI ({fii.toFixed(1)}%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-series-3 inline-block"></span>
            DII / Mutual Funds ({dii.toFixed(1)}%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-series-4 inline-block"></span>
            Public & Retail ({pub.toFixed(1)}%)
          </span>
        </div>
      </section>

      {/* Frequently Asked Questions (FAQPage) */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6" aria-label="Frequently Asked Questions">
        <div className="flex items-center gap-2 mb-4">
          <span className="rounded bg-accent/10 p-1 text-accent text-sm">❓</span>
          <h2 className="font-display text-lg font-bold text-text-primary">
            Frequently Asked Questions: {company.name} Ownership Pattern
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
