"use client";

/**
 * Multi-period financials — BUILD_PLAN.md Prompt 5, section 2;
 * compounded growth, sparklines, YoY highlighting and a card view added
 * in Prompt 18d.
 *
 * Layout follows financial-statement convention: **metrics as rows,
 * periods as columns**, oldest to newest left-to-right. That's what
 * screener.in and every annual report do, and it's the layout that lets
 * someone read a single metric's trend along one line rather than
 * hopping down a column. The metric column is sticky so the row label
 * stays visible while scrolling a wide history horizontally.
 *
 * This is a client component only because of the annual/quarterly and
 * table/card toggles. The data still arrives from the server-rendered
 * page as props — nothing is fetched here, and the initial HTML is
 * fully server-rendered, so the SSR requirement is unaffected.
 *
 * Density is deliberate here (docs/DESIGN_SYSTEM.md: "dense where
 * density serves scanning"). This is the one place on the page that
 * should feel like a spreadsheet rather than an article.
 */

import { useState } from "react";

import { MetricLabel } from "@/components/MetricLabel";
import {
  EM_DASH,
  formatDate,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { AnnualPeriod, Financials, QuarterlyPeriod } from "@/lib/types";

type Basis = "annual" | "quarterly";
type Layout = "table" | "cards";

type Row<T> = {
  label: string;
  /**
   * The METRICS registry key for this row, when one exists -- rows
   * carry a <MetricLabel> definition popover only when it does.
   * "Operating profit" and "OPM" are computed/persisted fields
   * (parse_stock_financials) that were never added to the screener's
   * whitelisted METRICS registry, so they render as plain text rather
   * than a dead info icon with no glossary entry behind it.
   */
  metric?: string;
  /** Rendered value per period. Must return EM_DASH for absent data. */
  render: (period: T) => string;
  /**
   * The same figure as a plain number, for the sparkline and the YoY
   * highlight -- decoupled from `render` because those need to do
   * arithmetic on the real value, not parse a formatted string back
   * out of "₹1.23 Cr".
   */
  rawValue: (period: T) => number | null;
  /**
   * Whether a >20% year-on-year swing in this row is worth flagging.
   * Only set on absolute figures (Revenue, Net profit, EPS...) -- a
   * ratio/percentage row (ROE, margin) moving from 20% to 24% is a 4
   * point change, not a "20% swing", so highlighting it the same way
   * would misrepresent the magnitude.
   */
  highlightYoy?: boolean;
};

const ANNUAL_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Revenue",
    metric: "revenue",
    render: (p) => formatIndianCurrencyScaled(p.revenue),
    rawValue: (p) => p.revenue,
    highlightYoy: true,
  },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
    rawValue: (p) => p.operating_profit,
    highlightYoy: true,
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct), rawValue: (p) => p.opm_pct },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
    rawValue: (p) => p.net_profit,
    highlightYoy: true,
  },
  {
    label: "EPS",
    metric: "eps",
    render: (p) => formatRatio(p.eps),
    rawValue: (p) => p.eps,
    highlightYoy: true,
  },
  {
    label: "Net margin",
    metric: "net_margin",
    render: (p) => formatPercent(p.net_margin),
    rawValue: (p) => p.net_margin,
  },
  { label: "ROE", metric: "roe", render: (p) => formatPercent(p.roe), rawValue: (p) => p.roe },
  {
    label: "ROCE",
    metric: "roce",
    render: (p) => formatPercent(p.roce),
    rawValue: (p) => p.roce,
  },
  {
    label: "Debt / equity",
    metric: "debt_to_equity",
    render: (p) => formatRatio(p.debt_to_equity),
    rawValue: (p) => p.debt_to_equity,
  },
];

const QUARTERLY_ROWS: Row<QuarterlyPeriod>[] = [
  {
    label: "Revenue",
    metric: "revenue",
    render: (p) => formatIndianCurrencyScaled(p.revenue),
    rawValue: (p) => p.revenue,
    highlightYoy: true,
  },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
    rawValue: (p) => p.operating_profit,
    highlightYoy: true,
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct), rawValue: (p) => p.opm_pct },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
    rawValue: (p) => p.net_profit,
    highlightYoy: true,
  },
  {
    label: "EPS",
    metric: "eps",
    render: (p) => formatRatio(p.eps),
    rawValue: (p) => p.eps,
    highlightYoy: true,
  },
];

