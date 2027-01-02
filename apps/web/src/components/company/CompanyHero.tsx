"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  readBrowserToken,
  readGuestWatchlist,
  writeGuestWatchlist,
} from "@/lib/browserSession";
import { useAppSettings } from "@/components/Providers";
import { CompanyBrandBadge } from "@/components/CompanyCharts";
import { Tag } from "@/components/Primitives";
import { quoteObservationLabel } from "@/lib/quotePresentation";
import { buildCsv, formatCurrencyCr, formatNumber } from "@/lib/format";
import { RESEARCH_PATH } from "@/lib/research-entry";

interface LiveQuoteInfo {
  price?: number | null;
  asOfDate?: string | null;
  exchangeTime?: string | null;
  prevClose?: number | null;
  changePct?: number | null;
  marketOpen?: boolean;
  updatedAt?: string;
  source?: string;
}

interface CompanyHeroProps {
  company: Record<string, any>;
  ttmRatios: Record<string, any>;
  priceHistory: Array<Record<string, any>>;
  coverageStatus?: string;
  coverageReason?: string;
  reporting: "consolidated" | "standalone";
  onReportingChange: (r: "consolidated" | "standalone") => void;
  isFinancialSector: boolean;
  liveQuote?: LiveQuoteInfo | null;
}

