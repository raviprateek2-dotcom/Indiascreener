"use client";

import React from "react";
import type { DividendCalendar } from "@/lib/types";
import { formatDate } from "@/lib/format";

interface DividendCalendarWidgetProps {
  data: DividendCalendar;
  totalMarketValue: number;
}

export function DividendCalendarWidget({ data, totalMarketValue: _totalMarketValue }: DividendCalendarWidgetProps) {
  const { projected_annual_dividend, portfolio_dividend_yield_pct, events } = data;

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="dividend-calendar-widget"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Dividend Income & Cash Flow Projection
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
            Annual cash yield from equity holdings based on corporate dividend distributions
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline" }}>
          <div>
            <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))", display: "block" }}>Annual Cashflow</span>
            <span style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-gain))", fontFamily: "monospace" }}>
              ₹{Math.round(projected_annual_dividend).toLocaleString("en-IN")}
            </span>
          </div>
          <div>
            <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))", display: "block" }}>Portfolio Yield</span>
            <span style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-accent))", fontFamily: "monospace" }}>
              {portfolio_dividend_yield_pct.toFixed(2)}%
            </span>
          </div>
        </div>
      </div>

      {events.length === 0 ? (
        <p style={{ margin: 0, fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
          No corporate dividend distributions recorded for current holdings in the trailing 12 months.
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid rgb(var(--color-border))", color: "rgb(var(--color-text-secondary))", textTransform: "uppercase", fontSize: "0.7rem" }}>
                <th style={{ padding: "0.5rem 0.5rem" }}>Company</th>
                <th style={{ padding: "0.5rem 0.5rem" }}>Ex-Date</th>
                <th style={{ padding: "0.5rem 0.5rem", textAlign: "right" }}>Per Share</th>
                <th style={{ padding: "0.5rem 0.5rem", textAlign: "right" }}>Quantity</th>
                <th style={{ padding: "0.5rem 0.5rem", textAlign: "right" }}>Estimated Payout</th>
              </tr>
            </thead>
            <tbody>
              {events.map((evt, idx) => (
                <tr
                  key={`${evt.symbol}-${evt.ex_date}-${idx}`}
                  style={{
                    borderBottom: "1px solid rgb(var(--color-border))",
                  }}
                >
                  <td style={{ padding: "0.5rem", fontWeight: 600, color: "rgb(var(--color-text-primary))" }}>
                    {evt.symbol}
                  </td>
                  <td style={{ padding: "0.5rem", color: "rgb(var(--color-text-secondary))" }}>
                    {evt.ex_date ? formatDate(evt.ex_date) : "—"}
                  </td>
                  <td style={{ padding: "0.5rem", textAlign: "right", fontFamily: "monospace", color: "rgb(var(--color-text-primary))" }}>
                    ₹{evt.amount_per_share.toFixed(2)}
                  </td>
                  <td style={{ padding: "0.5rem", textAlign: "right", fontFamily: "monospace", color: "rgb(var(--color-text-secondary))" }}>
                    {evt.quantity.toLocaleString()}
                  </td>
                  <td style={{ padding: "0.5rem", textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: "rgb(var(--color-gain))" }}>
                    ₹{Math.round(evt.estimated_payout).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
