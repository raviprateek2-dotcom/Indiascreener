"use client";

import React from "react";
import { Globe2, Users, Layers } from "lucide-react";

export interface SupplyChainData {
  symbol: string;
  top_5_customers_pct: number;
  customer_concentration_risk: "LOW" | "MODERATE" | "HIGH";
  key_customers: string[];
  geographic_revenue: {
    region: string;
    percentage: number;
    yoy_growth: number;
  }[];
  commodity_sensitivity: {
    factor: string;
    direction: "NEGATIVE" | "POSITIVE";
    ebit_impact_per_10pct: string;
    commentary: string;
  }[];
}

export const SAMPLE_SUPPLY_CHAIN: SupplyChainData = {
  symbol: "TCS",
  top_5_customers_pct: 11.8,
  customer_concentration_risk: "LOW",
  key_customers: ["Citigroup", "Aviva PLC", "General Electric", "Balfour Beatty", "Nielsen"],
  geographic_revenue: [
    { region: "North America", percentage: 49.8, yoy_growth: 4.2 },
    { region: "United Kingdom", percentage: 16.5, yoy_growth: 6.8 },
    { region: "Continental Europe", percentage: 15.2, yoy_growth: 5.1 },
    { region: "India Domestic", percentage: 6.1, yoy_growth: 18.5 },
    { region: "Asia Pacific (APAC)", percentage: 7.9, yoy_growth: 7.4 },
    { region: "Middle East & Latin America", percentage: 4.5, yoy_growth: 8.2 },
  ],
  commodity_sensitivity: [
    {
      factor: "USD / INR Exchange Rate",
      direction: "POSITIVE",
      ebit_impact_per_10pct: "+30 to +40 bps EBIT margin per 1% Rupee depreciation",
      commentary: "High export billing in USD provides natural currency tailwind.",
    },
    {
      factor: "Tech Talent Wage Inflation",
      direction: "NEGATIVE",
      ebit_impact_per_10pct: "-150 to -200 bps EBIT margin per 10% onsite wage hike",
      commentary: "Mitigated by high offshore pyramid ratio (82%) and trainee hiring.",
    },
    {
      factor: "Enterprise IT Discretionary Budgets",
      direction: "POSITIVE",
      ebit_impact_per_10pct: "+80 bps operating leverage per 10% tech budget expansion",
      commentary: "Fast conversion of digital transformation pipelines into billable hours.",
    },
  ],
};

export function SupplyChainExposureMatrix({ data = SAMPLE_SUPPLY_CHAIN }: { data?: SupplyChainData }) {
  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Globe2 className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Supply Chain, Customer &amp; Geographic Exposure</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                LOW RISK ({data.top_5_customers_pct}% TOP 5)
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Client concentration risk, global export geography breakdown, and macro commodity/FX margin sensitivity.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Geographic Revenue Distribution */}
        <div className="lg:col-span-6 flex flex-col gap-3 p-4 rounded-xl border border-border/70 bg-surface-elevated/40">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-accent" />
              Global Geographic Revenue Share
            </span>
            <span className="text-[10px] text-text-muted">Total: 100%</span>
          </div>

          <div className="flex flex-col gap-2.5 mt-1">
            {data.geographic_revenue.map((geo) => (
              <div key={geo.region} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-text-primary">{geo.region}</span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="text-[10px] text-gain font-semibold">+{geo.yoy_growth}% YoY</span>
                    <span className="font-bold text-text-primary">{geo.percentage}%</span>
                  </div>
                </div>
                {/* Visual Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-500"
                    style={{ width: `${geo.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Customer Concentration & Key Clients */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5">
                <Users className="w-4 h-4 text-accent" />
                Customer Concentration &amp; Marquee Accounts
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-gain/15 text-gain font-bold">
                {data.customer_concentration_risk} RISK
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-text-secondary">Top 5 Client Revenue Share:</span>
              <span className="font-bold font-mono text-text-primary text-sm tabular-nums">{data.top_5_customers_pct}%</span>
            </div>

            <p className="text-xs text-text-muted leading-relaxed">
              Highly diversified client base across 1,300+ active enterprise engagements shields cash flows from individual account loss.
            </p>

            <div className="flex flex-wrap gap-1.5 mt-1">
              {data.key_customers.map((c) => (
                <span key={c} className="px-2.5 py-1 rounded-md bg-surface-muted border border-border/60 text-xs font-semibold text-text-primary">
                  {c}
                </span>
              ))}
            </div>
          </div>

          {/* Commodity & FX Sensitivity Matrix */}
          <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col gap-2.5">
            <span className="font-mono font-bold text-xs uppercase text-text-primary flex items-center gap-1.5 border-b border-border/60 pb-2">
              <Layers className="w-4 h-4 text-accent" />
              Margin Sensitivity &amp; Macro Headwinds
            </span>

            <div className="flex flex-col gap-2 text-xs">
              {data.commodity_sensitivity.map((item) => (
                <div key={item.factor} className="p-2.5 rounded-lg bg-surface border border-border/60 flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-text-primary">{item.factor}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                        item.direction === "POSITIVE" ? "bg-gain/15 text-gain" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {item.direction === "POSITIVE" ? "TAILWIND" : "HEADWIND"}
                    </span>
                  </div>
                  <p className="font-semibold text-accent text-[11px]">{item.ebit_impact_per_10pct}</p>
                  <p className="text-[11px] text-text-secondary">{item.commentary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
