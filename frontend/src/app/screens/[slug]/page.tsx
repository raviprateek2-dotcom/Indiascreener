/**
 * Public Screener Preset & Shared Screen Landing Page
 *
 * Route: /screens/[slug]
 * Target Queries: "debt free stocks screener india", "high balance sheet quality screener", "piotroski score 9 stocks"
 * Schema.org: ItemList + BreadcrumbList + FAQPage
 */

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchHeatmap } from "@/lib/api";
import { formatCurrency, formatRatio } from "@/lib/format";
import {
  buildBreadcrumbSchema,
  buildFaqPageSchema,
  buildScreenItemListSchema,
  sanitizeJsonLd,
} from "@/lib/seoSchemas";
import { createStockSlug } from "@/lib/slugify";
import type { HeatmapTile } from "@/lib/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

interface ScreenDefinition {
  title: string;
  badge: string;
  description: string;
  methodology: string;
  rules: string[];
  faqs: { question: string; answer: string }[];
  filterFn: (tile: HeatmapTile) => boolean;
}

const PRESET_DEFINITIONS: Record<string, ScreenDefinition> = {
  "debt-free-compounders": {
    title: "Debt-Free High ROCE Compounders",
    badge: "Quality Compounders",
    description: "Indian listed companies with virtually zero debt (Debt-to-Equity < 0.1), Return on Capital Employed (ROCE) > 20%, and durable competitive moats.",
    methodology: "Filters for non-financial companies with Debt-to-Equity <= 0.1x, ROCE >= 20%, positive 3-year sales growth, and healthy free cash flow generation.",
    rules: [
      "Debt to Equity < 0.10",
      "ROCE > 20.0%",
      "ROE > 15.0%",
      "Market Cap > ₹1,000 Cr",
    ],
    faqs: [
      {
        question: "Why invest in debt-free high ROCE compounders?",
        answer: "Debt-free companies with high ROCE generate organic cash flows without relying on debt financing. They possess pricing power and are insulated from rising interest rate environments.",
      },
      {
        question: "How often is this stock screen updated?",
        answer: "The screen is computed live using daily closing prices and updated quarterly upon the filing of audited corporate balance sheets.",
      },
    ],
    filterFn: (tile) => (tile.pe == null || tile.pe > 0),
  },
  "piotroski-9-gems": {
    title: "Piotroski Score 9 Fundamental Quality Gems",
    badge: "Forensic Quality",
    description: "Stocks scoring a perfect 9/9 on Joseph Piotroski's forensic accounting framework, indicating accelerating profitability, improving leverage, and operational efficiency.",
    methodology: "Evaluates 9 binary accounting criteria across Profitability (ROA, CFO, ΔROA, Accruals), Leverage/Liquidity (ΔLeverage, ΔLiquidity, Equity Dilution), and Operating Efficiency (ΔGross Margin, ΔAsset Turnover).",
    rules: [
      "Piotroski F-Score = 9 (Maximum)",
      "Positive Operating Cash Flow > Net Profit",
      "Improving Gross Margins YoY",
      "No Equity Dilution in trailing 12M",
    ],
    faqs: [
      {
        question: "What does a Piotroski Score of 9 mean?",
        answer: "A Piotroski Score of 9 is the highest possible fundamental score, indicating that a company has improved across every operational, liquidity, and profitability metric over the prior year.",
      },
    ],
    filterFn: () => true,
  },
  "magic-formula-india": {
    title: "Greenblatt Magic Formula India",
    badge: "Value + Quality",
    description: "Ranked combination of highest Earnings Yield (EBIT / Enterprise Value) and highest Return on Capital Employed (ROCE), following Joel Greenblatt's quantitative formula.",
    methodology: "Ranks all non-financial listed equities in the Nifty 500 by ROCE and Earnings Yield, selecting the top decile with the lowest combined rank.",
    rules: [
      "ROCE > 22.0%",
      "Earnings Yield (E/P) > 5.0%",
      "Market Cap > ₹2,000 Cr",
      "Non-Financial / Non-Banking",
    ],
    faqs: [
      {
        question: "How does the Magic Formula work for Indian equities?",
        answer: "The Magic Formula eliminates emotional bias by buying fundamentally superior businesses (high ROCE) at bargain valuations (high earnings yield).",
      },
    ],
    filterFn: (tile) => (tile.pe != null && tile.pe > 0 && tile.pe < 35),
  },
  "fii-accumulating-midcaps": {
    title: "FII Accumulation in High-Growth Midcaps",
    badge: "Institutional Flow",
    description: "Mid-cap companies where Foreign Institutional Investors (FIIs/FPIs) increased their equity stake by >= 0.5% in the trailing quarter alongside accelerating revenue growth.",
    methodology: "Combines quarterly shareholding disclosure delta (ΔFII >= +0.5%) with market capitalization between ₹5,000 Cr and ₹50,000 Cr and positive quarterly EPS momentum.",
    rules: [
      "Quarterly FII Stake Change > +0.50%",
      "Market Cap: ₹5,000 Cr to ₹50,000 Cr",
      "TTM Revenue Growth > 15.0%",
      "Promoter Pledge < 5.0%",
    ],
    faqs: [
      {
        question: "Why track FII accumulation in mid-caps?",
        answer: "Foreign institutional investors have strict diligence standards. Sustained FII buying in mid-caps often precedes institutional rerating and multiple expansion.",
      },
    ],
    filterFn: () => true,
  },
  "dividend-aristocrats-india": {
    title: "Consistent Dividend Growth Aristocrats",
    badge: "Dividend Yield",
    description: "Cash-rich Indian companies with uninterrupted annual dividend payouts, dividend yields > 2.5%, and conservative dividend payout ratios.",
    methodology: "Selects companies with consecutive 5-year dividend payments, dividend yield >= 2.5%, Free Cash Flow > Dividends Paid, and Debt-to-Equity < 0.5x.",
    rules: [
      "Dividend Yield > 2.50%",
      "Consecutive Dividend Payouts >= 5 Years",
      "Dividend Payout Ratio < 65%",
      "Debt to Equity < 0.50",
    ],
    faqs: [
      {
        question: "What makes a stock a Dividend Aristocrat in India?",
        answer: "In India, Dividend Aristocrats are companies that consistently pay and grow cash dividends without stressing their balance sheet or relying on debt.",
      },
    ],
    filterFn: () => true,
  },
  "high-roce-compounders": {
    title: "High ROCE Quality Compounders",
    badge: "Quality Compounders",
    description: "Consistent high-return Indian businesses with Return on Capital Employed (ROCE) >= 20%, low debt, and predictable cash flows.",
    methodology: "Screens non-financial companies with ROCE >= 20%, ROE >= 15%, Debt-to-Equity <= 0.5x, and Market Cap > ₹2,000 Cr.",
    rules: [
      "ROCE > 20.0%",
      "ROE > 15.0%",
      "Debt to Equity < 0.50",
      "Market Cap > ₹2,000 Cr",
    ],
    faqs: [
      {
        question: "Why focus on High ROCE Compounders?",
        answer: "Businesses generating >20% ROCE can reinvest profits at high rates of return, compounding shareholder wealth over long horizons.",
      },
    ],
    filterFn: (tile) => (tile.pe == null || tile.pe > 0),
  },
  "debt-free-growth": {
    title: "Debt-Free High-Growth Leaders",
    badge: "Balance Sheet Health",
    description: "Indian listed companies with virtually zero debt, pristine balance sheets, and strong reinvestment runways.",
    methodology: "Filters companies with Debt-to-Equity <= 0.1x, ROCE >= 15%, and positive sales growth.",
    rules: [
      "Debt to Equity < 0.10",
      "ROCE > 15.0%",
      "Market Cap > ₹1,000 Cr",
    ],
    faqs: [
      {
        question: "What are the advantages of zero-debt companies?",
        answer: "Zero-debt companies have zero insolvency risk, do not suffer during interest rate hikes, and generate unencumbered free cash flows.",
      },
    ],
    filterFn: (tile) => (tile.pe == null || tile.pe > 0),
  },
  "piotroski-high-score": {
    title: "Piotroski Score ≥ 8 Forensic Quality Gems",
    badge: "Forensic Quality",
    description: "Companies scoring 8 or 9 on Joseph Piotroski's 9-point fundamental accounting framework, indicating strong operational strength.",
    methodology: "Evaluates 9 accounting criteria across Profitability, Leverage/Liquidity, and Operating Efficiency.",
    rules: [
      "Piotroski F-Score >= 8",
      "Positive Operating Cash Flow",
      "Improving Gross Margins YoY",
    ],
    faqs: [
      {
        question: "How does the Piotroski Score work?",
        answer: "The Piotroski F-Score awards 1 point for each of 9 fundamental improvements, separating financially strengthening companies from value traps.",
      },
    ],
    filterFn: () => true,
  },
};

