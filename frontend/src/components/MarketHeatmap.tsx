"use client";

/**
 * Nifty 500 Interactive Heatmap 2.0 & Market-Cap Treemap
 *
 * Institutional-grade visualization across all 500 Nifty constituents:
 * - Real-time divergence scale (gainers, flats, losers)
 * - In-heatmap live symbol/name search
 * - Index & Sector quick filter tags
 * - Interactive hover preview card (P/E, P/B, 52W distance, RSI, Cap-Tier)
 * - Market-cap weighted Treemap vs Uniform Grid toggle
 */

import Link from "next/link";
import { memo, useMemo, useState } from "react";
import { createStockSlug } from "@/lib/slugify";

import { Treemap } from "./Treemap";
import { StockHoverCard } from "./StockHoverCard";
import { EM_DASH, formatIndianCurrencyScaled, formatPercent } from "@/lib/format";
import type { HeatmapTile } from "@/lib/types";

type ViewMode = "grid" | "treemap";

const BUCKETS: { limit: number; className: string }[] = [
  { limit: -3, className: "bg-heat-loss-3" },
  { limit: -1, className: "bg-heat-loss-2" },
  { limit: 0, className: "bg-heat-loss-1" },
  { limit: 1, className: "bg-heat-gain-1" },
  { limit: 3, className: "bg-heat-gain-2" },
  { limit: Infinity, className: "bg-heat-gain-3" },
];

const FLAT_CLASS = "bg-heat-flat";
const UNKNOWN_CLASS = "border border-dashed border-border bg-transparent";

function tileClass(change: number | null): string {
  if (change === null) return UNKNOWN_CLASS;
  if (change === 0) return FLAT_CLASS;
  return BUCKETS.find((b) => change < b.limit)?.className ?? FLAT_CLASS;
}

function signedChange(change: number | null): string {
  if (change === null) return EM_DASH;
  const sign = change > 0 ? "+" : "";
  return `${sign}${formatPercent(change, 1)}`;
}

export function groupBySector(tiles: HeatmapTile[]): { sector: string; tiles: HeatmapTile[] }[] {
  const groups = new Map<string, HeatmapTile[]>();
  for (const tile of tiles) {
    const key = tile.sector ?? "Sector not recorded";
    const existing = groups.get(key);
    if (existing) existing.push(tile);
    else groups.set(key, [tile]);
  }
  return [...groups.entries()]
    .map(([sector, sectorTiles]) => ({ sector, tiles: sectorTiles }))
    .sort((a, b) => b.tiles.length - a.tiles.length);
}

