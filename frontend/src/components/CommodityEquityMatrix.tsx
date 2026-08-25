"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createStockSlug } from "@/lib/slugify";

interface CommodityImpact {
  name: string;
  symbol: string;
  icon: string;
  macroRole: string;
  beneficiaries: {
    sector: string;
    rationale: string;
    tickers: { symbol: string; name: string }[];
  }[];
  headwinds: {
    sector: string;
    rationale: string;
    tickers: { symbol: string; name: string }[];
  }[];
}

const COMMODITY_IMPACTS: CommodityImpact[] = [
  {
    name: "Crude Oil (Brent / WTI)",
    symbol: "CRUDEOIL",
    icon: "🛢️",
    macroRole: "India imports >85% of crude oil requirements. Price swings heavily influence inflation, CAD, and corporate margins.",
    beneficiaries: [
      {
        sector: "Oil Upstream & Exploration",
        rationale: "Direct realization expansion on crude production and windfall gains",
        tickers: [
          { symbol: "ONGC", name: "Oil & Natural Gas Corp" },
          { symbol: "OIL", name: "Oil India Ltd" },
        ],
      },
    ],
    headwinds: [
      {
        sector: "Paints & Coatings",
        rationale: "Solvents and titanium dioxide derived from crude (~50% of raw material basket)",
        tickers: [
          { symbol: "ASIANPAINT", name: "Asian Paints Ltd" },
          { symbol: "BERGEPAINT", name: "Berger Paints India" },
        ],
      },
      {
        sector: "Aviation & Airlines",
        rationale: "Aviation Turbine Fuel (ATF) represents 40-45% of airline operating costs",
        tickers: [{ symbol: "INDIGO", name: "InterGlobe Aviation" }],
      },
      {
        sector: "Tyres & Rubber",
        rationale: "Synthetic rubber and carbon black are petrochemical derivatives",
        tickers: [
          { symbol: "APOLLOTYRE", name: "Apollo Tyres Ltd" },
          { symbol: "MRF", name: "MRF Ltd" },
        ],
      },
    ],
  },
  {
    name: "Gold & Precious Metals",
    symbol: "GOLD",
    icon: "🥇",
    macroRole: "Safe-haven asset and key cultural store of value; drives gold loan collateral values and jewelry retail demand.",
    beneficiaries: [
      {
        sector: "Gold Loan NBFCs",
        rationale: "Higher collateral value lowers LTV risk and boosts loan book growth",
        tickers: [
          { symbol: "MUTHOOTFIN", name: "Muthoot Finance" },
          { symbol: "MANAPPURAM", name: "Manappuram Finance" },
        ],
      },
      {
        sector: "Organized Jewellery Retail",
        rationale: "Inventory value gains and consumer shift to hallmarked branded retail",
        tickers: [
          { symbol: "TITAN", name: "Titan Company Ltd" },
          { symbol: "KALYANKJIL", name: "Kalyan Jewellers" },
        ],
      },
    ],
    headwinds: [
      {
        sector: "Consumer Discretionary Spending",
        rationale: "Excessive gold price spikes can temporarily dampen volume demand during wedding seasons",
        tickers: [{ symbol: "SENCO", name: "Senco Gold Ltd" }],
      },
    ],
  },
  {
    name: "Natural Gas (Henry Hub / Domestic APM)",
    symbol: "NATURALGAS",
    icon: "🔥",
    macroRole: "Key feedstock for city gas distribution (CNG/PNG), power generation, and urea fertilizer manufacturing.",
    beneficiaries: [
      {
        sector: "Gas Transmission & Infrastructure",
        rationale: "Higher transmission volumes and pipeline tariff realization",
        tickers: [{ symbol: "GAIL", name: "GAIL (India) Ltd" }],
      },
    ],
    headwinds: [
      {
        sector: "City Gas Distribution (CGD)",
        rationale: "High spot LNG prices compress EBITDA margins unless passed through to retail CNG consumers",
        tickers: [
          { symbol: "IGL", name: "Indraprastha Gas Ltd" },
          { symbol: "MGL", name: "Mahanagar Gas Ltd" },
          { symbol: "GUJGASLTD", name: "Gujarat Gas Ltd" },
        ],
      },
      {
        sector: "Fertilizers & Chemicals",
        rationale: "Natural gas is the primary feedstock for ammonia/urea synthesis",
        tickers: [
          { symbol: "CHAMBLFERT", name: "Chambal Fertilisers" },
          { symbol: "DEEPAKFERT", name: "Deepak Fertilisers" },
        ],
      },
    ],
  },
  {
    name: "Base Metals (Copper, Aluminium, Steel)",
    symbol: "COPPER",
    icon: "🏗️",
    macroRole: "Core industrial building blocks; proxy for global economic growth, infrastructure spending, and EV transition.",
    beneficiaries: [
      {
        sector: "Primary Metal Producers & Miners",
        rationale: "Direct operating leverage and global LME spot price realization gains",
        tickers: [
          { symbol: "TATASTEEL", name: "Tata Steel Ltd" },
          { symbol: "HINDALCO", name: "Hindalco Industries" },
          { symbol: "VEDL", name: "Vedanta Ltd" },
          { symbol: "JINDALSTEL", name: "Jindal Steel & Power" },
        ],
      },
    ],
    headwinds: [
      {
        sector: "Cables, Wires & Electricals",
        rationale: "Copper & aluminium constitute 60-70% of raw material costs for wire manufacturers",
        tickers: [
          { symbol: "POLYCAB", name: "Polycab India Ltd" },
          { symbol: "HAVELLS", name: "Havells India Ltd" },
          { symbol: "KEI", name: "KEI Industries Ltd" },
        ],
      },
      {
        sector: "Consumer Durables & Auto OEMs",
        rationale: "Higher sheet metal and copper motor costs compress gross margins",
        tickers: [
          { symbol: "VOLTAS", name: "Voltas Ltd" },
          { symbol: "MARUTI", name: "Maruti Suzuki India" },
        ],
      },
    ],
  },
];