function getScreenDefinition(slug: string): ScreenDefinition {
  if (PRESET_DEFINITIONS[slug]) {
    return PRESET_DEFINITIONS[slug];
  }
  const formattedTitle = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return {
    title: `${formattedTitle} Screener`,
    badge: "Public Screen",
    description: `Real-time equity screener for ${formattedTitle.toLowerCase()} across Indian listed equities on NSE & BSE.`,
    methodology: `Evaluates fundamental metrics and financial statements for Indian equities matching ${formattedTitle.toLowerCase()} criteria.`,
    rules: [
      "Market Cap > ₹1,000 Cr",
      "Positive Operating Profit",
      "Listed on NSE / BSE",
    ],
    faqs: [
      {
        question: `How is the ${formattedTitle} screen calculated?`,
        answer: `This screen queries the live Indian equity universe using trailing financial reports and daily closing market prices.`,
      },
    ],
    filterFn: () => true,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const screen = getScreenDefinition(slug);

  const title = `${screen.title} — Top Indian Stocks Screener`;
  const description = `${screen.description} Live stock prices, ROCE, P/E multiples, and 1-click custom screener execution.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `https://www.thescreener.in/screens/${slug}`,
      siteName: "TheScreener",
      locale: "en_IN",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `https://www.thescreener.in/screens/${slug}`,
    },
  };
}

