"use client";

import React, { useMemo, useState } from "react";
import { useAppSettings } from "@/components/Providers";
import { Card, Sparkline } from "@/components/Primitives";
import { buildCsv, formatNumber } from "@/lib/format";

interface RowSpec {
  label: string;
  key: string;
  isPct?: boolean;
  isBold?: boolean;
}

function StatementTable({
  title,
  statements,
  rows,
  symbol,
  includeTtm = false,
  showReportedPeriods = false,
  historicalRatiosTable = false,
}: {
  title: string;
  statements: Array<Record<string, any>>;
  rows: RowSpec[];
  symbol: string;
  includeTtm?: boolean;
  showReportedPeriods?: boolean;
  historicalRatiosTable?: boolean;
}) {
  const { grouping } = useAppSettings();
  const [showYoy, setShowYoy] = useState(false);

  const ordered = useMemo(
    () =>
      [...(statements || [])].sort((a, b) =>
        String(a.period_end || "").localeCompare(String(b.period_end || "")),
      ),
    [statements],
  );

  const visibleRows = useMemo(
    () =>
      rows.filter((r) =>
        ordered.some(
          (st) =>
            st[r.key] !== null && st[r.key] !== undefined && st[r.key] !== "",
        ),
      ),
    [rows, ordered],
  );

  if (ordered.length === 0 || visibleRows.length === 0) return null;

  const formatPeriod = (p: unknown) => {
    const str = String(p || "").slice(0, 10);
    if (!str) return "—";
    const [y, m] = str.split("-");
    const months = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    const mIdx = Number(m) - 1;
    return mIdx >= 0 && mIdx < 12 ? `${months[mIdx]} ${y}` : str;
  };
  const periodLabel = (statement: Record<string, any>) =>
    showReportedPeriods
      ? `${statement.period_start} to ${statement.period_end} (${statement.reporting_standard})`
      : formatPeriod(statement.period_end);

  const handleExport = () => {
    const headers = ["Particulars", ...ordered.map(periodLabel)];
    const csvRows = visibleRows.map((r) => [
      r.label,
      ...ordered.map((s) => s[r.key] ?? ""),
    ]);
    const csv = buildCsv(headers, csvRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${symbol}-${title.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <h3 className="serif-title" style={{ margin: 0, fontSize: 19 }}>
            {title}
          </h3>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            {historicalRatiosTable ? "Period-end balance basis" : "₹ Cr"}
          </span>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {!showReportedPeriods && (
            <label
              className="btn-chip"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <input
                type="checkbox"
                checked={showYoy}
                onChange={(e) => setShowYoy(e.target.checked)}
              />
              % change
            </label>
          )}
          <button type="button" className="btn-chip" onClick={handleExport}>
            Export
          </button>
        </div>
      </div>

      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Financial statements table"
      >
        <table className="data-table fin-table">
          <thead>
            <tr>
              <th className="sticky-col">PARTICULARS</th>
              <th>Trend</th>
              {ordered.map((s, idx) => (
                <th
                  key={
                    showReportedPeriods
                      ? periodLabel(s)
                      : String(s.period_end || idx)
                  }
                  className={`num ${includeTtm && idx === ordered.length - 1 ? "ttm-col" : ""}`}
                >
                  {showReportedPeriods ? (
                    <a href={s.source_url}>{periodLabel(s)}</a>
                  ) : (
                    periodLabel(s)
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const trendPts = ordered
                .map((st) => Number(st[row.key]))
                .filter((n) => Number.isFinite(n));
              return (
                <tr
                  key={row.key}
                  className={row.isBold ? "fin-bold-row" : undefined}
                >
                  <td className="sticky-col">{row.label}</td>
                  <td>
                    <Sparkline
                      points={trendPts}
                      color={
                        trendPts.length >= 2 &&
                        trendPts[trendPts.length - 1]! >= trendPts[0]!
                          ? "var(--positive)"
                          : "var(--chart-1)"
                      }
                    />
                  </td>
                  {ordered.map((st, idx) => {
                    const raw = st[row.key];
                    const val =
                      raw !== null && raw !== undefined && raw !== ""
                        ? Number(raw)
                        : null;
                    let display = "—";
                    let isNeg = false;

                    if (showYoy && idx > 0 && !row.isPct) {
                      const prevRaw = ordered[idx - 1]?.[row.key];
                      const prev =
                        prevRaw !== null &&
                        prevRaw !== undefined &&
                        prevRaw !== ""
                          ? Number(prevRaw)
                          : null;
                      if (val !== null && prev !== null && prev !== 0) {
                        const pct = ((val - prev) / Math.abs(prev)) * 100;
                        display = `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
                        isNeg = pct < 0;
                      }
                    } else if (val !== null && Number.isFinite(val)) {
                      display = row.isPct
                        ? `${val.toFixed(1)}%`
                        : formatNumber(
                            val,
                            grouping,
                            row.key === "eps" ? 2 : 0,
                          );
                      isNeg = val < 0;
                    }

                    return (
                      <td
                        key={`${row.key}-${idx}`}
                        className={`num mono ${includeTtm && idx === ordered.length - 1 ? "ttm-col" : ""}`}
                        style={{
                          color:
                            display === "—"
                              ? "var(--muted)"
                              : isNeg
                                ? "var(--negative)"
                                : undefined,
                        }}
                      >
                        {display}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function CompanyFinancials({
  symbol,
  quarterlyStatements,
  annualStatements,
  cashFlowPeriods,
  historicalRatios,
  reportingBasis = "consolidated",
}: {
  symbol: string;
  quarterlyStatements: Array<Record<string, any>>;
  annualStatements: Array<Record<string, any>>;
  cashFlowPeriods?: Array<Record<string, any>>;
  historicalRatios?: Array<Record<string, any>>;
  reportingBasis?: "consolidated" | "standalone";
}) {
  const plRows: RowSpec[] = [
    { label: "Revenue", key: "sales", isBold: true },
    { label: "Expenses", key: "expenses" },
    {
      label: "Operating / Financing Profit",
      key: "operating_profit",
      isBold: true,
    },
    { label: "OPM %", key: "opm_percent", isPct: true },
    { label: "Other Income", key: "other_income" },
    { label: "Interest", key: "interest" },
    { label: "Depreciation", key: "depreciation" },
    { label: "PBT", key: "pbt", isBold: true },
    { label: "Net Profit", key: "net_profit", isBold: true },
    { label: "EPS (₹)", key: "eps" },
  ];

  const bsRows: RowSpec[] = [
    { label: "Equity Capital", key: "equity_capital" },
    { label: "Reserves", key: "reserves" },
    { label: "Borrowing", key: "borrowings" },
    { label: "Deposits", key: "deposits" },
    { label: "Other Liabilities", key: "other_liabilities" },
    { label: "Total Liabilities", key: "total_liabilities", isBold: true },
    { label: "Fixed Assets", key: "fixed_assets" },
    { label: "CWIP", key: "cwip" },
    { label: "Investments", key: "investments" },
    { label: "Other Assets", key: "other_assets" },
    { label: "Total Assets", key: "total_assets", isBold: true },
  ];

  const cfRows: RowSpec[] = [
    { label: "Operating Cash Flow", key: "cf_operating", isBold: true },
    { label: "Investing Cash Flow", key: "cf_investing" },
    { label: "Financing Cash Flow", key: "cf_financing" },
    { label: "Net Cash Flow", key: "cf_net", isBold: true },
  ];

  const ratioRows: RowSpec[] = [
    { label: "OPM %", key: "opmPercent", isPct: true },
    { label: "NPM %", key: "npmPercent", isPct: true },
    { label: "ROA % (year-end assets)", key: "roa", isPct: true },
    { label: "Asset Turnover", key: "assetTurnover" },
    { label: "Debtor Days", key: "debtorDays" },
    { label: "Working Capital Days", key: "workingCapitalDays" },
  ];

  const hasAnyStatements =
    (quarterlyStatements?.length || 0) > 0 ||
    (annualStatements?.length || 0) > 0;

  return (
    <section id="financials" style={{ display: "grid", gap: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
          Financial Statements
        </h2>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          Reported ·{" "}
          {reportingBasis === "standalone" ? "Standalone" : "Consolidated"} ·
          Source: NSE/BSE XBRL &amp; IndianAPI (— = missing, 0 = zero)
        </span>
      </div>
      {!hasAnyStatements ? (
        <Card>
          <div className="state-box" style={{ margin: 0 }}>
            <strong>
              No XBRL or standardized financial statements indexed for {symbol}{" "}
              yet.
            </strong>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
              This typically occurs for newly listed, suspended, or BSE-only SME
              issuers without recent standardized exchange filings.
            </div>
          </div>
        </Card>
      ) : (
        <>
          <StatementTable
            title="Quarterly Results"
            statements={quarterlyStatements}
            rows={plRows}
            symbol={symbol}
            includeTtm
          />
          <StatementTable
            title="Profit & Loss"
            statements={annualStatements}
            rows={plRows}
            symbol={symbol}
            includeTtm
          />
          <StatementTable
            title="Balance Sheet"
            statements={annualStatements}
            rows={bsRows}
            symbol={symbol}
          />
          <StatementTable
            title="Cash Flow"
            statements={annualStatements}
            rows={cfRows}
            symbol={symbol}
          />
        </>
      )}
      {cashFlowPeriods && (
        <StatementTable
          title="Reported Cash Flow Periods"
          statements={cashFlowPeriods}
          rows={cfRows}
          symbol={symbol}
          showReportedPeriods
        />
      )}
      {Array.isArray(historicalRatios) && historicalRatios.length > 0 && (
        <StatementTable
          title="Historical Ratios"
          statements={historicalRatios.map((r) => ({
            ...r,
            period_end: r.periodEnd,
          }))}
          historicalRatiosTable
          rows={ratioRows}
          symbol={symbol}
        />
      )}
    </section>
  );
}
