"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ArticleSummary, GlossaryListItem } from "@/lib/types";
import { LearningTracksDeck } from "./LearningTracksDeck";
import { LearningJourneyHero } from "./LearningJourneyHero";
import { InvestorProfileSurvey } from "./InvestorProfileSurvey";
import { DuPontSimulator } from "./DuPontSimulator";
import { ReverseDcfSimulator } from "./ReverseDcfSimulator";
import { WorkingCapitalSimulator } from "./WorkingCapitalSimulator";
import { PiotroskiChecklist } from "./PiotroskiChecklist";

export type LearnTab = "tracks" | "survey" | "simulators" | "guides" | "glossary";

interface LearnSearchFilterProps {
  articles: ArticleSummary[];
  glossaryTerms: GlossaryListItem[];
  initialCategory?: string;
  initialQuery?: string;
}

const CATEGORIES = [
  { id: "all", label: "All Categories" },
  { id: "fundamentals", label: "Fundamentals" },
  { id: "valuation", label: "Valuation" },
  { id: "technical", label: "Technical" },
  { id: "shareholding", label: "Shareholding" },
  { id: "corporate-actions", label: "Corporate Actions" },
  { id: "funds", label: "Mutual Funds" },
  { id: "forensics", label: "Forensic Audit" },
  { id: "screener", label: "Screening" },
];

