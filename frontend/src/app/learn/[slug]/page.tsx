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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchArticleDetail(slug);
  if (!article) return { title: "Guide Not Found" };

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
    fetchArticleDetail(slug),
    fetchArticleList().catch(() => ({ articles: [] })),
  ]);

  if (!article) {
    notFound();
  }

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

