/**
 * Mutual funds -- BUILD_PLAN.md Prompt 6.
 *
 * Search is driven by the `q` query parameter rather than client state,
 * so a search is a shareable URL and the page stays server-rendered —
 * the same property as the screener's share links and /compare.
 *
 * Categories are always shown, because an empty search should offer a
 * way in rather than an empty box.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Disclaimer } from "@/components/Disclaimer";
import { PastPerformanceRating } from "@/components/PastPerformanceRating";
import { formatPercent } from "@/lib/format";
import { fetchFundCategories, fetchFundSearch } from "@/lib/api";
import type { FundSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mutual funds · IndiScreener",
  description:
    "Search and browse mutual funds with past returns across 1M to 5Y. Informational only — not investment advice.",
};

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

function FundRow({ fund }: { fund: FundSummary }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-3 last:border-b-0">
      <Link
        href={`/funds/${fund.id}`}
        className="min-w-0 flex-1 text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
      >
        {fund.scheme_name}
      </Link>
      <span className="shrink-0 text-table-cell tabular-nums text-text-secondary">
        1Y {formatPercent(fund.return_1y)}
      </span>
      <span className="shrink-0">
        <PastPerformanceRating rating={fund.star_rating} />
      </span>
    </li>
  );
}

export default async function FundsPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();

  const [search, categories] = await Promise.allSettled([
    query ? fetchFundSearch(query) : Promise.resolve(null),
    fetchFundCategories(),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Mutual funds</h1>

      <form method="get" className="flex gap-2 pt-6">
        <input
          type="search"
          name="q"
          defaultValue={query}
          placeholder="Search by scheme name"
          aria-label="Search mutual funds by scheme name"
          className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-md bg-elevated px-4 py-2 text-body text-text-primary transition-colors hover:bg-border"
        >
          Search
        </button>
      </form>

      <section className="pt-8" aria-labelledby="results-heading">
        <h2 id="results-heading" className="text-label uppercase text-text-secondary">
          {query ? `Results for "${query}"` : "Browse by category"}
        </h2>

        {query ? (
          search.status === "fulfilled" && search.value ? (
            search.value.results.length === 0 ? (
              <p className="pt-3 text-body text-text-secondary">
                No fund matches that name. Try fewer words, or browse by category
                below.
              </p>
            ) : (
              <ul className="flex flex-col pt-2">
                {search.value.results.map((fund) => (
                  <FundRow key={fund.id} fund={fund} />
                ))}
              </ul>
            )
          ) : (
            <p className="pt-3 text-body text-text-secondary">
              Search couldn&apos;t be run right now.
            </p>
          )
        ) : null}

        {categories.status === "fulfilled" ? (
          <div className="flex flex-wrap gap-2 pt-4">
            {categories.value.categories.length === 0 ? (
              <p className="text-body text-text-secondary">
                No funds have been ingested yet.
              </p>
            ) : (
              categories.value.categories.map((category) => (
                <span
                  key={category.scheme_type}
                  className="rounded border border-border px-3 py-1 text-label uppercase text-text-secondary"
                >
                  {category.scheme_type}{" "}
                  <span className="tabular-nums text-text-primary">{category.count}</span>
                </span>
              ))
            )}
          </div>
        ) : (
          <p className="pt-3 text-body text-text-secondary">
            Categories couldn&apos;t be loaded.
          </p>
        )}
      </section>

      <Disclaimer />
    </main>
  );
}
