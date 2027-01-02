"use client";

import React from "react";
import { useAppSettings } from "@/components/Providers";
import { Card, MetricHelpTip, Tag } from "@/components/Primitives";
import { formatCurrencyCr, formatNumber, formatPercent } from "@/lib/format";

export function CompanyFundamentals({
  company,
  ttmRatios,
  priceHistory,
  isFinancialSector,
  hasAnnualStatements = true,
}: {
  company: Record<string, any>;
  ttmRatios: Record<string, any>;
  priceHistory: Array<Record<string, any>>;
  isFinancialSector: boolean;
  hasAnnualStatements?: boolean;
}) {
  const { grouping } = useAppSettings();

  const priceNum = Number(company.current_price || 0);
  const low52 = Number(company.low_52w || 0);
  const high52 = Number(company.high_52w || 0);
  const rangePct =
    high52 > low52 && priceNum > 0
      ? Math.max(
          0,
          Math.min(100, ((priceNum - low52) / (high52 - low52)) * 100),
        )
      : null;

  const sortedBars = [...(priceHistory || [])].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );
  const latestBar = sortedBars[sortedBars.length - 1];
  const latestVolume = latestBar?.volume ? Number(latestBar.volume) : null;
  const mcapCr = company.market_cap ? Number(company.market_cap) : null;
  const asOf =
    String(company.as_of || latestBar?.date || "").slice(0, 10) || "EOD";

  const eps = ttmRatios.eps;
  const bookValue = ttmRatios.book_value;
  const pe = ttmRatios.pe_ratio;
  const pb = ttmRatios.price_to_book;
  const roe = ttmRatios.roe;
  const divYield = ttmRatios.dividend_yield;
  const roce = ttmRatios.roce;
  const de = ttmRatios.debt_to_equity;
  const ebitda = ttmRatios.ebitda;

  return (
    <Card>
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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
            Key Fundamentals
          </h2>
          {company.sector && <Tag tone="neutral">{company.sector}</Tag>}
          {company.industry && <Tag tone="neutral">{company.industry}</Tag>}
        </div>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          Price-based figures as of {asOf} · Source:{" "}
          {company.data_source || "NSE / BSE XBRL & Bhavcopy"}
        </span>
      </div>

      {/* Prominent Top Pair */}
      <div className="fundamentals-top-pair">
        <div>
          <div className="fund-label">EPS (TTM)</div>
          <div className="fund-hero-val mono num">
            {eps !== null && eps !== undefined
              ? `₹${formatNumber(eps, grouping, 2)}`
              : "—"}
          </div>
        </div>
        <div>
          <div className="fund-label">Book Value</div>
          <div className="fund-hero-val mono num">
            {bookValue !== null &&
            bookValue !== undefined &&
            (Number(bookValue) > 0 || hasAnnualStatements)
              ? `₹${formatNumber(bookValue, grouping, 2)}`
              : "—"}
          </div>
        </div>
      </div>

      {/* 4-Column Metric Grid */}
      <div className="fundamentals-grid">
        <div>
          <div className="fund-label">Market Cap</div>
          <div className="fund-val mono num">
            {formatCurrencyCr(mcapCr, grouping)}
          </div>
        </div>
        <div>
          <div className="fund-label">P/E (TTM)</div>
          <div className="fund-val mono num">
            {formatNumber(pe, grouping, 2)}
          </div>
        </div>
        <div>
          <div className="fund-label">P/B</div>
          <div className="fund-val mono num">
            {formatNumber(pb, grouping, 2)}
          </div>
        </div>
        <div>
          <div
            className="fund-label"
            title={
              ttmRatios.roe_equity_period_end
                ? `Closing equity as of ${ttmRatios.roe_equity_period_end}`
                : undefined
            }
          >
            ROE
            {ttmRatios.roe_profit_basis
              ? ` (${ttmRatios.roe_profit_basis})`
              : ""}
          </div>
          <div className="fund-val mono num">{formatPercent(roe)}</div>
        </div>

        <div>
          <div className="fund-label">Dividend Yield</div>
          <div className="fund-val mono num">{formatPercent(divYield)}</div>
        </div>
        <div>
          <div className="fund-label">52W High</div>
          <div className="fund-val mono num">
            {high52 > 0 ? `₹${formatNumber(high52, grouping, 2)}` : "—"}
          </div>
        </div>
        <div>
          <div className="fund-label">52W Low</div>
          <div className="fund-val mono num">
            {low52 > 0 ? `₹${formatNumber(low52, grouping, 2)}` : "—"}
          </div>
        </div>
        <div>
          <div className="fund-label">EOD Volume</div>
          <div className="fund-val mono num">
            {latestVolume !== null && latestVolume > 0
              ? formatNumber(latestVolume, grouping, 0)
              : "—"}
          </div>
        </div>

        <div className="fund-range-cell">
          <div className="fund-label">52-Week Price Position</div>
          <div className="fund-val mono num" style={{ fontSize: 13 }}>
            {low52 > 0 && high52 > 0
              ? `₹${formatNumber(low52, grouping, 2)} – ₹${formatNumber(high52, grouping, 2)}`
              : "—"}
          </div>
          {rangePct !== null && (
            <div
              className="range-bar-track"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(rangePct)}
              aria-label={`Price at ${Math.round(rangePct)}% of 52-week range`}
            >
              <div className="range-bar-dot" style={{ left: `${rangePct}%` }} />
            </div>
          )}
        </div>

        <div>
          <div className="fund-label">
            ROCE{" "}
            <MetricHelpTip text="Return on Capital Employed measures operating efficiency on debt + equity. Not meaningful (n/m) for Banks & NBFCs where deposits act as raw material." />
          </div>
          <div className="fund-val mono num">
            {isFinancialSector ? (
              <span className="nm-lender">n/m (lender)</span>
            ) : (
              formatPercent(roce)
            )}
          </div>
        </div>
        <div>
          <div className="fund-label">
            Debt to Equity{" "}
            <MetricHelpTip text="Total borrowings divided by shareholders' equity. Not meaningful (n/m) for Banks & NBFCs because customer deposits are core liabilities." />
          </div>
          <div className="fund-val mono num">
            {isFinancialSector ? (
              <span className="nm-lender">n/m (lender)</span>
            ) : (
              formatNumber(de, grouping, 2)
            )}
          </div>
        </div>
        <div>
          <div className="fund-label">
            EBITDA / Op. Profit{" "}
            <MetricHelpTip text="Earnings Before Interest, Taxes, Depreciation & Amortization. Not meaningful (n/m) for lenders because interest is core operating income/expense." />
          </div>
          <div className="fund-val mono num">
            {isFinancialSector ? (
              <span className="nm-lender">n/m (lender)</span>
            ) : (
              formatCurrencyCr(ebitda, grouping)
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
