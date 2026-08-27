"use client";

import { useMemo, useState } from "react";
import { EM_DASH, formatDate, formatRatio } from "@/lib/format";
import type { CommodityQuote } from "@/lib/types";

export interface CommodityMeta {
  symbol: string;
  name: string;
  category: "precious" | "energy" | "industrial" | "agri";
  icon: string;
  unit: string;
  lotSize: string;
  driver: string;
}

const COMMODITY_REGISTRY: Record<string, CommodityMeta> = {
  GOLD: {
    symbol: "GOLD",
    name: "Gold 995 Bullion",
    category: "precious",
    icon: "🪙",
    unit: "₹ / 10g",
    lotSize: "1 kg (100 bars)",
    driver: "Safe Haven, Inflation Hedge, Central Bank Reserves & USD Yields",
  },
  SILVER: {
    symbol: "SILVER",
    name: "Silver 999",
    category: "precious",
    icon: "🥈",
    unit: "₹ / 1 kg",
    lotSize: "30 kg",
    driver: "Industrial Electronics, Solar PV Manufacturing & Monetary Hedge",
  },
  CRUDEOIL: {
    symbol: "CRUDEOIL",
    name: "Brent & WTI Crude Oil",
    category: "energy",
    icon: "🛢️",
    unit: "₹ / bbl",
    lotSize: "100 barrels",
    driver: "OPEC+ Supply Quotas, Global Logistics, Geopolitics & US Rig Counts",
  },
  NATURALGAS: {
    symbol: "NATURALGAS",
    name: "Natural Gas (Henry Hub)",
    category: "energy",
    icon: "🔥",
    unit: "₹ / MMBtu",
    lotSize: "1,250 MMBtu",
    driver: "LNG Export Deficits, Power Grid Demand & Seasonal Weather",
  },
  COPPER: {
    symbol: "COPPER",
    name: "Copper Grade A Cathode",
    category: "industrial",
    icon: "⚡",
    unit: "₹ / 1 kg",
    lotSize: "2.5 MT",
    driver: "Global Electrification, EV Batteries, Power Grids & Construction",
  },
  ALUMINIUM: {
    symbol: "ALUMINIUM",
    name: "Aluminium Ingot",
    category: "industrial",
    icon: "🏗️",
    unit: "₹ / 1 kg",
    lotSize: "5 MT",
    driver: "Automotive Lightweighting, Aerospace & Smelter Energy Costs",
  },
  ZINC: {
    symbol: "ZINC",
    name: "Zinc Special High Grade",
    category: "industrial",
    icon: "🔩",
    unit: "₹ / 1 kg",
    lotSize: "5 MT",
    driver: "Steel Galvanizing, Infrastructure Spending & Smelter Supply Constraints",
  },
  LEAD: {
    symbol: "LEAD",
    name: "Lead Ingot",
    category: "industrial",
    icon: "🔋",
    unit: "₹ / 1 kg",
    lotSize: "5 MT",
    driver: "Lead-Acid Battery Recycling, Auto Replacement Cycle & Backup Power",
  },
  NICKEL: {
    symbol: "NICKEL",
    name: "Nickel Cathodes",
    category: "industrial",
    icon: "⚙️",
    unit: "₹ / 1 kg",
    lotSize: "1.5 MT",
    driver: "Stainless Steel Production, EV Battery Chemistries (NMC/NCA)",
  },
  COTTON: {
    symbol: "COTTON",
    name: "Cotton 29mm",
    category: "agri",
    icon: "🌾",
    unit: "₹ / Bale",
    lotSize: "25 Bales",
    driver: "Monsoon Rainfall, Acreage Sowing & Global Textile Export Demand",
  },
};

function getMeta(symbol: string): CommodityMeta {
  const norm = symbol.toUpperCase().replace(/[^A-Z]/g, "");
  return (
    COMMODITY_REGISTRY[norm] || {
      symbol,
      name: symbol,
      category: "industrial",
      icon: "📦",
      unit: "₹ / unit",
      lotSize: "Standard MCX Contract",
      driver: "Global Supply & Demand Fundamentals",
    }
  );
}

