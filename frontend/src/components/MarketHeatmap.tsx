"use client";

/**
 * Nifty 250 heatmap -- BUILD_PLAN.md Prompt 6; a second, market-cap-
 * weighted treemap view added alongside it in Prompt 19.
 *
 * **The hardest case for the "colour is never the only carrier" rule.**
 * A tile grid is close to pure colour by nature, and a diverging
 * red/green scale genuinely cannot be made greyscale-distinguishable
 * without destroying the diverging metaphor: measured against `base`,
 * the mid-loss tile (#592024, luminance 0.033) and the flat tile
 * (#2D3644, 0.036) are effectively identical in greyscale.
 *
 * That is not a flaw to be fixed but the structure of the scale:
 * luminance encodes *magnitude* and hue encodes *direction*, so the two
 * tiles at ±1% are equally light on purpose. It is only survivable
 * because of the paragraph below.
 *
 * So the number is on every tile. Colour is a scanning aid, never the
 * information -- each tile states its symbol and its signed change, and
 * the sign carries direction the way `Delta`'s arrow does. Somebody who
 * sees no colour at all still reads the grid correctly, just more
 * slowly.
 *
 * **Grid tiles stay uniform rather than market-cap weighted, on
 * purpose** — weighting is the conventional treatment, but it makes a
 * small company's large move visually negligible, and this is a
 * screening tool where that move is often the point. BUILD_PLAN_V2
 * Prompt 19 asks for a cap-weighted treemap anyway, as a genuinely
 * different question ("what moved the market" vs. "what moved the
 * most") — added as a second view via the toggle below rather than
 * replacing this one, so neither question loses its answer. See
 * Treemap.tsx for the weighted view itself.
 *
 * Every tile background clears 4.5:1 against `text-primary` (verified,
 * not assumed), so the figure stays legible at every intensity.
 *
 * Client component only because of the Grid/Treemap toggle below --
 * the tile markup itself needs no interactivity and would happily stay
 * server-rendered on its own.
 */

import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { createStockSlug } from "@/lib/slugify";

import { Treemap } from "./Treemap";
import { EM_DASH, formatIndianCurrencyScaled, formatPercent } from "@/lib/format";
import type { HeatmapTile } from "@/lib/types";

type ViewMode = "grid" | "treemap";

// Diverging scale, themed. Both palettes are verified for text contrast
// against `text-primary` in their own mode — see docs/DESIGN_SYSTEM.md.
// The light scale is a set of tints carrying dark text, not an inversion
// of the dark one; inverting would have produced tiles a light-mode
// reader couldn't read the number off.
//
// Thresholds are in percent and deliberately coarse: finer buckets imply
// a precision the eye can't read off a 60px tile anyway.
const BUCKETS: { limit: number; className: string }[] = [
  { limit: -3, className: "bg-heat-loss-3" },
  { limit: -1, className: "bg-heat-loss-2" },
  { limit: 0, className: "bg-heat-loss-1" },
  { limit: 1, className: "bg-heat-gain-1" },
  { limit: 3, className: "bg-heat-gain-2" },
  { limit: Infinity, className: "bg-heat-gain-3" },
];

const FLAT_CLASS = "bg-heat-flat";
// Outlined rather than filled, so "we don't know" is visually a
// different kind of thing from "it didn't move" -- not just a paler
// version of it.
const UNKNOWN_CLASS = "border border-dashed border-border bg-transparent";

function tileClass(change: number | null): string {
  if (change === null) return UNKNOWN_CLASS;
  if (change === 0) return FLAT_CLASS;
  return BUCKETS.find((b) => change < b.limit)?.className ?? FLAT_CLASS;
}

/** Signed, so direction survives with no colour perception at all. */
function signedChange(change: number | null): string {
  if (change === null) return EM_DASH;
  const sign = change > 0 ? "+" : "";
  return `${sign}${formatPercent(change, 1)}`;
}