export function CommodityEquityMatrix() {
  const [selectedCommodity, setSelectedCommodity] = useState<CommodityImpact>(COMMODITY_IMPACTS[0]);

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="commodity-equity-matrix"
    >
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2">
          <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
          <h3 className="text-base font-bold text-text-primary tracking-tight">
            Commodity-Equity Impact Matrix™
          </h3>
        </div>
        <p className="text-xs text-text-secondary">
          Fundamental linkages showing how global raw material swings directly affect Indian listed companies
        </p>
      </div>

      {/* Commodity Selector Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {COMMODITY_IMPACTS.map((c) => {
          const isSelected = selectedCommodity.symbol === c.symbol;
          return (
            <button
              key={c.symbol}
              type="button"
              onClick={() => setSelectedCommodity(c)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all shrink-0 border ${
                isSelected
                  ? "bg-accent/15 text-accent border-accent/40 shadow-sm"
                  : "bg-surface-muted/60 text-text-secondary border-border/60 hover:bg-surface-muted hover:text-text-primary"
              }`}
            >
              <span>{c.icon}</span>
              <span>{c.name.split(" ")[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Commodity Macro Insight */}
      <div className="p-3.5 rounded-lg bg-surface-muted/40 border border-border/60 text-xs text-text-secondary flex items-start gap-2.5">
        <span className="text-base shrink-0 mt-0.5">{selectedCommodity.icon}</span>
        <div>
          <span className="font-bold text-text-primary block mb-0.5">{selectedCommodity.name}</span>
          {selectedCommodity.macroRole}
        </div>
      </div>

      {/* Impact Breakdown: Beneficiaries vs Headwinds */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Beneficiaries / Positive Tailwinds */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-gain" />
            <h4 className="text-xs font-bold text-gain uppercase tracking-wider">
              Tailwinds & Beneficiaries (Price ↑)
            </h4>
          </div>

          <div className="flex flex-col gap-3">
            {selectedCommodity.beneficiaries.map((b) => (
              <div key={b.sector} className="p-4 rounded-xl border border-gain/20 bg-gain/5 flex flex-col gap-2.5">
                <div>
                  <span className="font-bold text-text-primary text-xs block">{b.sector}</span>
                  <p className="text-[11px] text-text-secondary mt-0.5">{b.rationale}</p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-gain/15">
                  {b.tickers.map((t) => (
                    <Link
                      key={t.symbol}
                      href={`/stocks/${createStockSlug(t.symbol, t.name)}`}
                      className="px-2 py-1 rounded bg-surface border border-border text-xs font-mono font-bold text-text-primary hover:border-gain/40 hover:text-gain transition-colors"
                    >
                      {t.symbol}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Headwinds / Margin Pressure */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-loss" />
            <h4 className="text-xs font-bold text-loss uppercase tracking-wider">
              Headwinds & Margin Pressure (Price ↑)
            </h4>
          </div>

          <div className="flex flex-col gap-3">
            {selectedCommodity.headwinds.map((h) => (
              <div key={h.sector} className="p-4 rounded-xl border border-loss/20 bg-loss/5 flex flex-col gap-2.5">
                <div>
                  <span className="font-bold text-text-primary text-xs block">{h.sector}</span>
                  <p className="text-[11px] text-text-secondary mt-0.5">{h.rationale}</p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-loss/15">
                  {h.tickers.map((t) => (
                    <Link
                      key={t.symbol}
                      href={`/stocks/${createStockSlug(t.symbol, t.name)}`}
                      className="px-2 py-1 rounded bg-surface border border-border text-xs font-mono font-bold text-text-primary hover:border-loss/40 hover:text-loss transition-colors"
                    >
                      {t.symbol}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