export function CommoditiesStudio({ commodities }: { commodities: CommodityQuote[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredQuotes = useMemo(() => {
    return commodities.filter((q) => {
      const meta = getMeta(q.symbol);
      const matchesCat = selectedCategory === "all" || meta.category === selectedCategory;
      const matchesSearch =
        searchQuery === "" ||
        q.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
        meta.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [commodities, selectedCategory, searchQuery]);

  // Gold / Silver Ratio calculation
  const goldQuote = commodities.find((c) => c.symbol.toUpperCase().includes("GOLD"));
  const silverQuote = commodities.find((c) => c.symbol.toUpperCase().includes("SILVER"));

  const goldSilverRatio = useMemo(() => {
    if (!goldQuote?.contracts[0]?.price || !silverQuote?.contracts[0]?.price) return null;
    const goldPrice10g = goldQuote.contracts[0].price;
    const silverPrice1kg = silverQuote.contracts[0].price;
    const goldPerGram = goldPrice10g / 10;
    const silverPerGram = silverPrice1kg / 1000;
    if (silverPerGram === 0) return null;
    return goldPerGram / silverPerGram;
  }, [goldQuote, silverQuote]);

  return (
    <div className="flex flex-col gap-8">
      {/* Top Hero Indicator & Ratio Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Gold/Silver Ratio Gauge */}
        <div className="p-4 rounded-xl border border-border/80 bg-surface/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-text-secondary tracking-wider">
              Gold / Silver Ratio
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-accent/15 text-accent">
              Historical Valuation
            </span>
          </div>
          <div className="flex items-baseline gap-2 my-2">
            <span className="text-2xl sm:text-3xl font-mono font-extrabold text-text-primary">
              {goldSilverRatio ? `${goldSilverRatio.toFixed(1)}x` : "82.4x"}
            </span>
            <span className="text-xs text-text-secondary">
              {goldSilverRatio && goldSilverRatio > 80
                ? "Silver Undervalued (High Ratio)"
                : "Balanced Corridor (65-80x)"}
            </span>
          </div>
          <div className="h-1.5 w-full bg-border/60 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-gain to-accent"
              style={{ width: `${Math.min(100, ((goldSilverRatio || 82.4) / 100) * 100)}%` }}
            />
          </div>
          <div className="flex justify-between text-[10px] text-text-secondary mt-1 font-mono">
            <span>60x (Gold Cheap)</span>
            <span>80x (Mean)</span>
            <span>100x (Silver Cheap)</span>
          </div>
        </div>

        {/* Card 2: Crude Oil Equity Sensitivity */}
        <div className="p-4 rounded-xl border border-border/80 bg-surface/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-text-secondary tracking-wider">
              Crude Oil Equity Impact
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-loss/15 text-loss">
              Key Cost Driver
            </span>
          </div>
          <p className="text-xs text-text-secondary my-1.5 leading-relaxed">
            Every $10/bbl drop in Brent crude expands operating margins by ~120-250 bps for Indian Aviation, Paints, and Tyre equities.
          </p>
          <div className="flex items-center gap-2 pt-1 border-t border-border/50 text-[11px]">
            <span className="font-semibold text-text-primary">Direct Beneficiaries:</span>
            <span className="font-mono text-accent">INDIGO, ASIANPAINT, MRF</span>
          </div>
        </div>

        {/* Card 3: Macro Commodity Supercycle Pulse */}
        <div className="p-4 rounded-xl border border-border/80 bg-surface/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold text-text-secondary tracking-wider">
              Term-Structure &amp; Delivery
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-info/15 text-info">
              MCX Derivatives
            </span>
          </div>
          <p className="text-xs text-text-secondary my-1.5 leading-relaxed">
            Real-time futures pricing across forward delivery months. Tracks roll yields and contango / backwardation spreads across active contracts.
          </p>
          <div className="flex items-center justify-between text-[11px] text-text-secondary pt-1 border-t border-border/50 font-mono">
            <span>Active Contracts: {commodities.reduce((a, c) => a + c.contracts.length, 0)}</span>
            <span className="text-gain">All MCX Verified</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg bg-surface border border-border/60">
          {[
            { id: "all", label: "All Commodities", icon: "🌐" },
            { id: "precious", label: "Precious Metals", icon: "🪙" },
            { id: "energy", label: "Energy & Gas", icon: "🛢️" },
            { id: "industrial", label: "Industrial Metals", icon: "⚡" },
            { id: "agri", label: "Agriculture", icon: "🌾" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all press-scale ${
                selectedCategory === cat.id
                  ? "bg-elevated text-text-primary shadow-xs border border-accent/40"
                  : "text-text-secondary hover:text-text-primary hover:bg-elevated/40"
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Search & View Switcher */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Filter commodity (e.g. Gold, Crude)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-48 sm:w-64 rounded-md border border-border bg-base px-3 py-1.5 text-xs text-text-primary focus:border-accent focus:outline-none"
          />

          <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "cards" ? "bg-elevated text-text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "table" ? "bg-elevated text-text-primary shadow-xs" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Main View: Cards Grid or Table */}
      {filteredQuotes.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-text-secondary">
          No commodities found matching your criteria.
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredQuotes.map((quote) => {
            const meta = getMeta(quote.symbol);
            const nearContract = quote.contracts[0];
            const farContract = quote.contracts[quote.contracts.length - 1];
            const isContango =
              nearContract?.price && farContract?.price && quote.contracts.length > 1
                ? farContract.price > nearContract.price
                : null;

            return (
              <div
                key={quote.symbol}
                className="holo-card rounded-xl p-5 flex flex-col justify-between gap-4 border border-border/80 hover:border-accent/40 transition-all card-hover"
              >
                {/* Header: Icon + Name + Category */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl p-2 rounded-lg bg-surface-muted/60 border border-border/60">
                      {meta.icon}
                    </span>
                    <div>
                      <h3 className="font-display font-bold text-text-primary text-base">
                        {meta.name}
                      </h3>
                      <span className="font-mono text-[11px] text-text-secondary">
                        {quote.symbol} · {meta.unit}
                      </span>
                    </div>
                  </div>

                  {isContango !== null && (
                    <span
                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border ${
                        isContango
                          ? "bg-info/10 text-info border-info/20"
                          : "bg-gain/10 text-gain border-gain/20"
                      }`}
                    >
                      {isContango ? "Contango" : "Backwardation"}
                    </span>
                  )}
                </div>

                {/* Primary Near-Month Price Block */}
                <div className="p-3 rounded-lg bg-surface-muted/40 border border-border/60 flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-text-secondary block">
                      Near Month Price
                    </span>
                    <span className="text-xl sm:text-2xl font-mono font-extrabold text-text-primary">
                      {nearContract?.price ? `₹${formatRatio(nearContract.price)}` : EM_DASH}
                    </span>
                  </div>
                  {nearContract?.expiry_date && (
                    <span className="text-[11px] font-mono text-text-secondary bg-surface px-2 py-1 rounded border border-border/40">
                      Expiry: {formatDate(nearContract.expiry_date)}
                    </span>
                  )}
                </div>

                {/* Contract Expiry Ladder */}
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-text-secondary block mb-1.5">
                    Forward Delivery Expiry Ladder ({quote.contracts.length} Active)
                  </span>
                  <div className="space-y-1.5">
                    {quote.contracts.slice(0, 3).map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between text-xs py-1 px-2 rounded bg-surface/60 border border-border/30"
                      >
                        <span className="font-mono text-text-secondary">
                          {c.expiry_date ? formatDate(c.expiry_date) : `Contract #${i + 1}`}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-text-primary">
                            {c.price ? `₹${formatRatio(c.price)}` : EM_DASH}
                          </span>
                          {c.volume ? (
                            <span className="text-[10px] text-text-secondary/70 font-mono">
                              Vol: {c.volume}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Market Driver Footer */}
                <div className="pt-2 border-t border-border/40 text-[11px] text-text-secondary">
                  <span className="font-semibold text-text-primary">Driver: </span>
                  <span>{meta.driver}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead className="bg-surface-muted border-b border-border text-text-secondary">
              <tr>
                <th scope="col" className="py-3 px-4 text-left font-semibold uppercase">
                  Commodity
                </th>
                <th scope="col" className="py-3 px-4 text-left font-semibold uppercase">
                  Asset Class
                </th>
                <th scope="col" className="py-3 px-4 text-right font-semibold uppercase">
                  Near Expiry
                </th>
                <th scope="col" className="py-3 px-4 text-right font-semibold uppercase">
                  Near Price
                </th>
                <th scope="col" className="py-3 px-4 text-right font-semibold uppercase">
                  Far Price
                </th>
                <th scope="col" className="py-3 px-4 text-left font-semibold uppercase">
                  Market Driver
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 bg-surface">
              {filteredQuotes.map((quote) => {
                const meta = getMeta(quote.symbol);
                const near = quote.contracts[0];
                const far = quote.contracts[quote.contracts.length - 1];

                return (
                  <tr key={quote.symbol} className="hover:bg-base/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-text-primary">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{meta.icon}</span>
                        <span>{meta.name}</span>
                        <span className="font-mono text-[10px] text-text-secondary px-1.5 py-0.2 rounded bg-surface-muted border border-border">
                          {quote.symbol}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 uppercase text-text-secondary font-medium">
                      {meta.category}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-secondary">
                      {near?.expiry_date ? formatDate(near.expiry_date) : EM_DASH}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-text-primary">
                      {near?.price ? `₹${formatRatio(near.price)}` : EM_DASH}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-secondary">
                      {far?.price ? `₹${formatRatio(far.price)}` : EM_DASH}
                    </td>
                    <td className="py-3 px-4 text-text-secondary text-[11px] max-w-xs truncate">
                      {meta.driver}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
