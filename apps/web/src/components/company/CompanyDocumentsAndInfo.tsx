"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAppSettings } from "@/components/Providers";
import { Card } from "@/components/Primitives";
import { formatCurrencyCr, formatNumber, formatPercent } from "@/lib/format";

type DocTab = "all" | "actions" | "results" | "annual" | "exchange";

export function CompanyDocumentsAndInfo({
  symbol,
  company,
  ttmRatios,
  documents,
  corporateActions = [],
  peers = [],
  reportingBasis = "consolidated",
}: {
  symbol: string;
  company: Record<string, any>;
  ttmRatios: Record<string, any>;
  documents: Array<Record<string, any>>;
  corporateActions?: Array<Record<string, any>>;
  peers?: Array<Record<string, any>>;
  reportingBasis?: "consolidated" | "standalone";
}) {
  const { grouping } = useAppSettings();
  const [docTab, setDocTab] = useState<DocTab>("all");
  const [showAllDocs, setShowAllDocs] = useState(false);
  const [selectedFilingId, setSelectedFilingId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(
        `indiscreener_company_restore:${symbol}`,
      );
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        tab?: DocTab;
        showAll?: boolean;
        filingId?: number;
        scrollY?: number;
      };
      if (saved.tab) setDocTab(saved.tab);
      if (typeof saved.showAll === "boolean") setShowAllDocs(saved.showAll);
      if (typeof saved.filingId === "number")
        setSelectedFilingId(saved.filingId);
      if (typeof saved.scrollY === "number" && saved.scrollY > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved.scrollY!));
      }
      sessionStorage.removeItem(`indiscreener_company_restore:${symbol}`);
    } catch {}
  }, [symbol]);

  const categorized = useMemo(() => {
    const actions: Array<Record<string, any>> = [];
    const results: Array<Record<string, any>> = [];
    const annual: Array<Record<string, any>> = [];
    const exchange: Array<Record<string, any>> = [];
    for (const d of documents || []) {
      const title = String(d.title || "").toLowerCase();
      const docType = String(d.doc_type || d.category || "").toLowerCase();
      if (
        /dividend|split|bonus|rights\s*issue|record\s*date|book\s*closure|agm|egm|board\s*meeting/i.test(
          title,
        ) ||
        /action/i.test(docType)
      ) {
        actions.push(d);
      } else if (/annual\s*report/i.test(title)) {
        annual.push(d);
      } else if (
        /result|quarter|integrated\s*filing/i.test(title) ||
        /result/i.test(docType)
      ) {
        results.push(d);
      } else {
        exchange.push(d);
      }
    }
    return { all: documents || [], actions, results, annual, exchange };
  }, [documents]);

  const activeDocs = categorized[docTab];
  const visibleDocs = showAllDocs ? activeDocs : activeDocs.slice(0, 6);

  const mcapCr = company.market_cap ? Number(company.market_cap) : null;
  const faqs = [
    {
      q: `What does ${company.name} do?`,
      a:
        company.about ||
        `${company.name} (${symbol}) operates in the ${company.sector || "Indian equity"} sector${company.industry ? ` (${company.industry})` : ""}.`,
    },
    {
      q: `Where is ${company.name} (${symbol}) listed?`,
      a: `NSE symbol: ${company.nse_symbol || symbol}${company.bse_code ? ` · BSE code: ${company.bse_code}` : ""}${company.isin ? ` · ISIN: ${company.isin}` : ""}.`,
    },
    {
      q: `What is the market capitalisation and P/E of ${symbol}?`,
      a: `As of ${String(company.as_of || "latest EOD").slice(0, 10)}, market cap is ${formatCurrencyCr(mcapCr, grouping)} and trailing P/E is ${formatNumber(ttmRatios.pe_ratio, grouping, 2)}.`,
    },
    {
      q: `What is the 52-week high and low of ${symbol}?`,
      a: `Trailing 252-session EOD range: ₹${formatNumber(company.low_52w, grouping, 2)} (low) to ₹${formatNumber(company.high_52w, grouping, 2)} (high).`,
    },
    {
      q: `What is the Return on Equity (ROE) and Dividend Yield of ${symbol}?`,
      a: `ROE${ttmRatios.roe_profit_basis ? ` (${ttmRatios.roe_profit_basis})` : ""} is ${formatPercent(ttmRatios.roe)} and Dividend Yield is ${formatPercent(ttmRatios.dividend_yield)}.`,
    },
  ];

  return (
    <>
      {/* Corporate Actions Timeline */}
      {corporateActions.length > 0 && (
        <Card id="corporate-actions">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
              Corporate Actions ({corporateActions.length})
            </h2>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>
              Dividends, Splits, Bonuses &amp; Rights
            </span>
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            {corporateActions.slice(0, 12).map((ca, idx) => {
              const type = String(ca.action_type || "ACTION").toUpperCase();
              const toneColor =
                type === "BONUS" || type === "SPLIT"
                  ? "#B45309"
                  : type === "DIVIDEND"
                    ? "#0F766E"
                    : "#1D4ED8";
              return (
                <div
                  key={`${type}-${ca.ex_date}-${idx}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    fontSize: 13,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      minWidth: 0,
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: 999,
                        border: `1px solid ${toneColor}`,
                        color: toneColor,
                      }}
                    >
                      {type}
                    </span>
                    <span style={{ color: "var(--text-primary)" }}>
                      {ca.description || `${type} announcement`}
                    </span>
                  </div>
                  <span
                    className="mono"
                    style={{ fontSize: 12, color: "var(--muted)" }}
                  >
                    Ex: {String(ca.ex_date || "—").slice(0, 10)}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Tabbed Documents */}
      <Card id="documents">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
            Documents &amp; Exchange Filings
          </h2>
          <Link
            href={`/research?symbol=${encodeURIComponent(symbol)}&basis=consolidated`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Search filings in AI Research →
          </Link>
        </div>
        <div className="doc-tabs-bar" role="tablist">
          {(
            [
              { id: "all", label: `All (${categorized.all.length})` },
              {
                id: "actions",
                label: `Corporate actions (${categorized.actions.length})`,
              },
              {
                id: "results",
                label: `Results (${categorized.results.length})`,
              },
              {
                id: "annual",
                label: `Annual reports (${categorized.annual.length})`,
              },
              {
                id: "exchange",
                label: `Exchange filings (${categorized.exchange.length})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={docTab === t.id}
              className={`doc-tab-btn ${docTab === t.id ? "active" : ""}`}
              onClick={() => {
                setDocTab(t.id);
                setShowAllDocs(false);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {visibleDocs.length === 0 ? (
          <p
            style={{ fontSize: 13, color: "var(--muted)", margin: "12px 0 0" }}
          >
            No documents indexed in this category yet.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            {visibleDocs.map((d, idx) => {
              const titleStr = String(d.title || "Exchange Filing");
              const isPdf =
                /\.pdf($|\?)/i.test(String(d.url || "")) ||
                /annual\s*report/i.test(titleStr);
              const isResult =
                /result|quarter|q[1-4]|earnings/i.test(titleStr) ||
                /result/i.test(String(d.category || ""));
              const badgeLabel = isPdf ? "PDF" : isResult ? "Result" : "Filing";
              const badgeColor = isPdf
                ? "var(--negative)"
                : isResult
                  ? "var(--positive)"
                  : "var(--accent)";
              const isIndexed = Boolean(
                d.has_full_text ||
                d.is_indexed ||
                Number(d.indexed_chunk_count || d.chunk_count || 0) > 0,
              );
              const docDate = String(d.published_at || d.date || "").slice(
                0,
                10,
              );
              const docCategory = String(d.doc_type || d.category || "FILING");
              const isRestored =
                selectedFilingId != null && Number(d.id) === selectedFilingId;
              const researchHref = d.id
                ? `/research?${new URLSearchParams({
                    symbol,
                    basis: reportingBasis,
                    filingId: String(d.id),
                    filingTitle: titleStr.slice(0, 160),
                    filingDate: docDate,
                    filingCategory: docCategory,
                    titleOnly: isIndexed ? "0" : "1",
                  }).toString()}`
                : `/research?${new URLSearchParams({ symbol, basis: reportingBasis }).toString()}`;
              return (
                <div
                  key={d.id ?? idx}
                  className="doc-row"
                  style={{
                    flexWrap: "wrap",
                    gap: 10,
                    minWidth: 0,
                    ...(isRestored
                      ? {
                          borderColor: "var(--accent)",
                          background:
                            "var(--accent-soft, rgba(37, 99, 235, 0.06))",
                        }
                      : {}),
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      minWidth: 0,
                      flex: "1 1 220px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: 4,
                        border: `1px solid ${badgeColor}`,
                        color: badgeColor,
                        marginTop: 2,
                        flexShrink: 0,
                      }}
                    >
                      {badgeLabel}
                    </span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {titleStr}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--muted)",
                          display: "flex",
                          gap: 6,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <span>{docDate}</span>
                        <span>· {docCategory}</span>
                        {d.source && <span>· {String(d.source)}</span>}
                        <span
                          style={{
                            color: isIndexed
                              ? "var(--positive)"
                              : "var(--muted)",
                            fontWeight: isIndexed ? 600 : 400,
                          }}
                        >
                          · {isIndexed ? "Indexed excerpt" : "Title-only"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      alignItems: "center",
                      maxWidth: "100%",
                    }}
                  >
                    <Link
                      href={researchHref}
                      className="btn-chip"
                      style={{ textDecoration: "none" }}
                      onClick={() => {
                        try {
                          sessionStorage.setItem(
                            `indiscreener_company_restore:${symbol}`,
                            JSON.stringify({
                              tab: docTab,
                              showAll: showAllDocs,
                              filingId: Number(d.id) || null,
                              scrollY: window.scrollY,
                            }),
                          );
                        } catch {}
                      }}
                    >
                      Ask about this filing
                    </Link>
                    {d.url && (
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-chip"
                        style={{ textDecoration: "none" }}
                      >
                        Open Source ↗
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeDocs.length > 6 && (
          <div style={{ textAlign: "center", marginTop: 12 }}>
            <button
              type="button"
              className="btn-chip"
              onClick={() => setShowAllDocs((v) => !v)}
            >
              {showAllDocs
                ? "Show fewer"
                : `Show ${activeDocs.length - 6} more`}
            </button>
          </div>
        )}
      </Card>

      {/* FAQs */}
      <Card>
        <h2
          className="serif-title"
          style={{ margin: 0, fontSize: 20, marginBottom: 12 }}
        >
          Frequently Asked Questions about {symbol}
        </h2>
        <div style={{ display: "grid", gap: 8 }}>
          {faqs.map((item) => (
            <details key={item.q} className="faq-item">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </Card>

      {/* Company Information */}
      <Card>
        <h2
          className="serif-title"
          style={{ margin: 0, fontSize: 20, marginBottom: 10 }}
        >
          Company Information
        </h2>
        <p
          style={{
            fontSize: 13,
            color: "var(--text-secondary)",
            marginTop: 0,
            lineHeight: 1.6,
          }}
        >
          {company.about ||
            `${company.name} is listed on Indian equity exchanges under ${symbol}.`}
        </p>
        <div className="grid-3" style={{ marginTop: 12 }}>
          <div>
            <div className="fund-label">Website</div>
            <div style={{ fontSize: 13 }}>
              {company.website ? (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: "var(--accent)" }}
                >
                  {company.website.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                "—"
              )}
            </div>
          </div>
          <div>
            <div className="fund-label">Face Value</div>
            <div className="mono num" style={{ fontSize: 13 }}>
              {company.face_value
                ? `₹${formatNumber(company.face_value, grouping, 2)}`
                : "—"}
            </div>
          </div>
          <div>
            <div className="fund-label">Shares Outstanding</div>
            <div className="mono num" style={{ fontSize: 13 }}>
              {company.shares_outstanding
                ? `${formatNumber(company.shares_outstanding, grouping, 2)} Cr`
                : "—"}
            </div>
          </div>
        </div>
      </Card>

      {/* Next Stock to Research (Retention Loop) */}
      {(() => {
        const others = (peers || []).filter(
          (p) => String(p.symbol || "").toUpperCase() !== symbol,
        );
        if (others.length === 0) return null;
        const lowestPe = [...others]
          .filter((p) => Number(p.pe_ratio) > 0)
          .sort((a, b) => Number(a.pe_ratio) - Number(b.pe_ratio))[0];
        const highestRoe = [...others]
          .filter((p) => Number(p.roe) > 0)
          .sort((a, b) => Number(b.roe) - Number(a.roe))[0];
        const largestMcap = [...others]
          .filter((p) => Number(p.market_cap) > 0)
          .sort((a, b) => Number(b.market_cap) - Number(a.market_cap))[0];
        const picks: Array<{
          badge: string;
          peer: Record<string, any>;
          metric: string;
        }> = [];
        const seen = new Set<string>();
        const addPick = (
          badge: string,
          peer: Record<string, any> | undefined,
          metric: string,
        ) => {
          if (!peer) return;
          const s = String(peer.symbol || "");
          if (!s || seen.has(s)) return;
          seen.add(s);
          picks.push({ badge, peer, metric });
        };
        addPick(
          "Lowest P/E Peer",
          lowestPe,
          lowestPe ? `P/E ${Number(lowestPe.pe_ratio).toFixed(1)}x` : "",
        );
        addPick(
          "Highest ROE Peer",
          highestRoe,
          highestRoe ? `ROE ${Number(highestRoe.roe).toFixed(1)}%` : "",
        );
        addPick(
          "Sector Leader",
          largestMcap,
          largestMcap ? formatCurrencyCr(largestMcap.market_cap, grouping) : "",
        );
        if (picks.length === 0) return null;
        return (
          <Card>
            <strong
              style={{ fontSize: 15, display: "block", marginBottom: 10 }}
            >
              Next Stocks to Research in {company.sector || "Sector"}
            </strong>
            <div className="grid-3">
              {picks.map(({ badge, peer, metric }) => (
                <div key={String(peer.symbol)} className="next-stock-card">
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "var(--accent)",
                      textTransform: "uppercase",
                    }}
                  >
                    {badge}
                  </span>
                  <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>
                    {peer.name || peer.symbol}
                  </div>
                  <div
                    className="mono num"
                    style={{
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      marginTop: 2,
                    }}
                  >
                    {peer.symbol} · ₹
                    {formatNumber(peer.current_price, grouping, 2)} · {metric}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <Link
                      href={`/company/${encodeURIComponent(String(peer.symbol))}`}
                      className="btn-chip"
                      style={{ textDecoration: "none" }}
                    >
                      Open {peer.symbol} →
                    </Link>
                    <Link
                      href={`/compare?symbols=${encodeURIComponent(`${symbol},${peer.symbol}`)}`}
                      className="btn-chip"
                      style={{ textDecoration: "none" }}
                    >
                      Compare vs {symbol}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })()}

      {/* Explore More */}
      <Card>
        <strong style={{ fontSize: 15, display: "block", marginBottom: 10 }}>
          Explore More
        </strong>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link
            href={`/companies?sector=${encodeURIComponent(company.sector || "")}`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            More {company.sector || "Sector"} stocks →
          </Link>
          <Link
            href={`/community?symbol=${encodeURIComponent(symbol)}`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            {symbol} Community Notes →
          </Link>
          <Link
            href="/news"
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Latest Equity News
          </Link>
          <Link
            href="/sectors"
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Sectoral Heatmaps
          </Link>
          <Link
            href="/screens"
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Formula Screener
          </Link>
          <Link
            href={`/compare?symbols=${encodeURIComponent(symbol)}`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Peer Compare Basket
          </Link>
          <Link
            href="/markets"
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            NSE/BSE Disclosures Feed
          </Link>
          <Link
            href="/methodology"
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Calculation Methodology
          </Link>
        </div>
      </Card>
    </>
  );
}