/** Exported for Treemap.tsx (Prompt 19) -- the market-cap-weighted
 * treemap groups by the same sector key, and duplicating this grouping
 * logic would risk the two views silently disagreeing on which
 * "Sector not recorded" bucket a company lands in. */
export function groupBySector(tiles: HeatmapTile[]): { sector: string; tiles: HeatmapTile[] }[] {
  const groups = new Map<string, HeatmapTile[]>();
  for (const tile of tiles) {
    // A missing sector is its own group rather than being dropped or
    // silently folded into another one.
    const key = tile.sector ?? "Sector not recorded";
    const existing = groups.get(key);
    if (existing) existing.push(tile);
    else groups.set(key, [tile]);
  }
  return [...groups.entries()]
    .map(([sector, sectorTiles]) => ({ sector, tiles: sectorTiles }))
    .sort((a, b) => b.tiles.length - a.tiles.length);
}

const Tile = memo(function Tile({ tile }: { tile: HeatmapTile }) {
  const change = tile.day_change_pct;
  const label =
    change === null
      ? `${tile.name}, day change unavailable`
      : `${tile.name}, ${change > 0 ? "up" : change < 0 ? "down" : "unchanged"} ${Math.abs(
          change,
        ).toFixed(1)} percent`;

  return (
    <Link
      href={`/stocks/${createStockSlug(tile.symbol, tile.name)}`}
      aria-label={label}
      title={`${tile.name}${tile.close !== null ? ` · ₹${tile.close.toLocaleString("en-IN")}` : ""} · ${formatIndianCurrencyScaled(tile.market_cap)}`}
      className={[
        "flex flex-col justify-between rounded-sm px-2 py-1.5 transition-opacity hover:opacity-80",
        tileClass(change),
      ].join(" ")}
    >
      <span className="truncate text-label uppercase tabular-nums text-text-primary">
        {tile.symbol}
      </span>
      <span
        className={[
          "text-label tabular-nums",
          change === null ? "text-text-secondary" : "text-text-primary",
        ].join(" ")}
      >
        {signedChange(change)}
      </span>
    </Link>
  );
});

function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const options: { key: ViewMode; label: string }[] = [
    { key: "grid", label: "Grid" },
    { key: "treemap", label: "Treemap" },
  ];
  return (
    <div role="tablist" aria-label="Heatmap display" className="flex gap-1">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="heatmap-panel"
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1.5 text-label uppercase transition-colors",
              selected
                ? "bg-elevated text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function MarketHeatmapComponent({
  tiles,
  priced,
  count,
}: {
  tiles: HeatmapTile[];
  priced: number;
  count: number;
}) {
  const [view, setView] = useState<ViewMode>("grid");
  const groups = useMemo(() => groupBySector(tiles), [tiles]);

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="heatmap-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="heatmap-heading" className="font-display text-section-heading text-text-primary">
          Nifty 250 today
        </h2>
        <div className="flex items-center gap-4">
          {/* Said plainly rather than leaving dashed tiles unexplained. */}
          {priced < count ? (
            <span className="text-label uppercase text-text-secondary">
              {priced} of {count} priced
            </span>
          ) : null}
          {tiles.length > 0 ? <ViewToggle value={view} onChange={setView} /> : null}
        </div>
      </div>

      {tiles.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No index constituents have been ingested yet.
        </p>
      ) : (
        <div role="tabpanel" id="heatmap-panel" className="flex flex-col gap-5">
          {view === "treemap" ? (
            <Treemap tiles={tiles} />
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
            <div key={group.sector} className="flex flex-col gap-2">
              <h3 className="text-label uppercase text-text-secondary">{group.sector}</h3>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-10">
                {group.tiles.map((tile) => (
                  <Tile key={tile.symbol} tile={tile} />
                ))}
              </div>
            </div>
          ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export const MarketHeatmap = memo(MarketHeatmapComponent);