export function LearnSearchFilter({
  articles,
  glossaryTerms,
  initialCategory = "all",
  initialQuery = "",
}: LearnSearchFilterProps) {
  const [activeTab, setActiveTab] = useState<LearnTab>("tracks");
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return articles.filter((article) => {
      const matchCat =
        selectedCategory === "all" ||
        (article.category ?? "").toLowerCase() === selectedCategory.toLowerCase();
      const matchQuery =
        !q ||
        article.title.toLowerCase().includes(q) ||
        (article.category ?? "").toLowerCase().includes(q) ||
        article.slug.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [articles, searchQuery, selectedCategory]);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return glossaryTerms.filter((term) => {
      const matchCat =
        selectedCategory === "all" ||
        (term.category ?? "").toLowerCase() === selectedCategory.toLowerCase();
      const matchQuery =
        !q ||
        term.term.toLowerCase().includes(q) ||
        term.short_definition.toLowerCase().includes(q) ||
        (term.long_explanation ?? "").toLowerCase().includes(q) ||
        (term.category ?? "").toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [glossaryTerms, searchQuery, selectedCategory]);

  return (
    <div className="flex flex-col gap-10">
      {/* Academy Journey Hero Header */}
      <LearningJourneyHero totalArticles={articles.length} />

      {/* Search Bar & Instant Filters */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-full max-w-2xl">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 20 masterclasses, 86 glossary terms, formulas (e.g. ROE, DCF, Piotroski, WACC)..."
            aria-label="Search financial terms and guides"
            className="w-full rounded-xl border border-border bg-surface px-4 py-3.5 pl-11 text-body text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none shadow-sm"
          />
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="absolute left-4 top-4 text-text-secondary"
          >
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex flex-wrap justify-center gap-2 pt-2 border-b border-border/40 pb-4 w-full" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tracks"}
            onClick={() => setActiveTab("tracks")}
            className={`rounded-lg px-4 py-2 text-label font-medium transition-all press-scale ${
              activeTab === "tracks"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            🎓 Guided Learning Tracks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "survey"}
            onClick={() => setActiveTab("survey")}
            className={`rounded-lg px-4 py-2 text-label font-medium transition-all press-scale ${
              activeTab === "survey"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            🧭 Investor Risk Survey
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "simulators"}
            onClick={() => setActiveTab("simulators")}
            className={`rounded-lg px-4 py-2 text-label font-medium transition-all press-scale ${
              activeTab === "simulators"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            ⚡ Interactive Labs (4)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "guides"}
            onClick={() => setActiveTab("guides")}
            className={`rounded-lg px-4 py-2 text-label font-medium transition-all press-scale ${
              activeTab === "guides"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            📚 All Core Guides ({filteredArticles.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "glossary"}
            onClick={() => setActiveTab("glossary")}
            className={`rounded-lg px-4 py-2 text-label font-medium transition-all press-scale ${
              activeTab === "glossary"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
            }`}
          >
            📖 Financial Glossary ({filteredGlossary.length})
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const isCatActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-full px-3.5 py-1 text-xs transition-colors press-scale ${
                  isCatActive
                    ? "bg-text-primary text-base font-semibold"
                    : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Learning Tracks */}
      {activeTab === "tracks" && (
        <div className="flex flex-col gap-10">
          <LearningTracksDeck />
          <InvestorProfileSurvey />
        </div>
      )}

      {/* Tab 2: Investor Risk Survey */}
      {activeTab === "survey" && <InvestorProfileSurvey />}

      {/* Tab 3: Interactive Simulators */}
      {activeTab === "simulators" && (
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-section-heading text-text-primary">
              Interactive Financial Simulators & Concept Labs
            </h2>
            <p className="text-body text-text-secondary text-sm">
              Adjust parameters in real time to understand balance sheet plumbing, valuation pricing, and working capital cycles.
            </p>
          </div>
          <DuPontSimulator />
          <ReverseDcfSimulator />
          <WorkingCapitalSimulator />
          <PiotroskiChecklist />
        </div>
      )}

      {/* Tab 4: Core Guides */}
      {activeTab === "guides" && (
        <section className="flex flex-col gap-6" aria-labelledby="guides-heading">
          <div className="flex items-center justify-between">
            <h2 id="guides-heading" className="font-display text-section-heading text-text-primary">
              Institutional Masterclasses & Guides
            </h2>
            <span className="text-label text-text-secondary font-mono">
              {filteredArticles.length} {filteredArticles.length === 1 ? "guide" : "guides"}
            </span>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <p className="text-body text-text-secondary">
                No educational guides match &ldquo;{searchQuery}&rdquo; in this category.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/learn/${article.slug}`}
                  className="group relative flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition-all card-hover hover:border-accent/40 press-scale"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium uppercase text-accent group-hover:bg-accent group-hover:text-accent-contrast transition-colors">
                        {article.category ?? "Guide"}
                      </span>
                      <span className="text-label text-text-secondary text-xs">5-8 min read</span>
                    </div>
                    <h3 className="font-display text-card-heading text-text-primary group-hover:text-accent transition-colors">
                      {article.title}
                    </h3>
                    <p className="text-caption text-text-secondary line-clamp-2 leading-relaxed">
                      Institutional deep dive into {article.title.toLowerCase()} with mathematical formulations and real Indian market case studies.
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-label font-medium text-text-primary group-hover:text-accent transition-colors pt-3 border-t border-border/40">
                    <span className="text-xs text-text-secondary font-mono">Interactive Quiz Included</span>
                    <div className="flex items-center gap-1">
                      <span>Read Guide</span>
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="transition-transform group-hover:translate-x-1"
                      >
                        <polyline points="9 18 15 12 9 6"></polyline>
                      </svg>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 5: Financial Glossary */}
      {activeTab === "glossary" && (
        <section className="flex flex-col gap-6" aria-labelledby="glossary-heading">
          <div className="flex items-center justify-between">
            <h2 id="glossary-heading" className="font-display text-section-heading text-text-primary">
              Financial Metrics & Ratio Glossary
            </h2>
            <span className="text-label text-text-secondary font-mono">
              {filteredGlossary.length} {filteredGlossary.length === 1 ? "term" : "terms"}
            </span>
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <p className="text-body text-text-secondary">
                No glossary terms found matching &ldquo;{searchQuery}&rdquo;.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredGlossary.map((item) => (
                <li
                  key={item.slug}
                  id={`term-${item.slug}`}
                  className="flex flex-col gap-2 rounded-xl border border-border/60 bg-surface/60 p-4 transition-colors hover:border-border hover:bg-surface"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-display text-card-heading text-text-primary">{item.term}</h3>
                    {item.category ? (
                      <span className="rounded bg-elevated px-2 py-0.5 text-label uppercase text-text-secondary text-xs">
                        {item.category}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-body text-text-primary text-sm">{item.short_definition}</p>
                  {item.long_explanation ? (
                    <p className="text-caption text-text-secondary border-t border-border/40 pt-2 leading-relaxed text-xs">
                      {item.long_explanation}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
