"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Banner,
  Card,
  ErrorState,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import { CompanyHero } from "@/components/company/CompanyHero";
import { CompanySubNav } from "@/components/company/CompanySubNav";
import { CompanyCaseStudy } from "@/components/company/CompanyCaseStudy";
import { CompanyVerdictStrip } from "@/components/company/CompanyVerdictStrip";
import { CompanyFundamentals } from "@/components/company/CompanyFundamentals";
import { CompanyPeers } from "@/components/company/CompanyPeers";
import { CompanyScorecardAndInsights } from "@/components/company/CompanyScorecardAndInsights";
import { CompanyTechnicals } from "@/components/company/CompanyTechnicals";
import { CompanyGrowth } from "@/components/company/CompanyGrowth";
import { CompanyShareholding } from "@/components/company/CompanyShareholding";
import { CompanyDocumentsAndInfo } from "@/components/company/CompanyDocumentsAndInfo";

const CompanyPriceChart = dynamic(
  () =>
    import("@/components/company/CompanyPriceChart").then(
      (m) => m.CompanyPriceChart,
    ),
  { ssr: false, loading: () => <Skeleton height={340} /> },
);
const CompanyFinancials = dynamic(
  () =>
    import("@/components/company/CompanyFinancials").then(
      (m) => m.CompanyFinancials,
    ),
  { ssr: false, loading: () => <Skeleton height={300} /> },
);
const ReverseDcfInteractive = dynamic(
  () =>
    import("@/components/CompanyCharts").then((m) => m.ReverseDcfInteractive),
  { ssr: false, loading: () => <Skeleton height={220} /> },
);
const OperatingMarginAndDupont = dynamic(
  () =>
    import("@/components/CompanyCharts").then(
      (m) => m.OperatingMarginAndDupont,
    ),
  { ssr: false, loading: () => <Skeleton height={220} /> },
);

