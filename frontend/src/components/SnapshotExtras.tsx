"use client";

import {
  EM_DASH,
  formatCurrency,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { SnapshotExtras } from "@/lib/types";

function fmt(v: number | null): string {
  return v !== null ? formatRatio(v) : EM_DASH;
}
function fmtPct(v: number | null): string {
  return v !== null ? formatPercent(v) : EM_DASH;
}
function fmtCur(v: number | null): string {
  return formatCurrency(v);
}

function ChangeBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-text-secondary">{EM_DASH}</span>;
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${
        positive ? "bg-gain/10 text-gain-strong" : "bg-loss/10 text-loss-strong"
      }`}
    >
      <span>{positive ? "▲ +" : "▼ "}</span>
      <span>{formatPercent(Math.abs(value))}</span>
    </span>
  );
}

export function SnapshotExtrasSection({ extras }: { extras: SnapshotExtras }) {
  const low52 = extras.low_52wk ?? 0;
  const high52 = extras.high_52wk ?? 0;
  const range52 = high52 - low52;
  const distFromHigh = extras.high_52wk_distance ?? 0;
  const posPct = range52 > 0 && extras.high_52wk !== null ? Math.max(0, Math.min(100, 100 + distFromHigh)) : 50;

  return (
    <section className="flex flex-col gap-6 pt-0" aria-labelledby="extras-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <h2
            id="extras-heading"
            className="font-display text-section-heading text-text-primary"
          >
            Quantitative Drivers &amp; Growth Analysis
          </h2>
          <p className="text-xs text-text-secondary mt-0.5">
            52-week corridor, deep valuation multiples, compounded CAGR trajectory, and institutional flow shifts
          </p>
        </div>
        <span className="rounded bg-surface-elevated px-2.5 py-1 text-xs font-mono font-medium text-text-secondary border border-border">
          Screener Engine V2
        </span>
      </div>

      {/* 52-Week Price Corridor Visual Bar */}
      <div className="rounded-xl border border-border/80 bg-surface-muted/40 p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <div className="flex flex-col">
            <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">52-Week Low</span>
            <span className="font-mono font-bold text-text-primary text-sm sm:text-base">{fmtCur(extras.low_52wk)}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">From 52W High</span>
            <span className={`font-mono font-bold text-xs sm:text-sm ${distFromHigh >= -10 ? "text-gain-strong" : "text-text-primary"}`}>
              {distFromHigh >= 0 ? "+" : ""}{fmtPct(extras.high_52wk_distance)}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">52-Week High</span>
            <span className="font-mono font-bold text-text-primary text-sm sm:text-base">{fmtCur(extras.high_52wk)}</span>
          </div>
        </div>

        {/* Visual Track */}
        <div className="relative h-2.5 w-full rounded-full bg-base/80 border border-border/60 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-loss-strong via-accent to-gain-strong transition-all duration-500"
            style={{ width: `${posPct}%` }}
          />
        </div>
      </div>

      {/* 3-Column Bento Grid for Valuation, Composite & Flow Trends */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Card 1: Valuation Multiples */}
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-col justify-between gap-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-text-primary">
              💎 Valuation Multiples
            </span>
            <span className="text-[10px] text-text-secondary">Cash Flow &amp; Yield</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">PEG Ratio</span>
              <span className="font-mono font-bold text-text-primary">{fmt(extras.peg_ratio)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Earnings Yield</span>
              <span className="font-mono font-bold text-text-primary">{fmtPct(extras.earnings_yield)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Price / FCF</span>
              <span className="font-mono font-bold text-text-primary">{fmt(extras.price_to_fcf)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">FCF Yield</span>
              <span className="font-mono font-bold text-gain-strong">{fmtPct(extras.fcf_yield)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Payout Ratio</span>
              <span className="font-mono font-bold text-text-primary">{fmtPct(extras.payout_ratio)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Net-Net Ratio</span>
              <span className="font-mono font-bold text-text-primary">{fmt(extras.net_net_ratio)}</span>
            </div>
          </div>
        </div>

        {/* Card 2: Composite Health & Solvency */}
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-col justify-between gap-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-text-primary">
              🛡️ Solvency &amp; Safety
            </span>
            <span className="text-[10px] text-text-secondary">Piotroski &amp; Altman</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Piotroski F-Score</span>
              <span className="font-mono font-bold text-text-primary">
                {extras.piotroski_f_score !== null ? `${extras.piotroski_f_score}/9` : EM_DASH}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Altman Z-Score</span>
              <span className="font-mono font-bold text-text-primary">{fmt(extras.altman_z_score)}</span>
            </div>
            <div className="col-span-2 flex flex-col gap-0.5">
              <span className="text-text-secondary text-[11px]">Graham Number</span>
              <span className="font-mono font-bold text-accent">{fmtCur(extras.graham_number)}</span>
            </div>
          </div>
        </div>

        {/* Card 3: 1Y Margin & Institutional Flow Shifts */}
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-col justify-between gap-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-text-primary">
              🏛️ 1Y Flow &amp; Margin Shifts
            </span>
            <span className="text-[10px] text-text-secondary">Trailing 12M</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="flex items-center justify-between gap-1">
              <span className="text-text-secondary text-[11px]">FII Stake:</span>
              <ChangeBadge value={extras.fii_pct_change} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-text-secondary text-[11px]">DII Stake:</span>
              <ChangeBadge value={extras.dii_pct_change} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-text-secondary text-[11px]">OPM Margin:</span>
              <ChangeBadge value={extras.opm_pct_change_1y} />
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-text-secondary text-[11px]">Net Margin:</span>
              <ChangeBadge value={extras.net_margin_change_1y} />
            </div>
          </div>
        </div>
      </div>

      {/* Compounded Annual Growth (CAGR) Table */}
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 flex flex-col gap-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-text-primary">
            📈 Compounded Annual Growth Rate (CAGR Matrix)
          </h3>
          <span className="text-[11px] text-text-secondary">Historical Fundamental Trajectory</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th scope="col" className="py-2 pr-6 text-left font-semibold uppercase">Metric</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold uppercase">QoQ Shift</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold uppercase">YoY Shift</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold uppercase">1Y CAGR</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold uppercase">3Y CAGR</th>
                <th scope="col" className="px-4 py-2 text-right font-semibold uppercase">5Y CAGR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              <tr className="hover:bg-base/30 transition-colors">
                <th scope="row" className="py-2.5 pr-6 text-left font-semibold text-text-primary">Revenue Growth</th>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.revenue_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.revenue_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.revenue_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.revenue_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.revenue_cagr_5y)}</td>
              </tr>
              <tr className="hover:bg-base/30 transition-colors">
                <th scope="row" className="py-2.5 pr-6 text-left font-semibold text-text-primary">Net Profit Growth</th>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.net_profit_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.net_profit_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.net_profit_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.net_profit_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.net_profit_cagr_5y)}</td>
              </tr>
              <tr className="hover:bg-base/30 transition-colors">
                <th scope="row" className="py-2.5 pr-6 text-left font-semibold text-text-primary">EPS Growth</th>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.eps_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right"><ChangeBadge value={extras.eps_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.eps_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.eps_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-text-primary">{fmtPct(extras.eps_cagr_5y)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export { SnapshotExtrasSection as SnapshotExtras };
