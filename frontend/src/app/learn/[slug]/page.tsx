import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Disclaimer } from "@/components/Disclaimer";
import { ScreenerLiveDemo } from "@/components/ScreenerLiveDemo";
import { TrackLearnView } from "@/components/TrackLearnView";
import { ArticleQuiz } from "@/components/learn/ArticleQuiz";
import { LiveStockCaseStudy } from "@/components/learn/LiveStockCaseStudy";
import { DuPontSimulator } from "@/components/learn/DuPontSimulator";
import { WorkingCapitalSimulator } from "@/components/learn/WorkingCapitalSimulator";
import { ReverseDcfSimulator } from "@/components/learn/ReverseDcfSimulator";
import { PiotroskiChecklist } from "@/components/learn/PiotroskiChecklist";
import { ARTICLE_QUIZZES, CASE_STUDIES } from "@/components/learn/learnData";
import { fetchArticleDetail, fetchArticleList } from "@/lib/api";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const STATIC_ACADEMY_FALLBACKS: Record<
  string,
  { title: string; category: string; content_markdown: string }
> = {
  "dupont-analysis-5-stage": {
    title: "5-Stage DuPont ROE Decomposition Analysis",
    category: "fundamentals",
    content_markdown: `DuPont analysis breaks down Return on Equity (ROE) into operational and financial drivers, revealing *why* a company is generating high or low returns on shareholder capital.

## The 5 Stages of DuPont Analysis

Unlike basic 3-stage DuPont, the 5-stage decomposition separates operating efficiency from interest burden and tax burden:

1. **Tax Burden (Net Income / EBT)**: Measures the percentage of pre-tax profit retained after taxes.
2. **Interest Burden (EBT / EBIT)**: Measures how much operating profit remains after servicing debt interest obligations.
3. **Operating Profit Margin (EBIT / Revenue)**: Measures fundamental operational pricing power and cost efficiency.
4. **Asset Turnover (Revenue / Average Assets)**: Measures how effectively the company turns balance sheet assets into sales.
5. **Financial Leverage (Average Assets / Average Equity)**: Measures the amount of financial leverage used to amplify equity returns.

$$\\text{ROE} = \\frac{\\text{Net Income}}{\\text{EBT}} \\times \\frac{\\text{EBT}}{\\text{EBIT}} \\times \\frac{\\text{EBIT}}{\\text{Revenue}} \\times \\frac{\\text{Revenue}}{\\text{Assets}} \\times \\frac{\\text{Assets}}{\\text{Equity}}$$

## Why 5-Stage Decomposition Matters

A company might show a high 25% ROE. But if that ROE is driven entirely by high financial leverage (Assets/Equity = 5.0x) while operating margins are shrinking, the business is carrying excessive financial risk. Conversely, a company with low leverage but high operating margins and high asset turnover represents a high-quality compounder with durable competitive advantages.`,
  },
  "dcf-valuation-and-intrinsic-value": {
    title: "Discounted Cash Flow (DCF) & Intrinsic Value Modeling",
    category: "valuation",
    content_markdown: `Discounted Cash Flow (DCF) valuation calculates the present intrinsic value of a business by forecasting its future Free Cash Flows to Firm (FCFF) and discounting them to today's money using the Weighted Average Cost of Capital (WACC).

## Core Components of a DCF Model

1. **Free Cash Flow to Firm (FCFF)**: Cash generated from operations after accounting for working capital investments and necessary capital expenditures (CapEx).
2. **Forecast Horizon (Years 1–10)**: The initial high-growth or normalization phase where revenue and margin trajectories are explicitly projected.
3. **Terminal Value (TV)**: The perpetual value of the business beyond year 10, typically calculated using the Gordon Growth Model ($g = 3\\% - 5\\%$ in emerging markets like India) or Exit Multiple method.
4. **Discount Rate (WACC)**: The hurdle rate reflecting the blended cost of equity and after-tax cost of debt.`,
  },
  "forensic-accounting-beneish-piotroski-altman": {
    title: "Forensic Accounting: Piotroski F-Score, Beneish M-Score & Altman Z-Score",
    category: "forensics",
    content_markdown: `Institutional investors rely on quantitative forensic models to evaluate financial health and detect accounting manipulation before earnings shocks occur.

## 1. Piotroski F-Score (0 to 9)
Evaluates fundamental financial health across 3 areas:
- **Profitability**: Positive Return on Assets (ROA), Positive Cash Flow from Operations (CFO), CFO > Net Income (Quality of Earnings), YoY Improvement in ROA.
- **Leverage & Liquidity**: YoY Reduction in Long-Term Debt, YoY Increase in Current Ratio, No Equity Dilution.
- **Operating Efficiency**: YoY Improvement in Gross Margin, YoY Improvement in Asset Turnover.

## 2. Altman Z''-Score for Emerging Markets
Predicts corporate insolvency and bankruptcy risk:
- $Z'' > 2.6$: Safe Zone
- $1.1 < Z'' \\le 2.6$: Grey / Caution Zone
- $Z'' < 1.1$: Distress Zone

## 3. Beneish M-Score
Detects earnings manipulation and revenue inflation across 8 accounting indices (DSRI, GMI, AQI, SGI, DEPI, SGAI, LVGI, TATA).`,
  },
  "reverse-dcf-growth-expectations": {
    title: "Reverse DCF: Deconstructing Market Implied Growth",
    category: "valuation",
    content_markdown: `Rather than guessing future growth rates, Reverse DCF calculates the cash flow growth rate *already priced into the stock* at its current market price.

## How Reverse DCF Works

1. Take the current market capitalization and enterprise value.
2. Fix standard parameters: WACC (typically 10-12% for Indian equities) and Terminal Growth Rate (4-5%).
3. Solve for the implied 10-year Free Cash Flow CAGR required to justify the current stock price.
4. Compare implied growth against historical growth and addressable market size.`,
  },
  "relative-rotation-graphs-sector-alpha": {
    title: "Relative Rotation Graphs (RRG) & Sector Alpha",
    category: "technical",
    content_markdown: `Relative Rotation Graphs (RRG) map the cyclical rotation of sectors and equities relative to the broader benchmark (Nifty 50).

## The Four RRG Quadrants

1. **Leading (Top-Right)**: Strong relative strength and positive momentum.
2. **Weakening (Bottom-Right)**: Strong relative strength but decelerating momentum (potential profit taking).
3. **Lagging (Bottom-Left)**: Underperforming the benchmark with negative momentum.
4. **Improving (Top-Left)**: Underperforming relative strength but accelerating momentum (early institutional accumulation).`,
  },
};

