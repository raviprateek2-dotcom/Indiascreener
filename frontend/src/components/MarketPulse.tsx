/**
 * Market Pulse -- BUILD_PLAN.md Prompt 6.
 *
 * Trending, price shockers and most-active, as reported by the vendor.
 *
 * **These are the vendor's lists, and they're labelled as such.** Every
 * other number on this site is computed from our own ingested prices;
 * these four come from IndianAPI's own selection of what counts as
 * trending or shocking. Presenting them unlabelled alongside our own
 * figures would imply we vouch for the selection, which we don't.
 *
 * The rating and trend fields these endpoints carry are absent by
 * construction -- stripped before storage (CLAUDE.md rule 2), never
 * filtered here. This component couldn't display them if it tried.
 *
 * Percent change arrives as a string on some endpoints and a number on
 * others; it's parsed here rather than trusted, and an unparseable value
 * renders as absent rather than as zero.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { EM_DASH, formatDate } from "@/lib/format";
import type { MarketPulse as MarketPulseData, PulseItem, PulseSection } from "@/lib/types";

/** Vendor payloads mix string and number; NaN must not become 0. */
function asNumber(value: number | string | null): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function ItemRow({ item }: { item: PulseItem }) {
  const change = asNumber(item.percent_change);
  const name = item.company_name ?? item.ticker_id ?? "Unknown";
  const symbol = item.ticker_id;

  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border/40 py-2 last:border-b-0">
      {/* Linked only when the identifier is a symbol we actually hold a
          page for -- a dead link is worse than plain text. */}
      {symbol ? (
        <Link
          href={`/company/${symbol}`}
          className="min-w-0 flex-1 truncate text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
        >
          {name}
        </Link>
      ) : (
        <span className="min-w-0 flex-1 truncate text-body text-text-primary">{name}</span>
      )}
      <span className="shrink-0 text-table-cell">
        {change === null ? (
          <span className="tabular-nums text-text-secondary">{EM_DASH}</span>
        ) : (
          <Delta value={change} />
        )}
      </span>
    </li>
  );
}

function List({ heading, items }: { heading: string; items: PulseItem[] }) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{heading}</h3>
      {items.length === 0 ? (
        <p className="text-body text-text-secondary">Nothing reported.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item, i) => (
            <ItemRow key={item.ticker_id ?? `${heading}-${i}`} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Unavailable({ label }: { label: string }) {
  return (
    <p className="text-body text-text-secondary">
      {label} hasn&apos;t been ingested yet.
    </p>
  );
}

function Freshness({ section }: { section: PulseSection<unknown> }) {
  if (!section.available || !section.refreshed_at) return null;
  return (
    <span className="text-label uppercase text-text-secondary">
      as of {formatDate(section.refreshed_at)}
    </span>
  );
}

export function MarketPulse({ pulse }: { pulse: MarketPulseData }) {
  const trending = pulse.trending;
  const shockers = pulse.shockers;
  const nse = pulse.most_active_nse;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="pulse-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="pulse-heading" className="font-display text-section-heading text-text-primary">
          Market pulse
        </h2>
        <Freshness section={trending} />
      </div>

      {/* Attribution, not decoration: these lists are the data
          provider's selection, unlike everything else on the page. */}
      <p className="text-body text-text-secondary">
        Trending, shocker and most-active lists are as reported by our data
        provider, not selected by us.
      </p>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        {trending.available && trending.data ? (
          <>
            <List heading="Trending gainers" items={trending.data.top_gainers} />
            <List heading="Trending losers" items={trending.data.top_losers} />
          </>
        ) : (
          <Unavailable label="Trending" />
        )}
      </div>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        {shockers.available && shockers.data ? (
          <List heading="Price shockers (NSE)" items={shockers.data.nse} />
        ) : (
          <Unavailable label="Price shockers" />
        )}
        {nse.available && nse.data ? (
          <List heading="Most active (NSE)" items={nse.data.items} />
        ) : (
          <Unavailable label="Most active" />
        )}
      </div>
    </section>
  );
}
