"use client";

import {
  EM_DASH,
  formatCurrency,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { SnapshotExtras } from "@/lib/types";

type MetricRow = {
  label: string;
  value: string;
};

function MetricGrid({
  title,
  rows,
}: {
  title: string;
  rows: MetricRow[];
}) {
  const nonEmpty = rows.filter((r) => r.value !== EM_DASH);
  if (nonEmpty.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">{title}</h3>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between gap-2 py-1">
            <dt className="text-body text-text-secondary">{r.label}</dt>
            <dd className="tabular-nums text-body text-text-primary">{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function fmt(v: number | null): string {
  return v !== null ? formatRatio(v) : EM_DASH;
}
function fmtPct(v: number | null): string {
  return v !== null ? formatPercent(v) : EM_DASH;
}
function fmtCur(v: number | null): string {
  return formatCurrency(v);
}

function ChangeIndicator({ value }: { value: number | null }) {
  if (value === null) return <span>{EM_DASH}</span>;
  const positive = value >= 0;
  return (
    <span className={positive ? "text-gain" : "text-loss"}>
      {positive ? "+" : ""}
      {formatPercent(value)}
    </span>
  );
}

export function SnapshotExtrasSection({ extras }: { extras: SnapshotExtras }) {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="extras-heading">
      <h2
        id="extras-heading"
        className="font-display text-section-heading text-text-primary"
      >
        Analysis
      </h2>

      <MetricGrid
        title="52-week range"
        rows={[
          { label: "52W High", value: fmtCur(extras.high_52wk) },
          { label: "52W Low", value: fmtCur(extras.low_52wk) },
          { label: "From 52W High", value: fmtPct(extras.high_52wk_distance) },
        ]}
      />

      <MetricGrid
        title="Valuation"
        rows={[
          { label: "PEG Ratio", value: fmt(extras.peg_ratio) },
          { label: "Earnings Yield", value: fmtPct(extras.earnings_yield) },
          { label: "Price / FCF", value: fmt(extras.price_to_fcf) },
          { label: "FCF Yield", value: fmtPct(extras.fcf_yield) },
          { label: "Payout Ratio", value: fmtPct(extras.payout_ratio) },
          { label: "Net-Net Ratio", value: fmt(extras.net_net_ratio) },
        ]}
      />

      <MetricGrid
        title="Composite scores"
        rows={[
          { label: "Piotroski F-Score", value: extras.piotroski_f_score !== null ? String(extras.piotroski_f_score) : EM_DASH },
          { label: "Altman Z-Score", value: fmt(extras.altman_z_score) },
          { label: "Graham Number", value: fmtCur(extras.graham_number) },
        ]}
      />

      <div className="flex flex-col gap-2">
        <h3 className="text-label uppercase text-text-secondary">
          Growth (CAGR)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-table-cell">
            <caption className="sr-only">
              Pre-computed growth rates from the screener snapshot
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-6 text-left text-label uppercase text-text-secondary">Metric</th>
                <th scope="col" className="px-4 py-2 text-right text-label uppercase text-text-secondary">QoQ</th>
                <th scope="col" className="px-4 py-2 text-right text-label uppercase text-text-secondary">YoY</th>
                <th scope="col" className="px-4 py-2 text-right text-label uppercase text-text-secondary">1Y CAGR</th>
                <th scope="col" className="px-4 py-2 text-right text-label uppercase text-text-secondary">3Y CAGR</th>
                <th scope="col" className="px-4 py-2 text-right text-label uppercase text-text-secondary">5Y CAGR</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/40">
                <th scope="row" className="py-2.5 pr-6 text-left font-normal text-text-secondary">Revenue</th>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.revenue_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.revenue_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.revenue_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.revenue_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.revenue_cagr_5y)}</td>
              </tr>
              <tr className="border-b border-border/40">
                <th scope="row" className="py-2.5 pr-6 text-left font-normal text-text-secondary">Net profit</th>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.net_profit_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.net_profit_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.net_profit_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.net_profit_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.net_profit_cagr_5y)}</td>
              </tr>
              <tr className="border-b border-border/40">
                <th scope="row" className="py-2.5 pr-6 text-left font-normal text-text-secondary">EPS</th>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.eps_growth_qoq} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums"><ChangeIndicator value={extras.eps_growth_yoy} /></td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.eps_cagr_1y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.eps_cagr_3y)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">{fmtPct(extras.eps_cagr_5y)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-label uppercase text-text-secondary">
          Margin &amp; ownership trends (1Y change)
        </h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-3">
          {[
            { label: "Gross margin", value: extras.gross_margin_change_1y },
            { label: "EBITDA margin", value: extras.ebitda_margin_change_1y },
            { label: "Net margin", value: extras.net_margin_change_1y },
            { label: "OPM", value: extras.opm_pct_change_1y },
            { label: "FII holding", value: extras.fii_pct_change },
            { label: "DII holding", value: extras.dii_pct_change },
          ].map((item) => (
            <div key={item.label} className="flex items-baseline justify-between gap-2 py-1">
              <dt className="text-body text-text-secondary">{item.label}</dt>
              <dd className="tabular-nums text-body">
                <ChangeIndicator value={item.value} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export { SnapshotExtrasSection as SnapshotExtras };
