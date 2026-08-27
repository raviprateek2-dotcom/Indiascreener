"use client";

import React, { useState } from "react";
import type { SegmentalRevenueResponse } from "@/lib/types";
import { formatPercent } from "@/lib/format";

interface SegmentalRevenueBreakdownProps {
  data: SegmentalRevenueResponse;
}

const SEGMENT_COLORS = [
  "bg-avatar-1",
  "bg-avatar-2",
  "bg-avatar-3",
  "bg-avatar-4",
  "bg-avatar-5",
  "bg-avatar-6",
  "bg-avatar-7",
];

const SEGMENT_BG_HOVER = [
  "border-avatar-1/40 bg-avatar-1/10",
  "border-avatar-2/40 bg-avatar-2/10",
  "border-avatar-3/40 bg-avatar-3/10",
  "border-avatar-4/40 bg-avatar-4/10",
  "border-avatar-5/40 bg-avatar-5/10",
  "border-avatar-6/40 bg-avatar-6/10",
  "border-avatar-7/40 bg-avatar-7/10",
];

export function SegmentalRevenueBreakdown({ data }: SegmentalRevenueBreakdownProps) {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);
  const segments = data.segments || [];

  if (segments.length === 0) return null;

  return (
    <div
      className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm"
      data-testid="segmental-revenue-breakdown"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
            <h3 className="text-base font-bold text-text-primary tracking-tight">
              Business Segment & Product Mix ({data.fiscal_year})
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Divisional revenue breakdown, EBIT profit contribution, and business line operating margins
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex flex-col text-right">
            <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
              Total Revenue
            </span>
            <span className="text-sm font-black font-mono text-text-primary">
              ₹{data.total_revenue_cr.toLocaleString("en-IN")} Cr
            </span>
          </div>
          <div className="flex flex-col text-right border-l border-border/80 pl-3">
            <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
              Total EBIT
            </span>
            <span className="text-sm font-black font-mono text-accent">
              ₹{data.total_ebit_cr.toLocaleString("en-IN")} Cr
            </span>
          </div>
        </div>
      </div>

      {/* Visual Stacked Horizontal Distribution Bar */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
          <span>Revenue Share Mix</span>
          <span>100% Total</span>
        </div>
        <div className="h-4 w-full rounded-full overflow-hidden flex bg-surface-muted border border-border">
          {segments.map((seg, idx) => {
            const colorClass = SEGMENT_COLORS[idx % SEGMENT_COLORS.length];
            const isHovered = hoveredSegment === seg.segment_name;
            return (
              <div
                key={seg.segment_name}
                style={{ width: `${seg.revenue_share_pct}%` }}
                className={`h-full transition-all duration-200 cursor-pointer ${colorClass} ${
                  isHovered ? "brightness-125 scale-y-110" : "opacity-90 hover:opacity-100"
                }`}
                onMouseEnter={() => setHoveredSegment(seg.segment_name)}
                onMouseLeave={() => setHoveredSegment(null)}
                title={`${seg.segment_name}: ${seg.revenue_share_pct}% (₹${seg.revenue_cr.toLocaleString("en-IN")} Cr)`}
              />
            );
          })}
        </div>

        {/* Legend Chips */}
        <div className="flex flex-wrap gap-2 pt-1">
          {segments.map((seg, idx) => {
            const colorClass = SEGMENT_COLORS[idx % SEGMENT_COLORS.length];
            const isHovered = hoveredSegment === seg.segment_name;
            return (
              <button
                key={seg.segment_name}
                type="button"
                onMouseEnter={() => setHoveredSegment(seg.segment_name)}
                onMouseLeave={() => setHoveredSegment(null)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all border ${
                  isHovered
                    ? "border-accent bg-accent/10 text-text-primary"
                    : "border-border/60 bg-surface-muted/50 text-text-secondary hover:text-text-primary"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${colorClass}`} />
                <span>{seg.segment_name}</span>
                <span className="font-mono text-text-secondary">({seg.revenue_share_pct}%)</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detailed Segment Table */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-xs border-collapse min-w-[600px]">
          <thead>
            <tr className="border-b border-border bg-surface-muted text-[11px] font-semibold text-text-secondary">
              <th className="py-2.5 px-3">Business Segment / Division</th>
              <th className="py-2.5 px-3 text-right">Revenue (₹ Cr)</th>
              <th className="py-2.5 px-3 text-right">Share (%)</th>
              <th className="py-2.5 px-3 text-right">EBIT (₹ Cr)</th>
              <th className="py-2.5 px-3 text-right">EBIT Margin</th>
              <th className="py-2.5 px-3 text-right">YoY Growth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 bg-surface">
            {segments.map((seg, idx) => {
              const isHovered = hoveredSegment === seg.segment_name;
              const hoverClass = isHovered ? SEGMENT_BG_HOVER[idx % SEGMENT_BG_HOVER.length] : "";
              const isPositiveGrowth = seg.yoy_growth_pct >= 0;

              return (
                <tr
                  key={seg.segment_name}
                  onMouseEnter={() => setHoveredSegment(seg.segment_name)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  className={`transition-colors ${hoverClass || "hover:bg-surface-muted/40"}`}
                >
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`} />
                      <span className="font-semibold text-text-primary">{seg.segment_name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                    ₹{seg.revenue_cr.toLocaleString("en-IN")} Cr
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-text-secondary">
                    {formatPercent(seg.revenue_share_pct)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-accent">
                    ₹{seg.ebit_cr.toLocaleString("en-IN")} Cr
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-text-primary">
                    {formatPercent(seg.ebit_margin_pct)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-bold ${
                      isPositiveGrowth ? "text-gain" : "text-loss"
                    }`}
                  >
                    {isPositiveGrowth ? `+${seg.yoy_growth_pct}%` : `${seg.yoy_growth_pct}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
