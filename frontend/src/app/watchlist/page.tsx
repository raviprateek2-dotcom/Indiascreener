"use client";

/**
 * The watchlist page -- BUILD_PLAN.md Prompt 7.
 *
 * Client-rendered, unlike the company and fund pages. Those are
 * server-rendered for SEO; this one is private, so there is nothing to
 * index and no reason to add a cookie-forwarding path on the server for
 * a page no crawler will ever see.
 *
 * Signed-out visitors get a sign-in prompt rather than a redirect. A
 * redirect would lose the fact that they were trying to reach their
 * watchlist, and it makes the back button behave oddly.
 *
 * Note this page shows *no* disclaimer of its own — it's rendered by the
 * two child sections from the API payloads, which carry it. Rule 4 is
 * satisfied by what's on screen, not by where the string lives.
 */

import Link from "next/link";
import { useCallback, useState } from "react";

import { Disclaimer } from "@/components/Disclaimer";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import { WatchlistDigest } from "@/components/WatchlistDigest";
import { WatchlistTable } from "@/components/WatchlistTable";
import { formatDate } from "@/lib/format";
import {
  fetchEnrichedWatchlist,
  fetchWatchlistDigest,
  removeFromWatchlist,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

export default function WatchlistPage() {
  const { status } = useSession();

  // Module-stable loaders: useAsyncResource holds them in its dependency
  // list, so an inline arrow would refetch on every render.
  const loadWatchlist = useCallback(() => fetchEnrichedWatchlist(), []);
  const loadDigest = useCallback(() => fetchWatchlistDigest(), []);

  const watchlist = useAsyncResource(loadWatchlist);
  const digest = useAsyncResource(loadDigest);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  async function handleRemove(symbol: string) {
    const item = watchlist.data?.items.find((row) => row.symbol === symbol);
    if (!item) return;

    setRemoving(symbol);
    setRemoveError(null);
    try {
      await removeFromWatchlist(item.id);
      // Both, because removing a company changes what the digest covers
      // as well as what the table lists.
      watchlist.reload();
      digest.reload();
    } catch {
      // Says what is still true, rather than just that something failed.
      setRemoveError(`Couldn't remove ${symbol}. It's still on your list.`);
    }
    setRemoving(null);
  }

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">
          Your watchlist
        </h1>
        <p className="text-body text-text-secondary">
          A watchlist keeps the companies you follow in one place, with their
          key numbers and what changed each week.
        </p>
        <div className="flex gap-3">
          <Link
            href="/login"
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
          >
            Create an account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10 lg:px-8 lg:py-14">
      <section className="flex flex-col gap-4" aria-labelledby="watchlist-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1
            id="watchlist-heading"
            className="font-display text-section-heading text-text-primary"
          >
            Your watchlist
          </h1>
          {watchlist.data?.snapshot_refreshed_at ? (
            // Freshness stated rather than implied: these numbers are
            // end-of-day, not live, and the page should say so.
            <span className="text-label uppercase text-text-secondary">
              Data as of {formatDate(watchlist.data.snapshot_refreshed_at)}
            </span>
          ) : null}
        </div>

        {removeError ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {removeError}
          </p>
        ) : null}

        {watchlist.loading ? (
          <SkeletonLines count={3} className="h-10 w-full" />
        ) : watchlist.error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {watchlist.error}
          </p>
        ) : watchlist.data && watchlist.data.items.length > 0 ? (
          <WatchlistTable
            items={watchlist.data.items}
            onRemove={handleRemove}
            removing={removing}
          />
        ) : (
          <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
            Your watchlist is empty. Add a company from its page, or find one
            with the{" "}
            <Link
              href="/screener"
              className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
            >
              screener
            </Link>
            .
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="digest-heading">
        <h2
          id="digest-heading"
          className="font-display text-card-heading text-text-primary"
        >
          What changed
        </h2>
        {digest.loading ? (
          <SkeletonLines count={2} className="h-6 w-full" />
        ) : digest.error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {digest.error}
          </p>
        ) : digest.data ? (
          <WatchlistDigest digest={digest.data} />
        ) : null}
      </section>

      <Disclaimer />
    </main>
  );
}