export function CompanyHero({
  company,
  ttmRatios,
  priceHistory,
  coverageStatus,
  coverageReason,
  reporting,
  onReportingChange,
  isFinancialSector,
  liveQuote,
}: CompanyHeroProps) {
  const { grouping } = useAppSettings();
  const [copiedMd, setCopiedMd] = useState<"idle" | "copied" | "error">("idle");
  const [guestSaved, setGuestSaved] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [watchlistBusy, setWatchlistBusy] = useState(false);
  const [watchlistMessage, setWatchlistMessage] = useState("");
  const queryClient = useQueryClient();
  const symbol = String(company.symbol || "");
  useEffect(() => {
    const active = readBrowserToken();
    setToken(active);
    setGuestSaved(!active && readGuestWatchlist().includes(symbol));
    setWatchlistMessage("");
    setAuthReady(true);
  }, [symbol]);

  const watchlists = useQuery({
    queryKey: ["watchlists", token],
    enabled: authReady && Boolean(token),
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/v1/watchlists", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal,
      });
      if (!response.ok) throw new Error("Account watchlist unavailable");
      return response.json() as Promise<
        Array<{
          id: number;
          items: Array<{ id: number; symbol: string; qty?: number | null }>;
        }>
      >;
    },
  });
  const defaultList = watchlists.data?.[0];
  const savedItem = token
    ? defaultList?.items.find((item) => item.symbol === symbol)
    : undefined;
  const inWatchlist = token ? Boolean(savedItem) : guestSaved;

  const toggleWatchlist = async () => {
    if (!authReady || watchlistBusy || readBrowserToken() !== token) return;
    setWatchlistMessage("");
    if (!token) {
      const list = readGuestWatchlist();
      if (!list.includes(symbol) && list.length >= 100) {
        setWatchlistMessage("Guest watchlist is full.");
        return;
      }
      const next = list.includes(symbol)
        ? list.filter((s) => s !== symbol)
        : [...list, symbol];
      if (writeGuestWatchlist(next))
        setGuestSaved(readGuestWatchlist().includes(symbol));
      else setWatchlistMessage("Tab storage unavailable.");
      return;
    }
    if (watchlists.isError) {
      await watchlists.refetch();
      return;
    }
    if (!watchlists.data) return;
    if (
      savedItem &&
      Number(savedItem.qty) > 0 &&
      !window.confirm(
        "Remove this saved holding, including its quantity and cost, from your default watchlist?",
      )
    )
      return;
    setWatchlistBusy(true);
    try {
      const response = await fetch(
        savedItem
          ? `/api/v1/watchlists/items/${savedItem.id}`
          : "/api/v1/watchlists/items",
        {
          method: savedItem ? "DELETE" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          ...(savedItem
            ? {}
            : {
                body: JSON.stringify({
                  watchlistId: defaultList?.id,
                  companySymbol: symbol,
                }),
              }),
        },
      );
      if (!response.ok) throw new Error("Watchlist update not confirmed");
      if (readBrowserToken() === token)
        await queryClient.invalidateQueries({
          queryKey: ["watchlists", token],
        });
    } catch {
      if (readBrowserToken() === token)
        setWatchlistMessage(
          "Watchlist update not confirmed. Check your account before retrying.",
        );
    } finally {
      setWatchlistBusy(false);
    }
  };

  const sortedBars = [...(priceHistory || [])]
    .filter((b) => Number(b.close) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const latestBar = sortedBars[sortedBars.length - 1];
  const prevBar = sortedBars[sortedBars.length - 2];

  const hasLivePrice = Boolean(liveQuote?.price && liveQuote.price > 0);
  const priceNum = hasLivePrice
    ? Number(liveQuote!.price)
    : Number(company.current_price || latestBar?.close || 0);
  const prevClose =
    hasLivePrice && liveQuote?.prevClose
      ? Number(liveQuote.prevClose)
      : prevBar
        ? Number(prevBar.close)
        : null;
  const rawDelta =
    prevClose && prevClose > 0 && priceNum > 0 ? priceNum - prevClose : null;
  const dayPct =
    hasLivePrice && liveQuote?.changePct != null
      ? Number(liveQuote.changePct)
      : rawDelta !== null && prevClose
        ? (rawDelta / prevClose) * 100
        : null;
  const dayDelta =
    rawDelta !== null && (rawDelta !== 0 || !dayPct)
      ? rawDelta
      : dayPct !== null && priceNum > 0
        ? (priceNum * dayPct) / (100 + dayPct)
        : null;
  const isUp = (dayPct ?? dayDelta ?? 0) >= 0;
  const asOf =
    String(company.as_of || latestBar?.date || "").slice(0, 10) || "unreported";

  const mcapCr = company.market_cap ? Number(company.market_cap) : null;
  const pe = ttmRatios.pe_ratio;

  const handleCopyMarkdown = async () => {
    try {
      const res = await fetch(
        `/api/v1/companies/${encodeURIComponent(symbol)}/markdown`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const md = await res.text();
      await navigator.clipboard.writeText(md);
      setCopiedMd("copied");
      setTimeout(() => setCopiedMd("idle"), 2000);
    } catch {
      setCopiedMd("error");
      setTimeout(() => setCopiedMd("idle"), 2500);
    }
  };

  const handleExportSummary = () => {
    const csv = buildCsv(
      ["Metric", "Value", "Source", "As Of"],
      [
        ["Symbol", symbol, "NSE/BSE", asOf],
        ["Company", company.name, "NSE/BSE", asOf],
        [
          "EOD Price (INR)",
          Number(company.current_price || latestBar?.close) > 0
            ? Number(company.current_price || latestBar?.close)
            : "",
          company.data_source || "Stored EOD",
          asOf,
        ],
        [
          "Market Cap (Cr)",
          mcapCr !== null ? mcapCr.toFixed(2) : "",
          "Derived",
          asOf,
        ],
        ["P/E (TTM)", pe ?? "", "XBRL + EOD", asOf],
        ["P/B", ttmRatios.price_to_book ?? "", "XBRL + EOD", asOf],
        ["ROE %", ttmRatios.roe ?? "", "XBRL", asOf],
        [
          "ROCE %",
          isFinancialSector ? "n/m (lender)" : (ttmRatios.roce ?? ""),
          "XBRL",
          asOf,
        ],
        ["52W High", company.high_52w ?? "", "Bhavcopy", asOf],
        ["52W Low", company.low_52w ?? "", "Bhavcopy", asOf],
      ],
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${symbol}-summary-${asOf}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section id="overview" className="company-hero-card">
      <div className="company-hero-top">
        <div className="company-hero-left">
          <CompanyBrandBadge
            symbol={symbol}
            name={String(company.name || symbol)}
          />
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <h1
                className="serif-title"
                style={{
                  margin: 0,
                  fontSize: "clamp(22px, 3vw, 28px)",
                  lineHeight: 1.15,
                }}
              >
                {symbol}
              </h1>
              <Tag tone="neutral">{company.sector || "Equity"}</Tag>
              {coverageStatus && (
                <Tag
                  tone={coverageStatus === "Verified" ? "pos" : "warn"}
                  title={coverageReason}
                >
                  {coverageStatus}
                </Tag>
              )}
              <button
                type="button"
                className="btn-chip"
                onClick={toggleWatchlist}
                aria-pressed={inWatchlist}
                disabled={
                  !authReady ||
                  watchlistBusy ||
                  Boolean(token && watchlists.isLoading)
                }
                title={
                  token
                    ? "Default account watchlist"
                    : "Guest watchlist for this tab"
                }
              >
                {watchlistBusy
                  ? "Updating…"
                  : token && watchlists.isError
                    ? "Retry watchlist"
                    : inWatchlist
                      ? "✓ Watchlisted"
                      : "+ Watchlist"}
              </button>
              {watchlistMessage && (
                <span
                  role="status"
                  style={{ fontSize: 12, color: "var(--muted)" }}
                >
                  {watchlistMessage}
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: "var(--text-secondary)",
                marginTop: 4,
              }}
            >
              {company.name}
            </div>
            <div
              style={{
                fontSize: 12,
                color: "var(--muted)",
                marginTop: 2,
                display: "flex",
                gap: 12,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              {company.nse_symbol && (
                <span>
                  NSE: <strong className="mono">{company.nse_symbol}</strong>
                </span>
              )}
              {company.bse_code && (
                <span>
                  BSE: <strong className="mono">{company.bse_code}</strong>
                </span>
              )}
              {company.isin && (
                <span>
                  ISIN: <strong className="mono">{company.isin}</strong>
                </span>
              )}
              <span>
                Basis:{" "}
                <strong>
                  {reporting === "standalone" ? "Standalone" : "Consolidated"}
                </strong>
              </span>
              <span>
                Source:{" "}
                <strong className="mono">
                  {String(company.data_source || "NSE_BHAVCOPY")}
                </strong>
              </span>
              {company.website ? (
                <a
                  href={
                    String(company.website).startsWith("http")
                      ? company.website
                      : `https://${company.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-accent"
                >
                  Website ↗
                </a>
              ) : (
                <a
                  href={`https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(company.nse_symbol || symbol)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-accent"
                >
                  NSE Quote ↗
                </a>
              )}
              <Link
                href="/status"
                className="pill"
                title="Company EOD observation date; inspect pipeline freshness"
              >
                EOD, as of {asOf}
              </Link>
            </div>
          </div>
        </div>

        <div className="company-hero-right">
          <div style={{ textAlign: "right" }}>
            <div
              className="mono num"
              style={{
                fontSize: "clamp(26px, 3.2vw, 34px)",
                fontWeight: 800,
                lineHeight: 1.1,
              }}
            >
              {priceNum > 0 ? `₹${formatNumber(priceNum, grouping, 2)}` : "—"}
            </div>
            {dayDelta !== null && dayPct !== null ? (
              <div
                className="mono num"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  marginTop: 4,
                  color: isUp ? "var(--positive)" : "var(--negative)",
                }}
              >
                {isUp ? "▲ +" : "▼ "}
                {Math.abs(dayDelta).toFixed(2)} ({dayPct >= 0 ? "+" : ""}
                {dayPct.toFixed(2)}%){" "}
                <span style={{ color: "var(--muted)" }}>
                  {hasLivePrice
                    ? quoteObservationLabel({ ...liveQuote, price: priceNum })
                    : `Stored EOD · ${asOf}`}
                </span>
              </div>
            ) : (
              <div
                style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}
              >
                Price as of{" "}
                {hasLivePrice ? liveQuote?.asOfDate || "unreported" : asOf}
              </div>
            )}
          </div>

          <div className="company-hero-mini-stats">
            <div>
              <span className="hero-mini-label">Market Cap</span>
              <span className="hero-mini-val mono num">
                {formatCurrencyCr(mcapCr, grouping)}
              </span>
            </div>
            <div>
              <span className="hero-mini-label">P/E (TTM)</span>
              <span className="hero-mini-val mono num">
                {formatNumber(pe, grouping, 2)}
              </span>
            </div>
            {Number(company.high_52w) > Number(company.low_52w) &&
              priceNum > 0 &&
              (() => {
                const lo = Number(company.low_52w);
                const hi = Number(company.high_52w);
                const pos = Math.max(
                  0,
                  Math.min(100, ((priceNum - lo) / (hi - lo)) * 100),
                );
                return (
                  <div style={{ minWidth: 150 }}>
                    <span className="hero-mini-label">
                      52W Range ({Math.round(pos)}%)
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginTop: 4,
                      }}
                    >
                      <span
                        className="mono"
                        style={{ fontSize: 10, color: "var(--muted)" }}
                      >
                        ₹{formatNumber(lo, grouping, 0)}
                      </span>
                      <div
                        style={{
                          position: "relative",
                          flex: 1,
                          height: 6,
                          borderRadius: 3,
                          background: "var(--border)",
                        }}
                      >
                        <div
                          style={{
                            width: `${pos}%`,
                            height: "100%",
                            borderRadius: 3,
                            background: "var(--accent)",
                          }}
                        />
                      </div>
                      <span
                        className="mono"
                        style={{ fontSize: 10, color: "var(--muted)" }}
                      >
                        ₹{formatNumber(hi, grouping, 0)}
                      </span>
                    </div>
                  </div>
                );
              })()}
          </div>
        </div>
      </div>

      <div className="company-hero-actions">
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {symbol && (
            <Link
              href={{
                pathname: RESEARCH_PATH,
                query: { symbol, basis: reporting },
              }}
              className="btn btn-primary btn-sm"
            >
              Ask about {symbol}
            </Link>
          )}
          <button
            type="button"
            className="btn-chip"
            onClick={handleCopyMarkdown}
          >
            {copiedMd === "copied"
              ? "✓ Copied Markdown"
              : copiedMd === "error"
                ? "Markdown copy failed"
                : "Copy as Markdown"}
          </button>
          <a
            href={`/api/v1/companies/${encodeURIComponent(symbol)}/markdown`}
            download={`${symbol}.md`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Download .md
          </a>
          <button
            type="button"
            className="btn-chip"
            onClick={handleExportSummary}
          >
            Export Summary CSV
          </button>
          <a
            href={`/api/v1/export/company-excel/${encodeURIComponent(symbol)}`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Download Excel Model
          </a>
          <Link
            href={`/compare?symbols=${encodeURIComponent(symbol)}`}
            className="btn-chip"
            style={{ textDecoration: "none" }}
          >
            Compare Peers →
          </Link>
        </div>

        <div
          style={{
            display: "flex",
            gap: 6,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Reporting:
          </span>
          <button
            type="button"
            className={`btn-chip ${reporting === "consolidated" ? "active" : ""}`}
            onClick={() => onReportingChange("consolidated")}
          >
            Consolidated
          </button>
          <button
            type="button"
            className={`btn-chip ${reporting === "standalone" ? "active" : ""}`}
            onClick={() => onReportingChange("standalone")}
          >
            Standalone
          </button>
        </div>
      </div>
    </section>
  );
}
