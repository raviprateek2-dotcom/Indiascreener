/**
 * Mutual funds -- BUILD_PLAN.md Prompt 6, extended this session with
 * real category filtering, sorting, and a top-performers view.
 *
 * Search, category, and sort are all driven by query parameters rather
 * than client state, so every view is a shareable URL and the page
 * stays server-rendered — the same property as the screener's share
 * links and /compare. Precedence when both are present: a name search
 * takes priority over a category filter, matching how the search box
 * and category chips read as alternative, not combinable, entry points
 * in the UI below.
 *
 * Categories are always shown, because an empty search should offer a
 * way in rather than an empty box.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Disclaimer } from "@/components/Disclaimer";
import { PastPerformanceRating } from "@/components/PastPerformanceRating";
import { FundCompareWidget } from "@/components/FundCompareWidget";
import { FundOverlapXRay } from "@/components/FundOverlapXRay";
import { formatPercent } from "@/lib/format";
import {
  fetchFundCategories,
  fetchFundSearch,
  fetchFundsByCategory,
  fetchTopPerformers,
} from "@/lib/api";
import type { FundSort, FundSummary } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Mutual Funds",
  description:
    "Search and browse mutual funds with past returns across 1M to 5Y. Informational only — not investment advice.",
};

type PageProps = {
  searchParams: Promise<{ q?: string; category?: string; sort?: string }>;
};

const SORT_OPTIONS: { value: FundSort; label: string }[] = [
  { value: "name", label: "Name" },
  { value: "return_1y", label: "1Y return" },
  { value: "return_3y", label: "3Y return" },
  { value: "return_5y", label: "5Y return" },
  { value: "star_rating", label: "Rating" },
];

function isFundSort(value: string | undefined): value is FundSort {
  return SORT_OPTIONS.some((opt) => opt.value === value);
}

function buildHref(params: { q?: string; category?: string; sort?: FundSort }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.sort && params.sort !== "name") search.set("sort", params.sort);
  const qs = search.toString();
  return qs ? `/funds?${qs}` : "/funds";
}

function FundRow({ fund }: { fund: FundSummary }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-3 last:border-b-0 transition-colors hover:bg-elevated/50 -mx-2 px-2 rounded">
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

function SortBar({
  q,
  category,
  sort,
}: {
  q?: string;
  category?: string;
  sort: FundSort;
}) {
  return (
    <div className="flex flex-wrap gap-2 pt-3" role="group" aria-label="Sort funds">
      {SORT_OPTIONS.map((opt) => {
        const active = opt.value === sort;
        return (
          <Link
            key={opt.value}
            href={buildHref({ q, category, sort: opt.value })}
            aria-current={active ? "true" : undefined}
            className={
              active
                ? "rounded-md bg-elevated px-3 py-1.5 text-label text-text-primary"
                : "rounded-md px-3 py-1.5 text-label text-text-secondary transition-colors hover:bg-elevated hover:text-text-primary"
            }
          >
            {opt.label}
          </Link>
        );
      })}
    </div>
  );
}

export default async function FundsPage({ searchParams }: PageProps) {
  const { q, category, sort: rawSort } = await searchParams;
  const query = (q ?? "").trim();
  const sort: FundSort = isFundSort(rawSort) ? rawSort : "name";

  const showingSearch = query.length > 0;
  const showingCategory = !showingSearch && Boolean(category);

  const [search, byCategory, categories, topPerformers] = await Promise.allSettled([
    showingSearch ? fetchFundSearch(query, sort) : Promise.resolve(null),
    showingCategory ? fetchFundsByCategory(category as string, sort) : Promise.resolve(null),
    fetchFundCategories(),
    showingSearch || showingCategory ? Promise.resolve(null) : fetchTopPerformers("1y"),
  ]);

  const activeResults = showingSearch
    ? search.status === "fulfilled"
      ? search.value
      : null
    : showingCategory
      ? byCategory.status === "fulfilled"
        ? byCategory.value
        : null
      : null;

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

      {showingSearch || showingCategory ? (
        <section className="pt-8" aria-labelledby="results-heading">
          <h2 id="results-heading" className="text-label uppercase text-text-secondary">
            {showingSearch ? `Results for "${query}"` : `Category: ${category}`}
          </h2>
          <SortBar q={showingSearch ? query : undefined} category={category} sort={sort} />

          {activeResults ? (
            activeResults.results.length === 0 ? (
              <p className="pt-4 text-body text-text-secondary">
                {showingSearch
                  ? "No fund matches that name. Try fewer words, or browse by category below."
                  : "No funds in this category."}
              </p>
            ) : (
              <ul className="flex flex-col pt-2">
                {activeResults.results.map((fund) => (
                  <FundRow key={fund.id} fund={fund} />
                ))}
              </ul>
            )
          ) : (
            <p className="pt-4 text-body text-text-secondary">
              {showingSearch ? "Search couldn't be run right now." : "Category couldn't be loaded."}
            </p>
          )}

          {showingCategory ? (
            <Link
              href="/funds"
              className="mt-4 inline-block text-label text-text-secondary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
            >
              ← Back to all categories
            </Link>
          ) : null}
        </section>
      ) : (
        <section className="pt-8" aria-labelledby="top-heading">
          <h2 id="top-heading" className="text-label uppercase text-text-secondary">
            Top performers — 1Y return
          </h2>
          {topPerformers.status === "fulfilled" && topPerformers.value ? (
            topPerformers.value.results.length === 0 ? (
              <p className="pt-3 text-body text-text-secondary">
                No funds with a real 1Y return yet.
              </p>
            ) : (
              <ul className="flex flex-col pt-2">
                {topPerformers.value.results.map((fund) => (
                  <FundRow key={fund.id} fund={fund} />
                ))}
              </ul>
            )
          ) : (
            <p className="pt-3 text-body text-text-secondary">
              Top performers couldn&apos;t be loaded.
            </p>
          )}
        </section>
      )}

      <div className="pt-8">
        <FundOverlapXRay />
      </div>

      <div className="pt-8">
        <FundCompareWidget
          initialFunds={
            topPerformers.status === "fulfilled" && topPerformers.value
              ? topPerformers.value.results
              : []
          }
        />
      </div>

      <section className="pt-8" aria-labelledby="browse-heading">
        <h2 id="browse-heading" className="text-label uppercase text-text-secondary">
          Browse by category
        </h2>

        {categories.status === "fulfilled" ? (
          <div className="flex flex-wrap gap-2 pt-4">
            {categories.value.categories.length === 0 ? (
              <p className="text-body text-text-secondary">
                No funds have been ingested yet.
              </p>
            ) : (
              categories.value.categories.map((c) => (
                <Link
                  key={c.scheme_type}
                  href={buildHref({ category: c.scheme_type })}
                  aria-current={category === c.scheme_type ? "true" : undefined}
                  className={
                    category === c.scheme_type
                      ? "rounded border border-accent bg-elevated px-3 py-1 text-label uppercase text-text-primary"
                      : "rounded border border-border px-3 py-1 text-label uppercase text-text-secondary transition-colors hover:border-accent hover:text-text-primary"
                  }
                >
                  {c.scheme_type}{" "}
                  <span className="tabular-nums text-text-primary">{c.count}</span>
                </Link>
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
