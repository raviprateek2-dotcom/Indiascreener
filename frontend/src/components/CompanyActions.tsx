"use client";

/**
 * Add-to-Watchlist and Set-Alert on the company page -- the last item of
 * BUILD_PLAN.md Prompt 5, which needed Prompt 7's endpoints and an auth
 * UI before it could exist.
 *
 * A client island on an otherwise server-rendered page. The page stays
 * SSR for the SEO reasons BUILD_PLAN spells out; only this strip is
 * interactive, so the HTML a crawler sees is unaffected.
 *
 * Signed-out visitors see the buttons, disabled, with a sign-in link
 * rather than nothing at all. Hiding them would leave no trace that the
 * feature exists; showing them without explanation would be a dead
 * click. Saying "sign in to keep a watchlist" tells someone what an
 * account is *for*, which is more honest than a generic prompt.
 *
 * **Sticky bottom bar on mobile (Prompt 19).** These are the two
 * actions someone on a stock page is most likely to want, and on a
 * phone this section can be a long scroll away after glancing at
 * financials further down. Same component, same state, same handlers
 * -- only the container's positioning changes, so there is exactly one
 * `entry`/`pending`/`error` to ever be wrong. A spacer div reserves the
 * fixed bar's own height so it never covers the disclaimer or the last
 * real section of content.
 */

import Link from "next/link";
import { useCallback, useState, useEffect, useOptimistic, useTransition } from "react";

import { useSession } from "./SessionProvider";
import { trackWatchlistAdd, trackWatchlistRemove } from "@/lib/analytics";
import { addToWatchlist, fetchEnrichedWatchlist, removeFromWatchlist } from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { useIsMobile } from "@/lib/useIsMobile";

export function CompanyActions({ symbol, name }: { symbol: string; name: string }) {
  const { status } = useSession();
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []); // eslint-disable-line react-hooks/set-state-in-effect -- hydration guard
  const effectivelyMobile = mounted ? isMobile : false;
  
  const loadWatchlist = useCallback(() => {
    if (status !== "signed-in") return Promise.resolve(null);
    return fetchEnrichedWatchlist();
  }, [status]);
  const watchlist = useAsyncResource(loadWatchlist);

  const [error, setError] = useState<string | null>(null);

  // Derived from the loaded list rather than tracked separately, so the
  // button can't disagree with what the watchlist page would show.
  const entry =
    status === "signed-in"
      ? (watchlist.data?.items.find((item) => item.symbol === symbol) ?? null)
      : null;

  type OptimisticEntry = typeof entry;

  const [optimisticEntry, addOptimisticEntry] = useOptimistic(
    entry,
    (_state: OptimisticEntry, newEntry: OptimisticEntry) => newEntry
  );

  const [isPending, startTransition] = useTransition();

  async function toggle() {
    setError(null);
    const wasInWatchlist = !!optimisticEntry;

    startTransition(async () => {
      const placeholder: OptimisticEntry = wasInWatchlist ? null : {
        id: -1,
        symbol,
        name: null,
        sector: null,
        day_change_pct: null,
        data_available: false,
        close: null,
        pe: null,
        roe: null,
        market_cap: null,
        rsi_14: null,
        sma_50: null,
        sma_200: null,
      };
      addOptimisticEntry(placeholder);
      
      try {
        if (wasInWatchlist && entry) {
          await removeFromWatchlist(entry.id);
          trackWatchlistRemove(symbol);
        } else if (!wasInWatchlist) {
          await addToWatchlist(symbol);
          trackWatchlistAdd(symbol);
        }
        watchlist.reload();
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "That couldn't be saved. Nothing has changed.",
        );
      }
    });
  }

  if (status === "checking") {
    // Nothing rather than a disabled placeholder: the check resolves in
    // milliseconds and a flash of the wrong affordance is worse than a
    // brief absence.
    return null;
  }

  if (status === "signed-out") {
    return (
      <p className="text-body text-text-secondary">
        <Link
          href="/login"
          className="text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          Sign in
        </Link>{" "}
        to keep {name} on a watchlist or set a price alert for it.
      </p>
    );
  }

  const actions = (
    <div className={effectivelyMobile ? "flex flex-col gap-2 px-4 py-3" : "flex flex-col gap-2"}>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={toggle}
          disabled={isPending || watchlist.loading}
          // The label states the action, not the state: "Watching" alone
          // would leave a screen-reader user unsure whether pressing it
          // adds or removes.
          aria-label={
            optimisticEntry
              ? `Remove ${name} from your watchlist`
              : `Add ${name} to your watchlist`
          }
          className={[
            "rounded-md px-4 py-2 text-body transition-colors min-h-[44px] flex items-center justify-center",
            effectivelyMobile ? "flex-1" : "",
            optimisticEntry
              ? "border border-border text-text-primary hover:bg-elevated"
              : "bg-accent font-medium text-[color:theme(colors.base)] hover:opacity-90",
            "disabled:opacity-60",
          ].join(" ")}
        >
          {isPending
            ? "Saving…"
            : optimisticEntry
              ? "On your watchlist · Remove"
              : "Add to watchlist"}
        </button>

        {/* A link, not an inline form: an alert needs a metric, an
            operator and a threshold, and reproducing the rule builder
            here would be a second copy of the thing that exists to be
            shared. The symbol is carried so the alerts page can
            pre-fill it. */}
        <Link
          href={`/alerts?symbol=${encodeURIComponent(symbol)}`}
          className={[
            "rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated min-h-[44px] flex items-center justify-center press-scale",
            effectivelyMobile ? "flex-1 text-center" : "",
          ].join(" ")}
        >
          Set an alert
        </Link>

        <Link
          href={`/compare?symbols=${encodeURIComponent(symbol)}`}
          className={[
            "rounded-md border border-border px-4 py-2 text-body text-text-secondary hover:text-text-primary transition-colors hover:bg-elevated min-h-[44px] flex items-center justify-center press-scale",
            effectivelyMobile ? "flex-1 text-center" : "",
          ].join(" ")}
        >
          Compare with peers
        </Link>
      </div>

      {error ? (
        <p role="alert" className="text-body text-loss">
          {error}
        </p>
      ) : null}
    </div>
  );

  if (!effectivelyMobile) return actions;

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface shadow-lg">
        {actions}
      </div>
      {/* Reserves the fixed bar's own height so it never overlaps the
          disclaimer or the last real section of page content. */}
      <div aria-hidden="true" className="h-24" />
    </>
  );
}