export default function CompanyDetailPage() {
  const params = useParams<{ symbol: string }>();
  const symbol = decodeURIComponent(params?.symbol || "TCS").toUpperCase();
  const [reporting, setReporting] = useState<"consolidated" | "standalone">(
    "consolidated",
  );
  const [viewMode, setViewMode] = useState<"simple" | "pro">("pro");

  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["company", symbol, reporting],
    queryFn: () => api.getCompany(symbol, reporting),
  });

  const liveQuoteQ = useQuery({
    queryKey: ["company-live-quote", symbol],
    enabled: Boolean(symbol),
    queryFn: async () => {
      const r = await fetch(
        `/api/v1/companies/${encodeURIComponent(symbol)}/live-quote`,
      );
      if (!r.ok) return null;
      return r.json() as Promise<{
        symbol: string;
        price: number | null;
        available: boolean;
        availabilityReason: string;
        asOfDate: string | null;
        exchangeTime: string | null;
        prevClose: number | null;
        changePct: number | null;
        marketOpen: boolean;
        marketState: string;
        updatedAt: string;
        source: string;
        intradayBars?: Array<{ time: number; close: number; volume: number }>;
      }>;
    },
    refetchInterval: (q) => (q.state.data?.marketOpen ? 15_000 : 60_000),
  });

  useEffect(() => {
    if (
      !symbol ||
      !liveQuoteQ.data?.marketOpen ||
      typeof EventSource === "undefined"
    )
      return;
    const es = new EventSource(
      `/api/v1/companies/${encodeURIComponent(symbol)}/stream`,
    );
    es.addEventListener("quote", (ev) => {
      try {
        const next = JSON.parse((ev as MessageEvent).data);
        if (
          next &&
          (next.price === null ||
            (typeof next.price === "number" && next.price > 0))
        ) {
          queryClient.setQueryData(
            ["company-live-quote", symbol],
            (prev: Record<string, any> | undefined) => ({
              ...(prev || {}),
              ...next,
            }),
          );
        }
      } catch {}
    });
    return () => es.close();
  }, [symbol, liveQuoteQ.data?.marketOpen, queryClient]);

  const dayPct = useMemo(() => {
    if (liveQuoteQ.data?.changePct != null) return liveQuoteQ.data.changePct;
    const bars = [...(data?.priceHistory || [])]
      .filter((b) => Number(b.close) > 0)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (bars.length < 2) return null;
    const prev = Number(bars[bars.length - 2]!.close);
    const cur = Number(
      liveQuoteQ.data?.price ||
        data?.company?.current_price ||
        bars[bars.length - 1]!.close,
    );
    return prev > 0 ? ((cur - prev) / prev) * 100 : null;
  }, [data, liveQuoteQ.data]);

  if (isLoading) {
    return (
      <div
        className="container"
        style={{ padding: "24px 0", display: "grid", gap: 16 }}
      >
        <Skeleton height={130} />
        <Skeleton height={44} />
        <Skeleton height={360} />
        <Skeleton height={240} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="container" style={{ padding: "24px 0" }}>
        <ErrorState
          title={`Could not load ${symbol}`}
          message={
            error instanceof Error
              ? error.message
              : "Unable to fetch company filings and price data."
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const c = data.company;
  const ttm = data.ttmRatios || {};
  const isFinancialSector =
    Boolean(data.sectorProfile?.isFinancialSector) ||
    /bank|nbfc|financ|insur/i.test(String(c.sector || ""));
  const priceNum =
    liveQuoteQ.data?.price && liveQuoteQ.data.price > 0
      ? liveQuoteQ.data.price
      : Number(c.current_price || 0) || null;
  const asOf = String(c.as_of || "EOD").slice(0, 10);

  return (
    <div
      className="container"
      style={{ padding: "20px 0 48px", display: "grid", gap: 20 }}
    >
      {data.coverageStatus === "Limited data" && (
        <Banner tone="warn">
          <div>
            <strong>Limited Filing Coverage:</strong>{" "}
            {data.coverageReason ||
              "Some exchange filings are still being indexed for this company."}
          </div>
        </Banner>
      )}

      {/* 1. Compact Hero Header + Action Strip */}
      <CompanyHero
        company={c}
        ttmRatios={ttm}
        priceHistory={data.priceHistory || []}
        coverageStatus={data.coverageStatus}
        coverageReason={data.coverageReason}
        reporting={reporting}
        onReportingChange={setReporting}
        isFinancialSector={isFinancialSector}
        liveQuote={liveQuoteQ.data}
      />

      {/* 2. Sticky Scroll-Spy Section SubNav */}
      <CompanySubNav
        symbol={symbol}
        price={priceNum}
        dayPct={dayPct}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {/* 2b. 30-Second Executive Snapshot (Retention & Quick Signal Strip) */}
      <CompanyVerdictStrip
        symbol={symbol}
        ttmRatios={ttm}
        peers={data.peers || []}
        annualStatements={data.annualStatements || []}
        quarterlyStatements={data.quarterlyStatements || []}
        shareholding={data.shareholding || []}
        scorecard={data.scorecard}
        technicals={data.technicals}
        growth={data.growth}
        reverseDcf={data.reverseDcf}
        forensicScorecard={data.forensicScorecard}
      />

      <CompanyCaseStudy symbol={symbol} />

      {/* 3. Full-Width Interactive Price & Volume Chart */}
      <CompanyPriceChart
        symbol={symbol}
        priceHistory={data.priceHistory || []}
        corporateActions={data.corporateActions || []}
        source={c.data_source || "Stored EOD price observations"}
        asOf={asOf}
        liveQuote={liveQuoteQ.data}
      />

      {/* 4. Sector-Aware Key Fundamentals */}
      <CompanyFundamentals
        company={c}
        ttmRatios={ttm}
        priceHistory={data.priceHistory || []}
        isFinancialSector={isFinancialSector}
        hasAnnualStatements={(data.annualStatements || []).length > 0}
      />

      {/* 5. Financials Suite (near top for both Simple & Pro views) */}
      <CompanyFinancials
        symbol={symbol}
        quarterlyStatements={data.quarterlyStatements || []}
        annualStatements={data.annualStatements || []}
        cashFlowPeriods={data.cashFlowPeriods}
        reportingBasis={reporting}
      />

      {/* 6. Analyst Consensus (M02) & Credit Rating Actions (M03) */}
      <section
        id="estimates-ratings"
        className="grid-2"
        aria-label="Analyst Consensus and Credit Ratings"
      >
        <Card>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <strong style={{ fontSize: 15 }}>
              Analyst Consensus &amp; Estimates
            </strong>
            <Tag tone="info">
              {data.analystConsensus
                ? `Estimate · ${String(data.analystConsensus.fiscal_basis || "CONSOLIDATED")}`
                : "No consensus"}
            </Tag>
          </div>
          {data.analystConsensus ? (
            <>
              <div style={{ fontSize: 13, marginBottom: 8 }}>
                <span>
                  Label:{" "}
                  <strong>
                    {String(data.analystConsensus.consensus_label || "N/A")}
                  </strong>
                </span>
                {data.analystConsensus.mean_rating_score != null && (
                  <span>
                    {" "}
                    · Mean score:{" "}
                    <strong className="mono">
                      {Number(data.analystConsensus.mean_rating_score).toFixed(
                        2,
                      )}
                      /5
                    </strong>
                  </span>
                )}
                {data.analystConsensus.coverage_count != null && (
                  <span>
                    {" "}
                    · Coverage:{" "}
                    <strong className="mono">
                      {String(data.analystConsensus.coverage_count)}
                    </strong>{" "}
                    analysts
                  </span>
                )}
              </div>
              <div
                style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}
              >
                Strong Buy:{" "}
                {String(data.analystConsensus.strong_buy_count ?? 0)} · Buy:{" "}
                {String(data.analystConsensus.buy_count ?? 0)} · Hold:{" "}
                {String(data.analystConsensus.hold_count ?? 0)} · Sell:{" "}
                {String(data.analystConsensus.sell_count ?? 0)} · Strong Sell:{" "}
                {String(data.analystConsensus.strong_sell_count ?? 0)}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                {data.analystConsensus.fiscal_period
                  ? `Forecast period: ${String(data.analystConsensus.fiscal_period)} · `
                  : ""}
                Reported actuals ({reporting}): TTM EPS{" "}
                {ttm.ttm_eps != null ? `₹${String(ttm.ttm_eps)}` : "—"} · P/E{" "}
                {ttm.pe_ratio != null ? `${String(ttm.pe_ratio)}x` : "N/M"} ·
                Estimate date:{" "}
                {String(data.analystConsensus.estimate_date || asOf)} · Source:{" "}
                {String(data.analystConsensus.source || "INDIAN_API")}
              </div>
            </>
          ) : (
            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
              No analyst consensus estimates are available for {symbol} in the
              current dataset.
            </p>
          )}
        </Card>

        <Card>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 8,
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <strong style={{ fontSize: 15 }}>Credit Rating Actions</strong>
            <Tag tone="neutral">{data.creditRatings?.length ?? 0} records</Tag>
          </div>
          {data.creditRatings && data.creditRatings.length > 0 ? (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "grid",
                gap: 6,
                fontSize: 12.5,
              }}
            >
              {data.creditRatings
                .slice(0, 5)
                .map((r: Record<string, unknown>, idx: number) => (
                  <li
                    key={idx}
                    style={{
                      borderBottom: "1px solid var(--border)",
                      paddingBottom: 5,
                    }}
                  >
                    <div>
                      <strong>{String(r.agency || "Agency")}</strong> ·{" "}
                      <span>{String(r.rating_scope || "unknown")}</span>
                      {r.instrument ? (
                        <span> ({String(r.instrument)})</span>
                      ) : null}{" "}
                      · <span>{String(r.action || "Rating update")}</span>
                      {r.new_grade ? (
                        <span>
                          {" "}
                          · Grade:{" "}
                          <strong className="mono">
                            {String(r.new_grade)}
                          </strong>
                        </span>
                      ) : null}
                      {r.outlook ? <span> ({String(r.outlook)})</span> : null}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      Effective: {String(r.effective_date || "—")} ·{" "}
                      {r.publication_url ? (
                        <a
                          href={String(r.publication_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: "var(--accent)",
                            textDecoration: "underline",
                          }}
                        >
                          {String(r.publication_title || "Rationale")}
                        </a>
                      ) : (
                        <span>
                          {String(r.publication_title || "Rationale")}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
              No structured credit rating actions recorded for {symbol}. Check
              exchange filings below for debt-instrument disclosures.
            </p>
          )}
        </Card>
      </section>

      {/* 7. Tabbed Documents, Corporate Actions & Exchange Filings */}
      <CompanyDocumentsAndInfo
        symbol={symbol}
        company={c}
        ttmRatios={ttm}
        documents={data.documents || []}
        corporateActions={data.corporateActions || []}
        peers={data.peers || []}
        reportingBasis={reporting}
      />

      {/* 8. Peer Comparison with Current Highlight & Median Row */}
      <CompanyPeers
        symbol={symbol}
        company={c}
        ttmRatios={ttm}
        peers={data.peers || []}
        isFinancialSector={isFinancialSector}
      />

      {/* 9. Composite Scorecard (0-100) + Key Insights + Filings Digest */}
      <CompanyScorecardAndInsights
        symbol={symbol}
        company={c}
        scorecard={data.scorecard}
        prosAndCons={data.prosAndCons}
        documents={data.documents || []}
        forensicScorecard={data.forensicScorecard}
      />

      {/* 10. Technical Indicators (Pro Deep Dive) */}
      {viewMode === "pro" && <CompanyTechnicals technicals={data.technicals} />}

      {/* 11. Growth Rates & Multi-Year Visuals */}
      <CompanyGrowth growth={data.growth} />

      {/* 12. Forensics Suite (Pro Deep Dive) */}
      {viewMode === "pro" ? (
        <section
          id="forensics"
          style={{ display: "grid", gap: 16, minWidth: 0, maxWidth: "100%" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
              Forensic Valuation &amp; Accounting Quality
            </h2>
            {data.forensicScorecard?.beneishMScore != null && (
              <Tag
                tone={
                  Number(data.forensicScorecard.beneishMScore) > -1.78
                    ? "warn"
                    : "pos"
                }
              >
                Beneish M-Score:{" "}
                {Number(data.forensicScorecard.beneishMScore).toFixed(2)}
              </Tag>
            )}
          </div>
          <div className="grid-2" style={{ minWidth: 0 }}>
            <ReverseDcfInteractive
              symbol={symbol}
              marketCapCr={c.market_cap ? Number(c.market_cap) : 0}
              baseImpliedGrowth={
                data.reverseDcf?.implied5YrCagrPercent != null
                  ? Number(data.reverseDcf.implied5YrCagrPercent)
                  : null
              }
              source={c.data_source || "NSE / BSE XBRL & Bhavcopy"}
              asOf={asOf}
              isFinancialSector={isFinancialSector}
            />
            <OperatingMarginAndDupont
              symbol={symbol}
              annualStatements={data.annualStatements || []}
              roe={ttm.roe}
              asOf={asOf}
            />
          </div>
        </section>
      ) : (
        <Card>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <strong>
                Want Technical Pivots &amp; Forensic Valuation Models?
              </strong>
              <div
                style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}
              >
                Switch to Pro Deep Dive to inspect Technicals, Reverse DCF, and
                DuPont breakdowns.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setViewMode("pro")}
            >
              Open Pro Deep Dive →
            </button>
          </div>
        </Card>
      )}

      {/* 13. Shareholding Pattern (pp deltas + Line Chart / Table) */}
      <CompanyShareholding
        symbol={symbol}
        shareholding={data.shareholding || []}
      />

      <Card>
        <p style={{ fontSize: 11, color: "var(--muted)", margin: 0 }}>
          Educational &amp; factual financial data only. Indiscreener is not a
          SEBI-registered investment adviser. All prices are end-of-day (EOD)
          from NSE/BSE Bhavcopy and all financial statements are sourced from
          official exchange XBRL filings.
        </p>
      </Card>
    </div>
  );
}
