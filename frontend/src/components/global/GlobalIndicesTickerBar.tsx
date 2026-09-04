"use client";

import React, { memo } from "react";
import { TrendingUp, TrendingDown, Activity } from "lucide-react";

export interface GlobalTickerItem {
  id: string;
  name: string;
  symbol: string;
  region: "US" | "ASIA" | "EUROPE" | "COMMODITY" | "FX" | "RATES";
  value: string;
  changePct: number;
  changeAbs: string;
  status: "LIVE" | "CLOSED";
  sparkline: number[]; // 6-7 normalized points
}

export const GLOBAL_TICKERS: GlobalTickerItem[] = [
  {
    id: "gift_nifty",
    name: "GIFT Nifty",
    symbol: "GIFTNFTY",
    region: "ASIA",
    value: "25,482.50",
    changePct: 0.62,
    changeAbs: "+156.80",
    status: "LIVE",
    sparkline: [25320, 25350, 25390, 25420, 25440, 25482],
  },
  {
    id: "sp500",
    name: "S&P 500",
    symbol: "SPX",
    region: "US",
    value: "5,985.20",
    changePct: 0.42,
    changeAbs: "+25.10",
    status: "CLOSED",
    sparkline: [5940, 5955, 5962, 5950, 5975, 5985],
  },
  {
    id: "nasdaq",
    name: "Nasdaq 100",
    symbol: "NDX",
    region: "US",
    value: "21,120.40",
    changePct: 0.78,
    changeAbs: "+163.50",
    status: "CLOSED",
    sparkline: [20920, 20980, 21010, 21050, 21080, 21120],
  },
  {
    id: "nikkei",
    name: "Nikkei 225",
    symbol: "N225",
    region: "ASIA",
    value: "38,824.00",
    changePct: 1.15,
    changeAbs: "+441.20",
    status: "LIVE",
    sparkline: [38380, 38450, 38600, 38580, 38750, 38824],
  },
  {
    id: "hang_seng",
    name: "Hang Seng",
    symbol: "HSI",
    region: "ASIA",
    value: "19,452.30",
    changePct: -0.35,
    changeAbs: "-68.40",
    status: "LIVE",
    sparkline: [19580, 19520, 19540, 19480, 19460, 19452],
  },
  {
    id: "dax",
    name: "DAX 40",
    symbol: "DAX",
    region: "EUROPE",
    value: "19,842.10",
    changePct: 0.54,
    changeAbs: "+106.30",
    status: "CLOSED",
    sparkline: [19710, 19740, 19780, 19800, 19820, 19842],
  },
  {
    id: "brent_crude",
    name: "Brent Crude",
    symbol: "BRENT",
    region: "COMMODITY",
    value: "$74.20",
    changePct: -0.85,
    changeAbs: "-$0.64",
    status: "LIVE",
    sparkline: [75.4, 75.1, 74.8, 74.9, 74.5, 74.2],
  },
  {
    id: "gold",
    name: "Gold Spot",
    symbol: "XAU/USD",
    region: "COMMODITY",
    value: "$2,714.50",
    changePct: 0.40,
    changeAbs: "+$10.80",
    status: "LIVE",
    sparkline: [2698, 2702, 2706, 2704, 2710, 2714.5],
  },
  {
    id: "us_10y",
    name: "US 10Y Yield",
    symbol: "US10Y",
    region: "RATES",
    value: "4.25%",
    changePct: -0.70,
    changeAbs: "-3.0 bps",
    status: "LIVE",
    sparkline: [4.31, 4.29, 4.28, 4.27, 4.26, 4.25],
  },
  {
    id: "usd_inr",
    name: "USD / INR",
    symbol: "USDINR",
    region: "FX",
    value: "₹86.40",
    changePct: 0.08,
    changeAbs: "+0.07",
    status: "LIVE",
    sparkline: [86.31, 86.33, 86.35, 86.38, 86.39, 86.40],
  },
  {
    id: "dxy",
    name: "Dollar Index",
    symbol: "DXY",
    region: "FX",
    value: "104.18",
    changePct: -0.12,
    changeAbs: "-0.13",
    status: "LIVE",
    sparkline: [104.35, 104.30, 104.28, 104.24, 104.21, 104.18],
  },
];

export const GlobalIndicesTickerBar: React.FC = memo(function GlobalIndicesTickerBar() {
  return (
    <div
      data-testid="global-indices-ticker-bar"
      className="border-b border-surface-border bg-surface-bg-card/95 backdrop-blur-md sticky top-0 z-30 shadow-sm"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 py-2.5 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1.5 shrink-0 pr-3 border-r border-surface-border text-[11px] font-extrabold uppercase tracking-wider text-surface-text-muted">
            <Activity className="h-3.5 w-3.5 text-brand-primary animate-pulse" />
            <span>Global Pulse</span>
          </div>

          <div className="flex items-center gap-3">
            {GLOBAL_TICKERS.map((t) => {
              const isGain = t.changePct >= 0;
              const minVal = Math.min(...t.sparkline);
              const maxVal = Math.max(...t.sparkline);
              const range = maxVal - minVal || 1;

              // Generate 6-point SVG path for mini sparkline (width 36, height 14)
              const points = t.sparkline
                .map((val, idx) => {
                  const x = (idx / (t.sparkline.length - 1)) * 36;
                  const y = 13 - ((val - minVal) / range) * 11;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ");

              return (
                <div
                  key={t.id}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-surface-border/70 bg-surface-bg-subtle/50 hover:bg-surface-bg-subtle transition-all cursor-pointer shrink-0 group"
                  title={`${t.name} (${t.symbol}): ${t.value} (${t.changeAbs})`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        t.status === "LIVE" ? "bg-gain animate-pulse" : "bg-surface-text-muted"
                      }`}
                      title={t.status === "LIVE" ? "Market Open" : "Market Closed"}
                    />
                    <div>
                      <div className="text-[11px] font-bold text-surface-text-primary group-hover:text-brand-primary transition-colors flex items-center gap-1">
                        <span>{t.name}</span>
                      </div>
                      <div className="text-[10px] text-surface-text-muted font-mono leading-none">
                        {t.value}
                      </div>
                    </div>
                  </div>

                  {/* Inline Mini Sparkline */}
                  <svg className="w-9 h-3.5 shrink-0 overflow-visible" viewBox="0 0 36 14">
                    <polyline
                      fill="none"
                      stroke={isGain ? "rgb(52 211 153)" : "rgb(248 113 113)"}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={points}
                    />
                  </svg>

                  {/* Delta Badge */}
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                      isGain ? "bg-gain/10 text-gain" : "bg-loss/10 text-loss"
                    }`}
                  >
                    {isGain ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
                    <span>{isGain ? `+${t.changePct.toFixed(2)}%` : `${t.changePct.toFixed(2)}%`}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
