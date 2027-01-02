"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAppSettings } from "@/components/Providers";
import {
  Card,
  CardMotif,
  ChartFrame,
  ErrorState,
  PageHeroBand,
  Skeleton,
} from "@/components/Primitives";
import { getSectorVisualTheme } from "@/lib/visualThemes";
import { formatCurrencyCr } from "@/lib/format";

interface SectorRow {
  sector: string;
  slug: string;
  company_count: number;
  total_market_cap: string | number;
  mcap_share_pct: number;
  median_pe: string | number | null;
  median_pb: string | number | null;
  median_roe: string | number | null;
  median_roce: string | number | null;
  median_div_yield: string | number | null;
  topCompanies?: Array<{ symbol: string; name: string }>;
}

function heatColor(roeVal: number | null): { bg: string; border: string } {
  if (roeVal === null) return { bg: "var(--surface)", border: "var(--border)" };
  if (roeVal >= 15)
    return {
      bg: "rgba(15, 118, 110, 0.14)",
      border: "rgba(15, 118, 110, 0.45)",
    };
  if (roeVal >= 10)
    return { bg: "rgba(0, 114, 178, 0.10)", border: "rgba(0, 114, 178, 0.35)" };
  return { bg: "rgba(230, 159, 0, 0.12)", border: "rgba(230, 159, 0, 0.40)" };
}

