"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  hasObservedPrice,
  quoteObservationLabel,
  type QuoteObservation,
} from "@/lib/quotePresentation";
import { useAppSettings } from "@/components/Providers";
import { buildCsv, formatCurrencyCr, formatNumber } from "@/lib/format";
import {
  Card,
  EmptyState,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";

const METRIC_ROWS: Array<{
  label: string;
  better: "high" | "low" | "none";
  get: (d: any) => number | null;
  fmt: (v: number | null, grouping: "en-IN" | "en-US") => string;
}> = [
  {
    label: "Current Price (₹)",
    better: "none",
    get: (d) => Number(d.company?.current_price) || null,
    fmt: (v, g) => (v != null ? `₹ ${formatNumber(v, g)}` : "—"),
  },
  {
    label: "Market Cap (Cr)",
    better: "high",
    get: (d) => Number(d.company?.market_cap) || null,
    fmt: (v, g) => formatCurrencyCr(v, g),
  },
  {
    label: "Stock P/E",
    better: "low",
    get: (d) =>
      d.ttmRatios?.pe_ratio > 0 ? Number(d.ttmRatios.pe_ratio) : null,
    fmt: (v) => (v != null ? v.toFixed(2) : "N/M"),
  },
  {
    label: "Price to Book",
    better: "low",
    get: (d) =>
      d.ttmRatios?.price_to_book > 0 ? Number(d.ttmRatios.price_to_book) : null,
    fmt: (v) => (v != null ? v.toFixed(2) : "—"),
  },
  {
    label: "Dividend Yield %",
    better: "high",
    get: (d) =>
      d.ttmRatios?.dividend_yield != null
        ? Number(d.ttmRatios.dividend_yield)
        : null,
    fmt: (v) => (v != null ? `${v.toFixed(2)}%` : "—"),
  },
  {
    label: "ROCE %",
    better: "high",
    get: (d) => (d.ttmRatios?.roce != null ? Number(d.ttmRatios.roce) : null),
    fmt: (v) => (v != null ? `${v.toFixed(1)}%` : "—"),
  },
  {
    label: "ROE %",
    better: "high",
    get: (d) => (d.ttmRatios?.roe != null ? Number(d.ttmRatios.roe) : null),
    fmt: (v) => (v != null ? `${v.toFixed(1)}%` : "—"),
  },
  {
    label: "5Y Sales CAGR %",
    better: "high",
    get: (d) =>
      d.ttmRatios?.sales_growth_5yr != null
        ? Number(d.ttmRatios.sales_growth_5yr)
        : null,
    fmt: (v) => (v != null ? `${v.toFixed(1)}%` : "—"),
  },
  {
    label: "5Y Profit CAGR %",
    better: "high",
    get: (d) =>
      d.ttmRatios?.profit_growth_5yr != null
        ? Number(d.ttmRatios.profit_growth_5yr)
        : null,
    fmt: (v) => (v != null ? `${v.toFixed(1)}%` : "—"),
  },
  {
    label: "OPM %",
    better: "high",
    get: (d) =>
      d.ttmRatios?.opm_percent != null ? Number(d.ttmRatios.opm_percent) : null,
    fmt: (v) => (v != null ? `${v.toFixed(1)}%` : "—"),
  },
  {
    label: "Debt / Equity",
    better: "low",
    get: (d) =>
      d.ttmRatios?.debt_to_equity != null
        ? Number(d.ttmRatios.debt_to_equity)
        : null,
    fmt: (v) => (v != null ? v.toFixed(2) : "—"),
  },
];

function CompareInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const raw = sp.get("symbols") || "TCS,INFY,HCLTECH";
  const symbols = raw
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .slice(0, 4);
  const [draft, setDraft] = useState(symbols.join(","));
  const [addQuery, setAddQuery] = useState("");

  const addSearchQ = useQuery({
    queryKey: ["compare-add-search", addQuery],
    enabled: addQuery.trim().length >= 2 && symbols.length < 4,
    queryFn: () => api.searchCompanies(addQuery.trim()),
  });

  const addSymbol = (sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean || symbols.includes(clean) || symbols.length >= 4) return;
    const next = [...symbols, clean].join(",");
    setDraft(next);
    setAddQuery("");
    router.push(`/compare?symbols=${encodeURIComponent(next)}`);
  };

  const queries = useQueries({
    queries: symbols.map((sym) => ({
      queryKey: ["compare-company", sym],
      queryFn: () => api.getCompany(sym, "consolidated"),
    })),
  });

  const loaded = queries.map((q, i) => ({
    sym: symbols[i]!,
    data: q.data,
    isLoading: q.isLoading,
  }));

  const liveQuotesQ = useQuery({
    queryKey: ["compare-live-quotes", symbols.join(",")],
    enabled: symbols.length > 0,
    queryFn: async () => {
      const r = await fetch(
        `/api/v1/companies/live-quotes?symbols=${encodeURIComponent(symbols.join(","))}`,
      );
      if (!r.ok) return null;
      return r.json() as Promise<{
        marketOpen: boolean;
        quotes: Record<string, QuoteObservation>;
      }>;
    },
    refetchInterval: (q) => (q.state.data?.marketOpen ? 15_000 : 60_000),
  });

  const exportCsv = () => {
    const headers = ["Metric", ...symbols];
    const rows = METRIC_ROWS.map((row) => [
      row.label,
      ...loaded.map((item) => {
        const val = item.data ? row.get(item.data) : null;
        return val !== null && Number.isFinite(val) ? val : "";
      }),
    ]);
    const csv = buildCsv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `compare-${symbols.join("-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const normalizedSeries = useMemo(() => {
    const palette = ["#0F766E", "#0072B2", "#E69F00", "#9333EA"];
    const cutoff = new Date(Date.now() - 365 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return loaded
      .map((item, idx) => {
        const rawBars = (item.data?.priceHistory || [])
          .filter(
            (b: any) =>
              Number(b.close) > 0 &&
              String(b.date || "").slice(0, 10) >= cutoff,
          )
          .sort((a: any, b: any) =>
            String(a.date).localeCompare(String(b.date)),
          );
        if (rawBars.length < 2) return null;
        const base = Number(rawBars[0]!.close);
        const pts = rawBars.map((b: any) => ({
          date: String(b.date).slice(0, 10),
          idxVal: (Number(b.close) / base) * 100,
        }));
        return {
          sym: item.sym,
          color: palette[idx % palette.length]!,
          pts,
          endVal: pts[pts.length - 1]!.idxVal,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [loaded]);

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Side-by-Side Peer Compare"
        subtitle="Compare 2–4 companies as columns with best and worst values highlighted per metric."
        pills={[
          "Up to 4 Equities",
          "Best / Worst Highlights",
          "Visual Metric Bars",
        ]}
        motif="grid"
      />

      {liveQuotesQ.data && symbols.length > 0 && (
        <div
          className="section-gap"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          {symbols.map((sym) => {
            const lq = liveQuotesQ.data?.quotes?.[sym];
            const chg = hasObservedPrice(lq) ? (lq?.changePct ?? null) : null;
            return (
              <Card key={sym} surface>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Link
                    href={`/company/${sym}`}
                    className="mono"
                    style={{
                      fontWeight: 700,
                      color: "var(--accent)",
                      textDecoration: "none",
                    }}
                  >
                    {sym}
                  </Link>
                  <span
                    className="mono"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: "var(--muted)",
                    }}
                  >
                    {quoteObservationLabel(lq)}
                  </span>
                </div>
                <div
                  className="mono num"
                  style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}
                >
                  {hasObservedPrice(lq)
                    ? `₹${formatNumber(lq?.price, grouping, 2)}`
                    : "—"}
                </div>
                {chg !== null && (
                  <div
                    className="mono num"
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: chg >= 0 ? "var(--positive)" : "var(--negative)",
                    }}
                  >
                    {chg >= 0 ? "▲ +" : "▼ "}
                    {chg.toFixed(2)}%
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Card className="section-gap">
        <form
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = draft
              .split(",")
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean)
              .slice(0, 4)
              .join(",");
            if (cleaned)
              router.push(`/compare?symbols=${encodeURIComponent(cleaned)}`);
          }}
        >
          <label htmlFor="compareSymbols" style={{ fontWeight: 600 }}>
            Symbols (max 4):
          </label>
          <input
            id="compareSymbols"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            style={{
              height: 44,
              padding: "0 12px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              minWidth: 340,
              flex: "1 1 340px",
            }}
          />
          <button type="submit" className="btn btn-primary">
            Compare
          </button>
          {loaded.some((x) => x.data) && (
            <button type="button" className="btn" onClick={exportCsv}>
              Export CSV
            </button>
          )}
        </form>
        {symbols.length < 4 && (
          <div style={{ marginTop: 10, position: "relative", maxWidth: 360 }}>
            <input
              type="text"
              placeholder="+ Search company to add (e.g. HDFC, Reliance)..."
              value={addQuery}
              onChange={(e) => setAddQuery(e.target.value)}
              style={{
                width: "100%",
                height: 36,
                padding: "0 10px",
                border: "1px solid var(--border-strong)",
                borderRadius: 6,
                background: "var(--bg)",
                color: "var(--text)",
                fontSize: 13,
              }}
            />
            {addQuery.trim().length >= 2 &&
              (addSearchQ.data?.length ?? 0) > 0 && (
                <div
                  className="card"
                  style={{
                    position: "absolute",
                    top: "100%",
                    left: 0,
                    right: 0,
                    zIndex: 20,
                    marginTop: 4,
                    padding: 4,
                    maxHeight: 220,
                    overflowY: "auto",
                  }}
                >
                  {addSearchQ.data!.slice(0, 6).map((c) => (
                    <button
                      key={c.symbol}
                      type="button"
                      onClick={() => addSymbol(c.symbol)}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        width: "100%",
                        padding: "6px 8px",
                        background: "none",
                        border: "none",
                        textAlign: "left",
                        cursor: "pointer",
                        color: "var(--text)",
                        fontSize: 12,
                      }}
                    >
                      <strong className="mono">{c.symbol}</strong>
                      <span
                        style={{
                          color: "var(--muted)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          marginLeft: 8,
                        }}
                      >
                        {c.name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
          </div>
        )}
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            marginTop: 12,
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Preset Baskets:
          </span>
          {[
            { label: "IT Leaders", syms: "TCS,INFY,HCLTECH,WIPRO" },
            {
              label: "Banking Titans",
              syms: "SBIN,HDFCBANK,ICICIBANK,AXISBANK",
            },
            { label: "Energy & Infra", syms: "RELIANCE,NTPC,LT,ONGC" },
            { label: "Auto Majors", syms: "MARUTI,M&M,BAJAJ-AUTO,EICHERMOT" },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              className="btn-chip"
              onClick={() => {
                setDraft(b.syms);
                router.push(`/compare?symbols=${encodeURIComponent(b.syms)}`);
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
      </Card>

      {symbols.length === 0 ? (
        <EmptyState
          title="No companies selected"
          message="Enter 2–4 comma-separated NSE/BSE symbols above."
        />
      ) : queries.some((q) => q.isLoading) ? (
        <div style={{ display: "grid", gap: 10 }}>
          <p style={{ color: "var(--muted)", margin: 0 }}>
            Loading comparison for {symbols.join(", ")}...
          </p>
          <Skeleton height={300} />
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Metric</th>
                {loaded.map((item) => (
                  <th key={item.sym} scope="col">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <Link href={`/company/${item.sym}`} className="mono">
                        {item.sym}
                      </Link>
                      {symbols.length > 1 && (
                        <button
                          type="button"
                          className="btn-chip"
                          style={{ padding: "2px 7px", fontSize: 11 }}
                          aria-label={`Remove ${item.sym}`}
                          onClick={() => {
                            const remaining = symbols
                              .filter((s) => s !== item.sym)
                              .join(",");
                            setDraft(remaining);
                            router.push(
                              `/compare?symbols=${encodeURIComponent(remaining)}`,
                            );
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {item.data?.company?.sector && (
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 400,
                          color: "var(--muted)",
                        }}
                      >
                        {item.data.company.sector}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {METRIC_ROWS.map((row) => {
                const vals = loaded.map((item) =>
                  item.data ? row.get(item.data) : null,
                );
                const valid = vals.filter(
                  (v): v is number => v !== null && Number.isFinite(v),
                );
                const best =
                  row.better !== "none" && valid.length >= 2
                    ? row.better === "high"
                      ? Math.max(...valid)
                      : Math.min(...valid)
                    : null;
                const worst =
                  row.better !== "none" && valid.length >= 2
                    ? row.better === "high"
                      ? Math.min(...valid)
                      : Math.max(...valid)
                    : null;
                return (
                  <tr key={row.label}>
                    <th
                      scope="row"
                      style={{ textAlign: "left", fontWeight: 600 }}
                    >
                      {row.label}
                    </th>
                    {vals.map((val, idx) => {
                      const isBest =
                        best !== null && val === best && best !== worst;
                      const isWorst =
                        worst !== null && val === worst && best !== worst;
                      return (
                        <td key={loaded[idx]!.sym} className="mono">
                          <span
                            className={
                              isBest ? "val-pos" : isWorst ? "val-neg" : ""
                            }
                          >
                            {row.fmt(val, grouping)}
                          </span>
                          {isBest && <Tag tone="good">Best</Tag>}
                          {isWorst && <Tag tone="bad">Worst</Tag>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {normalizedSeries.length >= 2 && (
        <div style={{ marginTop: 20 }}>
          <Card>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
                  1Y Relative Price Performance (Base = 100)
                </h2>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Normalized EOD price trajectory over the last 12 months
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  flexWrap: "wrap",
                  fontSize: 12,
                }}
              >
                {normalizedSeries.map((s) => (
                  <span
                    key={s.sym}
                    className="mono"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        background: s.color,
                        display: "inline-block",
                      }}
                    />
                    <strong>{s.sym}</strong>
                    <span
                      style={{
                        color:
                          s.endVal >= 100
                            ? "var(--positive)"
                            : "var(--negative)",
                      }}
                    >
                      ({s.endVal >= 100 ? "+" : ""}
                      {(s.endVal - 100).toFixed(1)}%)
                    </span>
                  </span>
                ))}
              </div>
            </div>
            {(() => {
              const allVals = normalizedSeries.flatMap((s) =>
                s.pts.map((p) => p.idxVal),
              );
              const minV = Math.min(...allVals, 95);
              const maxV = Math.max(...allVals, 105);
              const span = Math.max(1, maxV - minV);
              const W = 720;
              const H = 180;
              const yFor = (v: number) =>
                H - 16 - ((v - minV) / span) * (H - 32);
              const baseY = yFor(100);
              return (
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  style={{ width: "100%", height: 190, display: "block" }}
                  role="img"
                  aria-label="Normalized 1Y relative price performance"
                >
                  <line
                    x1={0}
                    y1={baseY}
                    x2={W}
                    y2={baseY}
                    stroke="var(--border-strong)"
                    strokeDasharray="4 4"
                  />
                  {normalizedSeries.map((s) => {
                    const d = s.pts
                      .map((p, i) => {
                        const x =
                          (i / Math.max(1, s.pts.length - 1)) * (W - 20) + 10;
                        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${yFor(p.idxVal).toFixed(1)}`;
                      })
                      .join(" ");
                    return (
                      <path
                        key={s.sym}
                        d={d}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={2.2}
                      />
                    );
                  })}
                </svg>
              );
            })()}
          </Card>
        </div>
      )}

      {loaded.some((x) => x.data) && (
        <div style={{ marginTop: 20 }}>
          <Card className="section-gap">
            <h2
              className="serif-title"
              style={{ margin: "0 0 12px", fontSize: 20 }}
            >
              Visual Metric Comparison
            </h2>
            <div className="grid-2">
              {[
                {
                  title: "ROE % (Higher is better)",
                  unit: "%",
                  get: (d: any) =>
                    d.ttmRatios?.roe != null ? Number(d.ttmRatios.roe) : null,
                },
                {
                  title: "Stock P/E (Valuation multiple)",
                  unit: "x",
                  get: (d: any) =>
                    d.ttmRatios?.pe_ratio > 0
                      ? Number(d.ttmRatios.pe_ratio)
                      : null,
                },
              ].map((chart) => {
                const pts = loaded.map((item) => ({
                  sym: item.sym,
                  val: item.data ? chart.get(item.data) : null,
                }));
                const maxV = Math.max(
                  1,
                  ...pts.map((p) => Math.abs(p.val ?? 0)),
                );
                return (
                  <div
                    key={chart.title}
                    style={{
                      padding: 12,
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        marginBottom: 10,
                      }}
                    >
                      {chart.title}
                    </div>
                    <div style={{ display: "grid", gap: 8 }}>
                      {pts.map((p) => {
                        const pct =
                          p.val !== null
                            ? Math.max(
                                4,
                                Math.round((Math.abs(p.val) / maxV) * 100),
                              )
                            : 0;
                        return (
                          <div
                            key={p.sym}
                            style={{
                              display: "grid",
                              gridTemplateColumns: "92px 1fr 64px",
                              alignItems: "center",
                              gap: 8,
                            }}
                          >
                            <span
                              className="mono"
                              style={{ fontSize: 12, fontWeight: 600 }}
                            >
                              {p.sym}
                            </span>
                            <div
                              style={{
                                height: 10,
                                background: "var(--surface)",
                                borderRadius: 5,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  background: "var(--accent)",
                                  borderRadius: 5,
                                }}
                              />
                            </div>
                            <span
                              className="mono num"
                              style={{ fontSize: 12, textAlign: "right" }}
                            >
                              {p.val !== null
                                ? `${p.val.toFixed(1)}${chart.unit}`
                                : "—"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingTop: 32 }}>
          <Skeleton height={300} />
        </div>
      }
    >
      <CompareInner />
    </Suspense>
  );
}
