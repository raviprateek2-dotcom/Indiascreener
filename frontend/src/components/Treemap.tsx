"use client";

/**
 * Market-cap-weighted treemap — BUILD_PLAN_V2 Prompt 19.
 *
 * A deliberate reversal of MarketHeatmap's own documented stance
 * against cap-weighting (see that file's docstring): the user chose to
 * add this as a second view rather than resolve the disagreement by
 * dropping either one, so a reader can pick whichever question they're
 * actually asking — "what moved the most" (the uniform grid) or "what
 * moved the market" (this).
 *
 * Sector-grouped via MarketHeatmap's own `groupBySector`, so the two
 * views can never silently disagree on which sector a company lands
 * in. Sector blocks are sized by the sector's own total market cap
 * share; tiles within a block by each company's share of that
 * sector's total. This is a flex-based approximation of a squarified
 * treemap, not a true area-optimal one -- close enough that "largest
 * market cap renders the largest tile" holds exactly (this prompt's
 * own verify bar), without the complexity of a real squarify
 * algorithm for a 250-item, sector-bucketed dataset.
 *
 * **Colour is decorative here, same discipline as MarketHeatmap.**
 * The gradient (loss-strong -> heat-flat -> gain-strong, continuous,
 * per the prompt's own token names) is a scanning aid; the actual
 * figure always renders in a small guaranteed-contrast chip
 * (`bg-base`/`text-primary`, the same pairing used everywhere else on
 * the page) floating over the tile, not as text coloured to match a
 * gradient whose contrast at every possible interpolated point hasn't
 * been individually verified -- verifying that properly is Prompt
 * 19.9's accessibility pass, not assumed here. A visually-hidden table
 * carries the same data as text for anyone not reading the shapes.
 *
 * No market cap is treated as a real value close to zero -- a tile
 * with no market cap gets a small fixed floor weight (so it stays
 * visible and clickable) and a dashed border, the same "we don't know"
 * treatment MarketHeatmap uses, not a fabricated size.
 */

import Link from "next/link";
import { useMemo } from "react";

import { groupBySector } from "./MarketHeatmap";
import { EM_DASH, formatIndianCurrencyScaled, formatPercent } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";
import type { HeatmapTile } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

const GRADIENT_TOKENS = [
  "--color-loss-strong",
  "--color-heat-flat",
  "--color-gain-strong",
] as const;

// The scale saturates beyond +-5% -- a coarse cap, not a precise one,
// matching the discrete grid's own "finer buckets imply a precision
// the eye can't read off a small tile anyway" reasoning.
const CHANGE_CAP_PCT = 5;

// A market-cap-less tile still gets this much relative weight within
// its sector, so it stays a real, clickable tile rather than
// vanishing at zero width.
const UNKNOWN_CAP_WEIGHT_FRACTION = 0.02;

