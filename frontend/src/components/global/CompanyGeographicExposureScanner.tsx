"use client";

import React, { useState } from "react";
import { INDIAN_STOCK_GEOGRAPHIC_EXPOSURE } from "@/lib/globalMarketsData";
import { Globe2, Search } from "lucide-react";

export const CompanyGeographicExposureScanner: React.FC = () => {
  const [filterRegion, setFilterRegion] = useState<"ALL" | "HIGH_US" | "HIGH_EU" | "HIGH_IMPORT">("ALL");
  const [search, setSearch] = useState<string>("");

  const filtered = INDIAN_STOCK_GEOGRAPHIC_EXPOSURE.filter((stock) => {
    const matchesSearch =
      stock.symbol.toLowerCase().includes(search.toLowerCase()) ||
      stock.companyName.toLowerCase().includes(search.toLowerCase()) ||
      stock.sector.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;
    if (filterRegion === "HIGH_US") return stock.usRevenuePct >= 30;
    if (filterRegion === "HIGH_EU") return stock.europeRevenuePct >= 20;
    if (filterRegion === "HIGH_IMPORT") return stock.importRawMaterialIntensityPct >= 30;
    return true;
  });

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Globe2 className="h-3.5 w-3.5" />
            <span>Pillar 7 • Indian Stock Foreign Revenue & Import Intensity Screener</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Domestic Listed Equities Geographic Exposure Matrix
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Screener tracking Indian corporate revenues by geography (US, Europe, Middle East, Asia) with proportional visual revenue mix bars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-surface-text-muted" />
            <input
              type="text"
              placeholder="Search company or sector..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-48 sm:w-56 pl-9 pr-3 py-1.5 rounded-lg text-xs bg-surface-bg-subtle border border-surface-border text-surface-text-primary placeholder:text-surface-text-muted focus:outline-none focus:ring-1 focus:ring-brand-primary"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setFilterRegion("ALL")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                filterRegion === "ALL" ? "bg-brand-primary text-white" : "bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterRegion("HIGH_US")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                filterRegion === "HIGH_US" ? "bg-accent text-white" : "bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              &gt;30% US Rev
            </button>
            <button
              onClick={() => setFilterRegion("HIGH_EU")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                filterRegion === "HIGH_EU" ? "bg-accent text-white" : "bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              &gt;20% EU Rev
            </button>
            <button
              onClick={() => setFilterRegion("HIGH_IMPORT")}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                filterRegion === "HIGH_IMPORT" ? "bg-warning text-white" : "bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              &gt;30% Import Intensity
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-surface-border bg-surface-bg-subtle/50 text-[11px] font-bold text-surface-text-muted uppercase tracking-wider">
              <th className="py-3 px-4">Company Symbol</th>
              <th className="py-3 px-4">Sector</th>
              <th className="py-3 px-3 text-right">Market Cap (₹ Cr)</th>
              <th className="py-3 px-4 min-w-[200px]">Visual Geographic Revenue Mix</th>
              <th className="py-3 px-3 text-right">Domestic %</th>
              <th className="py-3 px-3 text-right">US Rev %</th>
              <th className="py-3 px-3 text-right">Europe Rev %</th>
              <th className="py-3 px-3 text-right">Import %</th>
              <th className="py-3 px-4">FX / Global Sensitivity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border/50">
            {filtered.map((stock) => {
              return (
                <tr
                  key={stock.symbol}
                  className="hover:bg-surface-bg-subtle/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-bold text-surface-text-primary">{stock.symbol}</div>
                    <div className="text-[11px] text-surface-text-muted truncate max-w-[140px]">{stock.companyName}</div>
                  </td>
                  <td className="py-3 px-4 text-surface-text-secondary">{stock.sector}</td>
                  <td className="py-3 px-3 text-right font-semibold text-surface-text-primary">
                    ₹{(stock.marketCapInrCr / 1000).toFixed(0)}k Cr
                  </td>
                  {/* Proportional Stacked Revenue Bar */}
                  <td className="py-3 px-4">
                    <div className="h-3 w-full rounded-full bg-surface-bg-subtle overflow-hidden flex border border-surface-border/60">
                      <div
                        style={{ width: `${stock.domesticRevenuePct}%` }}
                        className="h-full bg-surface-border"
                        title={`India: ${stock.domesticRevenuePct}%`}
                      />
                      <div
                        style={{ width: `${stock.usRevenuePct}%` }}
                        className="h-full bg-accent"
                        title={`US: ${stock.usRevenuePct}%`}
                      />
                      <div
                        style={{ width: `${stock.europeRevenuePct}%` }}
                        className="h-full bg-brand-primary"
                        title={`Europe: ${stock.europeRevenuePct}%`}
                      />
                      <div
                        style={{ width: `${stock.middleEastRevenuePct}%` }}
                        className="h-full bg-warning"
                        title={`Middle East: ${stock.middleEastRevenuePct}%`}
                      />
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-medium text-surface-text-secondary">
                    {stock.domesticRevenuePct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-accent">
                    {stock.usRevenuePct > 0 ? `${stock.usRevenuePct.toFixed(1)}%` : "-"}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-accent">
                    {stock.europeRevenuePct > 0 ? `${stock.europeRevenuePct.toFixed(1)}%` : "-"}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-warning">
                    {stock.importRawMaterialIntensityPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-bg-subtle border border-surface-border/60 text-surface-text-primary">
                      {stock.primaryFxSensitivity}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
