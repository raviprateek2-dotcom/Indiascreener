"use client";

import React from "react";
import type { QvgmScores } from "@/lib/types";

interface QVGMBadgesProps {
  qvgm: QvgmScores;
}

export function QVGMBadges({ qvgm }: QVGMBadgesProps) {
  const { quality, value, growth, momentum, composite, rank_in_sector, total_in_sector, sector } = qvgm;

  const getScoreTheme = (score: number) => {
    if (score >= 70) return { text: "text-gain", bg: "bg-gain", badgeBg: "bg-gain text-base" };
    if (score >= 40) return { text: "text-accent", bg: "bg-accent", badgeBg: "bg-accent text-base" };
    return { text: "text-loss", bg: "bg-loss", badgeBg: "bg-loss text-base" };
  };

  const compositeTheme = getScoreTheme(composite);

  const factors = [
    { name: "Quality (Q)", score: quality, desc: "ROE, ROCE, Margins & Cash Conversion" },
    { name: "Value (V)", score: value, desc: "P/E, P/B, EV/EBITDA vs Sector Benchmarks" },
    { name: "Growth (G)", score: growth, desc: "3Y Sales & EPS Compounded Growth" },
    { name: "Momentum (M)", score: momentum, desc: "Relative Strength & Trend Position" },
  ];

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4 shadow-sm"
      data-testid="qvgm-factor-profile"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Institutional Multi-Factor Profile (QVGM)
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Composite 0–100 percentile ranks normalized across all 500 universe constituents
          </p>
        </div>

        <div className="flex items-center gap-2">
          {rank_in_sector && total_in_sector && (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-accent/10 text-accent border border-border">
              Rank #{rank_in_sector} of {total_in_sector} in {sector || "Sector"}
            </span>
          )}
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-black ${compositeTheme.badgeBg}`}
          >
            QVGM {composite}/100
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {factors.map((f) => {
          const theme = getScoreTheme(f.score);
          return (
            <div
              key={f.name}
              className="p-3.5 rounded-lg border border-border bg-base flex flex-col gap-1.5"
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold text-text-primary">
                  {f.name}
                </span>
                <span className={`text-base font-black font-mono ${theme.text}`}>
                  {f.score}
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-border overflow-hidden">
                <div
                  style={{ width: `${f.score}%` }}
                  className={`h-full rounded-full ${theme.bg} transition-all duration-300`}
                />
              </div>
              <span className="text-[11px] text-text-secondary mt-0.5 leading-tight">
                {f.desc}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