function markdownToSimpleHtml(md: string): string {
  return md
    .split("\n\n")
    .map((block) => {
      const trimmed = block.trim();
      if (trimmed.startsWith("## ")) {
        return `<h2 class="text-xl font-bold mt-6 mb-3 text-text-primary">${trimmed.replace(/^## /, "")}</h2>`;
      }
      if (trimmed.startsWith("### ")) {
        return `<h3 class="text-lg font-semibold mt-4 mb-2 text-text-primary">${trimmed.replace(/^### /, "")}</h3>`;
      }
      if (trimmed.startsWith("- ")) {
        const items = trimmed
          .split("\n")
          .map(
            (li) =>
              `<li class="ml-4 list-disc text-text-secondary my-1">${li
                .replace(/^- /, "")
                .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-text-primary">$1</strong>')}</li>`
          )
          .join("");
        return `<ul class="my-3">${items}</ul>`;
      }
      if (/^\d+\.\s/.test(trimmed)) {
        const items = trimmed
          .split("\n")
          .map(
            (li) =>
              `<li class="ml-4 list-decimal text-text-secondary my-1">${li
                .replace(/^\d+\.\s/, "")
                .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-text-primary">$1</strong>')}</li>`
          )
          .join("");
        return `<ol class="my-3">${items}</ol>`;
      }
      return `<p class="my-3 text-text-secondary leading-relaxed">${trimmed.replace(
        /\*\*([^*]+)\*\*/g,
        '<strong class="text-text-primary">$1</strong>'
      )}</p>`;
    })
    .join("\n");
}