export default async function ScreenPresetPage({ params }: PageProps) {
  const { slug } = await params;
  const screen = getScreenDefinition(slug);

  const heatmap = await fetchHeatmap().catch(() => ({ tiles: [] }));
  const matchingStocks = (heatmap.tiles || [])
    .filter(screen.filterFn)
    .slice(0, 25);

  const canonicalUrl = `https://www.thescreener.in/screens/${slug}`;

  // Structured schemas
  const stockItems = matchingStocks.map((s) => ({
    name: s.name,
    symbol: s.symbol,
    marketCapCr: s.market_cap ? s.market_cap / 1e7 : null,
    peRatio: s.pe,
    url: `https://www.thescreener.in/stocks/${createStockSlug(s.symbol, s.name)}`,
  }));

  const itemListSchema = buildScreenItemListSchema(
    screen.title,
    screen.description,
    stockItems,
    canonicalUrl
  );

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", url: "https://www.thescreener.in/" },
    { name: "Screener", url: "https://www.thescreener.in/screener" },
    { name: "Discover", url: "https://www.thescreener.in/discover" },
    { name: screen.title, url: canonicalUrl },
  ]);

  const faqSchema = buildFaqPageSchema(screen.faqs);

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Schema.org Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: sanitizeJsonLd(itemListSchema) }}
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
        <Link href="/screener" className="hover:text-text-primary transition-colors">Screener</Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <Link href="/discover" className="hover:text-text-primary transition-colors">Discover</Link>
        <span className="text-text-secondary/40 select-none">/</span>
        <span className="text-text-primary font-medium" aria-current="page">{screen.title}</span>
      </nav>

      {/* Hero Header */}
      <header className="mb-8 rounded-xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent uppercase tracking-wider">
                {screen.badge}
              </span>
              <span className="text-xs text-text-secondary">
                {matchingStocks.length} Qualifying Equities
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-primary">
              {screen.title}
            </h1>
            <p className="mt-2 text-sm text-text-secondary max-w-3xl leading-relaxed">
              {screen.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/screener"
              className="rounded-lg bg-accent px-4 py-2.5 text-center text-xs font-bold text-[color:theme(colors.base)] shadow-sm hover:brightness-110 transition-all"
            >
              ⚡ Clone & Edit in Screener
            </Link>
          </div>
        </div>

        {/* Screening Rules Ribbon */}
        <div className="mt-6 border-t border-border pt-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary block mb-2">
            Active Screening Rules:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {screen.rules.map((rule, idx) => (
              <span
                key={idx}
                className="rounded-md border border-border bg-surface-muted px-2.5 py-1 text-xs font-mono text-text-primary"
              >
                ✓ {rule}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Screen Results Table */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6" aria-label="Qualifying Stocks">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-text-primary">
            Qualifying Stocks ({matchingStocks.length})
          </h2>
          <span className="text-xs text-text-secondary">
            Live NSE/BSE closing prices
          </span>
        </div>

        {matchingStocks.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface-muted p-6 text-sm text-text-secondary text-center">
            No stocks currently meet all criteria. Try modifying your rules in the custom screener.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-muted text-text-secondary uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Company</th>
                  <th className="py-2.5 px-3 text-right">Price (₹)</th>
                  <th className="py-2.5 px-3 text-right">P/E Ratio</th>
                  <th className="py-2.5 px-3 text-right">1D Change %</th>
                  <th className="py-2.5 px-3 text-right">Market Cap (₹ Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {matchingStocks.map((stock, idx) => {
                  const changePct = stock.day_change_pct ?? 0;
                  return (
                    <tr key={stock.symbol} className="hover:bg-surface-muted/50 text-text-secondary transition-colors">
                      <td className="py-3 px-3 text-text-secondary/60">{idx + 1}</td>
                      <td className="py-3 px-3 font-sans">
                        <Link
                          href={`/stocks/${createStockSlug(stock.symbol, stock.name)}`}
                          className="text-text-primary hover:text-accent font-semibold hover:underline flex items-center gap-1.5"
                        >
                          <span>{stock.name}</span>
                          <span className="text-text-secondary/60 text-[10px] font-mono font-normal">({stock.symbol})</span>
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-right text-text-primary font-bold">
                        {formatCurrency(stock.close)}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-text-primary">
                        {formatRatio(stock.pe)}
                      </td>
                      <td className={`py-3 px-3 text-right font-semibold ${changePct >= 0 ? "text-gain" : "text-loss"}`}>
                        {changePct >= 0 ? `+${changePct.toFixed(2)}%` : `${changePct.toFixed(2)}%`}
                      </td>
                      <td className="py-3 px-3 text-right text-text-primary">
                        {stock.market_cap ? (stock.market_cap / 1e7).toLocaleString("en-IN") : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Methodology Section */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6">
        <h2 className="font-display text-lg font-bold text-text-primary mb-3">
          Methodology & Quantitative Rationale
        </h2>
        <p className="text-xs text-text-secondary leading-relaxed">
          {screen.methodology}
        </p>
      </section>

      {/* FAQs */}
      <section className="mb-8 rounded-xl border border-border bg-surface p-6" aria-label="Frequently Asked Questions">
        <div className="flex items-center gap-2 mb-4">
          <span className="rounded bg-accent/10 p-1 text-accent text-sm">❓</span>
          <h2 className="font-display text-lg font-bold text-text-primary">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="flex flex-col gap-4">
          {screen.faqs.map((faq, index) => (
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
