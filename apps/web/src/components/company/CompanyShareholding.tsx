"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@/components/Primitives";
import {
  OWNERSHIP_SERIES,
  ownershipEvidence,
  shareholdingCsv,
} from "@/lib/shareholdingOwnership";

export function CompanyShareholding({
  symbol,
  shareholding,
}: {
  symbol: string;
  shareholding: Array<Record<string, any>>;
}) {
  const [view, setView] = useState<"graph" | "table">("graph");
  const asc = useMemo(
    () =>
      [...(shareholding || [])].sort((a, b) =>
        String(a.quarter_end || "").localeCompare(String(b.quarter_end || "")),
      ),
    [shareholding],
  );
  const latest = asc.at(-1);
  const date = (row: Record<string, any> | undefined) =>
    String(row?.quarter_end || "").slice(0, 10);
  const graphSeries = OWNERSHIP_SERIES.filter(
    (s) =>
      s.key !== "promoter_pledged" &&
      asc.some((row) => ownershipEvidence(row, s) !== null),
  );
  const anyConflicts = asc.some(
    (row) => row.public_ownership_conflict === true,
  );
  const w = 720,
    h = 210,
    padX = 36,
    padY = 18;
  const xFor = (index: number) =>
    asc.length === 1
      ? w / 2
      : padX + (index / (asc.length - 1)) * (w - 2 * padX);
  const yFor = (value: number) => padY + ((100 - value) / 100) * (h - 2 * padY);
  function handleExport() {
    const blob = new Blob([shareholdingCsv(asc)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${symbol}-shareholding.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Card id="shareholding">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
            Shareholding Pattern
          </h2>
          {latest && (
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Latest filing period: {date(latest)}
            </div>
          )}
        </div>
        {latest && (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn-chip ${view === "graph" ? "active" : ""}`}
              onClick={() => setView("graph")}
            >
              Graph
            </button>
            <button
              type="button"
              className={`btn-chip ${view === "table" ? "active" : ""}`}
              onClick={() => setView("table")}
            >
              Table
            </button>
            <button type="button" className="btn-chip" onClick={handleExport}>
              Export CSV
            </button>
          </div>
        )}
      </div>
      {!latest ? (
        <p style={{ color: "var(--muted)", fontSize: 13 }}>
          No shareholding filings indexed for {symbol}.
        </p>
      ) : (
        <>
          <p
            style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 12px" }}
          >
            Total public ownership includes public subsets; it is not free
            float. Do not add these measures. Unverified legacy figures are
            excluded from trends and retained separately in the CSV.
          </p>
          {anyConflicts && (
            <p role="status" style={{ fontSize: 13, color: "var(--muted)" }}>
              Conflicting public ownership observations are withheld from the
              subset series pending reconciliation.
            </p>
          )}
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            {OWNERSHIP_SERIES.map((s) => {
              const evidence = ownershipEvidence(latest, s);
              return (
                <div
                  key={s.measure}
                  className="shp-pill"
                  title={
                    evidence
                      ? `${evidence.source} · ${evidence.isin}`
                      : "Verified measure unavailable"
                  }
                >
                  <span className="shp-dot" style={{ background: s.color }} />
                  <span>{s.label}:</span>
                  <strong className="mono num">
                    {evidence ? `${evidence.value.toFixed(2)}%` : "—"}
                  </strong>
                </div>
              );
            })}
          </div>
          {view === "graph" ? (
            graphSeries.length === 0 ? (
              <p style={{ color: "var(--muted)", fontSize: 13 }}>
                No source-verified ownership measures are available for this
                issuer. Review the separate legacy export.
              </p>
            ) : (
              <div>
                <svg
                  viewBox={`0 0 ${w} ${h}`}
                  style={{ width: "100%", height: 220, display: "block" }}
                  role="img"
                  aria-label={`Verified ownership measures for ${symbol}, separate non-additive series`}
                >
                  {[0, 25, 50, 75, 100].map((tick) => (
                    <g key={tick}>
                      <line
                        x1={padX}
                        y1={yFor(tick)}
                        x2={w - padX}
                        y2={yFor(tick)}
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={3}
                        y={yFor(tick) + 4}
                        fontSize="10"
                        fill="var(--muted)"
                      >
                        {tick}%
                      </text>
                    </g>
                  ))}
                  {graphSeries.map((s) => (
                    <g key={s.measure}>
                      {asc.map((row, i) => {
                        const current = ownershipEvidence(row, s),
                          previous =
                            i > 0 ? ownershipEvidence(asc[i - 1], s) : null;
                        if (!current) return null;
                        return (
                          <g key={`${s.measure}:${date(row)}`}>
                            {previous &&
                              previous.isin === current.isin &&
                              date(asc[i - 1]) < date(row) && (
                                <line
                                  x1={xFor(i - 1)}
                                  y1={yFor(previous.value)}
                                  x2={xFor(i)}
                                  y2={yFor(current.value)}
                                  stroke={s.color}
                                  strokeWidth="2.5"
                                  strokeDasharray={
                                    s.measure === "PUBLIC_NON_INSTITUTIONAL"
                                      ? "4 3"
                                      : undefined
                                  }
                                />
                              )}
                            <circle
                              cx={xFor(i)}
                              cy={yFor(current.value)}
                              r="3.5"
                              fill={s.color}
                              stroke="var(--bg)"
                              strokeWidth="1.2"
                            >
                              <title>
                                {s.label} · {date(row)} · {current.value}% ·{" "}
                                {current.source}
                              </title>
                            </circle>
                          </g>
                        );
                      })}
                    </g>
                  ))}
                </svg>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 11,
                    color: "var(--muted)",
                  }}
                >
                  <span>{date(asc[0])}</span>
                  {asc.length > 1 && <span>{date(latest)}</span>}
                </div>
              </div>
            )
          ) : (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Verified shareholding pattern table"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Measure</th>
                    {asc.slice(-8).map((row) => (
                      <th key={date(row)} className="num">
                        {date(row)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {OWNERSHIP_SERIES.map((s) => (
                    <tr key={s.measure}>
                      <td>{s.label}</td>
                      {asc.slice(-8).map((row) => {
                        const evidence = ownershipEvidence(row, s);
                        return (
                          <td
                            key={`${s.measure}:${date(row)}`}
                            className="num mono"
                            title={
                              evidence
                                ? `${evidence.source} · ${evidence.isin}`
                                : "Verified measure unavailable"
                            }
                          >
                            {evidence ? `${evidence.value.toFixed(2)}%` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
