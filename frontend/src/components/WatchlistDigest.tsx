"use client";

/**
 * "What changed in your watchlist" -- BUILD_PLAN.md Prompt 7.
 *
 * The backend deliberately reports every company with two closes in the
 * window, in symbol order, rather than ranking by magnitude. This
 * component preserves that: no "biggest mover" heading, no sorting by
 * drama, no count badges. A flat week is information, and re-sorting
 * here would quietly reintroduce the engagement mechanic the service
 * layer was written to avoid.
 *
 * The two empty states say different things because they *are*
 * different: an empty watchlist needs a prompt to add something, while a
 * quiet week needs reassurance that the feature is working.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { formatCurrency, formatDate } from "@/lib/format";
import type { WatchlistDigest as Digest } from "@/lib/types";

export function WatchlistDigest({ digest }: { digest: Digest }) {
  if (digest.empty_reason === "no_watchlist") {
    return (
      <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
        Add a company to your watchlist and this will show what changed for it
        each week — price moves, news, and upcoming corporate actions.
      </p>
    );
  }

  if (digest.empty_reason === "nothing_changed") {
    return (
      <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
        Nothing changed across your watchlist in the last {digest.window_days}{" "}
        days — no notable price data, news or upcoming corporate actions.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {digest.moves.length > 0 ? (
        <section aria-labelledby="digest-moves">
          <h3 id="digest-moves" className="text-label uppercase text-text-secondary">
            Price, last {digest.window_days} days
            <span className="normal-case"> (since {formatDate(digest.since)})</span>
          </h3>
          <ul className="flex flex-col pt-2">
            {digest.moves.map((move) => (
              <li
                key={move.symbol}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-2.5 last:border-b-0"
              >
                <Link
                  href={`/stocks/${move.symbol}`}
                  className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
                >
                  {move.symbol}
                </Link>
                <span className="text-table-cell tabular-nums text-text-secondary">
                  {formatCurrency(move.from_close)}
                  <span className="text-label text-text-secondary/60"> {formatDate(move.from_date)}</span>
                  {" → "}
                  {formatCurrency(move.to_close)}
                  <span className="text-label text-text-secondary/60"> {formatDate(move.to_date)}</span>
                </span>
                <Delta value={move.change_pct} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {digest.upcoming_actions.length > 0 ? (
        <section aria-labelledby="digest-actions">
          <h3 id="digest-actions" className="text-label uppercase text-text-secondary">
            Coming up
          </h3>
          <ul className="flex flex-col pt-2">
            {digest.upcoming_actions.map((action) => (
              <li
                key={`${action.symbol}-${action.action_date}-${action.type}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-2.5 last:border-b-0"
              >
                <span className="text-body text-text-primary">
                  {action.symbol} · {action.type}
                  {action.ratio_or_amount ? ` (${action.ratio_or_amount})` : ""}
                </span>
                <span className="text-table-cell tabular-nums text-text-secondary">
                  {formatDate(action.action_date)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {digest.news.length > 0 ? (
        <section aria-labelledby="digest-news">
          <h3 id="digest-news" className="text-label uppercase text-text-secondary">
            In the news
          </h3>
          <ul className="flex flex-col pt-2">
            {digest.news.map((article) => (
              <li
                key={article.source_url}
                className="flex flex-col gap-1 border-b border-border/40 py-2.5 last:border-b-0"
              >
                <a
                  href={article.source_url}
                  target="_blank"
                  // noreferrer alongside noopener: these are third-party
                  // links and there's no reason to leak the referring URL.
                  rel="noopener noreferrer"
                  className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
                >
                  {article.title}
                </a>
                <span className="text-label uppercase text-text-secondary">
                  {article.symbol}
                  {article.source_name ? ` · ${article.source_name}` : ""} ·{" "}
                  {formatDate(article.published_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