function parseRgb(value: string): [number, number, number] {
  const match = value.match(/(\d+)\s+(\d+)\s+(\d+)/);
  if (!match) return [255, 0, 255];
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function gradientColor(
  loss: [number, number, number],
  flat: [number, number, number],
  gain: [number, number, number],
  change: number,
): string {
  const clamped = Math.max(-CHANGE_CAP_PCT, Math.min(CHANGE_CAP_PCT, change));
  const t = clamped / CHANGE_CAP_PCT;
  const [from, to, localT] = t < 0 ? [loss, flat, t + 1] : [flat, gain, t];
  const r = Math.round(lerp(from[0], to[0], localT));
  const g = Math.round(lerp(from[1], to[1], localT));
  const b = Math.round(lerp(from[2], to[2], localT));
  return `rgb(${r} ${g} ${b})`;
}

function tileWeight(tile: HeatmapTile): number {
  return tile.market_cap && tile.market_cap > 0 ? tile.market_cap : UNKNOWN_CAP_WEIGHT_FRACTION;
}

function Tile({
  tile,
  weight,
  gradient,
}: {
  tile: HeatmapTile;
  weight: number;
  gradient: [number, number, number][] | null;
}) {
  const change = tile.day_change_pct;
  const known = tile.market_cap !== null && tile.market_cap > 0;
  const background =
    gradient && change !== null
      ? gradientColor(gradient[0], gradient[1], gradient[2], change)
      : gradient
        ? `rgb(${gradient[1].join(" ")})`
        : undefined;

  const label =
    change === null
      ? `${tile.name}, day change unavailable`
      : `${tile.name}, ${change > 0 ? "up" : change < 0 ? "down" : "unchanged"} ${Math.abs(
          change,
        ).toFixed(1)} percent, market cap ${formatIndianCurrencyScaled(tile.market_cap)}`;

  return (
    <Link
      href={`/stocks/${createStockSlug(tile.symbol, tile.name)}`}
      aria-label={label}
      title={`${tile.name}${tile.close !== null ? ` · ₹${tile.close.toLocaleString("en-IN")}` : ""} · ${formatIndianCurrencyScaled(tile.market_cap)}`}
      style={{ flexGrow: weight, flexBasis: 0, backgroundColor: background }}
      className={[
        "flex min-h-[36px] min-w-[52px] items-end justify-start p-1 transition-opacity hover:opacity-80",
        known ? "" : "border border-dashed border-border",
      ].join(" ")}
    >
      <span className="inline-flex flex-col gap-0.5 rounded bg-base/90 px-1.5 py-1 text-text-primary">
        <span className="truncate text-label uppercase tabular-nums">{tile.symbol}</span>
        <span className="text-label tabular-nums">
          {change === null ? EM_DASH : `${change > 0 ? "+" : ""}${formatPercent(change, 1)}`}
        </span>
      </span>
    </Link>
  );
}

export function Treemap({ tiles }: { tiles: HeatmapTile[] }) {
  const colors = useThemeColors(GRADIENT_TOKENS);
  const gradient: [number, number, number][] = [
    parseRgb(colors["--color-loss-strong"]),
    parseRgb(colors["--color-heat-flat"]),
    parseRgb(colors["--color-gain-strong"]),
  ];

  const groups = useMemo(() => {
    return groupBySector(tiles).map((group) => ({
      ...group,
      weight: group.tiles.reduce((sum, t) => sum + tileWeight(t), 0),
    }));
  }, [tiles]);

  if (tiles.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-2" style={{ minHeight: 440 }}>
        {groups.map((group) => (
          <div
            key={group.sector}
            style={{ flexGrow: group.weight, flexBasis: 0 }}
            className="flex min-w-[140px] flex-col gap-1"
          >
            <h3 className="truncate text-label uppercase text-text-secondary">{group.sector}</h3>
            <div className="flex flex-1 flex-wrap gap-0.5">
              {group.tiles.map((tile) => (
                <Tile key={tile.symbol} tile={tile} weight={tileWeight(tile)} gradient={gradient} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Text alternative -- colour and area both carry meaning here,
          so a reader who can't see either still gets the real numbers,
          same discipline as ShareholdingTrend's sr-only table. sr-only
          on the wrapping <div>, not the <table> (height:1px is a minimum
          on display:table, so the table would keep full height and extend
          the page scroll -- see ValuationHistory's AccessibleTable). */}
      <div className="sr-only">
        <table>
          <caption>
            Listed companies, sector-grouped, with market cap and day
            change — the same data the treemap encodes as area and colour
          </caption>
          <thead>
            <tr>
              <th scope="col">Company</th>
              <th scope="col">Sector</th>
              <th scope="col">Market cap</th>
              <th scope="col">Day change</th>
            </tr>
          </thead>
          <tbody>
            {groups.flatMap((group) =>
              group.tiles.map((tile) => (
                <tr key={tile.symbol}>
                  <th scope="row">{tile.name}</th>
                  <td>{group.sector}</td>
                  <td>{formatIndianCurrencyScaled(tile.market_cap)}</td>
                  <td>
                    {tile.day_change_pct === null
                      ? "unavailable"
                      : `${tile.day_change_pct > 0 ? "+" : ""}${formatPercent(tile.day_change_pct, 1)}`}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
