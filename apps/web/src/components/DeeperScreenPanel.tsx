"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card } from "@/components/Primitives";
import { formatNumber } from "@/lib/format";
import { useAppSettings } from "@/components/Providers";

export interface ScreenedRow {
  symbol?: string;
  name?: string;
  current_price?: number | string | null;
  market_cap?: number | string | null;
  pe_ratio?: number | string | null;
  roce?: number | string | null;
  [key: string]: unknown;
}

const DEEPER_CHIPS = [
  {
    label: "Low Debt (D/E < 0.5)",
    clause: "Debt to Equity < 0.5",
    key: "debt to equity",
  },
  {
    label: "High ROE (> 15%)",
    clause: "Return on equity > 15",
    key: "return on equity",
  },
  {
    label: "Reasonable P/E (< 25)",
    clause: "Price to Earning < 25",
    key: "price to earning",
  },
  { label: "OPM > 15%", clause: "OPM > 15", key: "opm" },
  {
    label: "5Y Sales Growth > 12%",
    clause: "Sales growth 5yr > 12",
    key: "sales growth 5yr",
  },
  {
    label: "Mkt Cap > ₹5,000 Cr",
    clause: "Market Capitalization > 5000",
    key: "market capitalization",
  },
];

const CUSTOM_METRICS = [
  "Return on capital employed",
  "Return on equity",
  "Price to Earning",
  "Debt to Equity",
  "OPM",
  "Sales growth 5yr",
  "Market Capitalization",
];

function medianOf(
  values: readonly (number | string | null | undefined)[],
  positiveOnly = false,
): number | null {
  const valid = values
    .flatMap((value) => {
      if (value == null || (typeof value === "string" && value.trim() === ""))
        return [];
      const number = Number(value);
      return Number.isFinite(number) && (!positiveOnly || number > 0)
        ? [number]
        : [];
    })
    .sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 1
    ? valid[mid]
    : (valid[mid - 1] + valid[mid]) / 2;
}

export function DeeperScreenPanel({
  formula,
  results,
  totalMatches,
  onApplyFormula,
  cohortFilter,
  onCohortFilterChange,
}: {
  formula: string;
  results: ScreenedRow[];
  totalMatches?: number;
  onApplyFormula: (nextFormula: string) => void;
  cohortFilter: string;
  onCohortFilterChange: (val: string) => void;
}) {
  const router = useRouter();
  const { grouping } = useAppSettings();
  const [metric, setMetric] = useState(CUSTOM_METRICS[1]);
  const [op, setOp] = useState<">" | "<">(">");
  const [val, setVal] = useState("15");

  const stats = useMemo(() => {
    return {
      medianPe: medianOf(
        results.map((row) => row.pe_ratio),
        true,
      ),
      medianRoce: medianOf(results.map((row) => row.roce)),
      medianMcap: medianOf(
        results.map((row) => row.market_cap),
        true,
      ),
    };
  }, [results]);

  if (results.length === 0) return null;

  const top5Symbols = results
    .slice(0, 5)
    .map((r) => r.symbol)
    .filter(Boolean)
    .join(",");
  const appendClause = (clause: string) => {
    const trimmed = formula.trim();
    const next = trimmed ? `${trimmed} AND ${clause}` : clause;
    onApplyFormula(next);
  };

  return (
    <Card
      surface
      className="section-gap screener-drill-down"
      style={{ padding: 16, display: "grid", gap: 14 }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <strong style={{ fontSize: 15 }}>
            Screen Deeper &amp; Drill Down
          </strong>
          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
            Narrow these {totalMatches ?? results.length} matches with one-click
            follow-up filters or compare the top cohort.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div
            className="mono"
            style={{ fontSize: 12, color: "var(--text-secondary)" }}
          >
            Median P/E:{" "}
            <strong>
              {stats.medianPe != null ? stats.medianPe.toFixed(1) : "—"}
            </strong>{" "}
            · Median ROCE:{" "}
            <strong>
              {stats.medianRoce != null
                ? `${stats.medianRoce.toFixed(1)}%`
                : "—"}
            </strong>{" "}
            · Median Cap:{" "}
            <strong>
              {stats.medianMcap != null
                ? `₹${formatNumber(stats.medianMcap, grouping, 0)} Cr`
                : "—"}
            </strong>
          </div>
          {top5Symbols && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() =>
                router.push(
                  `/compare?symbols=${encodeURIComponent(top5Symbols)}`,
                )
              }
            >
              Compare Top {Math.min(5, results.length)} →
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 12, color: "var(--muted)", marginRight: 4 }}>
          Add deeper filter:
        </span>
        {DEEPER_CHIPS.map((chip) => {
          const alreadyUsed = formula
            .toLowerCase()
            .includes(chip.clause.toLowerCase());
          return (
            <button
              key={chip.label}
              type="button"
              className={`btn-chip ${alreadyUsed ? "active" : ""}`}
              disabled={alreadyUsed}
              onClick={() => appendClause(chip.clause)}
              title={
                alreadyUsed
                  ? "Already applied in formula"
                  : `Append AND ${chip.clause}`
              }
            >
              + {chip.label}
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const num = Number(val);
            if (!Number.isFinite(num)) return;
            appendClause(`${metric} ${op} ${num}`);
          }}
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Custom step:
          </span>
          <select
            aria-label="Custom deeper filter metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
            style={{
              height: 34,
              padding: "0 8px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: 12,
            }}
          >
            {CUSTOM_METRICS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Comparison operator"
            value={op}
            onChange={(e) => setOp(e.target.value as ">" | "<")}
            style={{
              height: 34,
              padding: "0 8px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: 12,
            }}
          >
            <option value=">">&gt;</option>
            <option value="<">&lt;</option>
          </select>
          <input
            type="number"
            step="any"
            aria-label="Threshold value"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            style={{
              width: 84,
              height: 34,
              padding: "0 8px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: 12,
            }}
          />
          <button type="submit" className="btn btn-sm">
            + Narrow Results
          </button>
        </form>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="search"
            aria-label="Filter within current screen results"
            placeholder="Filter within results (ticker/name)..."
            value={cohortFilter}
            onChange={(e) => onCohortFilterChange(e.target.value)}
            style={{
              height: 34,
              padding: "0 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              fontSize: 12,
              minWidth: 210,
            }}
          />
          <Link
            href="/screens"
            className="link-accent"
            style={{ fontSize: 12 }}
          >
            New screen
          </Link>
        </div>
      </div>
    </Card>
  );
}
