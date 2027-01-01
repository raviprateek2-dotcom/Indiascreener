"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAppSettings } from "@/components/Providers";
import {
  Card,
  ChartFrame,
  ErrorState,
  MetricTile,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import { formatCurrencyCr, formatNumber } from "@/lib/format";

interface SectorDetailResponse {
  sector: string;
  slug: string;
  page?: number;
  limit?: number;
  totalCompanies?: number;
  totalPages?: number;
  summary: {
    company_count: number;
    total_market_cap: string | number;
    median_pe: string | number | null;
    median_pb: string | number | null;
    median_roe: string | number | null;
    median_roce: string | number | null;
    median_div_yield: string | number | null;
    value_count: number;
    high_roe_count: number;
  } | null;
  marketBenchmark?: {
    median_pe: string | number | null;
    median_pb: string | number | null;
    median_roe: string | number | null;
    median_roce: string | number | null;
  } | null;
  subIndustries?: Array<{
    industry: string;
    company_count: number;
    median_pe: string | number | null;
    median_roe: string | number | null;
  }>;
  peBuckets?: {
    under15: number;
    from15to25: number;
    from25to40: number;
    above40: number;
  } | null;
  allSectors?: Array<{ sector: string; slug: string }>;
  companies: Array<Record<string, any>>;
}

export default function SectorStudyPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const { grouping } = useAppSettings();
  const [page, setPage] = useState(1);
  const [industry, setIndustry] = useState("ALL");

  const q = useQuery({
    queryKey: ["sector-detail", slug, page, industry],
    enabled: Boolean(slug),
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), limit: "50" });
      if (industry !== "ALL") qs.set("industry", industry);
      const r = await fetch(
        `/api/v1/companies/sectors/${encodeURIComponent(slug)}?${qs.toString()}`,
      );
      if (!r.ok) throw new Error(`Sector not found (${r.status})`);
      return r.json() as Promise<SectorDetailResponse>;
    },
  });

  if (q.isLoading) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <Skeleton height={360} />
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState
          message={(q.error as Error)?.message || "Failed to load sector"}
          onRetry={() => q.refetch()}
        />
      </div>
    );
  }

  const {
    sector,
    summary,
    marketBenchmark,
    subIndustries = [],
    peBuckets,
    allSectors = [],
    companies,
    totalCompanies,
    totalPages,
  } = q.data;
  const totalCount =
    totalCompanies ?? summary?.company_count ?? companies.length;
  const pagesCount = totalPages ?? 1;
  const top10 = companies.slice(0, 10);
  const maxMcap = Math.max(1, ...top10.map((c) => Number(c.market_cap || 0)));
  const top4Symbols = companies
    .slice(0, 4)
    .map((c) => c.symbol)
    .join(",");

  const scatterPoints = companies
    .slice(0, 15)
    .filter(
      (c) =>
        c.pe_ratio != null &&
        Number(c.pe_ratio) > 0 &&
        Number(c.pe_ratio) <= 80 &&
        c.roe != null &&
        Number(c.roe) >= -10 &&
        Number(c.roe) <= 60,
    );

  const peTotal = peBuckets
    ? Math.max(
        1,
        peBuckets.under15 +
          peBuckets.from15to25 +
          peBuckets.from25to40 +
          peBuckets.above40,
      )
    : 1;

  const secPe = summary?.median_pe != null ? Number(summary.median_pe) : null;
  const mktPe =
    marketBenchmark?.median_pe != null
      ? Number(marketBenchmark.median_pe)
      : null;
  const peDiffPct =
    secPe != null && mktPe != null && mktPe > 0
      ? Math.round(((secPe - mktPe) / mktPe) * 100)
      : null;

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title={`${sector} — Sector Intelligence`}
        subtitle="Outlier-filtered sector medians, sub-industry breakdown, ROE vs. P/E valuation quadrant, and full constituent directory."
        pills={[
          `${summary?.company_count ?? totalCount} Equities`,
          summary?.median_pe != null
            ? `Median P/E ${Number(summary.median_pe).toFixed(1)}x`
            : "Median P/E —",
          summary?.median_roe != null
            ? `Median ROE ${Number(summary.median_roe).toFixed(1)}%`
            : "Median ROE —",
        ]}
        motif="layers"
      />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <Link
            href="/sectors"
            className="link-accent"
            style={{ fontSize: 13 }}
          >
            ← All Sectoral Heatmaps
          </Link>
          {allSectors.length > 0 && (
            <select
              aria-label="Switch sector"
              value={slug}
              onChange={(e) => {
                setPage(1);
                setIndustry("ALL");
                router.push(`/sectors/${encodeURIComponent(e.target.value)}`);
              }}
              style={{
                height: 36,
                padding: "0 10px",
                borderRadius: 6,
                border: "1px solid var(--border-strong)",
                background: "var(--bg)",
                color: "var(--text)",
                fontSize: 13,
              }}
            >
              {allSectors.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.sector}
                </option>
              ))}
            </select>
          )}
        </div>
        {top4Symbols && (
          <Link
            href={`/compare?symbols=${encodeURIComponent(top4Symbols)}`}
            className="btn btn-primary btn-sm"
            style={{ textDecoration: "none" }}
          >
            Compare Top 4 Leaders →
          </Link>
        )}
      </div>

      {summary && (
        <div className="grid-3 section-gap">
          <MetricTile
            label="Companies"
            value={String(summary.company_count)}
            source="Core DB"
            asOf="Latest"
          />
          <MetricTile
            label="Total Market Cap"
            value={formatCurrencyCr(
              Number(summary.total_market_cap || 0),
              grouping,
            )}
            source="NSE/BSE"
            asOf="Latest EOD"
          />
          <MetricTile
            label="Median P/E vs Market"
            value={secPe != null ? `${secPe.toFixed(1)}x` : "—"}
            delta={peDiffPct}
            source={mktPe != null ? `Mkt ${mktPe.toFixed(1)}x` : "XBRL TTM"}
            asOf="Latest"
          />
          <MetricTile
            label="Median P/B"
            value={
              summary.median_pb != null
                ? Number(summary.median_pb).toFixed(2)
                : "—"
            }
            source="XBRL"
            asOf="Latest"
          />
          <MetricTile
            label="Median ROE"
            value={
              summary.median_roe != null
                ? `${Number(summary.median_roe).toFixed(1)}%`
                : "—"
            }
            source="XBRL"
            asOf="Latest"
          />
          <MetricTile
            label="High ROE (≥15%) / Value (P/E ≤20)"
            value={`${summary.high_roe_count} / ${summary.value_count}`}
            source="Screener"
            asOf="Latest"
          />
        </div>
      )}

      {/* ROE vs P/E Valuation Quadrant + P/E Distribution */}
      <div className="grid-2 section-gap">
        {scatterPoints.length >= 3 && (
          <Card>
            <h2
              className="serif-title"
              style={{ margin: "0 0 4px", fontSize: 18 }}
            >
              Valuation Quadrant: P/E vs. ROE % (Top Leaders)
            </h2>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: 12,
                color: "var(--muted)",
              }}
            >
              Top-left = High ROE (&ge;15%) at reasonable P/E (&le;25x). Click
              any dot to open company.
            </p>
            <svg
              viewBox="0 0 420 220"
              style={{
                width: "100%",
                height: 220,
                background: "var(--surface)",
                borderRadius: 6,
                border: "1px solid var(--border)",
              }}
            >
              {/* Quadrant crosshair lines at P/E=25, ROE=15 */}
              <line
                x1={38 + (25 / 80) * 362}
                y1={14}
                x2={38 + (25 / 80) * 362}
                y2={192}
                stroke="var(--border-strong)"
                strokeDasharray="4 4"
              />
              <line
                x1={38}
                y1={192 - ((15 + 10) / 70) * 178}
                x2={400}
                y2={192 - ((15 + 10) / 70) * 178}
                stroke="var(--border-strong)"
                strokeDasharray="4 4"
              />
              <text
                x="44"
                y="26"
                fontSize="9"
                fill="var(--positive)"
                fontWeight="700"
              >
                High ROE / Value
              </text>
              <text x="310" y="26" fontSize="9" fill="var(--muted)">
                High ROE / Growth
              </text>
              <text x="44" y="186" fontSize="9" fill="var(--muted)">
                Low ROE / Low P/E
              </text>
              <text x="190" y="212" fontSize="9" fill="var(--muted)">
                P/E Ratio (0 – 80x) →
              </text>
              {scatterPoints.map((pt) => {
                const x = 38 + (Math.min(80, Number(pt.pe_ratio)) / 80) * 362;
                const y =
                  192 -
                  ((Math.max(-10, Math.min(60, Number(pt.roe))) + 10) / 70) *
                    178;
                const isSweetSpot =
                  Number(pt.roe) >= 15 && Number(pt.pe_ratio) <= 25;
                return (
                  <g
                    key={pt.symbol}
                    style={{ cursor: "pointer" }}
                    onClick={() => router.push(`/company/${pt.symbol}`)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={5.5}
                      fill={isSweetSpot ? "var(--positive)" : "var(--accent)"}
                      opacity={0.85}
                    />
                    <text
                      x={x + 7}
                      y={y + 3}
                      fontSize="9"
                      fill="var(--text)"
                      fontFamily="var(--font-mono)"
                    >
                      {pt.symbol}
                    </text>
                  </g>
                );
              })}
            </svg>
          </Card>
        )}

        {peBuckets && (
          <Card>
            <h2
              className="serif-title"
              style={{ margin: "0 0 4px", fontSize: 18 }}
            >
              P/E Valuation Distribution
            </h2>
            <p
              style={{
                margin: "0 0 14px",
                fontSize: 12,
                color: "var(--muted)",
              }}
            >
              Spread of positive-earnings companies across valuation multiples.
            </p>
            <div style={{ display: "grid", gap: 12 }}>
              {[
                {
                  label: "Deep Value (< 15x P/E)",
                  count: peBuckets.under15,
                  color: "var(--positive)",
                },
                {
                  label: "Reasonable (15x – 25x P/E)",
                  count: peBuckets.from15to25,
                  color: "var(--accent)",
                },
                {
                  label: "Growth Premium (25x – 40x P/E)",
                  count: peBuckets.from25to40,
                  color: "var(--warning)",
                },
                {
                  label: "High Multiple (> 40x P/E)",
                  count: peBuckets.above40,
                  color: "var(--negative)",
                },
              ].map((b) => {
                const pct = Math.round((b.count / peTotal) * 100);
                return (
                  <div key={b.label}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 12,
                        marginBottom: 4,
                      }}
                    >
                      <span>{b.label}</span>
                      <span className="mono">
                        {b.count} ({pct}%)
                      </span>
                    </div>
                    <div
                      style={{
                        height: 10,
                        borderRadius: 999,
                        background: "var(--surface)",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          height: "100%",
                          background: b.color,
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* Sub-Industry Breakdown */}
      {subIndustries.length > 0 && (
        <Card className="section-gap">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 19 }}>
              Sub-Industries ({subIndustries.length})
            </h2>
            {industry !== "ALL" && (
              <button
                type="button"
                className="btn-chip active"
                onClick={() => {
                  setIndustry("ALL");
                  setPage(1);
                }}
              >
                Showing: {industry} ×
              </button>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {subIndustries.map((sub) => (
              <button
                key={sub.industry}
                type="button"
                className={`btn-chip ${industry === sub.industry ? "active" : ""}`}
                onClick={() => {
                  setIndustry(industry === sub.industry ? "ALL" : sub.industry);
                  setPage(1);
                }}
              >
                {sub.industry} ({sub.company_count}) · P/E{" "}
                {sub.median_pe != null ? Number(sub.median_pe).toFixed(1) : "—"}
              </button>
            ))}
          </div>
        </Card>
      )}

      {top10.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <ChartFrame
            title={`Top 10 ${sector} Leaders by Market Capitalisation`}
            takeaway={`Largest constituent: ${top10[0]?.name || top10[0]?.symbol} (${formatCurrencyCr(Number(top10[0]?.market_cap || 0), grouping)})`}
            source="NSE / BSE EOD"
            asOf="Latest"
            csvFilename={`${slug}-top10.csv`}
            headers={[
              "Symbol",
              "Name",
              "Price",
              "Market Cap Cr",
              "P/E",
              "P/B",
              "ROE %",
            ]}
            rows={companies.map((c) => [
              c.symbol,
              c.name,
              c.current_price,
              c.market_cap,
              c.pe_ratio,
              c.price_to_book,
              c.roe,
            ])}
          >
            <div style={{ display: "grid", gap: 8 }}>
              {top10.map((c) => {
                const mcap = Number(c.market_cap || 0);
                const pct = Math.max(4, Math.round((mcap / maxMcap) * 100));
                return (
                  <div
                    key={c.symbol}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "110px 1fr 120px",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Link
                      href={`/company/${c.symbol}`}
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: "var(--accent)",
                        fontSize: 12,
                        textDecoration: "none",
                      }}
                    >
                      {c.symbol}
                    </Link>
                    <div
                      style={{
                        height: 12,
                        background: "var(--surface)",
                        borderRadius: 6,
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          background: "var(--accent)",
                          borderRadius: 6,
                        }}
                      />
                    </div>
                    <span
                      className="mono num"
                      style={{ fontSize: 12, textAlign: "right" }}
                    >
                      {formatCurrencyCr(mcap, grouping)}
                    </span>
                  </div>
                );
              })}
            </div>
          </ChartFrame>
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <Card>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
                Constituents ({totalCount})
              </h2>
              {industry !== "ALL" && <Tag>{industry}</Tag>}
            </div>
            {pagesCount > 1 && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  fontSize: 13,
                }}
              >
                <button
                  type="button"
                  className="btn-chip"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ← Previous
                </button>
                <span className="mono" style={{ color: "var(--muted)" }}>
                  Page {page} of {pagesCount}
                </span>
                <button
                  type="button"
                  className="btn-chip"
                  disabled={page >= pagesCount}
                  onClick={() => setPage((p) => Math.min(pagesCount, p + 1))}
                >
                  Next →
                </button>
              </div>
            )}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Company</th>
                  <th>Industry</th>
                  <th className="num">Price ₹</th>
                  <th className="num">MCap Cr</th>
                  <th className="num">P/E</th>
                  <th className="num">P/B</th>
                  <th className="num">ROE %</th>
                  <th className="num">ROCE %</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.symbol}>
                    <td>
                      <Link
                        href={`/company/${c.symbol}`}
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color: "var(--accent)",
                          textDecoration: "none",
                        }}
                      >
                        {c.symbol}
                      </Link>
                    </td>
                    <td>{c.name}</td>
                    <td style={{ fontSize: 12, color: "var(--muted)" }}>
                      {c.industry || "—"}
                    </td>
                    <td className="num mono">
                      {formatNumber(c.current_price, grouping, 2)}
                    </td>
                    <td className="num mono">
                      {formatNumber(c.market_cap, grouping, 0)}
                    </td>
                    <td className="num mono">
                      {c.pe_ratio != null ? Number(c.pe_ratio).toFixed(1) : "—"}
                    </td>
                    <td className="num mono">
                      {c.price_to_book != null
                        ? Number(c.price_to_book).toFixed(2)
                        : "—"}
                    </td>
                    <td className="num mono">
                      {c.roe != null ? `${Number(c.roe).toFixed(1)}%` : "—"}
                    </td>
                    <td className="num mono">
                      {c.roce != null ? `${Number(c.roce).toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
