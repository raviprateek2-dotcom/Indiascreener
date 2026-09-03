"use client";

import React, { useState } from "react";
import { Layers, Globe, Building2 } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface BusinessSegment {
  name: string;
  revenue_cr: number;
  share_pct: number;
  ebit_margin_pct: number;
  yoy_growth_pct: number;
  capital_employed_cr: number;
  roce_pct: number;
}

export interface SegmentalData {
  symbol: string;
  company_name: string;
  total_revenue_cr: number;
  segments: BusinessSegment[];
  geographic_segments: {
    region: string;
    revenue_cr: number;
    share_pct: number;
    yoy_growth_pct: number;
  }[];
}

export const SAMPLE_SEGMENTS: SegmentalData = {
  symbol: "TCS",
  company_name: "Tata Consultancy Services Ltd",
  total_revenue_cr: 255200,
  segments: [
    {
      name: "Banking, Financial Services & Insurance (BFSI)",
      revenue_cr: 94424,
      share_pct: 37.0,
      ebit_margin_pct: 26.8,
      yoy_growth_pct: 4.8,
      capital_employed_cr: 28500,
      roce_pct: 62.4,
    },
    {
      name: "Consumer Business & Retail",
      revenue_cr: 40832,
      share_pct: 16.0,
      ebit_margin_pct: 25.1,
      yoy_growth_pct: 6.2,
      capital_employed_cr: 12200,
      roce_pct: 54.8,
    },
    {
      name: "Life Sciences & Healthcare",
      revenue_cr: 28072,
      share_pct: 11.0,
      ebit_margin_pct: 28.4,
      yoy_growth_pct: 8.5,
      capital_employed_cr: 7800,
      roce_pct: 68.2,
    },
    {
      name: "Manufacturing & Industrial",
      revenue_cr: 25520,
      share_pct: 10.0,
      ebit_margin_pct: 24.2,
      yoy_growth_pct: 7.1,
      capital_employed_cr: 7100,
      roce_pct: 51.5,
    },
    {
      name: "Technology, Media & Communications (CMT)",
      revenue_cr: 38280,
      share_pct: 15.0,
      ebit_margin_pct: 23.5,
      yoy_growth_pct: 3.2,
      capital_employed_cr: 11400,
      roce_pct: 48.0,
    },
    {
      name: "Energy, Resources & Utilities",
      revenue_cr: 28072,
      share_pct: 11.0,
      ebit_margin_pct: 26.0,
      yoy_growth_pct: 9.4,
      capital_employed_cr: 8200,
      roce_pct: 58.6,
    },
  ],
  geographic_segments: [
    { region: "North America", revenue_cr: 127600, share_pct: 50.0, yoy_growth_pct: 4.2 },
    { region: "United Kingdom", revenue_cr: 43384, share_pct: 17.0, yoy_growth_pct: 6.8 },
    { region: "Continental Europe", revenue_cr: 38280, share_pct: 15.0, yoy_growth_pct: 7.5 },
    { region: "India Domestic", revenue_cr: 20416, share_pct: 8.0, yoy_growth_pct: 14.2 },
    { region: "Asia Pacific (APAC)", revenue_cr: 17864, share_pct: 7.0, yoy_growth_pct: 5.5 },
    { region: "Latin America & MEA", revenue_cr: 7656, share_pct: 3.0, yoy_growth_pct: 8.1 },
  ],
};

export function SegmentalRevenueMatrix({
  data = SAMPLE_SEGMENTS,
}: {
  data?: SegmentalData;
}) {
  const [activeTab, setActiveTab] = useState<"BUSINESS" | "GEOGRAPHY">("BUSINESS");

  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header with Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Layers className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Business Segment &amp; Geographic Revenue Matrix</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                SEGMENTAL X-RAY
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Divisional revenue contribution, EBIT margins, and capital allocation across business units.
            </p>
          </div>
        </div>

        {/* Tab Toggle */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-muted border border-border/60">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("BUSINESS");
            }}
            className={`px-3 py-1 rounded text-xs font-bold transition-colors press-scale flex items-center gap-1.5 ${
              activeTab === "BUSINESS" ? "bg-accent text-accent-contrast shadow-xs" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Business Verticals</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("GEOGRAPHY");
            }}
            className={`px-3 py-1 rounded text-xs font-bold transition-colors press-scale flex items-center gap-1.5 ${
              activeTab === "GEOGRAPHY" ? "bg-accent text-accent-contrast shadow-xs" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Geographies</span>
          </button>
        </div>
      </div>

      {/* Business Verticals View */}
      {activeTab === "BUSINESS" && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border/80 text-text-muted font-mono uppercase text-[10px]">
                <th className="py-2.5 px-3">Industry Vertical</th>
                <th className="py-2.5 px-3 text-right">Revenue (₹ Cr)</th>
                <th className="py-2.5 px-3 text-right">Share (%)</th>
                <th className="py-2.5 px-3 text-right">EBIT Margin</th>
                <th className="py-2.5 px-3 text-right">YoY Growth</th>
                <th className="py-2.5 px-3 text-right">Divisional ROCE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 tabular-nums">
              {data.segments.map((seg, idx) => (
                <tr key={idx} className="hover:bg-surface-muted/50 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-text-primary flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent" />
                    <span>{seg.name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                    ₹{seg.revenue_cr.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-border/60 overflow-hidden hidden sm:block">
                        <div style={{ width: `${seg.share_pct}%` }} className="h-full bg-accent rounded-full" />
                      </div>
                      <span className="font-semibold text-text-primary">{seg.share_pct}%</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-gain">
                    {seg.ebit_margin_pct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-gain">
                    +{seg.yoy_growth_pct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-accent">
                    {seg.roce_pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Geographies View */}
      {activeTab === "GEOGRAPHY" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.geographic_segments.map((geo, idx) => (
            <div key={idx} className="p-3.5 rounded-xl border border-border/70 bg-surface-elevated flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-text-primary">{geo.region}</span>
                <span className="text-[11px] font-mono font-bold text-gain">+{geo.yoy_growth_pct}% YoY</span>
              </div>
              <div className="flex items-center justify-between text-xs tabular-nums mt-1">
                <span className="text-text-muted">Revenue:</span>
                <span className="font-mono font-bold text-text-primary">₹{geo.revenue_cr.toLocaleString("en-IN")} Cr</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-border/60 overflow-hidden mt-1">
                <div style={{ width: `${geo.share_pct}%` }} className="h-full bg-accent rounded-full" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
