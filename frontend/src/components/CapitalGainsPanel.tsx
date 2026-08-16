"use client";

/**
 * Realized capital gains, one financial year at a time -- BUILD_PLAN.md
 * Prompt 10. Short-term and long-term are shown as separate tables
 * rather than one sorted list: current Indian equity tax treatment
 * genuinely differs between them, and merging the two would bury that
 * distinction in a column a reader could miss.
 *
 * FY labels follow the Apr-Mar convention already used for fundamentals
 * (backend/app/worker.py::_annual_fiscal_year_label) -- 'YYYY-YYYY',
 * e.g. '2025-2026' for the year ending March 2026.
 */

import { useState, type FormEvent } from "react";

import { SkeletonLines } from "./Skeleton";
import { formatCurrency, formatDate } from "@/lib/format";
import type { CapitalGainsReport } from "@/lib/types";

/** The FY containing today, e.g. '2025-2026' if today is in Aug 2026. */
export function currentFinancialYear(today: Date = new Date()): string {
  const year = today.getFullYear();
  const startYear = today.getMonth() + 1 >= 4 ? year : year - 1; // Apr = month index 3
  return `${startYear}-${startYear + 1}`;
}

function GainsTable({
  title,
  gains,
  totalGain,
}: {
  title: string;
  gains: CapitalGainsReport["short_term"];
  totalGain: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h3 className="text-body font-medium text-text-primary">{title}</h3>
        <span
          className={[
            "tabular-nums text-body font-medium",
            totalGain > 0 ? "text-gain" : totalGain < 0 ? "text-loss" : "text-text-secondary",
          ].join(" ")}
        >
          {formatCurrency(totalGain)}
        </span>
      </div>
      {gains.length === 0 ? (
        <p className="text-body text-text-secondary">None this year.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell">
            <caption className="sr-only">{title} realized in this financial year.</caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Company
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Bought
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Sold
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Qty
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Buy price
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Sell price
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Cost
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Proceeds
                </th>
                <th
                  scope="col"
                  className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                >
                  Days held
                </th>
                <th
                  scope="col"
                  className="py-2 text-right text-label uppercase text-text-secondary"
                >
                  Gain
                </th>
              </tr>
            </thead>
            <tbody>
              {gains.map((gain, index) => (
                <tr key={index} className="border-b border-border/40 last:border-b-0">
                  <td className="py-3 pr-4 text-text-primary">{gain.symbol}</td>
                  <td className="py-3 pr-4 tabular-nums text-text-secondary">
                    {formatDate(gain.buy_date)}
                  </td>
                  <td className="py-3 pr-4 tabular-nums text-text-secondary">
                    {formatDate(gain.sell_date)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-primary">
                    {gain.quantity}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                    {formatCurrency(gain.buy_price)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                    {formatCurrency(gain.sell_price)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                    {formatCurrency(gain.cost_basis)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                    {formatCurrency(gain.proceeds)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-text-secondary">
                    {gain.holding_period_days}
                  </td>
                  <td
                    className={[
                      "py-3 text-right tabular-nums",
                      gain.gain > 0 ? "text-gain" : gain.gain < 0 ? "text-loss" : "text-text-secondary",
                    ].join(" ")}
                  >
                    {formatCurrency(gain.gain)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CapitalGainsPanel({
  report,
  loading,
  error,
  financialYear,
  onFinancialYearChange,
}: {
  report: CapitalGainsReport | null;
  loading: boolean;
  error: string | null;
  financialYear: string;
  onFinancialYearChange: (fy: string) => void;
}) {
  const [draft, setDraft] = useState(financialYear);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onFinancialYearChange(draft.trim());
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fy-input" className="text-label uppercase text-text-secondary">
            Financial year
          </label>
          <input
            id="fy-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="2025-2026"
            className="w-32 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
        >
          View
        </button>
      </form>

      {loading ? (
        <SkeletonLines count={3} className="h-6 w-full" />
      ) : error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : report ? (
        <div className="flex flex-col gap-6">
          <p className="text-label uppercase text-text-secondary">
            {formatDate(report.period_start)} – {formatDate(report.period_end)}
          </p>

          {report.unmatched_sells.length > 0 ? (
            <p
              role="alert"
              className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
            >
              {report.unmatched_sells.length} sell
              {report.unmatched_sells.length === 1 ? "" : "s"} in this year didn&apos;t
              match against enough recorded buy quantity, so{" "}
              {report.unmatched_sells.length === 1 ? "it isn't" : "they aren't"} included
              below. Check your transaction history for a missing or
              out-of-order entry.
            </p>
          ) : null}

          <GainsTable
            title="Short-term"
            gains={report.short_term}
            totalGain={report.short_term_total_gain}
          />
          <GainsTable
            title="Long-term"
            gains={report.long_term}
            totalGain={report.long_term_total_gain}
          />
        </div>
      ) : null}
    </div>
  );
}
