"use client";

import React, { useState } from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { GlobalCountryMarket } from "@/lib/globalMarketsTypes";
import { Globe, Search, Filter, X, ShieldCheck } from "lucide-react";

export const WorldMarketMap: React.FC = () => {
  const [selectedRegion, setSelectedRegion] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCountry, setSelectedCountry] = useState<GlobalCountryMarket | null>(null);
  const [displayMetric, setDisplayMetric] = useState<"marketCap" | "forwardPe" | "gdpGrowth" | "cpi" | "yield">("marketCap");

  const regions = ["ALL", "North America", "Western Europe", "Asia-Pacific", "Middle East", "Latin America", "Africa"];

  const filteredCountries = GLOBAL_COUNTRIES.filter((c) => {
    const matchesRegion = selectedRegion === "ALL" || c.region === selectedRegion;
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.iso2.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.primaryIndex.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesRegion && matchesSearch;
  });

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Globe className="h-3.5 w-3.5" />
            <span>Pillar 2 • Global Country Dossier & Cartogram</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Sovereign Markets Matrix (45 Jurisdictions)
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Explore valuation multiples, sovereign 10Y yields, currency trends, and domestic market structures across the globe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-surface-text-muted" />
            <input
              type="text"
              placeholder="Search country or index..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48 sm:w-60 pl-9 pr-3 py-1.5 rounded-lg text-xs bg-surface-bg-subtle border border-surface-border text-surface-text-primary placeholder:text-surface-text-muted focus:outline-none focus:ring-1 focus:ring-brand-primary"
            />
          </div>

          <select
            value={displayMetric}
            onChange={(e) => setDisplayMetric(e.target.value as "marketCap" | "forwardPe" | "gdpGrowth" | "cpi" | "yield")}
            className="px-3 py-1.5 rounded-lg text-xs bg-surface-bg-subtle border border-surface-border text-surface-text-primary font-medium focus:outline-none focus:ring-1 focus:ring-brand-primary"
          >
            <option value="marketCap">Market Cap ($ Billions)</option>
            <option value="forwardPe">Forward P/E Multiple</option>
            <option value="gdpGrowth">GDP Growth Rate (%)</option>
            <option value="cpi">CPI Inflation Rate (%)</option>
            <option value="yield">10-Year Bond Yield (%)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-surface-border/40">
        <Filter className="h-3.5 w-3.5 text-surface-text-muted shrink-0" />
        {regions.map((region) => (
          <button
            key={region}
            onClick={() => setSelectedRegion(region)}
            className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedRegion === region
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-subtle/80 text-surface-text-secondary hover:text-surface-text-primary hover:bg-surface-bg-subtle"
            }`}
          >
            {region}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {filteredCountries.map((c) => {
          const isSelected = selectedCountry?.iso2 === c.iso2;
          const isIndia = c.iso2 === "IN";

          let metricValue = "";
          let metricLabel = "";
          if (displayMetric === "marketCap") {
            metricValue = `$${(c.marketCapUsdBillions / 1000).toFixed(2)}T`;
            metricLabel = "Market Cap";
          } else if (displayMetric === "forwardPe") {
            metricValue = `${c.forwardPe.toFixed(1)}x`;
            metricLabel = "Forward P/E";
          } else if (displayMetric === "gdpGrowth") {
            metricValue = `${c.realGdpGrowthPct > 0 ? "+" : ""}${c.realGdpGrowthPct.toFixed(1)}%`;
            metricLabel = "GDP Growth";
          } else if (displayMetric === "cpi") {
            metricValue = `${c.inflationCpiPct.toFixed(1)}%`;
            metricLabel = "Inflation";
          } else {
            metricValue = `${c.sovereign10YYieldPct.toFixed(2)}%`;
            metricLabel = "10Y Yield";
          }

          return (
            <div
              key={c.iso2}
              onClick={() => setSelectedCountry(c)}
              className={`cursor-pointer rounded-xl border p-3 transition-all hover:scale-[1.02] flex flex-col justify-between ${
                isSelected
                  ? "border-brand-primary bg-brand-primary/10 shadow-md ring-2 ring-brand-primary/40"
                  : isIndia
                  ? "border-brand-primary/50 bg-brand-primary/[0.04]"
                  : "border-surface-border/80 bg-surface-bg-subtle/40 hover:bg-surface-bg-subtle"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xl leading-none">{c.flagEmoji}</span>
                    <span className="text-xs font-bold text-surface-text-primary truncate max-w-[90px]">
                      {c.name}
                    </span>
                  </div>
                  <span
                    className={`text-[9px] font-bold px-1 rounded ${
                      c.classification === "DEVELOPED"
                        ? "text-accent bg-accent/10"
                        : "text-gain bg-gain/10"
                    }`}
                  >
                    {c.classification === "DEVELOPED" ? "DM" : "EM"}
                  </span>
                </div>

                <div className="mt-2 text-[11px] text-surface-text-muted truncate">
                  Index: <strong className="text-surface-text-secondary">{c.primaryIndex}</strong>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-surface-border/50 flex items-baseline justify-between">
                <span className="text-[10px] text-surface-text-muted uppercase font-medium">{metricLabel}</span>
                <span className="text-sm font-extrabold text-surface-text-primary">{metricValue}</span>
              </div>
            </div>
          );
        })}
      </div>

      {selectedCountry && (
        <div className="rounded-2xl border border-brand-primary/40 bg-surface-bg-subtle/80 p-6 space-y-6 animate-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{selectedCountry.flagEmoji}</span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-surface-text-primary">{selectedCountry.name}</h3>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand-primary text-white">
                    {selectedCountry.classification}
                  </span>
                  <span className="text-xs font-semibold text-surface-text-muted">
                    Region: {selectedCountry.region}
                  </span>
                </div>
                <p className="text-xs text-surface-text-secondary mt-0.5">
                  Primary Stock Exchange: <strong className="text-surface-text-primary">{selectedCountry.primaryExchange} ({selectedCountry.primaryIndex})</strong> • Currency: <strong className="text-surface-text-primary">{selectedCountry.currency} ({selectedCountry.currencySymbol})</strong>
                </p>
              </div>
            </div>

            <button
              onClick={() => setSelectedCountry(null)}
              className="p-1 rounded-lg text-surface-text-muted hover:text-surface-text-primary hover:bg-surface-bg-card transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">Equity Market Cap</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                ${(selectedCountry.marketCapUsdBillions / 1000).toFixed(2)}T
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                {selectedCountry.marketCapToGdpPct.toFixed(1)}% of GDP
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">Forward P/E Ratio</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                {selectedCountry.forwardPe.toFixed(1)}x
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                P/B: {selectedCountry.priceToBook.toFixed(2)}x
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">10Y Sovereign Yield</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                {selectedCountry.sovereign10YYieldPct.toFixed(2)}%
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                Spread vs US 10Y: {(selectedCountry.sovereign10YYieldPct - 4.25).toFixed(2)}%
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">GDP Growth (YoY)</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                {selectedCountry.realGdpGrowthPct > 0 ? "+" : ""}{selectedCountry.realGdpGrowthPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                Nominal GDP: ${selectedCountry.gdpUsdBillions}B
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">CPI Inflation</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                {selectedCountry.inflationCpiPct.toFixed(1)}%
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                Central Bank Rate: {selectedCountry.centralBankPolicyRatePct.toFixed(2)}%
              </div>
            </div>

            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-3">
              <div className="text-[10px] text-surface-text-muted font-bold uppercase">Dividend Yield</div>
              <div className="text-base font-extrabold text-surface-text-primary mt-1">
                {selectedCountry.dividendYieldPct.toFixed(2)}%
              </div>
              <div className="text-[10px] text-surface-text-muted mt-0.5">
                Daily Turnover: ${selectedCountry.avgDailyTurnoverUsdBillions}B
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 space-y-2">
            <div className="text-xs font-bold text-surface-text-muted uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" /> Indian Resident Investability & Access Method
            </div>
            <p className="text-xs text-surface-text-secondary leading-relaxed">
              Recommended Route: <strong className="text-surface-text-primary">{selectedCountry.indianInvestorAccessMethod}</strong>
              {selectedCountry.primaryEtfTickerInIndia && (
                <> (NSE/BSE Feeder: <strong className="text-brand-primary">{selectedCountry.primaryEtfTickerInIndia}</strong>)</>
              )}
              . Investability Score: <strong className="text-surface-text-primary">{selectedCountry.investabilityScore}/100</strong> • Foreign Ownership Limit: <strong className="text-surface-text-primary">{selectedCountry.foreignOwnershipLimitPct}%</strong>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
