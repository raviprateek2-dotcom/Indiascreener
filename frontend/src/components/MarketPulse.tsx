"use client";

/**
 * Market Pulse -- BUILD_PLAN.md Prompt 6; tabbed and extended in Prompt
 * 19 to show every section the backend already carries.
 *
 * **These are the vendor's lists, and they're labelled as such.** Every
 * other number on this site is computed from our own ingested prices;
 * these come from IndianAPI's own selection of what counts as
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
 *
 * **Tabs, not five stacked sections.** BUILD_PLAN_V2 Prompt 19 asks for
 * this explicitly, and it also fixes a real gap: `shockers.bse` and
 * `most_active_bse` were already fetched from the backend before this
 * change but never rendered anywhere -- and `high_low_52wk` was already
 * fully ingested (a real ETL job, a real parser, real production data)
 * with no UI surface at all. Nothing here is new backend work; it's
 * wiring up data that already existed.
 *
 * 52-week high/low items are rendered as plain text, never linked --
 * their `ticker` field carries an exchange suffix ("TANS.BO") that
 * doesn't match this app's own `Company.symbol` convention, and a link
 * that's wrong more often than right is worse than no link.
 */

import Link from "next/link";
import { useState } from "react";

import { Delta } from "./Delta";
import { EM_DASH, formatCurrency, formatDate } from "@/lib/format";
import type { HighLowItem, MarketPulse as MarketPulseData, PulseItem, PulseSection } from "@/lib/types";

type TabKey = "trending" | "shockers" | "most_active_nse" | "most_active_bse" | "high_low";

const TABS: { key: TabKey; label: string }[] = [
  { key: "trending", label: "Trending" },
  { key: "shockers", label: "Price Shockers" },
  { key: "most_active_nse", label: "Most Active NSE" },
  { key: "most_active_bse", label: "Most Active BSE" },
  { key: "high_low", label: "52W High-Low" },
];

/** Vendor payloads mix string and number; NaN must not become 0. */
function asNumber(value: number | string | null): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function ItemRow({ item, showVolume }: { item: PulseItem; showVolume?: boolean }) {
  const change = asNumber(item.percent_change);
  const netChange = asNumber(item.net_change);
  const price = asNumber(item.price);
  const volume = asNumber(item.volume);
  const name = item.company_name ?? item.ticker_id ?? "Unknown";
  const symbol = item.ticker_id;

  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border/40 py-2 last:border-b-0">
      {symbol ? (
        <Link
          href={`/stocks/${symbol}`}
          className="min-w-0 flex-1 truncate text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
        >
          {name}
        </Link>
      ) : (
        <span className="min-w-0 flex-1 truncate text-body text-text-primary">{name}</span>
      )}
      <span className="flex shrink-0 items-baseline gap-4 text-table-cell">
        {price !== null && (
          <span className="tabular-nums text-text-secondary">{formatCurrency(price)}</span>
        )}
        {showVolume && volume !== null && (
          <span className="tabular-nums text-text-secondary">{volume.toLocaleString("en-IN")}</span>
        )}
        <span className="inline-flex items-baseline gap-1">
          {netChange !== null && (
            <span
              className={[
                "tabular-nums",
                netChange > 0 ? "text-gain" : netChange < 0 ? "text-loss" : "text-text-secondary",
              ].join(" ")}
            >
              {netChange > 0 ? "+" : ""}{formatCurrency(netChange)}
            </span>
          )}
          {change === null ? (
            <span className="tabular-nums text-text-secondary">{EM_DASH}</span>
          ) : (
            <Delta value={change} />
          )}
        </span>
      </span>
    </li>
  );
}

function HighLowRow({ item, bound }: { item: HighLowItem; bound: "high" | "low" }) {
  const price = asNumber(item.price);
  const boundValue = asNumber(bound === "high" ? item.week_52_high : item.week_52_low);
  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border/40 py-2 last:border-b-0">
      <span className="min-w-0 flex-1 truncate text-body text-text-primary">
        {item.company ?? item.ticker ?? "Unknown"}
      </span>
      <span className="shrink-0 text-table-cell tabular-nums text-text-secondary">
        {price === null ? EM_DASH : formatCurrency(price)}
        {boundValue !== null ? ` / ${formatCurrency(boundValue)}` : ""}
      </span>
    </li>
  );
}

function List({ heading, items, showVolume }: { heading: string; items: PulseItem[]; showVolume?: boolean }) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{heading}</h3>
      {items.length === 0 ? (
        <p className="text-body text-text-secondary">Nothing reported.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item, i) => (
            <ItemRow key={item.ticker_id ?? `${heading}-${i}`} item={item} showVolume={showVolume} />
          ))}
        </ul>
      )}
    </div>
  );
}