// Real, ingested data that sat unused until this session (the user
// asked directly whether we were receiving balance sheet/cash flow
// data -- we were, just never exposed). Annual-only: IndianAPI's
// quarterly/interim periods never carry these figures at all,
// confirmed against a live /stock response, so there's no
// QUARTERLY_ROWS equivalent and no toggle for it -- same reasoning as
// CompoundedGrowth below, which is annual-only for the same real
// reason and follows the same "only shown under the Annual tab"
// convention.
const BALANCE_SHEET_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Total assets",
    render: (p) => formatIndianCurrencyScaled(p.total_assets),
    rawValue: (p) => p.total_assets,
    highlightYoy: true,
  },
  {
    label: "Total liabilities",
    render: (p) => formatIndianCurrencyScaled(p.total_liabilities),
    rawValue: (p) => p.total_liabilities,
    highlightYoy: true,
  },
  {
    label: "Total equity",
    render: (p) => formatIndianCurrencyScaled(p.total_equity),
    rawValue: (p) => p.total_equity,
    highlightYoy: true,
  },
  {
    label: "Total debt",
    render: (p) => formatIndianCurrencyScaled(p.total_debt),
    rawValue: (p) => p.total_debt,
    highlightYoy: true,
  },
  {
    label: "Cash",
    render: (p) => formatIndianCurrencyScaled(p.cash),
    rawValue: (p) => p.cash,
    highlightYoy: true,
  },
  {
    label: "Current assets",
    render: (p) => formatIndianCurrencyScaled(p.total_current_assets),
    rawValue: (p) => p.total_current_assets,
    highlightYoy: true,
  },
  {
    label: "Current liabilities",
    render: (p) => formatIndianCurrencyScaled(p.total_current_liabilities),
    rawValue: (p) => p.total_current_liabilities,
    highlightYoy: true,
  },
  {
    label: "Inventory",
    render: (p) => formatIndianCurrencyScaled(p.total_inventory),
    rawValue: (p) => p.total_inventory,
    highlightYoy: true,
  },
  {
    label: "Receivables",
    render: (p) => formatIndianCurrencyScaled(p.accounts_receivable),
    rawValue: (p) => p.accounts_receivable,
    highlightYoy: true,
  },
  {
    label: "Payables",
    render: (p) => formatIndianCurrencyScaled(p.accounts_payable),
    rawValue: (p) => p.accounts_payable,
    highlightYoy: true,
  },
  {
    label: "Net PP&E",
    render: (p) => formatIndianCurrencyScaled(p.net_ppe),
    rawValue: (p) => p.net_ppe,
    highlightYoy: true,
  },
  {
    label: "Retained earnings",
    render: (p) => formatIndianCurrencyScaled(p.retained_earnings),
    rawValue: (p) => p.retained_earnings,
    highlightYoy: true,
  },
];

const INCOME_DETAIL_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Gross profit",
    render: (p) => formatIndianCurrencyScaled(p.gross_profit),
    rawValue: (p) => p.gross_profit,
    highlightYoy: true,
  },
  {
    label: "Cost of revenue",
    render: (p) => formatIndianCurrencyScaled(p.cost_of_revenue),
    rawValue: (p) => p.cost_of_revenue,
    highlightYoy: true,
  },
  {
    label: "EBITDA",
    render: (p) => formatIndianCurrencyScaled(p.ebitda),
    rawValue: (p) => p.ebitda,
    highlightYoy: true,
  },
  {
    label: "Depreciation & amortization",
    render: (p) => formatIndianCurrencyScaled(p.depreciation_amortization),
    rawValue: (p) => p.depreciation_amortization,
    highlightYoy: true,
  },
  {
    label: "Interest expense",
    render: (p) => formatIndianCurrencyScaled(p.interest_expense),
    rawValue: (p) => p.interest_expense,
    highlightYoy: true,
  },
  {
    label: "Income before tax",
    render: (p) => formatIndianCurrencyScaled(p.income_before_tax),
    rawValue: (p) => p.income_before_tax,
    highlightYoy: true,
  },
  {
    label: "Income tax expense",
    render: (p) => formatIndianCurrencyScaled(p.income_tax_expense),
    rawValue: (p) => p.income_tax_expense,
    highlightYoy: true,
  },
  {
    label: "Shares outstanding",
    render: (p) => formatIndianCurrencyScaled(p.shares_outstanding),
    rawValue: (p) => p.shares_outstanding,
  },
];

