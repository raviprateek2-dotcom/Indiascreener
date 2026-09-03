"use client";

import React, { useState } from "react";
import { Grid2X2, Columns, Maximize2, Layout, Activity, BarChart3, Newspaper, Layers, Search } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import { OptionChainStudio } from "@/components/OptionChainStudio";
import { TechnicalChartStudio } from "@/components/TechnicalChartStudio";
import { DeliveryVolumeOverlay } from "@/components/DeliveryVolumeOverlay";
import { NewsFeed } from "@/components/NewsFeed";
import { computeDeliveryVolumeSeries } from "@/lib/insiderAndDelivery";

export type TerminalLayout = "QUAD" | "SPLIT" | "FOCUS";

export function MultiPaneTerminal() {
  const [layout, setLayout] = useState<TerminalLayout>("QUAD");
  const [masterSymbol, setMasterSymbol] = useState("TCS");
  const [searchQuery, setSearchQuery] = useState("TCS");
  const [expandedPane, setExpandedPane] = useState<number | null>(null);

  const sampleDeliveryData = computeDeliveryVolumeSeries([]);

  const handleSymbolSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      triggerHaptic("medium");
      setMasterSymbol(searchQuery.trim().toUpperCase());
    }
  };

  const toggleExpand = (paneIndex: number) => {
    triggerHaptic("selection");
    setExpandedPane(expandedPane === paneIndex ? null : paneIndex);
  };

  return (
    <div className="w-full flex flex-col gap-4 bg-base min-h-screen text-text-primary p-3 sm:p-5">
      {/* Top Command Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-accent/15 text-accent border border-accent/20">
              <Layout className="w-4 h-4" />
            </div>
            <span className="font-display font-black text-sm uppercase tracking-wider text-text-primary">
              TheScreener Institutional Terminal
            </span>
          </div>

          <span className="hidden sm:inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-gain/10 text-gain border border-gain/20">
            PRO MULTI-PANE
          </span>
        </div>

        {/* Master Ticker Search + Layout Toggles */}
        <div className="flex items-center gap-2">
          <form onSubmit={handleSymbolSubmit} className="relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-2.5 text-text-muted pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticker (e.g. INFY)..."
              className="h-8 pl-8 pr-3 font-mono font-bold text-xs uppercase rounded-lg border border-border bg-surface-muted focus:outline-none focus:border-accent w-40 sm:w-48"
            />
          </form>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-muted border border-border/60">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setLayout("QUAD");
                setExpandedPane(null);
              }}
              title="2x2 Quad Grid Layout"
              className={`p-1.5 rounded transition-colors press-scale ${
                layout === "QUAD" && expandedPane === null ? "bg-accent text-accent-contrast" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Grid2X2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setLayout("SPLIT");
                setExpandedPane(null);
              }}
              title="Side-by-Side Split"
              className={`p-1.5 rounded transition-colors press-scale ${
                layout === "SPLIT" && expandedPane === null ? "bg-accent text-accent-contrast" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Grid Canvas */}
      <div
        className={`grid gap-4 w-full ${
          expandedPane !== null
            ? "grid-cols-1"
            : layout === "QUAD"
            ? "grid-cols-1 lg:grid-cols-2"
            : layout === "SPLIT"
            ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
            : "grid-cols-1"
        }`}
      >
        {/* Pane 1: Technical Chart */}
        {(expandedPane === null || expandedPane === 1) && (
          <div className="flex flex-col rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border/60 bg-surface-muted/40">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-3.5 h-3.5 text-accent" />
                <span className="font-mono font-bold text-xs uppercase">{masterSymbol} · Technical Chart Studio</span>
              </div>
              <button
                type="button"
                onClick={() => toggleExpand(1)}
                className="p-1 text-text-muted hover:text-text-primary transition-colors"
                title="Toggle Fullscreen"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3">
              <TechnicalChartStudio
                symbol={masterSymbol}
                cmp={3920.5}
                series={{
                  symbol: masterSymbol,
                  range: "3m",
                  points: 60,
                  ohlc_points: 60,
                  ohlc_from: "2026-01-01",
                  ohlc_complete: true,
                  disclaimer: "Real-time delayed data",
                  corporate_actions: [],
                  indicators: [],
                  prices: Array.from({ length: 60 }, (_, i) => {
                    const d = new Date(2026, 0, i + 1).toISOString().split("T")[0];
                    const base = 3800 + i * 2 + (i % 5) * 4;
                    return {
                      date: d,
                      open: base - 5,
                      high: base + 15,
                      low: base - 10,
                      close: base + 5,
                      volume: 1200000 + i * 5000,
                      has_ohlc: true,
                    };
                  }),
                }}
              />
            </div>
          </div>
        )}

        {/* Pane 2: F&O Option Chain Studio */}
        {(expandedPane === null || expandedPane === 2) && (
          <div className="flex flex-col rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border/60 bg-surface-muted/40">
              <div className="flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-accent" />
                <span className="font-mono font-bold text-xs uppercase">{masterSymbol} · Option Chain &amp; PCR</span>
              </div>
              <button
                type="button"
                onClick={() => toggleExpand(2)}
                className="p-1 text-text-muted hover:text-text-primary transition-colors"
                title="Toggle Fullscreen"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3">
              <OptionChainStudio />
            </div>
          </div>
        )}

        {/* Pane 3: Delivery Volume & Accumulation */}
        {(expandedPane === null || expandedPane === 3) && (
          <div className="flex flex-col rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border/60 bg-surface-muted/40">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-accent" />
                <span className="font-mono font-bold text-xs uppercase">{masterSymbol} · Order Flow &amp; Delivery</span>
              </div>
              <button
                type="button"
                onClick={() => toggleExpand(3)}
                className="p-1 text-text-muted hover:text-text-primary transition-colors"
                title="Toggle Fullscreen"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3">
              <DeliveryVolumeOverlay data={sampleDeliveryData} symbol={masterSymbol} companyName={masterSymbol} />
            </div>
          </div>
        )}

        {/* Pane 4: Live Announcements & News Stream */}
        {(expandedPane === null || expandedPane === 4) && (
          <div className="flex flex-col rounded-xl border border-border bg-surface shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border/60 bg-surface-muted/40">
              <div className="flex items-center gap-2">
                <Newspaper className="w-3.5 h-3.5 text-accent" />
                <span className="font-mono font-bold text-xs uppercase">{masterSymbol} · Regulatory News &amp; Filings</span>
              </div>
              <button
                type="button"
                onClick={() => toggleExpand(4)}
                className="p-1 text-text-muted hover:text-text-primary transition-colors"
                title="Toggle Fullscreen"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3">
              <NewsFeed
                news={[
                  {
                    title: `${masterSymbol} receives large digital transformation multi-year deal from Global 500 client`,
                    source_name: "Exchange Filing",
                    published_at: "2026-09-03T10:00:00Z",
                    source_url: "https://example.com/news/1",
                    summary: "Major corporate expansion in North America market.",
                  },
                  {
                    title: `${masterSymbol} schedules board meeting for quarterly dividend declaration`,
                    source_name: "Corporate Announcement",
                    published_at: "2026-09-02T14:30:00Z",
                    source_url: "https://example.com/news/2",
                    summary: "Q2 dividend payout consideration under SEBI LODR.",
                  },
                ]}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
