"use client";

/**
 * Multi-period financials — BUILD_PLAN.md Prompt 5, section 2.
 *
 * Layout follows financial-statement convention: **metrics as rows,
 * periods as columns**, oldest to newest left-to-right. That's what
 * screener.in and every annual report do, and it's the layout that lets
 * someone read a single metric's trend along one line rather than
 * hopping down a column. The metric column is sticky so the row label
 * stays visible while scrolling a wide history horizontally.
 *
 * This is a client component only because of the annual/quarterly
 * toggle. The data still arrives from the server-rendered page as
 * props — nothing is fetched here, and the initial HTML is fully
 * server-rendered, so the SSR requirement is unaffected.
 *
 * Density is deliberate here (docs/DESIGN_SYSTEM.md: "dense where
 * density serves scanning"). This is the one place on the page that
 * should feel like a spreadsheet rather than an article.
 */

import { useState } from "react";

import { MetricLabel } from "@/components/MetricLabel";
import {
  EM_DASH,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { AnnualPeriod, Financials, QuarterlyPeriod } from "@/lib/types";

type Basis = "annual" | "quarterly";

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
};

const ANNUAL_ROWS: Row<AnnualPeriod>[] = [
  { label: "Revenue", metric: "revenue", render: (p) => formatIndianCurrencyScaled(p.revenue) },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct) },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
  },
  { label: "EPS", metric: "eps", render: (p) => formatRatio(p.eps) },
  { label: "Net margin", metric: "net_margin", render: (p) => formatPercent(p.net_margin) },
  { label: "ROE", metric: "roe", render: (p) => formatPercent(p.roe) },
  { label: "ROCE", metric: "roce", render: (p) => formatPercent(p.roce) },
  {
    label: "Debt / equity",
    metric: "debt_to_equity",
    render: (p) => formatRatio(p.debt_to_equity),
  },
];

const QUARTERLY_ROWS: Row<QuarterlyPeriod>[] = [
  { label: "Revenue", metric: "revenue", render: (p) => formatIndianCurrencyScaled(p.revenue) },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct) },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
  },
  { label: "EPS", metric: "eps", render: (p) => formatRatio(p.eps) },
];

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

function EmptyState({ basis }: { basis: Basis }) {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      No {basis} financial data has been ingested for this company yet.
    </p>
  );
}

function PeriodTable<T>({
  rows,
  periods,
  periodLabel,
  caption,
}: {
  rows: Row<T>[];
  periods: T[];
  periodLabel: (period: T) => string;
  caption: string;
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
            {periods.map((period, i) => (
              <th
                key={i}
                scope="col"
                className="px-4 py-2 text-right text-label uppercase tabular-nums text-text-secondary"
              >
                {periodLabel(period)}
              </th>
            ))}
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
                {row.metric ? (
                  <MetricLabel metric={row.metric} label={row.label} />
                ) : (
                  row.label
                )}
              </th>
              {periods.map((period, i) => {
                const value = row.render(period);
                return (
                  <td
                    key={i}
                    className={[
                      "px-4 py-2.5 text-right tabular-nums",
                      value === EM_DASH ? "text-text-secondary" : "text-text-primary",
                    ].join(" ")}
                  >
                    {value}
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

export function FinancialsTable({ financials }: { financials: Financials }) {
  const hasQuarterly = financials.quarterly.length > 0;
  const [basis, setBasis] = useState<Basis>("annual");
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
        <BasisToggle
          value={active}
          onChange={setBasis}
          quarterlyDisabled={!hasQuarterly}
        />
      </div>

      {/* Stated plainly rather than left implicit: a reader comparing
          these figures against another source needs to know which
          reporting basis they're looking at. */}
      <p className="text-label uppercase text-text-secondary">
        {financials.basis_available.join(", ")} · amounts in ₹
      </p>

      {active === "annual" ? (
        financials.annual.length > 0 ? (
          <PeriodTable
            rows={ANNUAL_ROWS}
            periods={financials.annual}
            periodLabel={(p) => p.fiscal_year}
            caption="Annual financial results by fiscal year"
          />
        ) : (
          <EmptyState basis="annual" />
        )
      ) : financials.quarterly.length > 0 ? (
        <PeriodTable
          rows={QUARTERLY_ROWS}
          periods={financials.quarterly}
          periodLabel={(p) => p.quarter}
          caption="Quarterly financial results"
        />
      ) : (
        <EmptyState basis="quarterly" />
      )}
    </section>
  );
}
