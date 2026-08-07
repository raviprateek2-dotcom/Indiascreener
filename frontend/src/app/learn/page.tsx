/**
 * Learn — BUILD_PLAN.md Prompt 8 Slice D.
 *
 * Two independent sections, per docs/PROMPT8_PLAN.md: a searchable
 * glossary (the same `content.glossary_terms` rows <MetricLabel>'s
 * popover reads one at a time) and an article index. Editorial layout —
 * flowing text, not the dense table layout used for screener/compare
 * results — since this page's job is reading, not scanning numbers.
 *
 * Search is a `q` query parameter, same pattern as /funds: a search is a
 * shareable URL and the page stays server-rendered. It filters the
 * glossary only — the article index has no search of its own yet (a few
 * articles at most while content is being reviewed one at a time, see
 * the article-content checkpoint in PROJECT_STATUS.md).
 *
 * No per-term glossary page exists (`/learn/[slug]` is for articles
 * only) — full definitions are shown inline here instead. Documented
 * scope, not an oversight: BUILD_PLAN.md's Slice C plan called for
 * <MetricLabel> to "link through to the full glossary entry", and that
 * link still has nowhere to go. Left as-is rather than expanding this
 * slice's scope without checking first.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchArticleList, fetchGlossaryList } from "@/lib/api";
import type { GlossaryListItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Learn · IndiScreener",
  description:
    "Plain-language definitions for the metrics and terms used across IndiScreener. Informational and educational only — not investment advice.",
};

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

function GlossaryEntry({ item }: { item: GlossaryListItem }) {
  return (
    <li className="flex flex-col gap-1 border-b border-border/40 py-4 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-display text-card-heading text-text-primary">{item.term}</h3>
        {item.category ? (
          <span className="text-label uppercase text-text-secondary">{item.category}</span>
        ) : null}
      </div>
      <p className="text-body text-text-primary">{item.short_definition}</p>
      {item.long_explanation ? (
        <p className="text-body text-text-secondary">{item.long_explanation}</p>
      ) : null}
    </li>
  );
}

export default async function LearnPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const [glossary, articles] = await Promise.allSettled([
    fetchGlossaryList(query || undefined),
    fetchArticleList(),
  ]);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Learn</h1>
      <p className="pt-2 text-body text-text-secondary">
        Plain-language definitions for the metrics and terms used across this
        app, plus longer articles on how to read them.
      </p>

      <section className="pt-10" aria-labelledby="glossary-heading">
        <h2 id="glossary-heading" className="font-display text-card-heading text-text-primary">
          Glossary
        </h2>

        <form method="get" className="flex gap-2 pt-4">
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search by term, e.g. P/E"
            aria-label="Search the glossary by term"
            className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-elevated px-4 py-2 text-body text-text-primary transition-colors hover:bg-border"
          >
            Search
          </button>
        </form>

        {glossary.status === "fulfilled" ? (
          glossary.value.terms.length === 0 ? (
            <p className="pt-4 text-body text-text-secondary">
              {query
                ? `No glossary term matches "${query}".`
                : "No glossary terms have been added yet."}
            </p>
          ) : (
            <ul className="flex flex-col pt-2">
              {glossary.value.terms.map((item) => (
                <GlossaryEntry key={item.slug} item={item} />
              ))}
            </ul>
          )
        ) : (
          <p className="pt-4 text-body text-text-secondary">
            The glossary couldn&apos;t be loaded right now.
          </p>
        )}
      </section>

      <section className="pt-10" aria-labelledby="articles-heading">
        <h2 id="articles-heading" className="font-display text-card-heading text-text-primary">
          Articles
        </h2>

        {articles.status === "fulfilled" ? (
          articles.value.articles.length === 0 ? (
            <p className="pt-4 text-body text-text-secondary">
              No articles have been published yet.
            </p>
          ) : (
            <ul className="flex flex-col pt-2">
              {articles.value.articles.map((article) => (
                <li
                  key={article.slug}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-3 last:border-b-0"
                >
                  <Link
                    href={`/learn/${article.slug}`}
                    className="min-w-0 flex-1 text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
                  >
                    {article.title}
                  </Link>
                  {article.category ? (
                    <span className="shrink-0 text-label uppercase text-text-secondary">
                      {article.category}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        ) : (
          <p className="pt-4 text-body text-text-secondary">
            Articles couldn&apos;t be loaded right now.
          </p>
        )}
      </section>

      <Disclaimer />
    </main>
  );
}
