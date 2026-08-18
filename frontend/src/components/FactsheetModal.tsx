"use client";

import React, { useState } from "react";
import type { CompanyDetail, CompanyForensicsResponse, ValuationModelsResponse } from "@/lib/types";

interface FactsheetModalProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuation?: ValuationModelsResponse | null;
}

export function FactsheetModal({ company, forensics, valuation }: FactsheetModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          padding: "0.4rem 0.85rem",
          borderRadius: "6px",
          border: "1px solid rgb(var(--color-border))",
          background: "rgb(var(--color-surface))",
          color: "rgb(var(--color-text-primary))",
          fontSize: "0.8rem",
          fontWeight: 600,
          cursor: "pointer",
          transition: "all 0.15s ease",
        }}
      >
        <span>📄</span> Institutional Factsheet (PDF)
      </button>

      {isOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.75)",
            zIndex: 9999,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "1rem",
          }}
          onClick={() => setIsOpen(false)}
        >
          <div
            style={{
              background: "rgb(var(--color-base))",
              borderRadius: "12px",
              border: "1px solid rgb(var(--color-border))",
              width: "100%",
              maxWidth: "840px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "2rem",
              display: "flex",
              flexDirection: "column",
              gap: "1.5rem",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgb(var(--color-border))", paddingBottom: "1rem" }}>
              <div>
                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "rgb(var(--color-accent))", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Institutional Research Tear-Sheet
                </span>
                <h2 style={{ margin: "0.2rem 0 0", fontSize: "1.4rem", fontWeight: 800, color: "rgb(var(--color-text-primary))" }}>
                  {company.name} ({company.symbol})
                </h2>
                <span style={{ fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
                  {company.sector} • {company.industry}
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={handlePrint}
                  style={{
                    padding: "0.4rem 0.85rem",
                    borderRadius: "6px",
                    border: "none",
                    background: "rgb(var(--color-accent))",
                    color: "rgb(var(--color-base))",
                    fontSize: "0.8rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  🖨 Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  style={{
                    padding: "0.4rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid rgb(var(--color-border))",
                    background: "transparent",
                    color: "rgb(var(--color-text-secondary))",
                    fontSize: "0.8rem",
                    cursor: "pointer",
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "0.75rem",
              }}
            >
              <div style={{ padding: "0.6rem", borderRadius: "6px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>CMP</span>
                <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-text-primary))" }}>
                  ₹{company.snapshot.cmp?.toLocaleString() ?? "—"}
                </div>
              </div>

              <div style={{ padding: "0.6rem", borderRadius: "6px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>Market Cap</span>
                <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-text-primary))" }}>
                  ₹{company.snapshot.market_cap ? `${(company.snapshot.market_cap / 100).toFixed(0)} Cr` : "—"}
                </div>
              </div>

              <div style={{ padding: "0.6rem", borderRadius: "6px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>P/E Ratio</span>
                <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-text-primary))" }}>
                  {company.snapshot.pe?.toFixed(1) ?? "—"}x
                </div>
              </div>

              <div style={{ padding: "0.6rem", borderRadius: "6px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>Return on Equity</span>
                <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-gain))" }}>
                  {company.snapshot.roe?.toFixed(1) ?? "—"}%
                </div>
              </div>

              {forensics && (
                <div style={{ padding: "0.6rem", borderRadius: "6px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                  <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>Piotroski Score</span>
                  <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "rgb(var(--color-gain))" }}>
                    {forensics.piotroski_f_score.score} / 9
                  </div>
                </div>
              )}
            </div>

            {valuation && (
              <div style={{ padding: "1rem", borderRadius: "8px", background: "rgb(var(--color-surface))", border: "1px solid rgb(var(--color-border))" }}>
                <h4 style={{ margin: "0 0 0.5rem", fontSize: "0.9rem", fontWeight: 700 }}>Intrinsic Valuation Summary</h4>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", fontSize: "0.8rem" }}>
                  <span>DCF Fair Value: <strong>₹{valuation.dcf_model.fair_value_per_share.toFixed(1)}</strong></span>
                  <span>Graham Number: <strong>₹{valuation.graham_and_lynch.graham_number.toFixed(1)}</strong></span>
                  <span>Reverse DCF Implied CAGR: <strong>{valuation.reverse_dcf.implied_fcf_cagr_5y.toFixed(1)}%</strong></span>
                  <span>Verdict: <strong style={{ color: valuation.dcf_model.valuation_verdict === "Undervalued" ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))" }}>{valuation.dcf_model.valuation_verdict}</strong></span>
                </div>
              </div>
            )}

            <div style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))", borderTop: "1px solid rgb(var(--color-border))", paddingTop: "0.75rem" }}>
              Indiscreener Institutional Platform • For informational and educational research purposes only. Not SEBI investment advice.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
