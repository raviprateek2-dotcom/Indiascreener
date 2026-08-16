/**
 * Learn Hub — IndiScreener Academy & Financial Glossary.
 *
 * Provides structured educational guides on fundamental analysis,
 * technical indicators, valuation multiples, corporate actions, and
 * a plain-language searchable financial glossary.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchArticleList, fetchGlossaryList } from "@/lib/api";
import type { ArticleSummary, GlossaryListItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Learning Hub & Financial Glossary",
  description:
    "Master Indian stock market fundamentals, valuation multiples, technical indicators, and financial statements. Plain language, pure signal, zero financial jargon.",
};

type PageProps = {
  searchParams: Promise<{ q?: string; category?: string }>;
};

const CATEGORIES = [
  { id: "all", label: "All Topics" },
  { id: "fundamentals", label: "Fundamentals" },
  { id: "valuation", label: "Valuation" },
  { id: "technicals", label: "Technicals" },
  { id: "shareholding", label: "Shareholding" },
  { id: "corporate", label: "Corporate Actions" },
  { id: "funds", label: "Mutual Funds" },
  { id: "screener", label: "Screening" },
];

function ArticleCard({ article }: { article: ArticleSummary }) {
  return (
    <Link
      href={`/learn/${article.slug}`}
      className="group relative flex flex-col justify-between rounded-lg border border-border bg-surface p-5 transition-all card-hover hover:border-accent/40 press-scale"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded bg-elevated px-2.5 py-1 text-label font-medium uppercase text-text-secondary group-hover:text-text-primary transition-colors">
            {article.category ?? "Guide"}
          </span>
          <span className="text-label text-text-secondary">4 min read</span>
        </div>
        <h3 className="font-display text-card-heading text-text-primary group-hover:text-accent transition-colors">
          {article.title}
        </h3>
        <p className="text-body text-text-secondary line-clamp-2">
          Practical breakdown of {article.title.toLowerCase()} with real Indian stock market context.
        </p>
      </div>

      <div className="mt-4 flex items-center gap-1.5 text-label font-medium text-text-primary group-hover:text-accent transition-colors">
        <span>Read guide</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-transform group-hover:translate-x-1"
        >
          <line x1="5" y1="12" x2="19" y2="12"></line>
          <polyline points="12 5 19 12 12 19"></polyline>
        </svg>
      </div>
    </Link>
  );
}

function GlossaryEntry({ item }: { item: GlossaryListItem }) {
  return (
    <li
      id={`term-${item.slug}`}
      className="flex flex-col gap-2 rounded-lg border border-border/50 bg-surface/50 p-4 transition-colors hover:border-border hover:bg-surface"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-display text-card-heading text-text-primary">{item.term}</h3>
        {item.category ? (
          <span className="rounded bg-elevated px-2 py-0.5 text-label uppercase text-text-secondary">
            {item.category}
          </span>
        ) : null}
      </div>
      <p className="text-body text-text-primary">{item.short_definition}</p>
      {item.long_explanation ? (
        <p className="text-body text-text-secondary border-t border-border/40 pt-2 text-sm leading-relaxed">
          {item.long_explanation}
        </p>
      ) : null}
    </li>
  );
}

export default async function LearnPage({ searchParams }: PageProps) {
  const { q, category } = await searchParams;
  const query = (q ?? "").trim();
  const activeCategory = (category ?? "all").toLowerCase();

  const [glossary, articles] = await Promise.allSettled([
    fetchGlossaryList(query || undefined),
    fetchArticleList(),
  ]);

  const allArticles = articles.status === "fulfilled" ? articles.value.articles : [];
  const filteredArticles =
    activeCategory === "all"
      ? allArticles
      : allArticles.filter(
          (a) => (a.category ?? "").toLowerCase() === activeCategory,
        );

  const allTerms = glossary.status === "fulfilled" ? glossary.value.terms : [];
  const filteredTerms =
    activeCategory === "all"
      ? allTerms
      : allTerms.filter(
          (t) => (t.category ?? "").toLowerCase() === activeCategory,
        );

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-14">
      {/* Header */}
      <header className="flex flex-col items-center text-center gap-4 pb-10 border-b border-border/50">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-accent/10 px-3 py-1 text-label font-medium text-accent">
            Academy & Reference
          </span>
        </div>
        <h1 className="font-display text-hero text-text-primary max-w-2xl">
          Learn Financial Markets with Pure Signal
        </h1>
        <p className="max-w-2xl text-body text-text-secondary">
          No jargon, no speculative tips. Master how to read financial statements, valuation
          multiples, DuPont ROE decomposition, and corporate governance.
        </p>

        {/* Global Search Bar */}
        <form method="get" className="flex w-full max-w-xl gap-2 pt-4">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search financial terms, metrics, ratios (e.g. ROE, P/E, Cash Flow)..."
            aria-label="Search financial terms"
            className="flex-1 rounded-md border border-border bg-surface px-4 py-2.5 text-body text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-accent px-5 py-2.5 text-body font-medium text-accent-contrast transition-colors hover:bg-accent-muted press-scale"
          >
            Search
          </button>
        </form>

        {/* Category Pills */}
        <div className="flex flex-wrap justify-center gap-2 pt-4">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <Link
                key={cat.id}
                href={cat.id === "all" ? (query ? `/learn?q=${query}` : "/learn") : `/learn?category=${cat.id}${query ? `&q=${query}` : ""}`}
                className={`rounded-full px-4 py-1.5 text-label transition-colors press-scale ${
                  isActive
                    ? "bg-text-primary text-base font-semibold"
                    : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
                }`}
              >
                {cat.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Articles Grid */}
      <section className="pt-12" aria-labelledby="articles-heading">
        <div className="flex items-center justify-between gap-4 pb-6">
          <div>
            <h2 id="articles-heading" className="font-display text-section-heading text-text-primary">
              Core Guides & Articles
            </h2>
            <p className="text-label text-text-secondary">
              Step-by-step masterclasses on fundamental analysis and market indicators.
            </p>
          </div>
          <span className="text-label text-text-secondary hidden sm:inline">
            {filteredArticles.length} {filteredArticles.length === 1 ? "guide" : "guides"}
          </span>
        </div>

        {filteredArticles.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface p-8 text-center">
            <p className="text-body text-text-secondary">
              No guides match the selected category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredArticles.map((article) => (
              <ArticleCard key={article.slug} article={article} />
            ))}
          </div>
        )}
      </section>

      {/* Financial Glossary */}
      <section className="mt-16 pt-12 border-t border-border/50" aria-labelledby="glossary-heading">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-6">
          <div>
            <h2 id="glossary-heading" className="font-display text-section-heading text-text-primary">
              Financial Metrics & Ratio Glossary
            </h2>
            <p className="text-label text-text-secondary">
              Clear mathematical definitions with zero jargon.
            </p>
          </div>
          <span className="text-label text-text-secondary">
            {filteredTerms.length} {filteredTerms.length === 1 ? "term" : "terms"}
          </span>
        </div>

        {filteredTerms.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface p-8 text-center">
            <p className="text-body text-text-secondary">
              {query
                ? `No glossary terms found matching "${query}".`
                : "No terms found for this filter."}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTerms.map((item) => (
              <GlossaryEntry key={item.slug} item={item} />
            ))}
          </ul>
        )}
      </section>

      <Disclaimer />
    </main>
  );
}
