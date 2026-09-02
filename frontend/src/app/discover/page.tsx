"use client";

/**
 * Browse public screens -- the missing frontend half of Prompt 17
 * Slice C. `fetchDiscoverFeed`/the `DiscoverScreen` type have existed
 * since that slice, only ever consumed by CommandPalette.tsx's ⌘K
 * search; there was no page to actually browse the feed. Public, no
 * sign-in required (GET /screener/discover has no auth dependency).
 */

import Link from "next/link";
import { useCallback, useState } from "react";

import { CloneScreenButton } from "@/components/CloneScreenButton";
import { Disclaimer } from "@/components/Disclaimer";
import { ReportScreenButton } from "@/components/ReportScreenButton";
import { SkeletonLines } from "@/components/Skeleton";
import { SuperInvestorTracker } from "@/components/SuperInvestorTracker";
import { formatDate } from "@/lib/format";
import { fetchDiscoverFeed } from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

const SORTS = [
  { value: "popularity", label: "Popular" },
  { value: "recency", label: "Recent" },
] as const;

export default function DiscoverPage() {
  const [sort, setSort] = useState<"popularity" | "recency">("popularity");
  const loadFeed = useCallback(() => fetchDiscoverFeed(sort), [sort]);
  const feed = useAsyncResource(loadFeed);

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6 py-8 sm:py-12">
      {/* Ace Indian Investor Tracked Portfolios */}
      <SuperInvestorTracker />

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-8">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-text-primary">
            Community Screener Strategies
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Public investment screens created and shared by the TheScreener quantitative community.
          </p>
        </div>
        <fieldset className="flex items-center gap-1 rounded-md border border-border p-1">
          <legend className="sr-only">Sort</legend>
          {SORTS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={sort === option.value}
              onClick={() => setSort(option.value)}
              className={[
                "rounded px-3 py-1 text-label uppercase transition-colors",
                sort === option.value
                  ? "bg-accent text-accent-contrast font-bold"
                  : "text-text-secondary hover:text-text-primary",
              ].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </fieldset>
      </div>

      {feed.loading ? (
        <SkeletonLines count={4} className="h-24 w-full" />
      ) : feed.error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {feed.error}
        </p>
      ) : !feed.data || feed.data.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No public screens yet. Share one from the screener and check
          &quot;Make this public&quot; to be the first.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {feed.data.map((item) => (
            <li
              key={item.share_slug}
              className="flex flex-col gap-2 rounded-md border border-border bg-surface px-4 py-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Link
                  href={`/screener?share=${item.share_slug}`}
                  className="font-display text-card-heading text-text-primary hover:underline"
                >
                  {item.name}
                </Link>
                <span className="text-label uppercase text-text-secondary">{item.type}</span>
              </div>

              {item.description ? (
                <p className="text-body text-text-secondary">{item.description}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-text-secondary">
                <span>By {item.creator_handle ?? "Anonymous"}</span>
                <span>
                  {typeof item.match_count === "number"
                    ? `${item.match_count} matches`
                    : "Match count unavailable"}
                </span>
                <span>{item.usage_count} runs</span>
                <span>Updated {formatDate(item.updated_at)}</span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <Link
                  href={`/screener?share=${item.share_slug}`}
                  className="text-label uppercase text-accent hover:underline"
                >
                  Run this screen
                </Link>
                <div className="flex items-center gap-4">
                  <CloneScreenButton slug={item.share_slug} />
                  <ReportScreenButton slug={item.share_slug} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Disclaimer />
    </main>
  );
}