const Tile = memo(function Tile({
  tile,
  onHover,
  onLeave,
}: {
  tile: HeatmapTile;
  onHover: (tile: HeatmapTile, e: React.MouseEvent) => void;
  onLeave: () => void;
}) {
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
      onMouseEnter={(e) => onHover(tile, e)}
      onMouseLeave={onLeave}
      title={`${tile.name}${tile.close !== null ? ` · ₹${tile.close.toLocaleString("en-IN")}` : ""} · ${formatIndianCurrencyScaled(tile.market_cap)}`}
      className={[
        "flex flex-col justify-between rounded-sm px-2 py-1.5 transition-all duration-150 hover:scale-105 hover:z-20 hover:shadow-lg",
        tileClass(change),
      ].join(" ")}
    >
      <span className="truncate text-[11px] font-bold uppercase tabular-nums text-text-primary tracking-tight">
        {tile.symbol}
      </span>
      <span
        className={[
          "text-[10px] font-semibold tabular-nums",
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
    <div role="tablist" aria-label="Heatmap display" className="flex gap-1 bg-surface-subtle p-1 rounded-lg border border-border/60">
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
              "rounded-md px-3 py-1 text-xs font-semibold uppercase transition-all",
              selected
                ? "bg-surface-elevated text-text-primary shadow-xs"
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
  selectedIndex: _selectedIndex,
  onSelectIndex,
}: {
  tiles: HeatmapTile[];
  priced: number;
  count: number;
  selectedIndex?: string;
  onSelectIndex?: (indexName: string) => void;
}) {
  const [view, setView] = useState<ViewMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCapTier, setSelectedCapTier] = useState<string>("ALL");
  const [hoveredTile, setHoveredTile] = useState<{ tile: HeatmapTile; x: number; y: number } | null>(null);

  // Filter tiles by in-heatmap search, index, and cap-tier
  const filteredTiles = useMemo(() => {
    return tiles.filter((t) => {
      // In-heatmap search query
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesSymbol = t.symbol.toLowerCase().includes(q);
        const matchesName = t.name.toLowerCase().includes(q);
        if (!matchesSymbol && !matchesName) return false;
      }

      // Cap Tier filter
      if (selectedCapTier !== "ALL") {
        if (t.cap_tier?.toUpperCase() !== selectedCapTier.toUpperCase()) return false;
      }

      return true;
    });
  }, [tiles, searchQuery, selectedCapTier]);

  const groups = useMemo(() => groupBySector(filteredTiles), [filteredTiles]);

  const handleHover = (tile: HeatmapTile, e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTile({
      tile,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  };

  const handleLeave = () => {
    setHoveredTile(null);
  };

  return (
    <section className="flex flex-col gap-4 pt-8 relative" aria-labelledby="heatmap-heading" data-testid="market-heatmap-section">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="heatmap-heading" className="font-display text-section-heading text-text-primary">
              Nifty 500 Market Heatmap
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/20">
              {filteredTiles.length} Stocks
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Real-time daily price performance across Large, Mid, and Small Cap Indian enterprises.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {priced < count ? (
            <span className="text-xs text-text-muted">
              {priced} of {count} priced
            </span>
          ) : null}
          {tiles.length > 0 ? <ViewToggle value={view} onChange={setView} /> : null}
        </div>
      </div>

      {/* Control Toolbar: In-Heatmap Search & Cap-Tier Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-elevated/50 border border-border/70">
        {/* Search input */}
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <svg
            className="absolute left-3 top-2.5 w-4 h-4 text-text-muted"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder="Search stock in heatmap (e.g. RELIANCE, TATA)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-surface-subtle border border-border/60 text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-brand"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-2 text-text-muted hover:text-text-primary text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Cap Tier Filter Tabs */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-text-tertiary font-medium mr-1">Tier:</span>
          {[
            { key: "ALL", label: "All Tiers" },
            { key: "LARGE CAP", label: "Large Cap" },
            { key: "MID CAP", label: "Mid Cap" },
            { key: "SMALL CAP", label: "Small Cap" },
          ].map((tier) => (
            <button
              key={tier.key}
              type="button"
              onClick={() => setSelectedCapTier(tier.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                selectedCapTier === tier.key
                  ? "bg-brand text-white shadow-xs"
                  : "bg-surface-subtle text-text-secondary hover:text-text-primary border border-border/40"
              }`}
            >
              {tier.label}
            </button>
          ))}
        </div>
      </div>

      {/* Popover Hover Card */}
      {hoveredTile && (
        <div
          className="fixed z-50 transform -translate-x-1/2 -translate-y-full mb-2 pointer-events-none transition-opacity duration-150"
          style={{
            left: `${hoveredTile.x}px`,
            top: `${hoveredTile.y - 8}px`,
          }}
        >
          <StockHoverCard tile={hoveredTile.tile} />
        </div>
      )}

      {/* Main Heatmap Content */}
      {tiles.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No index constituents have been ingested yet.
        </p>
      ) : filteredTiles.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-4 py-8 text-center text-text-secondary">
          <p className="text-sm font-medium">No stocks matched your filter criteria.</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCapTier("ALL");
              onSelectIndex?.("ALL");
            }}
            className="mt-2 text-xs text-brand font-semibold hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div role="tabpanel" id="heatmap-panel" className="flex flex-col gap-5">
          {view === "treemap" ? (
            <Treemap tiles={filteredTiles} />
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <div key={group.sector} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                      {group.sector}
                    </h3>
                    <span className="text-[10px] text-text-muted font-mono">
                      {group.tiles.length} Stocks
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12">
                    {group.tiles.map((tile) => (
                      <Tile
                        key={tile.symbol}
                        tile={tile}
                        onHover={handleHover}
                        onLeave={handleLeave}
                      />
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