function HighLowList({
  heading,
  items,
  bound,
}: {
  heading: string;
  items: HighLowItem[];
  bound: "high" | "low";
}) {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{heading}</h3>
      {items.length === 0 ? (
        <p className="text-body text-text-secondary">Nothing reported.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item, i) => (
            <HighLowRow key={item.ticker ?? `${heading}-${i}`} item={item} bound={bound} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Unavailable({ label }: { label: string }) {
  return <p className="text-body text-text-secondary">{label} hasn&apos;t been ingested yet.</p>;
}

function Freshness({ section }: { section: PulseSection<unknown> }) {
  if (!section.available || !section.refreshed_at) return null;
  return (
    <span className="text-label uppercase text-text-secondary">
      as of {formatDate(section.refreshed_at)}
    </span>
  );
}

function TabButton({
  tab,
  active,
  onSelect,
}: {
  tab: { key: TabKey; label: string };
  active: boolean;
  onSelect: (key: TabKey) => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      aria-controls="pulse-panel"
      onClick={() => onSelect(tab.key)}
      className={[
        "rounded px-3 py-1.5 text-label uppercase transition-colors",
        active ? "bg-elevated text-text-primary" : "text-text-secondary hover:text-text-primary",
      ].join(" ")}
    >
      {tab.label}
    </button>
  );
}

export function MarketPulse({ pulse }: { pulse: MarketPulseData }) {
  const [tab, setTab] = useState<TabKey>("trending");
  const activeSection: PulseSection<unknown> =
    tab === "trending"
      ? pulse.trending
      : tab === "shockers"
        ? pulse.shockers
        : tab === "most_active_nse"
          ? pulse.most_active_nse
          : tab === "most_active_bse"
            ? pulse.most_active_bse
            : pulse.high_low_52wk;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="pulse-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="pulse-heading" className="font-display text-section-heading text-text-primary">
          Market pulse
        </h2>
        <Freshness section={activeSection} />
      </div>

      {/* Attribution, not decoration: these lists are the data
          provider's selection, unlike everything else on the page. */}
      <p className="text-body text-text-secondary">
        Trending, shocker and most-active lists are as reported by our data
        provider, not selected by us.
      </p>

      <div role="tablist" aria-label="Market pulse section" className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <TabButton key={t.key} tab={t} active={tab === t.key} onSelect={setTab} />
        ))}
      </div>

      {tab === "trending" ? (
        pulse.trending.available && pulse.trending.data ? (
          <div role="tabpanel" id="pulse-panel" className="flex flex-col gap-8 lg:flex-row lg:gap-10">
            <List heading="Trending gainers" items={pulse.trending.data.top_gainers} />
            <List heading="Trending losers" items={pulse.trending.data.top_losers} />
          </div>
        ) : (
          <Unavailable label="Trending" />
        )
      ) : null}

      {tab === "shockers" ? (
        pulse.shockers.available && pulse.shockers.data ? (
          <div role="tabpanel" id="pulse-panel" className="flex flex-col gap-8 lg:flex-row lg:gap-10">
            <List heading="Price shockers (NSE)" items={pulse.shockers.data.nse} />
            <List heading="Price shockers (BSE)" items={pulse.shockers.data.bse} />
          </div>
        ) : (
          <Unavailable label="Price shockers" />
        )
      ) : null}

      {tab === "most_active_nse" ? (
        pulse.most_active_nse.available && pulse.most_active_nse.data ? (
          <div role="tabpanel" id="pulse-panel">
            <List heading="Most active (NSE)" items={pulse.most_active_nse.data.items} showVolume />
          </div>
        ) : (
          <Unavailable label="Most active (NSE)" />
        )
      ) : null}

      {tab === "most_active_bse" ? (
        pulse.most_active_bse.available && pulse.most_active_bse.data ? (
          <div role="tabpanel" id="pulse-panel">
            <List heading="Most active (BSE)" items={pulse.most_active_bse.data.items} showVolume />
          </div>
        ) : (
          <Unavailable label="Most active (BSE)" />
        )
      ) : null}

      {tab === "high_low" ? (
        pulse.high_low_52wk.available && pulse.high_low_52wk.data ? (
          <div role="tabpanel" id="pulse-panel" className="flex flex-col gap-8">
            <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
              <HighLowList
                heading="52W high (NSE)"
                items={pulse.high_low_52wk.data.nse.high}
                bound="high"
              />
              <HighLowList
                heading="52W low (NSE)"
                items={pulse.high_low_52wk.data.nse.low}
                bound="low"
              />
            </div>
            <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
              <HighLowList
                heading="52W high (BSE)"
                items={pulse.high_low_52wk.data.bse.high}
                bound="high"
              />
              <HighLowList
                heading="52W low (BSE)"
                items={pulse.high_low_52wk.data.bse.low}
                bound="low"
              />
            </div>
          </div>
        ) : (
          <Unavailable label="52-week high/low" />
        )
      ) : null}
    </section>
  );
}
