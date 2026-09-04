"use client";

import React, { useState, useMemo } from "react";
import { GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { GlobalCountryMarket } from "@/lib/globalMarketsTypes";
import { Globe, Search, Filter, MapPin } from "lucide-react";

// Normalized coordinate projections for benchmark economies
const MAP_COORDINATES: Record<string, { x: number; y: number }> = {
  US: { x: 195, y: 150 },
  CA: { x: 180, y: 105 },
  MX: { x: 170, y: 200 },
  BR: { x: 310, y: 310 },
  GB: { x: 430, y: 125 },
  FR: { x: 445, y: 145 },
  DE: { x: 465, y: 130 },
  IT: { x: 470, y: 155 },
  CH: { x: 458, y: 142 },
  NL: { x: 455, y: 128 },
  SE: { x: 475, y: 95 },
  ES: { x: 430, y: 165 },
  SA: { x: 550, y: 200 },
  AE: { x: 575, y: 205 },
  IN: { x: 630, y: 210 }, // India - Center stage
  CN: { x: 700, y: 170 },
  JP: { x: 790, y: 160 },
  KR: { x: 745, y: 165 },
  TW: { x: 735, y: 215 },
  SG: { x: 695, y: 275 },
  AU: { x: 785, y: 340 },
  ZA: { x: 490, y: 340 },
};

export const WorldMarketMap: React.FC = () => {
  const [selectedRegion, setSelectedRegion] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCountry, setSelectedCountry] = useState<GlobalCountryMarket | null>(
    GLOBAL_COUNTRIES.find((c) => c.iso2 === "IN") || null
  );
  const [displayMetric, setDisplayMetric] = useState<"forwardPe" | "gdpGrowth" | "marketCap" | "yield">("forwardPe");

  const regions = ["ALL", "North America", "Western Europe", "Asia-Pacific", "Middle East", "Latin America", "Africa"];

  const filteredCountries = useMemo(() => {
    return GLOBAL_COUNTRIES.filter((c) => {
      const matchesRegion = selectedRegion === "ALL" || c.region === selectedRegion;
      const matchesSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.iso2.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.primaryIndex.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRegion && matchesSearch;
    });
  }, [selectedRegion, searchQuery]);

  // Color generator based on display metric
  const getNodeColor = (c: GlobalCountryMarket) => {
    if (displayMetric === "forwardPe") {
      if (c.forwardPe < 14) return "rgb(52 211 153)"; // Under-valued (Gain)
      if (c.forwardPe < 20) return "rgb(245 158 11)"; // Fair / Modest (Accent)
      return "rgb(248 113 113)"; // Premium / Expensive (Loss)
    }
    if (displayMetric === "gdpGrowth") {
      if (c.realGdpGrowthPct >= 6.0) return "rgb(56 189 248)"; // High growth (Info/Cyan)
      if (c.realGdpGrowthPct >= 3.0) return "rgb(52 211 153)"; // Modest growth (Gain)
      if (c.realGdpGrowthPct >= 1.0) return "rgb(245 158 11)"; // Moderate (Accent)
      return "rgb(248 113 113)"; // Stagnant / Contraction
    }
    if (displayMetric === "yield") {
      if (c.sovereign10YYieldPct > 6.0) return "rgb(245 158 11)";
      if (c.sovereign10YYieldPct > 3.0) return "rgb(56 189 248)";
      return "rgb(52 211 153)";
    }
    // marketCap
    if (c.marketCapUsdBillions > 10000) return "rgb(245 158 11)"; // Mega
    if (c.marketCapUsdBillions > 3000) return "rgb(52 211 153)";
    return "rgb(139 148 158)";
  };

  return (
    <div
      data-testid="world-market-map"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6 relative overflow-hidden"
    >
      {/* Background Glows */}
      <div className="absolute -top-20 -right-20 w-80 h-80 bg-brand-primary/[0.03] rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border pb-5 relative z-10">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Globe className="h-3.5 w-3.5" />
            <span>Pillar 2 • Global Country Dossier & World Cartogram</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-surface-text-primary">
            Sovereign Markets Matrix & Interactive World Map
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-3xl leading-relaxed">
            Geographic valuation multiples, sovereign 10Y bond yields, currency trajectories, and domestic market structures across 45 sovereign jurisdictions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-surface-text-muted" />
            <input
              type="text"
              placeholder="Search country or index..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48 sm:w-60 pl-9 pr-3 py-1.5 rounded-xl text-xs bg-surface-bg-subtle border border-surface-border text-surface-text-primary placeholder:text-surface-text-muted focus:outline-none focus:ring-1 focus:ring-brand-primary"
            />
          </div>

          <select
            value={displayMetric}
            onChange={(e) => setDisplayMetric(e.target.value as "forwardPe" | "gdpGrowth" | "marketCap" | "yield")}
            className="px-3 py-1.5 rounded-xl text-xs bg-surface-bg-subtle border border-surface-border text-surface-text-primary font-bold focus:outline-none focus:ring-1 focus:ring-brand-primary"
          >
            <option value="forwardPe">Color by: Forward P/E Multiple</option>
            <option value="gdpGrowth">Color by: Real GDP Growth (%)</option>
            <option value="yield">Color by: 10Y Bond Yield (%)</option>
            <option value="marketCap">Color by: Market Capitalization</option>
          </select>
        </div>
      </div>

      {/* SVG Interactive World Map Cartogram */}
      <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-4 relative z-10 overflow-hidden">
        <div className="flex items-center justify-between text-xs font-bold text-surface-text-muted mb-2 px-1">
          <span className="uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-brand-primary" /> Interactive Global Geo Map
          </span>
          <div className="flex items-center gap-4 text-[11px]">
            {displayMetric === "forwardPe" && (
              <>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-gain" /> &lt;14x (Value)
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-accent" /> 14-20x (Fair)
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-loss" /> &gt;20x (Premium)
                </span>
              </>
            )}
            {displayMetric === "gdpGrowth" && (
              <>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-info" /> &gt;6% (Hyper)
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-gain" /> 3-6% (Solid)
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-loss" /> &lt;2% (Subdued)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <div className="min-w-[720px]">
            <svg viewBox="0 0 900 420" className="w-full h-auto select-none">
              <defs>
                <radialGradient id="india-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Simplified Stylized World Landmass Polygons */}
              {/* North America */}
              <path
                d="M 100 80 L 260 70 L 280 120 L 230 180 L 190 230 L 140 180 L 90 130 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />
              {/* South America */}
              <path
                d="M 270 240 L 330 250 L 360 310 L 320 390 L 280 340 L 260 270 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />
              {/* Europe */}
              <path
                d="M 420 80 L 520 75 L 530 140 L 480 170 L 420 160 L 410 110 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />
              {/* Africa */}
              <path
                d="M 430 190 L 520 185 L 540 270 L 500 370 L 450 340 L 420 250 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />
              {/* Asia Mainland */}
              <path
                d="M 530 80 L 800 70 L 830 160 L 760 230 L 680 250 L 590 220 L 540 150 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />
              {/* Australia */}
              <path
                d="M 740 300 L 830 290 L 850 360 L 790 380 L 740 350 Z"
                fill="rgb(33 38 45)"
                stroke="rgb(48 54 61)"
                strokeWidth="1"
                opacity="0.6"
              />

              {/* India Pulsing Halo on Map */}
              <circle cx="630" cy="210" r="30" fill="url(#india-glow)" className="animate-pulse" />

              {/* Plotted Sovereign Markets */}
              {GLOBAL_COUNTRIES.map((c) => {
                const coord = MAP_COORDINATES[c.iso2];
                if (!coord) return null;

                const isSelected = selectedCountry?.iso2 === c.iso2;
                const isIndia = c.iso2 === "IN";
                const nodeColor = getNodeColor(c);
                const nodeRadius = isIndia ? 11 : c.marketCapUsdBillions > 10000 ? 10 : c.marketCapUsdBillions > 3000 ? 8 : 6;

                return (
                  <g
                    key={c.iso2}
                    className="cursor-pointer transition-all"
                    onClick={() => setSelectedCountry(c)}
                  >
                    {/* Pulsing selection ring */}
                    {isSelected && (
                      <circle
                        cx={coord.x}
                        cy={coord.y}
                        r={nodeRadius + 6}
                        fill="none"
                        stroke="rgb(245 158 11)"
                        strokeWidth="2"
                        className="animate-ping"
                      />
                    )}

                    {/* Main Sovereign Node */}
                    <circle
                      cx={coord.x}
                      cy={coord.y}
                      r={nodeRadius}
                      fill={nodeColor}
                      stroke={isSelected ? "rgb(255 255 255)" : "rgb(13 17 23)"}
                      strokeWidth="2"
                      className="hover:scale-125 transition-transform"
                    />

                    {/* Label */}
                    <text
                      x={coord.x}
                      y={coord.y - nodeRadius - 3}
                      textAnchor="middle"
                      className={`text-[9px] font-extrabold select-none ${
                        isIndia
                          ? "fill-brand-primary"
                          : isSelected
                          ? "fill-white"
                          : "fill-surface-text-muted"
                      }`}
                    >
                      {c.iso2}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Country Live Dossier Strip */}
        {selectedCountry && (
          <div className="mt-3 p-4 rounded-xl border border-brand-primary/40 bg-surface-bg-card flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none">{selectedCountry.flagEmoji}</span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-extrabold text-surface-text-primary">
                    {selectedCountry.name} ({selectedCountry.iso2})
                  </h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-bg-subtle text-surface-text-secondary border border-surface-border">
                    {selectedCountry.region} • {selectedCountry.classification}
                  </span>
                </div>
                <div className="text-xs text-surface-text-muted mt-0.5">
                  Benchmark: <strong className="text-surface-text-primary">{selectedCountry.primaryIndex}</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-right">
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Market Cap</div>
                <div className="text-sm font-extrabold text-surface-text-primary font-mono">
                  ${(selectedCountry.marketCapUsdBillions / 1000).toFixed(2)}T
                </div>
              </div>
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Forward P/E</div>
                <div className="text-sm font-extrabold text-surface-text-primary font-mono">
                  {selectedCountry.forwardPe.toFixed(1)}x
                </div>
              </div>
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">GDP Growth</div>
                <div className="text-sm font-extrabold text-gain font-mono">
                  +{selectedCountry.realGdpGrowthPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">10Y Yield</div>
                <div className="text-sm font-extrabold text-surface-text-primary font-mono">
                  {selectedCountry.sovereign10YYieldPct > 0 ? `${selectedCountry.sovereign10YYieldPct.toFixed(2)}%` : "N/A"}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Regional Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-surface-border/60">
        <Filter className="h-3.5 w-3.5 text-surface-text-muted shrink-0" />
        {regions.map((region) => (
          <button
            key={region}
            onClick={() => setSelectedRegion(region)}
            className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              selectedRegion === region
                ? "bg-brand-primary text-black shadow-sm"
                : "bg-surface-bg-subtle text-surface-text-secondary hover:text-surface-text-primary border border-surface-border/60"
            }`}
          >
            {region}
          </button>
        ))}
      </div>

      {/* 45 Sovereign Jurisdictions Grid */}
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
          } else if (displayMetric === "yield") {
            metricValue = c.sovereign10YYieldPct > 0 ? `${c.sovereign10YYieldPct.toFixed(2)}%` : "N/A";
            metricLabel = "10Y Bond Yield";
          }

          return (
            <div
              key={c.iso2}
              onClick={() => setSelectedCountry(c)}
              className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                isSelected
                  ? "border-brand-primary bg-brand-primary/15 shadow-md ring-2 ring-brand-primary/50"
                  : isIndia
                  ? "border-brand-primary/40 bg-brand-primary/[0.04] hover:bg-brand-primary/[0.08]"
                  : "border-surface-border bg-surface-bg-subtle/60 hover:bg-surface-bg-subtle"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-base">{c.flagEmoji}</span>
                    <span className="text-xs font-bold text-surface-text-primary truncate">{c.name}</span>
                  </div>
                  {isIndia && (
                    <span className="text-[9px] font-extrabold px-1 rounded bg-brand-primary text-black shrink-0">
                      IND
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-surface-text-muted mt-1 truncate">
                  {c.primaryIndex}
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-surface-border/50 flex items-baseline justify-between">
                <span className="text-[10px] text-surface-text-muted">{metricLabel}:</span>
                <span
                  className={`text-xs font-extrabold font-mono ${
                    displayMetric === "gdpGrowth" ? "text-gain" : "text-surface-text-primary"
                  }`}
                >
                  {metricValue}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
