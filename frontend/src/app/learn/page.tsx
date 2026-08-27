/**
 * Learn Hub — TheScreener Academy & Financial Glossary.
 *
 * Provides structured educational guides on fundamental analysis,
 * technical indicators, valuation multiples, corporate actions, and
 * a plain-language searchable financial glossary.
 */

import type { Metadata } from "next";

import { Disclaimer } from "@/components/Disclaimer";
import { LearnSearchFilter } from "@/components/learn/LearnSearchFilter";
import { fetchArticleList, fetchGlossaryList } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Learning Hub & Financial Glossary · TheScreener",
  description:
    "Master Indian stock market fundamentals, valuation multiples, technical indicators, and financial statements. Plain language, pure signal, zero financial jargon.",
};

type PageProps = {
  searchParams: Promise<{ q?: string; category?: string }>;
};

export default async function LearnPage({ searchParams }: PageProps) {
  const { q, category } = await searchParams;
  const query = (q ?? "").trim();
  const activeCategory = (category ?? "all").toLowerCase();

  const [glossary, articles] = await Promise.allSettled([
    fetchGlossaryList(query || undefined),
    fetchArticleList(),
  ]);

  const allArticles = articles.status === "fulfilled" ? articles.value.articles : [];
  const allTerms = glossary.status === "fulfilled" ? glossary.value.terms : [];

  return (
    <main id="main-content" className="mx-auto max-w-7xl px-6 py-10 lg:px-8 lg:py-14 flex flex-col gap-10">
      {/* Header */}
      <header className="flex flex-col items-center text-center gap-4 pb-4">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-accent/10 px-3.5 py-1 text-label font-semibold text-accent">
            TheScreener Academy & Reference
          </span>
        </div>
        <h1 className="font-display text-hero text-text-primary max-w-3xl">
          Institutional Financial Education with Pure Signal
        </h1>
        <p className="max-w-2xl text-body text-text-secondary">
          Zero noise, zero speculative tips. Master balance sheet mechanics, 5-stage DuPont ROE decomposition,
          forensic accounting, and intrinsic DCF valuation through interactive labs and structured curricula.
        </p>
      </header>

      {/* Interactive Search, Tabs, Tracks, Simulators & Glossary */}
      <LearnSearchFilter
        articles={allArticles}
        glossaryTerms={allTerms}
        initialCategory={activeCategory}
        initialQuery={query}
      />

      <Disclaimer />
    </main>
  );
}