export default function SectorsPage() {
  const { grouping } = useAppSettings();
  const sectorsQ = useQuery({
    queryKey: ["sectors-all-v2"],
    queryFn: async () => {
      const r = await fetch("/api/v1/companies/sectors/all");
      if (!r.ok) throw new Error(`Failed to load sectors (${r.status})`);
      return r.json() as Promise<SectorRow[]>;
    },
  });

  const rows = sectorsQ.data || [];

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Sectoral Heatmaps & Valuation Study"
        subtitle="Outlier-filtered sector medians (PERCENTILE_CONT(0.5)) sized by Market Cap share and shaded by Median ROE."
        pills={[
          "13 Canonical Sectors",
          "Outlier-Filtered Medians",
          "CSV Export",
        ]}
        motif="layers"
      />

      {sectorsQ.isLoading ? (
        <Skeleton height={340} />
      ) : sectorsQ.isError ? (
        <ErrorState
          message={(sectorsQ.error as Error).message}
          onRetry={() => sectorsQ.refetch()}
        />
      ) : (
        <>
          <ChartFrame
            title="India Equity Market-Cap Heatmap by Canonical Sector"
            takeaway="Tile width/weight reflects share of total listed market cap; color reflects median ROE (Teal ≥ 15%, Blue 10–15%, Amber < 10%). Click any sector for a deep study."
            source="NSE / BSE XBRL & Bhavcopy"
            asOf="Latest EOD"
            csvFilename="indiscreener-sectors.csv"
            headers={[
              "Sector",
              "Companies",
              "MCap Share %",
              "Total MCap Cr",
              "Median P/E",
              "Median P/B",
              "Median ROE %",
              "Median ROCE %",
            ]}
            rows={rows.map((s) => [
              s.sector,
              s.company_count,
              s.mcap_share_pct,
              s.total_market_cap,
              s.median_pe ?? "",
              s.median_pb ?? "",
              s.median_roe ?? "",
              s.median_roce ?? "",
            ])}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {rows.map((sec) => {
                const roe =
                  sec.median_roe != null ? Number(sec.median_roe) : null;
                const pe = sec.median_pe != null ? Number(sec.median_pe) : null;
                const tone = heatColor(roe);
                const { theme, motif } = getSectorVisualTheme(sec.sector);
                const flexGrow = Math.max(
                  1,
                  Math.round(sec.mcap_share_pct || 1),
                );
                return (
                  <Link
                    key={sec.slug}
                    href={`/sectors/${encodeURIComponent(sec.slug)}`}
                    className={`card feature-card heatmap-tile ${theme}`}
                    style={{
                      flex: `${flexGrow} 1 220px`,
                      minHeight: 120,
                      textDecoration: "none",
                      color: "inherit",
                      borderColor: tone.border,
                    }}
                  >
                    <CardMotif kind={motif} />
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: 15 }}>{sec.sector}</strong>
                      <span
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: "var(--muted)",
                          flexShrink: 0,
                        }}
                      >
                        {sec.mcap_share_pct.toFixed(1)}%
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 10,
                        flexWrap: "nowrap",
                        fontSize: 12,
                        whiteSpace: "nowrap",
                      }}
                    >
                      <span>
                        P/E{" "}
                        <strong className="mono">
                          {pe !== null ? pe.toFixed(1) : "—"}
                        </strong>
                      </span>
                      <span>
                        ROE{" "}
                        <strong className="mono">
                          {roe !== null ? `${roe.toFixed(1)}%` : "—"}
                        </strong>
                      </span>
                      <span style={{ color: "var(--muted)" }}>
                        {sec.company_count} cos
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </ChartFrame>

          <div style={{ marginTop: 20 }}>
            <Card className="section-gap">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <div>
                  <h2
                    className="serif-title"
                    style={{ margin: 0, fontSize: 20 }}
                  >
                    Sector Valuation vs. Quality Quadrant (Median P/E vs. Median
                    ROE)
                  </h2>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    Top-left quadrant = high ROE at lower P/E multiples; bubble
                    size reflects market-cap share.
                  </div>
                </div>
              </div>
              {(() => {
                const pts = rows
                  .filter(
                    (s) =>
                      s.median_pe != null &&
                      s.median_roe != null &&
                      Number(s.median_pe) > 0,
                  )
                  .map((s) => ({
                    slug: s.slug,
                    label: s.sector.split("&")[0]!.trim(),
                    pe: Number(s.median_pe),
                    roe: Number(s.median_roe),
                    share: Math.max(1, s.mcap_share_pct || 1),
                  }));
                if (pts.length < 2) return null;
                const minPe = Math.min(...pts.map((p) => p.pe)) * 0.9;
                const maxPe = Math.max(...pts.map((p) => p.pe)) * 1.08;
                const minRoe = Math.min(...pts.map((p) => p.roe), 5);
                const maxRoe = Math.max(...pts.map((p) => p.roe)) * 1.1;
                const W = 720;
                const H = 240;
                const padL = 44;
                const padB = 28;
                const padT = 16;
                const padR = 20;
                const xFor = (pe: number) =>
                  padL +
                  ((pe - minPe) / Math.max(1, maxPe - minPe)) *
                    (W - padL - padR);
                const yFor = (roe: number) =>
                  H -
                  padB -
                  ((roe - minRoe) / Math.max(1, maxRoe - minRoe)) *
                    (H - padT - padB);
                const midX = xFor((minPe + maxPe) / 2);
                const midY = yFor((minRoe + maxRoe) / 2);
                return (
                  <svg
                    viewBox={`0 0 ${W} ${H}`}
                    style={{ width: "100%", height: 250, display: "block" }}
                    role="img"
                    aria-label="Sector Median P/E vs Median ROE scatter"
                  >
                    <line
                      x1={padL}
                      y1={midY}
                      x2={W - padR}
                      y2={midY}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                    />
                    <line
                      x1={midX}
                      y1={padT}
                      x2={midX}
                      y2={H - padB}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                    />
                    <text x={padL} y={H - 8} fontSize={10} fill="var(--muted)">
                      Low P/E ({minPe.toFixed(0)}x)
                    </text>
                    <text
                      x={W - padR - 70}
                      y={H - 8}
                      fontSize={10}
                      fill="var(--muted)"
                    >
                      High P/E ({maxPe.toFixed(0)}x)
                    </text>
                    <text x={4} y={padT + 10} fontSize={10} fill="var(--muted)">
                      {maxRoe.toFixed(0)}% ROE
                    </text>
                    {pts.map((p, idx) => {
                      const cx = xFor(p.pe);
                      const cy = yFor(p.roe);
                      const r = Math.max(
                        5,
                        Math.min(18, Math.sqrt(p.share) * 3.5),
                      );
                      const color =
                        p.roe >= 15
                          ? "#0F766E"
                          : p.roe >= 10
                            ? "#0072B2"
                            : "#E69F00";
                      const placeBelow = idx % 2 === 1;
                      const labelY = placeBelow ? cy + r + 11 : cy - r - 4;
                      return (
                        <g key={p.slug}>
                          <title>{`${p.label}: Median P/E ${p.pe.toFixed(1)}x, Median ROE ${p.roe.toFixed(1)}%, MCap Share ${p.share.toFixed(1)}%`}</title>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill={color}
                            fillOpacity={0.25}
                            stroke={color}
                            strokeWidth={1.6}
                          />
                          <text
                            x={cx}
                            y={labelY}
                            textAnchor="middle"
                            fontSize={9.5}
                            fill="var(--text-secondary)"
                          >
                            {p.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </Card>
          </div>

          <div style={{ marginTop: 20 }}>
            <Card className="section-gap">
              <h2
                className="serif-title"
                style={{ margin: "0 0 12px", fontSize: 20 }}
              >
                Sector Medians &amp; Leaders ({rows.length} sectors)
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Sector</th>
                      <th className="num">Companies</th>
                      <th className="num">MCap Share</th>
                      <th className="num">Total MCap</th>
                      <th className="num">Med P/E</th>
                      <th className="num">Med P/B</th>
                      <th className="num">Med ROE</th>
                      <th className="num">Med ROCE</th>
                      <th>Top Leaders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((s) => (
                      <tr key={s.slug}>
                        <td>
                          <Link
                            href={`/sectors/${encodeURIComponent(s.slug)}`}
                            style={{
                              fontWeight: 700,
                              color: "var(--accent)",
                              textDecoration: "none",
                            }}
                          >
                            {s.sector}
                          </Link>
                        </td>
                        <td className="num mono">{s.company_count}</td>
                        <td className="num mono">
                          {s.mcap_share_pct.toFixed(1)}%
                        </td>
                        <td
                          className="num mono"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          {formatCurrencyCr(
                            Number(s.total_market_cap || 0),
                            grouping,
                          )}
                        </td>
                        <td className="num mono">
                          {s.median_pe != null
                            ? Number(s.median_pe).toFixed(1)
                            : "—"}
                        </td>
                        <td className="num mono">
                          {s.median_pb != null
                            ? Number(s.median_pb).toFixed(2)
                            : "—"}
                        </td>
                        <td className="num mono">
                          {s.median_roe != null
                            ? `${Number(s.median_roe).toFixed(1)}%`
                            : "—"}
                        </td>
                        <td className="num mono">
                          {s.median_roce != null
                            ? `${Number(s.median_roce).toFixed(1)}%`
                            : "—"}
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              gap: 4,
                              flexWrap: "wrap",
                            }}
                          >
                            {(s.topCompanies || []).slice(0, 3).map((tc) => (
                              <Link
                                key={tc.symbol}
                                href={`/company/${tc.symbol}`}
                                className="btn-chip mono"
                                style={{ textDecoration: "none", fontSize: 11 }}
                              >
                                {tc.symbol}
                              </Link>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
