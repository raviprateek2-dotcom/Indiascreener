"use client";

import React, { useState } from "react";
import { Card } from "@/components/Primitives";

interface GaugeData {
  bearish: number;
  neutral: number;
  bullish: number;
  verdict: string;
}

interface ReadingItem {
  name: string;
  value: number | null;
  formatted: string;
  signal: string;
}

function signalTone(signal: string): string {
  if (/bullish/i.test(signal)) return "var(--positive)";
  if (/bearish/i.test(signal)) return "var(--negative)";
  return "var(--muted)";
}

function SemicircleNeedleGauge({
  title,
  data,
}: {
  title: string;
  data: GaugeData;
}) {
  const total = data.bearish + data.neutral + data.bullish;
  // Angle from -75 deg (Bearish) to +75 deg (Bullish)
  const ratio = total > 0 ? (data.bullish - data.bearish) / total : 0;
  const angleDeg = ratio * 72;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = 80;
  const cy = 74;
  const len = 46;
  const nx = cx + len * Math.cos(rad);
  const ny = cy + len * Math.sin(rad);

  return (
    <div className="tech-gauge-card">
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
        {title}
      </div>
      <svg
        width="160"
        height="92"
        viewBox="0 0 160 92"
        aria-label={`${title} gauge: ${data.verdict}`}
      >
        <defs>
          <linearGradient
            id={`gauge-grad-${title.replace(/\s+/g, "")}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="50%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#16A34A" />
          </linearGradient>
        </defs>
        <path
          d="M 20 74 A 60 60 0 0 1 140 74"
          fill="none"
          stroke={`url(#gauge-grad-${title.replace(/\s+/g, "")})`}
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.85"
        />
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="var(--text)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="4.5" fill="var(--text)" />
        <text x="16" y="88" fontSize="10" fill="var(--muted)">
          Bearish
        </text>
        <text x="116" y="88" fontSize="10" fill="var(--muted)">
          Bullish
        </text>
      </svg>
      <div
        style={{
          fontWeight: 700,
          fontSize: 15,
          color: signalTone(data.verdict),
          marginTop: 2,
        }}
      >
        {data.verdict}
      </div>
      <div className="tech-counts-row">
        <div>
          <span className="tech-count-label">Bearish</span>
          <strong className="mono num">{data.bearish}</strong>
        </div>
        <div>
          <span className="tech-count-label">Neutral</span>
          <strong className="mono num">{data.neutral}</strong>
        </div>
        <div>
          <span className="tech-count-label">Bullish</span>
          <strong className="mono num">{data.bullish}</strong>
        </div>
      </div>
    </div>
  );
}

export function CompanyTechnicals({
  technicals,
}: {
  technicals?: Record<string, any>;
}) {
  const [expanded, setExpanded] = useState(false);

  if (!technicals || !technicals.overall) {
    return (
      <Card id="technicals">
        <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
          Technical Indicators
        </h2>
        <p
          style={{
            color: "var(--muted)",
            fontSize: 13,
            marginTop: 8,
            marginBottom: 0,
          }}
        >
          Insufficient EOD sessions to compute technical indicators.
        </p>
      </Card>
    );
  }

  const key = technicals.keyReadings || {};
  const keyCards: ReadingItem[] = [
    key.rsi14,
    key.macd,
    key.sma50,
    key.sma200,
  ].filter(Boolean);
  const allIndicators: ReadingItem[] = Array.isArray(technicals.allIndicators)
    ? technicals.allIndicators
    : [];
  const pivots = technicals.pivots;

  return (
    <Card id="technicals">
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
        <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
          Technical Indicators
        </h2>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          Computed from {technicals.sessionCount || 0} EOD sessions · As of{" "}
          {technicals.asOf || "EOD"}
        </span>
      </div>

      <div className="grid-3">
        <SemicircleNeedleGauge
          title="Oscillators"
          data={technicals.oscillators}
        />
        <SemicircleNeedleGauge title="Overall" data={technicals.overall} />
        <SemicircleNeedleGauge
          title="Moving Averages"
          data={technicals.movingAverages}
        />
      </div>

      <div className="tech-key-strip">
        <div
          style={{
            fontSize: 12,
            fontWeight: 700,
            color: "var(--muted)",
            marginBottom: 10,
          }}
        >
          Key readings
        </div>
        <div className="tech-key-grid">
          {keyCards.map((item) => (
            <div key={item.name}>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>
                {item.name}
              </div>
              <div
                className="mono num"
                style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}
              >
                {item.formatted}
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: signalTone(item.signal),
                  marginTop: 2,
                }}
              >
                {item.signal}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 12,
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <span style={{ fontSize: 12, color: "var(--muted)" }}>
          As of {technicals.asOf || "EOD"}
        </span>
        <button
          type="button"
          className="btn-chip"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded
            ? "Hide indicators & pivots ▲"
            : "View all indicators and pivots ▼"}
        </button>
      </div>

      {expanded && (
        <div style={{ marginTop: 14, display: "grid", gap: 14 }}>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Technical data table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Indicator</th>
                  <th className="num">Value</th>
                  <th>Signal</th>
                </tr>
              </thead>
              <tbody>
                {allIndicators.map((ind) => (
                  <tr key={ind.name}>
                    <td>{ind.name}</td>
                    <td className="num mono">{ind.formatted}</td>
                    <td
                      style={{ color: signalTone(ind.signal), fontWeight: 600 }}
                    >
                      {ind.signal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pivots && (
            <div style={{ display: "grid", gap: 10 }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
                  gap: 6,
                  textAlign: "center",
                }}
              >
                {[
                  { lbl: "S3", val: pivots.s3, tone: "var(--negative)" },
                  { lbl: "S2", val: pivots.s2, tone: "var(--negative)" },
                  { lbl: "S1", val: pivots.s1, tone: "var(--negative)" },
                  { lbl: "Pivot", val: pivots.pivot, tone: "var(--accent)" },
                  { lbl: "R1", val: pivots.r1, tone: "var(--positive)" },
                  { lbl: "R2", val: pivots.r2, tone: "var(--positive)" },
                  { lbl: "R3", val: pivots.r3, tone: "var(--positive)" },
                ].map((lv) => (
                  <div
                    key={lv.lbl}
                    style={{
                      padding: "8px 4px",
                      borderRadius: 6,
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderTop: `3px solid ${lv.tone}`,
                    }}
                  >
                    <div
                      style={{ fontSize: 10, fontWeight: 700, color: lv.tone }}
                    >
                      {lv.lbl}
                    </div>
                    <div
                      className="mono num"
                      style={{ fontSize: 12, fontWeight: 700, marginTop: 2 }}
                    >
                      {lv.val}
                    </div>
                  </div>
                ))}
              </div>
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label="Technical data table"
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Classic Pivot</th>
                      <th className="num">S3</th>
                      <th className="num">S2</th>
                      <th className="num">S1</th>
                      <th className="num">Pivot</th>
                      <th className="num">R1</th>
                      <th className="num">R2</th>
                      <th className="num">R3</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Previous Session</td>
                      <td className="num mono">{pivots.s3}</td>
                      <td className="num mono">{pivots.s2}</td>
                      <td className="num mono">{pivots.s1}</td>
                      <td className="num mono">
                        <strong>{pivots.pivot}</strong>
                      </td>
                      <td className="num mono">{pivots.r1}</td>
                      <td className="num mono">{pivots.r2}</td>
                      <td className="num mono">{pivots.r3}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