const RATIO_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Gross margin",
    render: (p) => formatPercent(p.gross_margin),
    rawValue: (p) => p.gross_margin,
  },
  {
    label: "EBITDA margin",
    render: (p) => formatPercent(p.ebitda_margin),
    rawValue: (p) => p.ebitda_margin,
  },
  {
    label: "ROA",
    render: (p) => formatPercent(p.roa),
    rawValue: (p) => p.roa,
  },
  {
    label: "ROIC",
    render: (p) => formatPercent(p.roic),
    rawValue: (p) => p.roic,
  },
  {
    label: "Current ratio",
    render: (p) => formatRatio(p.current_ratio),
    rawValue: (p) => p.current_ratio,
  },
  {
    label: "Quick ratio",
    render: (p) => formatRatio(p.quick_ratio),
    rawValue: (p) => p.quick_ratio,
  },
  {
    label: "Interest coverage",
    render: (p) => formatRatio(p.interest_coverage),
    rawValue: (p) => p.interest_coverage,
  },
  {
    label: "Net debt / EBITDA",
    render: (p) => formatRatio(p.net_debt_to_ebitda),
    rawValue: (p) => p.net_debt_to_ebitda,
  },
  {
    label: "OCF / Net profit",
    render: (p) => formatRatio(p.ocf_to_net_profit),
    rawValue: (p) => p.ocf_to_net_profit,
  },
  {
    label: "FCF / Capex intensity",
    render: (p) => formatRatio(p.fcf_capex_intensity),
    rawValue: (p) => p.fcf_capex_intensity,
  },
  {
    label: "Fixed asset turnover",
    render: (p) => formatRatio(p.fixed_asset_turnover),
    rawValue: (p) => p.fixed_asset_turnover,
  },
  {
    label: "Inventory days",
    render: (p) => formatRatio(p.inventory_days),
    rawValue: (p) => p.inventory_days,
  },
  {
    label: "Receivable days",
    render: (p) => formatRatio(p.receivable_days),
    rawValue: (p) => p.receivable_days,
  },
  {
    label: "Payable days",
    render: (p) => formatRatio(p.payable_days),
    rawValue: (p) => p.payable_days,
  },
  {
    label: "Cash conversion cycle",
    render: (p) => formatRatio(p.cash_conversion_cycle),
    rawValue: (p) => p.cash_conversion_cycle,
  },
  {
    label: "Working capital days",
    render: (p) => formatRatio(p.working_capital_days),
    rawValue: (p) => p.working_capital_days,
  },
];

const CASH_FLOW_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Operating cash flow",
    render: (p) => formatIndianCurrencyScaled(p.operating_cash_flow),
    rawValue: (p) => p.operating_cash_flow,
    highlightYoy: true,
  },
  {
    label: "Capital expenditures",
    render: (p) => formatIndianCurrencyScaled(p.capital_expenditures),
    rawValue: (p) => p.capital_expenditures,
    highlightYoy: true,
  },
  {
    label: "Free cash flow",
    render: (p) => formatIndianCurrencyScaled(p.fcf),
    rawValue: (p) => p.fcf,
    highlightYoy: true,
  },
];

// Quarterly periods are one quarter apart, so a true year-on-year
// comparison needs 4 periods back, not 1 -- QoQ and YoY are different
// questions and the prompt asks specifically for YoY.
const PERIODS_PER_YEAR: Record<Basis, number> = { annual: 1, quarterly: 4 };