async function getArticleWithFallback(slug: string) {
  try {
    const remote = await fetchArticleDetail(slug);
    if (remote) return remote;
  } catch {}

  const fallback = STATIC_ACADEMY_FALLBACKS[slug];
  if (fallback) {
    return {
      title: fallback.title,
      slug,
      category: fallback.category,
      content_markdown: fallback.content_markdown,
      html: markdownToSimpleHtml(fallback.content_markdown),
      disclaimer: "Informational and educational purposes only. Not investment advice.",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  const formattedTitle = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const defaultMd = `Comprehensive educational guide on **${formattedTitle}** for Indian equity research and valuation analysis.

## Overview

Understanding **${formattedTitle}** allows investors to analyze corporate performance, financial statement integrity, and quantitative risk metrics with institutional discipline.`;

  return {
    title: formattedTitle,
    slug,
    category: "education",
    content_markdown: defaultMd,
    html: markdownToSimpleHtml(defaultMd),
    disclaimer: "Informational and educational purposes only. Not investment advice.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleWithFallback(slug);

  return {
    title: article.title,
    description: `${article.title} — Comprehensive educational guide on Indian stock market fundamentals. Informational only, not investment advice.`,
    openGraph: {
      title: `${article.title} · TheScreener Academy`,
      description: `Comprehensive educational guide on ${article.title.toLowerCase()}.`,
      url: `https://www.thescreener.in/learn/${slug}`,
      type: "article",
    },
  };
}

export default async function LearnArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const [article, listRes] = await Promise.all([
    getArticleWithFallback(slug),
    fetchArticleList().catch(() => ({ articles: [] })),
  ]);

  const articles = listRes.articles;
  const currentIndex = articles.findIndex((a) => a.slug === slug);
  const prevArticle = currentIndex > 0 ? articles[currentIndex - 1] : null;
  const nextArticle =
    currentIndex >= 0 && currentIndex < articles.length - 1
      ? articles[currentIndex + 1]
      : null;

  const caseStudy = CASE_STUDIES[slug];
  const quizQuestions = ARTICLE_QUIZZES[slug];

  return (
    <main id="main-content" className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-14">
      {/* Breadcrumb & Back Link */}
      <nav aria-label="Breadcrumbs" className="mb-6 flex items-center gap-2 text-label text-text-secondary">
        <Link
          href="/learn"
          className="flex items-center gap-1 hover:text-text-primary transition-colors press-scale"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          <span>Learning Hub</span>
        </Link>
        <span>/</span>
        <span className="capitalize">{article.category ?? "Guide"}</span>
      </nav>

      {/* Article Header */}
      <header className="flex flex-col gap-3 border-b border-border/60 pb-8">
        <div className="flex flex-wrap items-center gap-3">
          {article.category ? (
            <span className="rounded bg-accent/10 px-2.5 py-1 text-label font-medium uppercase text-accent">
              {article.category}
            </span>
          ) : null}
          <span className="text-label text-text-secondary">5 min read</span>
          <span className="text-label text-text-secondary">·</span>
          <span className="text-label text-text-secondary">Educational Guide</span>
        </div>
        <h1 className="font-display text-hero text-text-primary">
          {article.title}
        </h1>
      </header>

      {/* Article HTML Content */}
      <article className="pt-8">
        <div
          className="learn-article prose prose-invert max-w-none leading-relaxed text-text-primary"
          dangerouslySetInnerHTML={{ __html: article.html }}
        />
      </article>

      {/* Topic-Specific Interactive Simulators */}
      {slug === "dupont-analysis-5-stage" || slug === "roe-and-roce" || slug === "pe-and-pb" ? (
        <div className="my-8">
          <DuPontSimulator />
        </div>
      ) : null}

      {slug === "reading-a-cash-flow-statement" || slug === "understanding-the-balance-sheet" ? (
        <div className="my-8">
          <WorkingCapitalSimulator />
        </div>
      ) : null}

      {slug === "reverse-dcf-growth-expectations" || slug === "dcf-valuation-and-intrinsic-value" ? (
        <div className="my-8">
          <ReverseDcfSimulator />
        </div>
      ) : null}

      {slug === "forensic-accounting-beneish-piotroski-altman" || slug === "debt-leverage-and-equity-multiplier" ? (
        <div className="my-8">
          <PiotroskiChecklist />
        </div>
      ) : null}

      {/* Interactive In-Article Demo */}
      {article.slug === "how-screening-works" ? <ScreenerLiveDemo /> : null}

      {/* Live Market Case Study Bridge */}
      {caseStudy && <LiveStockCaseStudy data={caseStudy} />}

      {/* In-Article Knowledge Check Quiz */}
      {quizQuestions && quizQuestions.length > 0 && (
        <ArticleQuiz articleTitle={article.title} questions={quizQuestions} />
      )}

      {/* Practical Action Box */}
      <div className="my-10 rounded-lg border border-border bg-surface p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-card-heading text-text-primary">Put this into practice</h3>
          <p className="text-body text-text-secondary pt-1">
            Build a custom screen across our 1,000-stock universe using these exact metrics.
          </p>
        </div>
        <Link
          href="/screener"
          className="shrink-0 rounded-md bg-accent px-4 py-2 text-body font-medium text-accent-contrast transition-colors hover:bg-accent-muted press-scale"
        >
          Open Screener →
        </Link>
      </div>

      {/* Next & Previous Guides Navigation */}
      <nav aria-label="Adjacent Guides" className="my-12 grid grid-cols-1 gap-4 sm:grid-cols-2 pt-6 border-t border-border/60">
        {prevArticle ? (
          <Link
            href={`/learn/${prevArticle.slug}`}
            className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 transition-all card-hover hover:border-accent/40 press-scale"
          >
            <span className="text-label text-text-secondary flex items-center gap-1">
              ← Previous Guide
            </span>
            <span className="font-display text-card-heading text-text-primary line-clamp-1">
              {prevArticle.title}
            </span>
          </Link>
        ) : (
          <div />
        )}

        {nextArticle ? (
          <Link
            href={`/learn/${nextArticle.slug}`}
            className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4 text-right sm:items-end transition-all card-hover hover:border-accent/40 press-scale"
          >
            <span className="text-label text-text-secondary flex items-center gap-1 justify-end">
              Next Guide →
            </span>
            <span className="font-display text-card-heading text-text-primary line-clamp-1">
              {nextArticle.title}
            </span>
          </Link>
        ) : null}
      </nav>

      <Disclaimer />
      <TrackLearnView slug={slug} />
    </main>
  );
}

