"use client";

import React from "react";
import { useAppSettings } from "@/components/Providers";
import { Card } from "@/components/Primitives";
import { formatCurrencyCr } from "@/lib/format";

interface GrowthHorizons {
  cagr10Y: number | null;
  cagr5Y: number | null;
  cagr3Y: number | null;
  yoy1Y: number | null;
  ttmYoY: number | null;
  status: "ok" | "not_meaningful_lender";
  note?: string;
}

function formatCagr(val: number | null): { text: string; color: string } {
  if (val === null || !Number.isFinite(val))
    return { text: "—", color: "var(--muted)" };
  if (val > 0) return { text: `+${val.toFixed(2)}%`, color: "var(--positive)" };
  if (val < 0) return { text: `${val.toFixed(2)}%`, color: "var(--negative)" };
  return { text: "0.00%", color: "var(--text)" };
}

function MiniBarChart({
  title,
  series,
  accessor,
  latestLabel,
}: {
  title: string;
  series: Array<{
    period: string;
    revenue: number | null;
    netProfit: number | null;
  }>;
  accessor: "revenue" | "netProfit";
  latestLabel: string;
}) {
  const valid = series.filter((s) => s[accessor] !== null);
  const maxAbs = Math.max(1, ...valid.map((s) => Math.abs(s[accessor] ?? 0)));
  const firstPeriod = valid[0]?.period || "";
  const lastPeriod = valid[valid.length - 1]?.period || "";

  return (
    <div className="growth-bar-card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          marginBottom: 12,
          gap: 8,
        }}
      >
        <strong style={{ fontSize: 13 }}>{title}</strong>
        <span
          className="mono num"
          style={{ fontSize: 12, color: "var(--muted)" }}
        >
          {latestLabel}
        </span>
      </div>
      {valid.length === 0 ? (
        <div style={{ fontSize: 12, color: "var(--muted)" }}>
          No annual series available.
        </div>
      ) : (
        <>
          <div className="mini-bars-row" aria-label={title}>
            {valid.map((pt, idx) => {
              const v = pt[accessor] ?? 0;
              const hPct = Math.max(
                4,
                Math.round((Math.abs(v) / maxAbs) * 100),
              );
              const isLatest = idx === valid.length - 1;
              return (
                <div
                  key={pt.period}
                  className="mini-bar-col"
                  title={`${pt.period}: ₹${v.toLocaleString("en-IN")} Cr`}
                >
                  <div
                    className="mini-bar-fill"
                    style={{
                      height: `${hPct}%`,
                      background:
                        v >= 0
                          ? isLatest
                            ? "var(--positive)"
                            : "var(--accent)"
                          : "var(--negative)",
                      opacity: isLatest ? 1 : 0.82,
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
              color: "var(--muted)",
              marginTop: 6,
            }}
          >
            <span>{firstPeriod}</span>
            <span>{valid[Math.floor(valid.length / 2)]?.period || ""}</span>
            <span>{lastPeriod}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function CompanyGrowth({ growth }: { growth?: Record<string, any> }) {
  const { grouping } = useAppSettings();

  if (!growth) return null;

  const rev: GrowthHorizons = growth.revenue || { status: "ok" };
  const np: GrowthHorizons = growth.netProfit || { status: "ok" };
  const ocf: GrowthHorizons = growth.operatingCashFlow || { status: "ok" };
  const series: Array<{
    period: string;
    revenue: number | null;
    netProfit: number | null;
  }> = Array.isArray(growth.annualSeries) ? growth.annualSeries : [];

  const latestPoint = series[series.length - 1];

  const renderRows = (g: GrowthHorizons) => {
    const items = [
      { label: "10Y", val: g.cagr10Y },
      { label: "5Y", val: g.cagr5Y },
      { label: "3Y", val: g.cagr3Y },
      { label: "1Y", val: g.yoy1Y },
      { label: "TTM", val: g.ttmYoY },
    ];
    return items.map((it) => {
      const f = formatCagr(it.val);
      return (
        <div key={it.label} className="growth-cagr-row">
          <span style={{ color: "var(--muted)", fontSize: 12 }}>
            {it.label}
          </span>
          <span
            className="mono num"
            style={{ fontWeight: 700, fontSize: 13, color: f.color }}
          >
            {f.text}
          </span>
        </div>
      );
    });
  };

  return (
    <Card id="growth">
      <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
        Growth Rate
      </h2>
      <p
        style={{
          fontSize: 12,
          color: "var(--muted)",
          marginTop: 4,
          marginBottom: 14,
        }}
      >
        Compounded annual growth (10Y, 5Y, 3Y) and YoY change (1Y, TTM) computed
        strictly from historical XBRL statements.
      </p>

      <div className="grid-3">
        <div className="growth-card">
          <strong style={{ fontSize: 14, display: "block", marginBottom: 8 }}>
            Revenue
          </strong>
          {renderRows(rev)}
        </div>

        <div className="growth-card">
          <strong style={{ fontSize: 14, display: "block", marginBottom: 8 }}>
            Net Profit
          </strong>
          {renderRows(np)}
        </div>

        <div className="growth-card">
          <strong style={{ fontSize: 14, display: "block", marginBottom: 8 }}>
            Operating Cash Flow
          </strong>
          {ocf.status === "not_meaningful_lender" ? (
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                Not meaningful
              </div>
              <p
                style={{
                  fontSize: 12,
                  color: "var(--muted)",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                {ocf.note ||
                  "A bank's or NBFC's operating cash flow moves with deposits and loans, so its growth says little about core profitability."}
              </p>
            </div>
          ) : (
            renderRows(ocf)
          )}
        </div>
      </div>

      {series.length > 0 && (
        <div className="grid-2" style={{ marginTop: 16 }}>
          <MiniBarChart
            title="Revenue by year"
            series={series}
            accessor="revenue"
            latestLabel={
              latestPoint?.revenue != null
                ? `${latestPoint.period}: ${formatCurrencyCr(latestPoint.revenue, grouping)}`
                : ""
            }
          />
          <MiniBarChart
            title="Net profit by year"
            series={series}
            accessor="netProfit"
            latestLabel={
              latestPoint?.netProfit != null
                ? `${latestPoint.period}: ${formatCurrencyCr(latestPoint.netProfit, grouping)}`
                : ""
            }
          />
        </div>
      )}
    </Card>
  );
}
