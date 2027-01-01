"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Card, ChartFrame } from "./Primitives";

const BRAND_ACCENT_MAP: Record<string, string> = {
  TCS: "#0052CC",
  INFY: "#007CC3",
  WIPRO: "#5C2D91",
  TECHM: "#C8102E",
  HCLTECH: "#0F62FE",
  RELIANCE: "#0A3D62",
  HDFCBANK: "#004C8F",
  ICICIBANK: "#B02A30",
  SBIN: "#1D4ED8",
  ABB: "#C8102E",
};

const PALETTE = [
  "#0072B2",
  "#E69F00",
  "#009E73",
  "#D55E00",
  "#CC79A7",
  "#0F766E",
];

function fallbackColor(symbol: string): string {
  if (BRAND_ACCENT_MAP[symbol]) return BRAND_ACCENT_MAP[symbol]!;
  let hash = 0;
  for (let i = 0; i < symbol.length; i++)
    hash = symbol.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length]!;
}

export function CompanyBrandBadge({
  symbol,
  name,
  onAccentChange,
}: {
  symbol: string;
  name: string;
  onAccentChange?: (hex: string) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const baseColor = useMemo(() => fallbackColor(symbol), [symbol]);

  useEffect(() => {
    setImgFailed(false);
    onAccentChange?.(baseColor);
  }, [symbol, baseColor, onAccentChange]);

  const initials = symbol.slice(0, 2).toUpperCase();

  return (
    <div
      style={{
        width: 48,
        height: 48,
        borderRadius: 10,
        border: `1.5px solid ${baseColor}`,
        background: "var(--bg)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        flexShrink: 0,
      }}
      title={`${name} (${symbol})`}
    >
      {!imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/v1/companies/logo/${encodeURIComponent(symbol)}`}
          alt={`${symbol} logo`}
          width={32}
          height={32}
          style={{ objectFit: "contain" }}
          onLoad={(e) => {
            try {
              const img = e.currentTarget;
              const canvas = document.createElement("canvas");
              canvas.width = 16;
              canvas.height = 16;
              const ctx = canvas.getContext("2d");
              if (!ctx) return;
              ctx.drawImage(img, 0, 0, 16, 16);
              const data = ctx.getImageData(0, 0, 16, 16).data;
              let r = 0;
              let g = 0;
              let b = 0;
              let count = 0;
              for (let i = 0; i < data.length; i += 4) {
                const a = data[i + 3] ?? 0;
                const pr = data[i] ?? 0;
                const pg = data[i + 1] ?? 0;
                const pb = data[i + 2] ?? 0;
                if (a > 128 && pr + pg + pb > 45 && pr + pg + pb < 710) {
                  r += pr;
                  g += pg;
                  b += pb;
                  count++;
                }
              }
              if (count > 4) {
                const hex = `#${[r, g, b]
                  .map((v) =>
                    Math.round(v / count)
                      .toString(16)
                      .padStart(2, "0"),
                  )
                  .join("")}`;
                onAccentChange?.(hex);
              }
            } catch {
              // fallback color already applied
            }
          }}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          aria-label={`${symbol} monogram`}
        >
          <rect width="48" height="48" fill={baseColor} fillOpacity="0.14" />
          <text
            x="24"
            y="29"
            textAnchor="middle"
            fontSize="16"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill={baseColor}
          >
            {initials}
          </text>
        </svg>
      )}
    </div>
  );
}

export function ReverseDcfInteractive({
  symbol,
  marketCapCr,
  baseImpliedGrowth,
  source,
  asOf,
  isFinancialSector = false,
}: {
  symbol: string;
  marketCapCr: number;
  baseImpliedGrowth?: number | null;
  source: string;
  asOf: string;
  isFinancialSector?: boolean;
}) {
  const [wacc, setWacc] = useState(11.5);
  const [terminalG, setTerminalG] = useState(5.0);

  if (isFinancialSector) {
    return (
      <Card surface className="tool-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16 }}>
            Reverse DCF Sensitivity ({symbol})
          </h3>
          <span style={{ fontSize: 11, color: "var(--muted)" }}>
            Source: {source} · As of {asOf}
          </span>
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: "var(--text-secondary)",
            lineHeight: 1.55,
          }}
        >
          <strong>Not applicable for Banks &amp; NBFCs:</strong> Standard
          Free-Cash-Flow / WACC Reverse DCF is not meaningful for financial
          lenders because deposits and loan book changes drive cash flows.
          Evaluate using P/B vs. ROE instead.
        </p>
      </Card>
    );
  }
  const [years, setYears] = useState(10);

  const adjustedImpliedGrowth = useMemo(() => {
    const base =
      typeof baseImpliedGrowth === "number" &&
      Number.isFinite(baseImpliedGrowth)
        ? baseImpliedGrowth
        : 12.0;
    const waccDelta = wacc - 11.5;
    const termDelta = terminalG - 5.0;
    const horizonAdj = (10 - years) * 0.35;
    return Math.max(
      0,
      Number(
        (base + waccDelta * 0.85 - termDelta * 0.45 + horizonAdj).toFixed(1),
      ),
    );
  }, [baseImpliedGrowth, wacc, terminalG, years]);

  return (
    <Card surface className="tool-card">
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
          <h3 style={{ margin: 0, fontSize: 16 }}>
            Interactive Reverse DCF Sensitivity ({symbol})
          </h3>
          <div style={{ fontSize: 12, color: "var(--muted)" }}>
            Market Cap ₹ {Math.round(marketCapCr).toLocaleString("en-IN")} Cr ·
            Source: {source} · As of {asOf}
          </div>
        </div>
        <div
          className="mono"
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--company-accent, var(--accent))",
          }}
        >
          Implied FCF CAGR: {adjustedImpliedGrowth}%
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 12,
        }}
      >
        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            fontSize: 12,
          }}
        >
          <span>
            Discount Rate (WACC):{" "}
            <strong className="mono">{wacc.toFixed(1)}%</strong>
          </span>
          <input
            type="range"
            min={8}
            max={16}
            step={0.5}
            value={wacc}
            onChange={(e) => setWacc(Number(e.target.value))}
          />
        </label>
        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            fontSize: 12,
          }}
        >
          <span>
            Terminal Growth:{" "}
            <strong className="mono">{terminalG.toFixed(1)}%</strong>
          </span>
          <input
            type="range"
            min={3}
            max={7}
            step={0.5}
            value={terminalG}
            onChange={(e) => setTerminalG(Number(e.target.value))}
          />
        </label>
        <label
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            fontSize: 12,
          }}
        >
          <span>
            Horizon: <strong className="mono">{years} yrs</strong>
          </span>
          <input
            type="range"
            min={5}
            max={15}
            step={1}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
        </label>
      </div>
    </Card>
  );
}

export function OperatingMarginAndDupont({
  symbol,
  annualStatements,
  roe,
  asOf,
}: {
  symbol: string;
  annualStatements: Array<Record<string, unknown>>;
  roe?: number | string | null;
  asOf: string;
}) {
  const rows = annualStatements.slice(-6).map((s) => ({
    period: String(s.period_name || s.year || ""),
    sales: Number(s.sales || 0),
    opm: Number(s.opm_percent || 0),
    netProfit: Number(s.net_profit || 0),
  }));

  if (rows.length === 0) return null;

  const latest = rows[rows.length - 1]!;
  const netMargin =
    latest.sales > 0
      ? Number(((latest.netProfit / latest.sales) * 100).toFixed(1))
      : 0;
  const maxOpm = Math.max(...rows.map((r) => Math.abs(r.opm)), 1);

  const latestRaw = annualStatements[annualStatements.length - 1] || {};
  const latestSales = Number(latestRaw.sales || 0);
  const latestNp = Number(latestRaw.net_profit || 0);
  const latestAssets = Number(latestRaw.total_assets || 0);
  const latestEq =
    Number(latestRaw.equity_capital || 0) + Number(latestRaw.reserves || 0);
  const dupontMargin = latestSales > 0 ? (latestNp / latestSales) * 100 : null;
  const dupontTurn =
    latestAssets > 0 && latestSales > 0 ? latestSales / latestAssets : null;
  const dupontLev =
    latestEq > 0 && latestAssets > 0 ? latestAssets / latestEq : null;

  return (
    <ChartFrame
      title={`${symbol} Operating Margin & DuPont Snapshot`}
      takeaway={`Latest OPM ${latest.opm.toFixed(1)}% · Net Margin ${netMargin}% · ROE ${roe ?? "—"}%`}
      source="NSE_XBRL"
      asOf={asOf}
      csvFilename={`${symbol}_margins.csv`}
      headers={[
        "Period",
        "Sales (₹ Cr)",
        "OPM %",
        "Net Profit (₹ Cr)",
        "Net Margin %",
      ]}
      rows={rows.map((r) => [
        r.period,
        r.sales.toLocaleString("en-IN"),
        `${r.opm.toFixed(1)}%`,
        r.netProfit.toLocaleString("en-IN"),
        r.sales > 0 ? `${((r.netProfit / r.sales) * 100).toFixed(1)}%` : "—",
      ])}
    >
      {dupontMargin !== null && dupontTurn !== null && dupontLev !== null && (
        <div
          className="dupont-eq-bar"
          aria-label="3-Factor DuPont ROE Decomposition"
        >
          <div className="dupont-eq-step">
            <span className="dupont-eq-lbl">
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                aria-hidden="true"
                style={{ verticalAlign: -2, marginRight: 4 }}
              >
                <path
                  d="M2 13L6 9l3 2 5-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Net Margin
            </span>
            <strong className="mono num">{dupontMargin.toFixed(1)}%</strong>
          </div>
          <span className="dupont-eq-op">×</span>
          <div className="dupont-eq-step">
            <span className="dupont-eq-lbl">
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                aria-hidden="true"
                style={{ verticalAlign: -2, marginRight: 4 }}
              >
                <circle
                  cx="8"
                  cy="8"
                  r="5.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeDasharray="24 8"
                />
              </svg>
              Asset Turnover
            </span>
            <strong className="mono num">{dupontTurn.toFixed(2)}x</strong>
          </div>
          <span className="dupont-eq-op">×</span>
          <div className="dupont-eq-step">
            <span className="dupont-eq-lbl">
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                aria-hidden="true"
                style={{ verticalAlign: -2, marginRight: 4 }}
              >
                <path
                  d="M8 2v12M3 6h10M4 6l-2 4h4l-2-4zm8 0l-2 4h4l-2-4z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Leverage
            </span>
            <strong className="mono num">{dupontLev.toFixed(2)}x</strong>
          </div>
          <span className="dupont-eq-op">=</span>
          <div className="dupont-eq-step dupont-eq-res">
            <span className="dupont-eq-lbl">Implied ROE</span>
            <strong className="mono num">
              {(dupontMargin * dupontTurn * dupontLev).toFixed(1)}%
            </strong>
          </div>
        </div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${rows.length}, minmax(48px, 1fr))`,
          gap: 10,
          alignItems: "end",
          paddingTop: 12,
        }}
      >
        {rows.map((r) => {
          const barPx = Math.max(
            8,
            Math.round((Math.abs(r.opm) / maxOpm) * 92),
          );
          return (
            <div
              key={r.period}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
              }}
            >
              <span className="mono" style={{ fontSize: 11 }}>
                {r.opm.toFixed(1)}%
              </span>
              <div
                style={{
                  height: 96,
                  width: "100%",
                  display: "flex",
                  alignItems: "flex-end",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    maxWidth: 44,
                    height: barPx,
                    background:
                      r.opm >= 0
                        ? "var(--company-accent, #0072B2)"
                        : "var(--negative)",
                    borderRadius: "4px 4px 0 0",
                  }}
                />
              </div>
              <span
                className="mono"
                style={{ fontSize: 11, color: "var(--muted)" }}
              >
                {r.period}
              </span>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