/** Real, whole-number horizons only -- 10Y is never extrapolated for a
 * company with less history, it's simply absent (see BUILD_PLAN_V2
 * 18d: "computed only for periods that exist"). 1Y stands in for the
 * "TTM" the plan text names -- there's no separate trailing-twelve-
 * month figure independent of the latest annual period. */
const CAGR_HORIZONS_YEARS = [10, 5, 3, 1];

function cagrPct(start: number, end: number, years: number): number | null {
  // Undefined for a non-positive base -- a loss-making earliest year
  // makes "compounded growth" meaningless, not a number to fabricate.
  if (start <= 0 || end <= 0) return null;
  return ((end / start) ** (1 / years) - 1) * 100;
}

function CompoundedGrowth({ annual }: { annual: AnnualPeriod[] }) {
  const growthRows: { label: string; rawValue: (p: AnnualPeriod) => number | null }[] = [
    { label: "Revenue", rawValue: (p) => p.revenue },
    { label: "Net profit", rawValue: (p) => p.net_profit },
    { label: "EPS", rawValue: (p) => p.eps },
  ];

  // Oldest-first already (see PeriodTable's caller); CAGR reads
  // backward from the latest period.
  const latest = annual[annual.length - 1];

  const availableHorizons = CAGR_HORIZONS_YEARS.filter((years) => annual.length > years);
  if (availableHorizons.length === 0 || !latest) {
    // Fewer than 2 real periods (the minimum for any horizon) -- say
    // nothing rather than an empty block.
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-label uppercase text-text-secondary">
        Compounded growth (CAGR)
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-table-cell">
          <caption className="sr-only">
            Compounded annual growth rate, computed only over horizons this
            company has real reported history for
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="py-2 pr-6 text-left text-label uppercase text-text-secondary"
              >
                Metric
              </th>
              {availableHorizons.map((years) => (
                <th
                  key={years}
                  scope="col"
                  className="px-4 py-2 text-right text-label uppercase tabular-nums text-text-secondary"
                >
                  {years}Y
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {growthRows.map((row) => {
              const latestValue = row.rawValue(latest);
              return (
                <tr key={row.label} className="border-b border-border/40">
                  {/* aria-label disambiguates from the main table's own
                      "Revenue"/"Net profit"/"EPS" rowheaders -- same
                      label text is intentional (it's the same metric),
                      but two identically-named rowheaders on one page
                      is a real accessibility ambiguity, not just a
                      test-matching one. */}
                  <th
                    scope="row"
                    aria-label={`${row.label} CAGR`}
                    className="py-2.5 pr-6 text-left font-normal text-text-secondary"
                  >
                    {row.label}
                  </th>
                  {availableHorizons.map((years) => {
                    const startPeriod = annual[annual.length - 1 - years];
                    const startValue = startPeriod ? row.rawValue(startPeriod) : null;
                    const cagr =
                      startValue !== null && latestValue !== null
                        ? cagrPct(startValue, latestValue, years)
                        : null;
                    return (
                      <td key={years} className="px-4 py-2.5 text-right tabular-nums text-text-primary">
                        {cagr === null ? EM_DASH : formatPercent(cagr)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-label text-text-secondary">
        Each column only appears when {annual.length} real reported years
        actually support it — never extrapolated from fewer.
      </p>
    </div>
  );
}

/** A minimal inline trend line -- deliberately not a full chart (no
 * axes, no tooltip, no library): its only job is "shape at a glance"
 * next to the row label. Uses currentColor so it themes for free
 * (DESIGN_SYSTEM rule: no raw hex in components). Omitted (not drawn
 * as a flat/fabricated line) when fewer than 2 real values exist. */
function Sparkline({ values }: { values: (number | null)[] }) {
  const real = values.filter((v): v is number => v !== null);
  if (real.length < 2) return null;

  const min = Math.min(...real);
  const max = Math.max(...real);
  const width = 48;
  const height = 16;
  const span = values.length - 1;
  const range = max - min;

  const points = values
    .map((v, i) => {
      if (v === null) return null;
      const x = (i / span) * width;
      // Flat mid-line rather than div-by-zero when every value is equal.
      const y = range === 0 ? height / 2 : height - ((v - min) / range) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .filter((p): p is string => p !== null)
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      className="shrink-0 text-text-secondary"
    >
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  );
}

function BasisToggle({
  value,
  onChange,
  quarterlyDisabled,
}: {
  value: Basis;
  onChange: (next: Basis) => void;
  quarterlyDisabled: boolean;
}) {
  const options: { key: Basis; label: string; disabled: boolean }[] = [
    { key: "annual", label: "Annual", disabled: false },
    { key: "quarterly", label: "Quarterly", disabled: quarterlyDisabled },
  ];

  return (
    <div role="tablist" aria-label="Reporting period" className="flex gap-1">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="financials-panel"
            disabled={option.disabled}
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1.5 text-label uppercase transition-colors",
              selected
                ? "bg-elevated text-text-primary"
                : "text-text-secondary hover:text-text-primary",
              option.disabled ? "cursor-not-allowed opacity-40" : "",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function LayoutToggle({ value, onChange }: { value: Layout; onChange: (next: Layout) => void }) {
  const options: { key: Layout; label: string }[] = [
    { key: "table", label: "Table" },
    { key: "cards", label: "Cards" },
  ];
  return (
    <div role="tablist" aria-label="Display as" className="flex gap-1">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="financials-panel"
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1.5 text-label uppercase transition-colors",
              selected
                ? "bg-elevated text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function EmptyState({ basis }: { basis: Basis }) {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      No {basis} financial data has been ingested for this company yet.
    </p>
  );
}

/** True when this cell's value moved more than 20% from the prior
 * comparable period (1 period back for annual, 4 for quarterly --
 * PERIODS_PER_YEAR). Neutral highlight, not a gain/loss colour: this
 * flags magnitude, not direction, and DESIGN_SYSTEM's own rule reserves
 * gain/loss tokens exclusively for real gain/loss data. */
function isYoyOutlier<T>(row: Row<T>, periods: T[], index: number, periodsBack: number): boolean {
  if (!row.highlightYoy || index < periodsBack) return false;
  const current = row.rawValue(periods[index]);
  const prior = row.rawValue(periods[index - periodsBack]);
  if (current === null || prior === null || prior === 0) return false;
  return Math.abs((current - prior) / Math.abs(prior)) > 0.2;
}

function PeriodTable<T>({
  rows,
  periods,
  periodLabel,
  periodSubLabel,
  caption,
  periodsBack,
  sectionLabel,
}: {
  rows: Row<T>[];
  periods: T[];
  periodLabel: (period: T) => string;
  periodSubLabel?: (period: T) => string | null;
  caption: string;
  periodsBack: number;
  /**
   * Same disambiguation this file already applies to the CAGR table's
   * row headers (see isYoyOutlier's caller below, `aria-label={...
   * CAGR}`): when this table is one of several on the page sharing the
   * same period labels (e.g. "FY2024" in the main table, Balance
   * sheet, and Cash flow), the visible text stays identical but the
   * accessible name gets qualified so a screen reader user navigating
   * by column header can tell them apart.
   */
  sectionLabel?: string;
}) {
  return (
    // Horizontal scroll rather than shrinking figures below a legible
    // size — a company with 10+ years of history will overflow, and
    // truncating financial data is worse than asking for a scroll.
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-table-cell">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border">
            <th
              scope="col"
              className="sticky left-0 bg-base py-2 pr-6 text-left text-label uppercase text-text-secondary"
            >
              Metric
            </th>
            {periods.map((period, i) => {
              const sub = periodSubLabel?.(period);
              return (
                <th
                  key={i}
                  scope="col"
                  aria-label={sectionLabel ? `${periodLabel(period)} — ${sectionLabel}` : undefined}
                  className="px-4 py-2 text-right text-label uppercase tabular-nums text-text-secondary"
                >
                  {periodLabel(period)}
                  {sub ? <span className="block text-[0.625rem] normal-case text-text-secondary/60">{sub}</span> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-border/40">
              <th
                scope="row"
                // Pinned explicitly: without it, this cell's accessible
                // name would be computed from all descendant content,
                // including <MetricLabel>'s own info-button aria-label
                // ("Definition of Revenue") appended after the visible
                // text -- a real screen-reader regression, not just a
                // test-matching one. The row's name stays exactly the
                // metric label; the info button keeps its own separate
                // accessible name for when it's focused directly.
                aria-label={row.label}
                className="sticky left-0 bg-base py-2.5 pr-6 text-left font-normal text-text-secondary"
              >
                <span className="flex items-center gap-2">
                  {row.metric ? (
                    <MetricLabel metric={row.metric} label={row.label} />
                  ) : (
                    row.label
                  )}
                  <Sparkline values={periods.map((p) => row.rawValue(p))} />
                </span>
              </th>
              {periods.map((period, i) => {
                const value = row.render(period);
                const outlier = isYoyOutlier(row, periods, i, periodsBack);
                return (
                  <td
                    key={i}
                    title={outlier ? "Moved more than 20% from the prior comparable period" : undefined}
                    className={[
                      "px-4 py-2.5 text-right tabular-nums",
                      value === EM_DASH ? "text-text-secondary" : "text-text-primary",
                      outlier ? "bg-accent-muted" : "",
                    ].join(" ")}
                  >
                    {value}
                    {outlier ? (
                      <span aria-hidden="true" className="ml-1 text-warning">
                        ▲▼
                      </span>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardView<T>({
  rows,
  periods,
  periodLabel,
  periodSubLabel,
  periodsBack,
  sectionLabel,
}: {
  rows: Row<T>[];
  periods: T[];
  periodLabel: (period: T) => string;
  periodSubLabel?: (period: T) => string | null;
  periodsBack: number;
  /**
   * Distinguishes this section's period cards from another section's
   * identically-labelled ones (e.g. "FY2025" appears once for the main
   * financials table and again for Balance sheet/Cash flow) -- without
   * it, a screen reader hits several same-named headings with no way
   * to tell them apart. Omitted for the main financials table, which
   * owns the bare period label unqualified (existing behaviour,
   * unchanged).
   */
  sectionLabel?: string;
}) {
  // Newest first for cards -- a reader flipping through periods on a
  // phone wants the latest one up top, unlike the table's oldest-first
  // reading-left-to-right convention.
  const ordered = [...periods].map((p, i) => ({ period: p, index: i })).reverse();

  return (
    <div className="flex flex-col gap-4">
      {ordered.map(({ period, index }) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4"
        >
          <h3 className="text-card-heading text-text-primary">
            {sectionLabel ? `${periodLabel(period)} — ${sectionLabel}` : periodLabel(period)}
            {periodSubLabel?.(period) ? (
              <span className="ml-2 text-label font-normal normal-case text-text-secondary">
                {periodSubLabel(period)}
              </span>
            ) : null}
          </h3>
          <dl className="flex flex-col gap-2">
            {rows.map((row) => {
              const value = row.render(period);
              const outlier = isYoyOutlier(row, periods, index, periodsBack);
              return (
                <div
                  key={row.label}
                  className={[
                    "flex items-center justify-between gap-3 rounded px-2 py-1",
                    outlier ? "bg-accent-muted" : "",
                  ].join(" ")}
                >
                  <dt className="text-body text-text-secondary">{row.label}</dt>
                  <dd
                    className={[
                      "tabular-nums text-body",
                      value === EM_DASH ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      ))}
    </div>
  );
}

/** A titled Balance Sheet / Cash Flow section, reusing PeriodTable/
 * CardView exactly like the main annual table does -- same generic
 * components, just a different rows array, same heading convention as
 * CompoundedGrowth. */
function FinancialSection({
  title,
  rows,
  annual,
  layout,
  caption,
}: {
  title: string;
  rows: Row<AnnualPeriod>[];
  annual: AnnualPeriod[];
  layout: Layout;
  caption: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-label uppercase text-text-secondary">{title}</h3>
      {layout === "table" ? (
        <PeriodTable
          rows={rows}
          periods={annual}
          periodLabel={(p) => p.fiscal_year}
          caption={caption}
          periodsBack={PERIODS_PER_YEAR.annual}
          sectionLabel={title}
        />
      ) : (
        <CardView
          rows={rows}
          periods={annual}
          periodLabel={(p) => p.fiscal_year}
          periodsBack={PERIODS_PER_YEAR.annual}
          sectionLabel={title}
        />
      )}
    </div>
  );
}

export function FinancialsTable({ financials }: { financials: Financials }) {
  const hasQuarterly = financials.quarterly.length > 0;
  const [basis, setBasis] = useState<Basis>("annual");
  const [layout, setLayout] = useState<Layout>("table");
  const active: Basis = basis === "quarterly" && !hasQuarterly ? "annual" : basis;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="financials-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="financials-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Financials
        </h2>
        <div className="flex flex-wrap gap-4">
          <BasisToggle
            value={active}
            onChange={setBasis}
            quarterlyDisabled={!hasQuarterly}
          />
          <LayoutToggle value={layout} onChange={setLayout} />
        </div>
      </div>

      {/* Stated plainly rather than left implicit: a reader comparing
          these figures against another source needs to know which
          reporting basis they're looking at. */}
      <p className="text-label uppercase text-text-secondary">
        {financials.basis_available.join(", ")} · amounts in ₹
      </p>

      <div role="tabpanel" id="financials-panel" className="flex flex-col gap-5">
        {active === "annual" ? (
        financials.annual.length > 0 ? (
          <>
            {layout === "table" ? (
              <PeriodTable
                rows={ANNUAL_ROWS}
                periods={financials.annual}
                periodLabel={(p) => p.fiscal_year}
                periodSubLabel={(p) => p.reported_date ? formatDate(p.reported_date) : null}
                caption="Annual financial results by fiscal year"
                periodsBack={PERIODS_PER_YEAR.annual}
              />
            ) : (
              <CardView
                rows={ANNUAL_ROWS}
                periods={financials.annual}
                periodLabel={(p) => p.fiscal_year}
                periodSubLabel={(p) => p.reported_date ? formatDate(p.reported_date) : null}
                periodsBack={PERIODS_PER_YEAR.annual}
              />
            )}
            <CompoundedGrowth annual={financials.annual} />
            <FinancialSection
              title="Balance sheet"
              rows={BALANCE_SHEET_ROWS}
              annual={financials.annual}
              layout={layout}
              caption="Balance sheet by fiscal year"
            />
            <FinancialSection
              title="Cash flow"
              rows={CASH_FLOW_ROWS}
              annual={financials.annual}
              layout={layout}
              caption="Cash flow by fiscal year"
            />
            <FinancialSection
              title="Income statement detail"
              rows={INCOME_DETAIL_ROWS}
              annual={financials.annual}
              layout={layout}
              caption="Income statement detail by fiscal year"
            />
            <FinancialSection
              title="Financial ratios"
              rows={RATIO_ROWS}
              annual={financials.annual}
              layout={layout}
              caption="Financial ratios by fiscal year"
            />
          </>
        ) : (
          <EmptyState basis="annual" />
        )
      ) : financials.quarterly.length > 0 ? (
        layout === "table" ? (
          <PeriodTable
            rows={QUARTERLY_ROWS}
            periods={financials.quarterly}
            periodLabel={(p) => p.quarter}
            periodSubLabel={(p) => p.reported_date ? formatDate(p.reported_date) : null}
            caption="Quarterly financial results"
            periodsBack={PERIODS_PER_YEAR.quarterly}
          />
        ) : (
          <CardView
            rows={QUARTERLY_ROWS}
            periods={financials.quarterly}
            periodLabel={(p) => p.quarter}
            periodSubLabel={(p) => p.reported_date ? formatDate(p.reported_date) : null}
            periodsBack={PERIODS_PER_YEAR.quarterly}
          />
        )
      ) : (
        <EmptyState basis="quarterly" />
      )}
      </div>
    </section>
  );
}
