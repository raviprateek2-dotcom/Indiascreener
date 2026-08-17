"use client";

import { useState } from "react";
import { IndexBenchmarkBar } from "@/components/IndexBenchmarkBar";
import { MarketBreadthWidget } from "@/components/MarketBreadthWidget";
import { MarketHeatmap } from "@/components/MarketHeatmap";
import type { HeatmapTile, IndexBenchmark, MarketBreadth } from "@/lib/types";

type InteractiveMarketDeckProps = {
  benchmarks: IndexBenchmark[];
  sectorals: IndexBenchmark[];
  breadth: MarketBreadth;
  tiles: HeatmapTile[];
  priced: number;
  count: number;
};

export function InteractiveMarketDeck({
  benchmarks,
  sectorals,
  breadth,
  tiles,
  priced,
  count,
}: InteractiveMarketDeckProps) {
  const [selectedIndex, setSelectedIndex] = useState<string>("ALL");

  // Filter tiles based on selected index
  const activeTiles =
    selectedIndex === "ALL"
      ? tiles
      : tiles.filter((t) =>
          t.indices?.some((idx) => idx.toUpperCase() === selectedIndex.toUpperCase())
        );

  return (
    <div className="space-y-8 pt-6">
      {/* Benchmark Command Deck */}
      <IndexBenchmarkBar
        benchmarks={benchmarks}
        sectorals={sectorals}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
      />

      {/* Market Breadth & Sentiment Visualizer */}
      <MarketBreadthWidget breadth={breadth} />

      {/* 500 Market Heatmap 2.0 */}
      <MarketHeatmap
        tiles={activeTiles}
        priced={priced}
        count={count}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
      />
    </div>
  );
}
