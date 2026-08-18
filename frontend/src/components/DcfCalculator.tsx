"use client";

import React, { useMemo, useState } from "react";
import type { ValuationModelsResponse } from "@/lib/types";

interface DcfCalculatorProps {
  initialData: ValuationModelsResponse;
  symbol?: string;
}

export function DcfCalculator({ initialData }: DcfCalculatorProps) {
  const { dcf_model, reverse_dcf, graham_and_lynch } = initialData;

  const [wacc, setWacc] = useState<number>(dcf_model.wacc_pct);
  const [growth5Y, setGrowth5Y] = useState<number>(dcf_model.assumed_growth_5y_pct);
  const [terminalGrowth, setTerminalGrowth] = useState<number>(dcf_model.terminal_growth_pct);

  const calculatedDcf = useMemo(() => {
    const r = wacc / 100.0;
    const g5 = growth5Y / 100.0;
    const tg = terminalGrowth / 100.0;
    const baseFcf = dcf_model.base_fcf_cr;

    if (r <= tg || baseFcf <= 0) {
      return {
        fairValue: dcf_model.fair_value_per_share,
        marginOfSafety: dcf_model.margin_of_safety_pct,
        projections: dcf_model.projections,
        sumPvFcf: dcf_model.sum_pv_fcf_cr,
        pvTerminal: dcf_model.pv_terminal_value_cr,
        equityValue: dcf_model.equity_value_cr,
      };
    }

    const projections = [];
    let currentFcf = baseFcf;
    let sumPvFcf = 0.0;

    for (let yr = 1; yr <= 5; yr++) {
      const gStep = g5 * (1.0 - (yr - 1) * 0.05);
      currentFcf *= (1.0 + gStep);
      const df = 1.0 / Math.pow(1.0 + r, yr);
      const pv = currentFcf * df;
      sumPvFcf += pv;

      projections.push({
        year: `Year ${yr}`,
        growth_rate_pct: parseFloat((gStep * 100.0).toFixed(1)),
        projected_fcf_cr: parseFloat(currentFcf.toFixed(1)),
        discount_factor: parseFloat(df.toFixed(4)),
        present_value_cr: parseFloat(pv.toFixed(1)),
      });
    }

    const terminalFcf = currentFcf * (1.0 + tg);
    const terminalValue = terminalFcf / (r - tg);
    const pvTerminal = terminalValue / Math.pow(1.0 + r, 5);

    const ev = sumPvFcf + pvTerminal;
    const netDebtAdj = dcf_model.equity_value_cr - dcf_model.enterprise_value_cr;
    const equityVal = ev + netDebtAdj;

    const sharesCr = (dcf_model.equity_value_cr / Math.max(1.0, dcf_model.fair_value_per_share));
    const fairVal = sharesCr > 0 ? equityVal / sharesCr : dcf_model.fair_value_per_share;

    const mos = dcf_model.cmp > 0 ? ((fairVal - dcf_model.cmp) / dcf_model.cmp) * 100.0 : 0.0;

    return {
      fairValue: Math.max(1.0, parseFloat(fairVal.toFixed(1))),
      marginOfSafety: parseFloat(mos.toFixed(1)),
      projections,
      sumPvFcf: parseFloat(sumPvFcf.toFixed(1)),
      pvTerminal: parseFloat(pvTerminal.toFixed(1)),
      equityValue: parseFloat(equityVal.toFixed(1)),
    };
  }, [wacc, growth5Y, terminalGrowth, dcf_model]);

  const { fairValue, marginOfSafety, projections } = calculatedDcf;
  const isUndervalued = marginOfSafety > 0;

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
      data-testid="dcf-calculator"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Interactive Intrinsic Valuation & DCF Modeler
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            2-Stage Discounted Cash Flow, Reverse DCF Implied Growth, and Graham/Lynch Multiples
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
          <span style={{ fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
            CMP: ₹{dcf_model.cmp.toLocaleString()}
          </span>
          <span
            style={{
              fontSize: "0.85rem",
              fontWeight: 700,
              padding: "0.25rem 0.6rem",
              borderRadius: "999px",
              background: isUndervalued ? "rgb(var(--color-gain) / 0.15)" : "rgb(var(--color-loss) / 0.15)",
              color: isUndervalued ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
            }}
          >
            {isUndervalued ? "Undervalued" : "Overvalued"} ({marginOfSafety >= 0 ? `+${marginOfSafety}%` : `${marginOfSafety}%`})
          </span>
        </div>
      </div>

      <div
        style={{
          padding: "1.25rem",
          borderRadius: "var(--radius-md, 8px)",
          border: `1px solid ${isUndervalued ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))"}`,
          background: "rgb(var(--color-base))",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "1rem",
          alignItems: "center",
        }}
      >
        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))", textTransform: "uppercase" }}>
            DCF Intrinsic Value
          </span>
          <div style={{ fontSize: "1.8rem", fontWeight: 800, color: isUndervalued ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))" }}>
            ₹{fairValue.toFixed(1)}
          </div>
          <span style={{ fontSize: "0.75rem", color: "rgb(var(--color-text-secondary))" }}>
            Per share fair value
          </span>
        </div>

        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))", textTransform: "uppercase" }}>
            Graham Number
          </span>
          <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            ₹{graham_and_lynch.graham_number.toFixed(1)}
          </div>
          <span style={{ fontSize: "0.75rem", color: graham_and_lynch.graham_discount_pct >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))" }}>
            {graham_and_lynch.graham_discount_pct >= 0 ? `+${graham_and_lynch.graham_discount_pct}% vs CMP` : `${graham_and_lynch.graham_discount_pct}% vs CMP`}
          </span>
        </div>

        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))", textTransform: "uppercase" }}>
            Peter Lynch Fair Value
          </span>
          <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            ₹{graham_and_lynch.peter_lynch_fair_value.toFixed(1)}
          </div>
          <span style={{ fontSize: "0.75rem", color: graham_and_lynch.peter_lynch_discount_pct >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))" }}>
            {graham_and_lynch.peter_lynch_discount_pct >= 0 ? `+${graham_and_lynch.peter_lynch_discount_pct}% vs CMP` : `${graham_and_lynch.peter_lynch_discount_pct}% vs CMP`}
          </span>
        </div>

        <div>
          <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))", textTransform: "uppercase" }}>
            Reverse DCF Implied Growth
          </span>
          <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "rgb(var(--color-accent))" }}>
            {reverse_dcf.implied_fcf_cagr_5y.toFixed(1)}% CAGR
          </div>
          <span style={{ fontSize: "0.72rem", color: "rgb(var(--color-text-secondary))" }}>
            {reverse_dcf.verdict}
          </span>
        </div>
      </div>

      <div
        style={{
          padding: "1rem",
          borderRadius: "var(--radius-md, 8px)",
          border: "1px solid rgb(var(--color-border))",
          background: "rgb(var(--color-base))",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1.25rem",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>Discount Rate (WACC)</span>
            <span style={{ color: "rgb(var(--color-accent))" }}>{wacc.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="8.0"
            max="18.0"
            step="0.5"
            value={wacc}
            onChange={(e) => setWacc(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: "rgb(var(--color-accent))" }}
          />
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Cost of equity and capital hurdle</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>5-Year FCF Growth CAGR</span>
            <span style={{ color: "rgb(var(--color-accent))" }}>{growth5Y.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="2.0"
            max="35.0"
            step="0.5"
            value={growth5Y}
            onChange={(e) => setGrowth5Y(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: "rgb(var(--color-accent))" }}
          />
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Assumed stage-1 cash flow expansion</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 600 }}>
            <span>Terminal Growth Rate</span>
            <span style={{ color: "rgb(var(--color-accent))" }}>{terminalGrowth.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            min="2.0"
            max="7.0"
            step="0.25"
            value={terminalGrowth}
            onChange={(e) => setTerminalGrowth(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: "rgb(var(--color-accent))" }}
          />
          <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))" }}>Long-term perpetual GDP growth rate</span>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.9rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
          5-Year Projected Cash Flow Schedule (₹ Cr)
        </h4>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", textAlign: "right" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid rgb(var(--color-border))", color: "rgb(var(--color-text-secondary))" }}>
              <th style={{ textAlign: "left", padding: "0.4rem 0.6rem" }}>Projection Period</th>
              <th style={{ padding: "0.4rem 0.6rem" }}>Growth Rate</th>
              <th style={{ padding: "0.4rem 0.6rem" }}>Projected FCF</th>
              <th style={{ padding: "0.4rem 0.6rem" }}>Discount Factor</th>
              <th style={{ padding: "0.4rem 0.6rem" }}>Present Value (PV)</th>
            </tr>
          </thead>
          <tbody>
            {projections.map((p) => (
              <tr key={p.year} style={{ borderBottom: "1px solid rgb(var(--color-border))" }}>
                <td style={{ textAlign: "left", padding: "0.5rem 0.6rem", fontWeight: 600, color: "rgb(var(--color-text-primary))" }}>
                  {p.year}
                </td>
                <td style={{ padding: "0.5rem 0.6rem", color: "rgb(var(--color-text-secondary))" }}>
                  {p.growth_rate_pct}%
                </td>
                <td style={{ padding: "0.5rem 0.6rem", fontWeight: 600, color: "rgb(var(--color-text-primary))" }}>
                  ₹{p.projected_fcf_cr.toLocaleString()}
                </td>
                <td style={{ padding: "0.5rem 0.6rem", color: "rgb(var(--color-text-secondary))" }}>
                  {p.discount_factor.toFixed(4)}
                </td>
                <td style={{ padding: "0.5rem 0.6rem", fontWeight: 700, color: "rgb(var(--color-accent))" }}>
                  ₹{p.present_value_cr.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
