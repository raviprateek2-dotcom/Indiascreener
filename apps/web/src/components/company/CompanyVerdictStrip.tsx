"use client";

import React from "react";
import Link from "next/link";
import { useAppSettings } from "@/components/Providers";
import { formatCurrencyCr, formatNumber, formatPercent } from "@/lib/format";
import { ownershipDelta } from "@/lib/shareholdingOwnership";

function medianVal(nums: number[]): number | null {
  const v = nums
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (v.length === 0) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 0 ? (v[m - 1]! + v[m]!) / 2 : v[m]!;
}

export function CompanyVerdictStrip({
  symbol,
  ttmRatios,
  peers,
  annualStatements,
  quarterlyStatements,
  shareholding,
  scorecard,
  technicals,
  growth,
  reverseDcf,
  forensicScorecard,
}: {
  symbol: string;
  ttmRatios: Record<string, any>;
  peers: Array<Record<string, any>>;
  annualStatements: Array<Record<string, any>>;
  quarterlyStatements: Array<Record<string, any>>;
  shareholding: Array<Record<string, any>>;
  scorecard?: Record<string, any>;
  technicals?: Record<string, any>;
  growth?: Record<string, any>;
  reverseDcf?: Record<string, any>;
  forensicScorecard?: Record<string, any>;
}) {
  const { grouping } = useAppSettings();

  const sortedAnn = [...(annualStatements || [])].sort((a, b) =>
    String(a.period_end || "").localeCompare(String(b.period_end || "")),
  );
  const latestAnn = sortedAnn[sortedAnn.length - 1];

  const sortedQtr = [...(quarterlyStatements || [])].sort((a, b) =>
    String(a.period_end || "").localeCompare(String(b.period_end || "")),
  );
  const latestQtr = sortedQtr[sortedQtr.length - 1];
  const yoyQtr = sortedQtr.length >= 5 ? sortedQtr[sortedQtr.length - 5] : null;
  const qtrNp =
    latestQtr?.net_profit != null ? Number(latestQtr.net_profit) : null;
  const yoyNp = yoyQtr?.net_profit != null ? Number(yoyQtr.net_profit) : null;
  const qtrYoyPct =
    qtrNp !== null && yoyNp !== null && yoyNp > 0
      ? ((qtrNp - yoyNp) / yoyNp) * 100
      : null;

  const sortedShp = [...(shareholding || [])].sort((a, b) =>
    String(a.quarter_end || "").localeCompare(String(b.quarter_end || "")),
  );
  const latestShp = sortedShp[sortedShp.length - 1];
  const prevShp = sortedShp[sortedShp.length - 2];
  const fiiDelta = ownershipDelta(latestShp, prevShp, "FII");
  const diiDelta = ownershipDelta(latestShp, prevShp, "DII");

  const peerCompareList = [
    symbol,
    ...(peers || [])
      .map((p) => String(p.symbol || "").toUpperCase())
      .filter((s) => s && s !== symbol)
      .slice(0, 3),
  ].join(",");

  const peNum = Number(ttmRatios.pe_ratio);
  const roeNum =
    ttmRatios.roe == null || ttmRatios.roe === "" ? NaN : Number(ttmRatios.roe);
  const peerMedianPe = medianVal((peers || []).map((p) => Number(p.pe_ratio)));
  const peDiscountPct =
    Number.isFinite(peNum) && peNum > 0 && peerMedianPe && peerMedianPe > 0
      ? ((peNum - peerMedianPe) / peerMedianPe) * 100
      : null;

  const cagr5yNp =
    typeof growth?.netProfit?.cagr5Y === "number"
      ? growth.netProfit.cagr5Y
      : null;
  const overallScore =
    typeof scorecard?.overallScore === "number" ? scorecard.overallScore : null;
  const overallRating = scorecard?.overallRating || "—";
  const techVerdict = technicals?.overall?.verdict || "—";

  // 1. What to Buy: Cash-conversion consistency across last 5 annual statements
  const recent5Ann = sortedAnn.slice(-5);
  const cashConsistentYears = recent5Ann.filter(
    (a) =>
      Number(a.net_profit) > 0 &&
      Number(a.cf_operating) >= Number(a.net_profit),
  ).length;
  const debtToEq =
    ttmRatios.debt_to_equity != null ? Number(ttmRatios.debt_to_equity) : null;

  // 2. When to Buy: Reverse DCF Expectation Gap
  const impliedGrowth =
    reverseDcf?.implied5YrCagrPercent != null
      ? Number(reverseDcf.implied5YrCagrPercent)
      : null;
  const expectationGap =
    impliedGrowth !== null && cagr5yNp !== null
      ? impliedGrowth - cagr5yNp
      : null;

  // 3. When to Watch / Thesis-Break Flags
  const thesisFlags: string[] = [];
  const mScore =
    forensicScorecard?.beneishMScore != null
      ? Number(forensicScorecard.beneishMScore)
      : null;
  if (mScore !== null && mScore > -1.78) {
    thesisFlags.push(`Beneish M-Score ${mScore.toFixed(2)} (> -1.78)`);
  }
  if (
    latestAnn &&
    Number(latestAnn.net_profit) > 0 &&
    Number(latestAnn.cf_operating) < Number(latestAnn.net_profit) * 0.7
  ) {
    thesisFlags.push("Operating cash flow < 70% of Net Profit");
  }
  const promoterDelta = ownershipDelta(latestShp, prevShp, "PROMOTER_TOTAL");
  if (promoterDelta !== null && promoterDelta <= -1.5) {
    thesisFlags.push(
      `Promoter stake ${promoterDelta.toFixed(1)}pp since previous filing`,
    );
  }
  const latestOpm =
    latestQtr?.opm_percent != null ? Number(latestQtr.opm_percent) : null;
  const yoyOpm =
    yoyQtr?.opm_percent != null ? Number(yoyQtr.opm_percent) : null;
  if (latestOpm !== null && yoyOpm !== null && latestOpm - yoyOpm <= -2.0) {
    thesisFlags.push(`OPM compressed ${(latestOpm - yoyOpm).toFixed(1)}pp YoY`);
  }

  const storyParts: string[] = [];
  if (
    Number.isFinite(peNum) &&
    peNum > 0 &&
    peDiscountPct !== null &&
    peerMedianPe !== null
  ) {
    const absDiff = Math.abs(peDiscountPct).toFixed(0);
    storyParts.push(
      peDiscountPct <= -5
        ? `Trading at ${peNum.toFixed(1)}x P/E (${absDiff}% below sector median ${peerMedianPe.toFixed(1)}x)`
        : peDiscountPct >= 5
          ? `Trading at ${peNum.toFixed(1)}x P/E (${absDiff}% above sector median ${peerMedianPe.toFixed(1)}x)`
          : `Trading in line with sector median P/E (${peerMedianPe.toFixed(1)}x)`,
    );
  }
  if (Number.isFinite(roeNum) && roeNum > 0) {
    storyParts.push(`${roeNum.toFixed(1)}% ROE`);
  }
  if (cagr5yNp !== null) {
    storyParts.push(
      `${cagr5yNp >= 0 ? "+" : ""}${cagr5yNp.toFixed(1)}% 5Y profit CAGR`,
    );
  }
  if (techVerdict !== "—" && techVerdict !== "Insufficient Data") {
    storyParts.push(`${techVerdict.toLowerCase()} technical trend`);
  }
  const bottomLine =
    storyParts.length > 0
      ? `${storyParts.join(" · ")}.`
      : "End-of-day filings, technicals, and peer ratios summarized below.";

  return (
    <section
      className="verdict-strip-card"
      aria-label="At-a-Glance Executive Summary"
    >
      <div className="verdict-strip-header">
        <div>
          <strong style={{ fontSize: 14 }}>30-Second Executive Snapshot</strong>
          <div
            style={{
              fontSize: 13,
              color: "var(--text-secondary)",
              marginTop: 3,
            }}
          >
            {bottomLine}
          </div>
        </div>
        <Link
          href={`/compare?symbols=${encodeURIComponent(peerCompareList)}`}
          className="btn-chip"
          style={{ textDecoration: "none" }}
        >
          Compare with Top Peers →
        </Link>
      </div>

      <div className="verdict-grid">
        <div className="verdict-tile">
          <div className="verdict-label">Valuation Anchor</div>
          <div className="verdict-val mono num">
            P/E {formatNumber(ttmRatios.pe_ratio, grouping, 2)}x · P/B{" "}
            {formatNumber(ttmRatios.price_to_book, grouping, 2)}x
          </div>
          <div className="verdict-sub">
            {peDiscountPct !== null && peerMedianPe !== null ? (
              <span>
                Peer median P/E:{" "}
                <strong className="mono">{peerMedianPe.toFixed(1)}x</strong>
              </span>
            ) : (
              <span>
                Score:{" "}
                <strong>
                  {overallScore !== null
                    ? `${overallScore}/100 (${overallRating})`
                    : "—"}
                </strong>
              </span>
            )}
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">
            Profitability
            {ttmRatios.roe_profit_basis
              ? ` (ROE ${ttmRatios.roe_profit_basis})`
              : ""}
          </div>
          <div className="verdict-val mono num">
            ROE {formatPercent(ttmRatios.roe)}
          </div>
          <div className="verdict-sub">
            Latest annual net profit:{" "}
            <strong className="mono">
              {latestAnn
                ? formatCurrencyCr(latestAnn.net_profit, grouping)
                : "—"}
            </strong>
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">
            Latest Quarter (
            {latestQtr ? String(latestQtr.period_end).slice(0, 7) : "QTR"})
          </div>
          <div className="verdict-val mono num">
            {qtrNp !== null ? formatCurrencyCr(qtrNp, grouping) : "—"}
          </div>
          <div className="verdict-sub">
            {qtrYoyPct !== null ? (
              <span
                style={{
                  color: qtrYoyPct >= 0 ? "var(--positive)" : "var(--negative)",
                  fontWeight: 700,
                }}
                className="mono"
              >
                {qtrYoyPct >= 0
                  ? `+${qtrYoyPct.toFixed(1)}%`
                  : `${qtrYoyPct.toFixed(1)}%`}{" "}
                YoY Net Profit
              </span>
            ) : (
              "Quarterly XBRL / Exchange Filing"
            )}
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">Institutional Flow &amp; Trend</div>
          <div className="verdict-val mono num" style={{ fontSize: 14 }}>
            {fiiDelta !== null && diiDelta !== null ? (
              <>
                FII{" "}
                {fiiDelta >= 0
                  ? `+${fiiDelta.toFixed(2)}`
                  : fiiDelta.toFixed(2)}
                pp · DII{" "}
                {diiDelta >= 0
                  ? `+${diiDelta.toFixed(2)}`
                  : diiDelta.toFixed(2)}
                pp
              </>
            ) : (
              `Technicals: ${techVerdict}`
            )}
          </div>
          <div className="verdict-sub">
            Score:{" "}
            <strong>
              {overallScore !== null
                ? `${overallScore}/100 (${overallRating})`
                : "—"}
            </strong>{" "}
            · {techVerdict}
          </div>
        </div>
      </div>

      {/* 3-Question Decision Framework: What to Buy · When to Buy · Thesis-Break Watch */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 12,
          marginTop: 14,
          paddingTop: 14,
          borderTop: "1px solid var(--border)",
        }}
      >
        <div
          style={{
            padding: "14px 15px",
            borderRadius: 10,
            border: "1px solid var(--border)",
            borderTop: "3px solid var(--accent)",
            background: "var(--surface)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "var(--accent)",
                }}
              >
                1. What to Buy · Quality Moat
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background:
                    cashConsistentYears >= 4 ||
                    (Number.isFinite(roeNum) && roeNum >= 15)
                      ? "var(--positive-tint)"
                      : "var(--warning-tint)",
                  color:
                    cashConsistentYears >= 4 ||
                    (Number.isFinite(roeNum) && roeNum >= 15)
                      ? "var(--positive)"
                      : "var(--warning)",
                }}
              >
                {cashConsistentYears >= 4 ||
                (Number.isFinite(roeNum) && roeNum >= 15)
                  ? "HIGH QUALITY"
                  : "MIXED"}
              </span>
            </div>
            <div
              style={{
                fontSize: 14.5,
                fontWeight: 700,
                marginTop: 6,
                color: "var(--text)",
              }}
            >
              {recent5Ann.length > 0
                ? `Cash-backed profits in ${cashConsistentYears}/${recent5Ann.length} yrs`
                : "Multi-year cash conversion check"}
            </div>
            <ul
              style={{
                margin: "8px 0 0",
                paddingLeft: 16,
                fontSize: 12,
                color: "var(--text-secondary)",
                display: "grid",
                gap: 4,
              }}
            >
              <li>
                ROE:{" "}
                <strong className="mono">
                  {Number.isFinite(roeNum) ? `${roeNum.toFixed(1)}%` : "—"}
                </strong>{" "}
                · Score:{" "}
                <strong className="mono">
                  {overallScore !== null
                    ? `${overallScore}/100 (${overallRating})`
                    : "—"}
                </strong>
              </li>
              <li>
                5Y Profit CAGR:{" "}
                <strong className="mono">
                  {cagr5yNp !== null ? `${cagr5yNp.toFixed(1)}%` : "—"}
                </strong>{" "}
                · D/E:{" "}
                <strong className="mono">
                  {debtToEq !== null ? debtToEq.toFixed(2) : "n/m"}
                </strong>
              </li>
            </ul>
          </div>
          <a
            href="#financials"
            className="link-accent"
            style={{ fontSize: 12, fontWeight: 600 }}
          >
            Inspect 10Y cash &amp; margins →
          </a>
        </div>

        <div
          style={{
            padding: "14px 15px",
            borderRadius: 10,
            border: "1px solid var(--border)",
            borderTop: "3px solid #0072B2",
            background: "var(--surface)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "#0072B2",
                }}
              >
                2. When to Buy · Valuation Edge
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background:
                    (peDiscountPct !== null && peDiscountPct <= 0) ||
                    (expectationGap !== null && expectationGap <= 0)
                      ? "var(--positive-tint)"
                      : "var(--info-tint)",
                  color:
                    (peDiscountPct !== null && peDiscountPct <= 0) ||
                    (expectationGap !== null && expectationGap <= 0)
                      ? "var(--positive)"
                      : "var(--info)",
                }}
              >
                {(peDiscountPct !== null && peDiscountPct <= 0) ||
                (expectationGap !== null && expectationGap <= 0)
                  ? "FAIR / DISCOUNT"
                  : "PRICED FOR GROWTH"}
              </span>
            </div>
            <div
              style={{
                fontSize: 14.5,
                fontWeight: 700,
                marginTop: 6,
                color: "var(--text)",
              }}
            >
              {impliedGrowth !== null
                ? `Market prices in ${impliedGrowth.toFixed(1)}% 10Y growth`
                : peDiscountPct !== null
                  ? `P/E ${peDiscountPct <= 0 ? `${Math.abs(peDiscountPct).toFixed(0)}% below` : `${peDiscountPct.toFixed(0)}% above`} peers`
                  : "Compare Reverse DCF & peer P/E"}
            </div>
            <ul
              style={{
                margin: "8px 0 0",
                paddingLeft: 16,
                fontSize: 12,
                color: "var(--text-secondary)",
                display: "grid",
                gap: 4,
              }}
            >
              <li>
                {expectationGap !== null && cagr5yNp !== null
                  ? expectationGap <= 0
                    ? `Margin of safety: 5Y CAGR (${cagr5yNp.toFixed(1)}%) beats implied`
                    : `Needs acceleration vs ${cagr5yNp.toFixed(1)}% 5Y CAGR`
                  : `Peer median P/E: ${peerMedianPe !== null ? `${peerMedianPe.toFixed(1)}x` : "—"}`}
              </li>
              <li>
                Technicals: <strong className="mono">{techVerdict}</strong> ·
                QTR YoY:{" "}
                <strong className="mono">
                  {qtrYoyPct !== null
                    ? `${qtrYoyPct >= 0 ? "+" : ""}${qtrYoyPct.toFixed(1)}%`
                    : "—"}
                </strong>
              </li>
            </ul>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <a
              href="#valuation"
              className="link-accent"
              style={{ fontSize: 12, fontWeight: 600 }}
            >
              Open Reverse DCF →
            </a>
            <Link
              href={`/compare?symbols=${encodeURIComponent(peerCompareList)}`}
              className="link-accent"
              style={{ fontSize: 12, fontWeight: 600 }}
            >
              Compare peers →
            </Link>
          </div>
        </div>

        <div
          style={{
            padding: "14px 15px",
            borderRadius: 10,
            border: `1px solid ${thesisFlags.length > 0 ? "rgba(185, 28, 28, 0.35)" : "var(--border)"}`,
            borderTop: `3px solid ${thesisFlags.length > 0 ? "var(--negative)" : "var(--positive)"}`,
            background:
              thesisFlags.length > 0
                ? "rgba(185, 28, 28, 0.06)"
                : "var(--surface)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color:
                    thesisFlags.length > 0
                      ? "var(--negative)"
                      : "var(--positive)",
                }}
              >
                3. Thesis-Break Watch
              </span>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 999,
                  background:
                    thesisFlags.length > 0
                      ? "var(--negative-tint)"
                      : "var(--positive-tint)",
                  color:
                    thesisFlags.length > 0
                      ? "var(--negative)"
                      : "var(--positive)",
                }}
              >
                {thesisFlags.length > 0
                  ? `${thesisFlags.length} ALERT`
                  : "CLEAN"}
              </span>
            </div>
            <div
              style={{
                fontSize: 14.5,
                fontWeight: 700,
                marginTop: 6,
                color: "var(--text)",
              }}
            >
              {thesisFlags.length === 0
                ? "No active fundamental red flags"
                : `${thesisFlags.length} review signal${thesisFlags.length > 1 ? "s" : ""} detected`}
            </div>
            <ul
              style={{
                margin: "8px 0 0",
                paddingLeft: 16,
                fontSize: 12,
                color: "var(--text-secondary)",
                display: "grid",
                gap: 4,
              }}
            >
              <li>
                {thesisFlags.length === 0
                  ? "Beneish M-Score & CFO/PAT conversion intact"
                  : thesisFlags[0]}
              </li>
              <li>
                {fiiDelta !== null && diiDelta !== null
                  ? `FII/DII change since previous filing: FII ${fiiDelta >= 0 ? "+" : ""}${fiiDelta.toFixed(2)}pp · DII ${diiDelta >= 0 ? "+" : ""}${diiDelta.toFixed(2)}pp`
                  : thesisFlags[1] ||
                    "Watch promoter pledge & margin compression"}
              </li>
            </ul>
          </div>
          <a
            href="#forensics"
            className="link-accent"
            style={{ fontSize: 12, fontWeight: 600 }}
          >
            Inspect forensic scorecard →
          </a>
        </div>
      </div>
    </section>
  );
}
