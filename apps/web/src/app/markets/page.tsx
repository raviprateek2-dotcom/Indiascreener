"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppSettings } from "@/components/Providers";
import { formatNumber, formatPercent, formatSignedDelta } from "@/lib/format";
import {
  Card,
  DataTable,
  ErrorState,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import {
  MarketDerivatives,
  MarketFlows,
  MarketIndices,
  MarketPrimary,
} from "@/components/MarketResearchViews";
import { MarketBacktest } from "@/components/MarketBacktest";
import {
  MARKET_VIEWS,
  marketViewFromHash,
  type MarketView,
} from "@/lib/marketViews";
import styles from "@/components/Markets.module.css";

function subscribeToMarketView(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function getMarketView() {
  return marketViewFromHash(window.location.hash);
}

function normalizeClientName(name: string): string {
  return name
    .replace(/\s+\.\s*/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

type IndexQuote = {
  symbol: string;
  name: string;
  value: number | null;
  change?: number | null;
  percentChange?: number | null;
  change_points?: number | null;
  change_percent?: number | null;
};

type SectorSnapshot = {
  sector: string;
  company_count: number;
  avg_pe: string | null;
  avg_roe: string | null;
  mcap_share_pct?: number;
  topCompanies?: Array<{ symbol: string; name: string }>;
};

const signedMove = (quote: IndexQuote) =>
  quote.percentChange ?? quote.change_percent;
const marketClock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
});

export default function MarketsPage() {
  const { grouping } = useAppSettings();
  const [query, setQuery] = useState("");
  const [dealSide, setDealSide] = useState<"ALL" | "BUY" | "SELL">("ALL");
  const [sectionView, setSectionView] = useState<
    "all" | "filings" | "deals" | "investors"
  >("all");
  const view = useSyncExternalStore<MarketView>(
    subscribeToMarketView,
    getMarketView,
    () => "overview",
  );
  const overview = view === "overview";
  const disclosures = view === "disclosures";

  const feedQ = useQuery({
    queryKey: ["markets-feed"],
    queryFn: () => api.getFeed(20),
    enabled:
      disclosures && sectionView !== "deals" && sectionView !== "investors",
  });
  const dealsQ = useQuery({
    queryKey: ["markets-deals"],
    queryFn: api.getBulkDeals,
    enabled:
      disclosures && sectionView !== "filings" && sectionView !== "investors",
  });
  const investorsQ = useQuery({
    queryKey: ["super-investors"],
    enabled:
      disclosures && (sectionView === "all" || sectionView === "investors"),
    queryFn: async () => {
      const r = await fetch("/api/v1/companies/intel/super-investors");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<
        Array<{
          id: number;
          name: string;
          portfolio_value_cr: string | number;
          num_stocks: number;
          style?: string;
          description?: string;
          holdings: Array<{
            symbol: string;
            name: string;
            holding_percent: string | number;
            value_cr: string | number;
          }>;
        }>
      >;
    },
  });
  const indicesQ = useQuery({
    queryKey: ["markets-indices"],
    enabled: overview,
    queryFn: async ({ signal }) => {
      const r = await fetch("/api/v1/companies/market/indices", { signal });
      if (!r.ok)
        throw new Error(
          "The market data request returned HTTP " + r.status + ".",
        );
      const j = (await r.json()) as
        | IndexQuote[]
        | { indices?: IndexQuote[]; allIndices?: IndexQuote[] };
      return Array.isArray(j) ? j : j.indices || j.allIndices || [];
    },
    refetchInterval: 30_000,
  });

  const sectorsQ = useQuery({
    queryKey: ["markets-sectors"],
    enabled: overview,
    queryFn: async ({ signal }) => {
      const r = await fetch("/api/v1/companies/sectors/all", { signal });
      if (!r.ok)
        throw new Error(
          "The market data request returned HTTP " + r.status + ".",
        );
      return r.json() as Promise<SectorSnapshot[]>;
    },
  });

  const qLower = query.trim().toLowerCase();
  const benchmarks = indicesQ.data?.slice(0, 6) ?? [];
  const moveScale = Math.max(
    0.01,
    ...benchmarks.map((index) => Math.abs(signedMove(index) ?? 0)),
  );
  const sectors = sectorsQ.data?.slice(0, 6) ?? [];
  const activeView = MARKET_VIEWS.find((item) => item.id === view);

  const filteredFeed = useMemo(
    () =>
      (feedQ.data || []).filter((f) => {
        if (!qLower) return true;
        return (
          f.symbol.toLowerCase().includes(qLower) ||
          f.title.toLowerCase().includes(qLower) ||
          (f.category || "").toLowerCase().includes(qLower)
        );
      }),
    [feedQ.data, qLower],
  );

  const filteredDeals = useMemo(
    () =>
      (dealsQ.data || [])
        .map((d) => ({ ...d, client_name: normalizeClientName(d.client_name) }))
        .filter((d) => {
          if (dealSide !== "ALL" && d.deal_type.toUpperCase() !== dealSide)
            return false;
          if (!qLower) return true;
          return (
            d.symbol.toLowerCase().includes(qLower) ||
            d.client_name.toLowerCase().includes(qLower)
          );
        }),
    [dealsQ.data, dealSide, qLower],
  );

  return (
    <div className={styles.dashboard}>
      <header className={styles.heading}>
        <div>
          <h1>Markets</h1>
          <p>Indian benchmarks, fund flows and exchange activity</p>
        </div>
        {overview && indicesQ.dataUpdatedAt > 0 && (
          <div className={styles.snapshotStatus}>
            <span>Market snapshots</span>
            <small>
              {indicesQ.isRefetchError ? (
                "Refresh failed · showing last snapshot"
              ) : (
                <>
                  Fetched{" "}
                  <time
                    dateTime={new Date(indicesQ.dataUpdatedAt).toISOString()}
                  >
                    {marketClock.format(indicesQ.dataUpdatedAt)} IST
                  </time>
                </>
              )}
            </small>
          </div>
        )}
      </header>
      <nav className={styles.navigation} aria-label="Markets sections">
        {MARKET_VIEWS.map(({ id, label }) => (
          <a
            key={id}
            href={"#" + id}
            aria-current={view === id ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      <span className="sr-only" aria-live="polite">
        {activeView?.label} view
      </span>
      <div
        className={styles.content}
        role="region"
        aria-label={activeView?.label}
      >
        {view === "flows" && <MarketFlows />}
        {view === "indices" && <MarketIndices />}
        {view === "ipos-funds" && <MarketPrimary />}
        {view === "derivatives" && <MarketDerivatives />}
        {view === "backtest" && <MarketBacktest />}
        {overview && (
          <>
            <section
              className={styles.overviewPanel}
              aria-labelledby="market-benchmarks"
            >
              <div className={styles.sectionHeading}>
                <div>
                  <h2 id="market-benchmarks">Market Indices</h2>
                  <p>Benchmark levels and session moves</p>
                </div>
                <a href="#indices">
                  Index research <span aria-hidden="true">→</span>
                </a>
              </div>
              {indicesQ.isPending ? (
                <div role="status">
                  <span className="sr-only">Loading market indices</span>
                  <Skeleton height={166} />
                </div>
              ) : indicesQ.isLoadingError ? (
                <ErrorState
                  title="Could not load market indices"
                  message={indicesQ.error.message}
                  onRetry={() => void indicesQ.refetch()}
                />
              ) : benchmarks.length === 0 ? (
                <p className={styles.empty}>
                  No market index snapshots are available.
                </p>
              ) : (
                <ul className={styles.benchmarkGrid}>
                  {benchmarks.map((idx) => {
                    const move = signedMove(idx);
                    const change = formatSignedDelta(move);
                    const points = formatSignedDelta(
                      idx.change ?? idx.change_points,
                      " pts",
                    );
                    return (
                      <li key={idx.symbol} className={styles.benchmark}>
                        <h3>{idx.name || idx.symbol}</h3>
                        <strong className={styles.benchmarkValue}>
                          {formatNumber(idx.value, grouping)}
                        </strong>
                        <div
                          className={styles.benchmarkChange}
                          data-tone={change.tone}
                        >
                          <span>{change.text}</span>
                          {points.text !== "—" && <small>{points.text}</small>}
                        </div>
                        <div className={styles.moveTrack} aria-hidden="true">
                          {move != null && Number.isFinite(move) && (
                            <span
                              data-tone={change.tone}
                              style={{
                                width: `${(Math.abs(move) / moveScale) * 50}%`,
                              }}
                            />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              className={styles.overviewPanel}
              aria-labelledby="market-sectors"
            >
              <div className={styles.sectionHeading}>
                <div>
                  <h2 id="market-sectors">Sector Snapshot</h2>
                  <p>Valuations and leading companies by sector</p>
                </div>
                <Link href="/sectors">
                  Sector research <span aria-hidden="true">→</span>
                </Link>
              </div>
              {sectorsQ.isPending ? (
                <div role="status">
                  <span className="sr-only">Loading sectors</span>
                  <Skeleton height={156} />
                </div>
              ) : sectorsQ.isLoadingError ? (
                <ErrorState
                  title="Could not load sectors"
                  message={sectorsQ.error.message}
                  onRetry={() => void sectorsQ.refetch()}
                />
              ) : sectors.length === 0 ? (
                <p className={styles.empty}>
                  No sector observations are available.
                </p>
              ) : (
                <ul className={styles.sectorGrid}>
                  {sectors.map((sec) => (
                    <li key={sec.sector} className={styles.sectorItem}>
                      <div className={styles.sectorTitle}>
                        <h3>{sec.sector}</h3>
                        <span>
                          {formatNumber(sec.company_count, grouping, 0)}{" "}
                          companies
                        </span>
                      </div>
                      <dl className={styles.sectorStats}>
                        <div>
                          <dt>Median P/E</dt>
                          <dd>{formatNumber(sec.avg_pe, grouping, 1)}</dd>
                        </div>
                        <div>
                          <dt>Median ROE</dt>
                          <dd>{formatPercent(sec.avg_roe)}</dd>
                        </div>
                        {sec.mcap_share_pct != null && (
                          <div>
                            <dt>Cap share</dt>
                            <dd>{formatPercent(sec.mcap_share_pct)}</dd>
                          </div>
                        )}
                      </dl>
                      {!!sec.topCompanies?.length && (
                        <div className={styles.sectorLinks}>
                          {sec.topCompanies.slice(0, 3).map((company) => (
                            <Link
                              key={company.symbol}
                              href={
                                "/company/" + encodeURIComponent(company.symbol)
                              }
                              title={company.name}
                            >
                              {company.symbol}
                            </Link>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        {disclosures && (
          <>
            <Card className={styles.disclosureControls}>
              <div
                className={styles.controlGroup}
                role="group"
                aria-label="Disclosure type"
              >
                {(["all", "filings", "deals", "investors"] as const).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={sectionView === s}
                      className={`btn-chip ${sectionView === s ? "active" : ""}`}
                      onClick={() => setSectionView(s)}
                    >
                      {s === "all"
                        ? "All disclosures"
                        : s === "filings"
                          ? "Filings"
                          : s === "deals"
                            ? "Bulk & block deals"
                            : "Investor holdings"}
                    </button>
                  ),
                )}
              </div>
              {sectionView !== "investors" && (
                <div className={styles.controlGroup}>
                  <input
                    type="search"
                    aria-label={
                      sectionView === "filings"
                        ? "Filter filings"
                        : sectionView === "deals"
                          ? "Filter deals"
                          : "Filter filings and deals"
                    }
                    placeholder={
                      sectionView === "filings"
                        ? "Symbol, title or category"
                        : sectionView === "deals"
                          ? "Symbol or client"
                          : "Symbol, filing title or client"
                    }
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className={styles.filter}
                  />
                  {(sectionView === "all" || sectionView === "deals") && (
                    <div
                      className={styles.controlGroup}
                      role="group"
                      aria-label="Deal side"
                    >
                      {(["ALL", "BUY", "SELL"] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          aria-pressed={dealSide === side}
                          className={`btn-chip ${dealSide === side ? "active" : ""}`}
                          onClick={() => setDealSide(side)}
                        >
                          {side === "ALL"
                            ? "All sides"
                            : side === "BUY"
                              ? "Buy"
                              : "Sell"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>

            {(sectionView === "all" || sectionView === "filings") && (
              <section className="section-gap">
                <h2
                  className="serif-title"
                  style={{ fontSize: 22, marginBottom: 12 }}
                >
                  Exchange Filings ({filteredFeed.length})
                </h2>
                {feedQ.isLoading ? (
                  <Skeleton height={160} />
                ) : feedQ.isError ? (
                  <ErrorState
                    message={feedQ.error.message}
                    onRetry={() => void feedQ.refetch()}
                  />
                ) : (
                  <Card>
                    {filteredFeed.length === 0 ? (
                      <p className={styles.empty}>
                        {qLower
                          ? "No filings match your filter."
                          : "No exchange filings are available."}
                      </p>
                    ) : (
                      <ul className={styles.filings}>
                        {filteredFeed.map((f, i) => (
                          <li key={f.id ?? i}>
                            <div>
                              <Link
                                href={
                                  "/company/" + encodeURIComponent(f.symbol)
                                }
                              >
                                {f.symbol}
                              </Link>{" "}
                              <Tag>{f.category || "Filing"}</Tag>
                            </div>
                            <strong>{f.title}</strong>
                            <time dateTime={f.date.slice(0, 10)}>
                              {f.date.slice(0, 10)}
                            </time>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                )}
              </section>
            )}

            {(sectionView === "all" || sectionView === "deals") && (
              <section className="section-gap">
                <h2
                  className="serif-title"
                  style={{ fontSize: 22, marginBottom: 12 }}
                >
                  Bulk &amp; Block Deals ({filteredDeals.length})
                </h2>
                {dealsQ.isLoading ? (
                  <Skeleton height={160} />
                ) : dealsQ.isError ? (
                  <ErrorState
                    message={dealsQ.error.message}
                    onRetry={() => void dealsQ.refetch()}
                  />
                ) : (
                  <DataTable
                    data={filteredDeals}
                    columns={[
                      {
                        header: "Symbol",
                        accessorKey: "symbol",
                        cell: (i) => (
                          <Link
                            href={`/company/${String(i.getValue())}`}
                            className="mono"
                            style={{ fontWeight: 700, color: "var(--accent)" }}
                          >
                            {String(i.getValue())}
                          </Link>
                        ),
                      },
                      {
                        header: "Date",
                        accessorKey: "deal_date",
                        cell: (i) => (
                          <span className="mono">
                            {String(i.getValue()).slice(0, 10)}
                          </span>
                        ),
                      },
                      { header: "Client", accessorKey: "client_name" },
                      { header: "Type", accessorKey: "deal_type" },
                      {
                        header: "Qty",
                        accessorKey: "quantity",
                        cell: (i) => (
                          <div
                            className="mono num"
                            style={{ textAlign: "right" }}
                          >
                            {formatNumber(i.getValue() as number, grouping, 0)}
                          </div>
                        ),
                      },
                      {
                        header: "Value Cr",
                        accessorKey: "value_cr",
                        cell: (i) => (
                          <div
                            className="mono num"
                            style={{ textAlign: "right" }}
                          >
                            {formatNumber(i.getValue() as number, grouping, 2)}
                          </div>
                        ),
                      },
                    ]}
                  />
                )}
              </section>
            )}
            {(sectionView === "all" || sectionView === "investors") && (
              <section className="section-gap">
                <h2
                  className="serif-title"
                  style={{ fontSize: 22, marginBottom: 12 }}
                >
                  Disclosed investor holdings
                  {investorsQ.data ? " (" + investorsQ.data.length + ")" : ""}
                </h2>
                {investorsQ.isLoading ? (
                  <Skeleton height={160} />
                ) : investorsQ.isError ? (
                  <ErrorState
                    message={investorsQ.error.message}
                    onRetry={() => void investorsQ.refetch()}
                  />
                ) : !investorsQ.data?.length ? (
                  <Card>
                    <p className={styles.empty}>
                      No investor portfolios are available.
                    </p>
                  </Card>
                ) : (
                  <div className="grid-2">
                    {(investorsQ.data || []).slice(0, 8).map((inv) => (
                      <Card key={inv.id}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "baseline",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <strong style={{ fontSize: 16 }}>{inv.name}</strong>
                          <span
                            className="mono"
                            style={{
                              fontSize: 12,
                              color: "var(--accent)",
                              fontWeight: 700,
                            }}
                          >
                            ₹
                            {formatNumber(
                              Number(inv.portfolio_value_cr || 0),
                              grouping,
                              0,
                            )}{" "}
                            Cr
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: "var(--muted)",
                            marginBottom: 10,
                          }}
                        >
                          {inv.style || "Public Equity Portfolio"} ·{" "}
                          {inv.num_stocks || inv.holdings.length} disclosed
                          holdings
                        </div>
                        <div
                          style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
                        >
                          {inv.holdings.length > 0 ? (
                            inv.holdings.slice(0, 6).map((h) => (
                              <Link
                                key={h.symbol}
                                href={`/company/${encodeURIComponent(h.symbol)}`}
                                className="btn-chip mono"
                                style={{ textDecoration: "none", fontSize: 11 }}
                                title={`${h.name} (${Number(h.holding_percent || 0).toFixed(2)}%)`}
                              >
                                {h.symbol}{" "}
                                {Number(h.holding_percent || 0).toFixed(1)}%
                              </Link>
                            ))
                          ) : (
                            <span
                              style={{ fontSize: 12, color: "var(--muted)" }}
                            >
                              {inv.description ||
                                "Holdings breakdown syncing from quarterly SHP filings."}
                            </span>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
