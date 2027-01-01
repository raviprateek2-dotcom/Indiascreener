"use client";

import React from "react";
import { Card, Tag } from "@/components/Primitives";

interface ScorecardCategory {
  key: string;
  label: string;
  subtitle: string;
  weightPercent: number;
  score: number | null;
  rating: string;
}

function scoreColor(score: number | null): string {
  if (score === null) return "var(--muted)";
  if (score >= 55) return "var(--positive)";
  if (score >= 45) return "var(--text-secondary)";
  return "var(--warning)";
}

function MiniArcGauge({ score }: { score: number | null }) {
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const r = 34;
  const cx = 44;
  const cy = 42;
  const startX = cx - r;
  const endX = cx + r;
  const arcLen = Math.PI * r;
  const dashOffset = arcLen * (1 - pct / 100);
  const stroke = scoreColor(score);

  return (
    <svg width="88" height="52" viewBox="0 0 88 52" aria-hidden="true">
      <path
        d={`M ${startX} ${cy} A ${r} ${r} 0 0 1 ${endX} ${cy}`}
        fill="none"
        stroke="var(--border)"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {score !== null && (
        <path
          d={`M ${startX} ${cy} A ${r} ${r} 0 0 1 ${endX} ${cy}`}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
        />
      )}
    </svg>
  );
}

export function CompanyScorecardAndInsights({
  symbol,
  company,
  scorecard,
  prosAndCons,
  documents,
  forensicScorecard,
}: {
  symbol: string;
  company: Record<string, any>;
  scorecard?: Record<string, any>;
  prosAndCons?: { pros?: string[]; cons?: string[] };
  documents: Array<Record<string, any>>;
  forensicScorecard?: Record<string, any>;
}) {
  const overallScore: number | null =
    typeof scorecard?.overallScore === "number" ? scorecard.overallScore : null;
  const overallRating: string = scorecard?.overallRating || "Insufficient Data";
  const dataConfidence: number =
    typeof scorecard?.dataConfidence === "number"
      ? scorecard.dataConfidence
      : 0;
  const asOf: string = scorecard?.asOf || company.as_of || "EOD";
  const categories: ScorecardCategory[] = Array.isArray(scorecard?.categories)
    ? scorecard.categories
    : [];

  const pros = prosAndCons?.pros || [];
  const cons = prosAndCons?.cons || [];

  // Categorize indexed exchange announcements deterministically
  const positivesDocs: Array<Record<string, any>> = [];
  const headwindDocs: Array<Record<string, any>> = [];
  const neutralDocs: Array<Record<string, any>> = [];

  for (const doc of documents.slice(0, 12)) {
    const title = String(doc.title || "").toLowerCase();
    if (
      /dividend|record|expansion|order|approval|acquisition|bonus|buyback|result/i.test(
        title,
      )
    ) {
      positivesDocs.push(doc);
    } else if (
      /penalty|probe|default|resign|delay|litigation|breach|downgrade|warning/i.test(
        title,
      )
    ) {
      headwindDocs.push(doc);
    } else {
      neutralDocs.push(doc);
    }
  }

  return (
    <>
      {/* Composite Scorecard */}
      <Card id="score">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 16,
          }}
        >
          <div>
            <h2 className="serif-title" style={{ margin: 0, fontSize: 22 }}>
              Indiscreener Composite Score
            </h2>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
              Data-driven rating, 0–100, as of {asOf} · Computed strictly from
              XBRL, shareholding &amp; EOD price history
            </div>
          </div>
          {forensicScorecard?.piotroskiFScore != null && (
            <Tag
              tone={
                Number(forensicScorecard.piotroskiFScore) >= 6
                  ? "pos"
                  : "neutral"
              }
            >
              Piotroski F-Score: {forensicScorecard.piotroskiFScore}/9
            </Tag>
          )}
        </div>

        <div className="scorecard-layout">
          <div className="scorecard-overall-box">
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--muted)",
                textTransform: "uppercase",
              }}
            >
              Overall Score
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                marginTop: 8,
              }}
            >
              <div
                className="mono num"
                style={{ fontSize: 40, fontWeight: 800, lineHeight: 1 }}
              >
                {overallScore !== null ? overallScore : "—"}
              </div>
              <MiniArcGauge score={overallScore} />
            </div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: scoreColor(overallScore),
                marginTop: 4,
              }}
            >
              {overallRating}
            </div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 6 }}>
              Data confidence{" "}
              <strong className="mono">{dataConfidence}/100</strong>
            </div>
          </div>

          <div className="scorecard-categories">
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--muted)",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              Category Scores
            </div>
            <div style={{ display: "grid", gap: 12 }}>
              {categories.map((cat) => {
                const barColor = scoreColor(cat.score);
                return (
                  <div key={cat.key} className="scorecard-cat-row">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>
                        {cat.label}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        {cat.subtitle}
                      </div>
                    </div>
                    <div
                      className="scorecard-bar-track"
                      aria-label={`${cat.label} score ${cat.score ?? "N/A"} out of 100`}
                    >
                      <div
                        className="scorecard-bar-fill"
                        style={{
                          width: `${cat.score !== null ? cat.score : 0}%`,
                          background: barColor,
                        }}
                      />
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div
                        className="mono num"
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: barColor,
                        }}
                      >
                        {cat.score !== null ? cat.score : "—"}{" "}
                        <span style={{ fontWeight: 600 }}>{cat.rating}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "var(--muted)" }}>
                        {cat.weightPercent}% weight
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p
          style={{
            fontSize: 11,
            color: "var(--muted)",
            marginTop: 14,
            marginBottom: 0,
            borderTop: "1px solid var(--border)",
            paddingTop: 10,
          }}
        >
          The Indiscreener Composite Score is factual data analysis, not
          investment advice. Indiscreener is not a SEBI-registered research
          analyst or investment adviser.
        </p>
      </Card>

      {/* Key Insights (Strengths vs Weaknesses) */}
      <section id="insights" style={{ display: "grid", gap: 16 }}>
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
            Key Insights &amp; Filings Digest
          </h2>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Automated fundamental checklist + indexed exchange announcements for{" "}
            {symbol}
          </span>
        </div>

        <div className="grid-2">
          <div className="insight-panel insight-pos">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <strong style={{ color: "var(--positive)", fontSize: 14 }}>
                ✓ Strengths &amp; Bull Case
              </strong>
              <span className="insight-count-badge">{pros.length}</span>
            </div>
            {pros.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
                No automated strength signals triggered from current XBRL
                filings.
              </p>
            ) : (
              <ul className="insight-list">
                {pros.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="insight-panel insight-neg">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <strong style={{ color: "var(--negative)", fontSize: 14 }}>
                ▲ Weaknesses &amp; Bear Case
              </strong>
              <span className="insight-count-badge">{cons.length}</span>
            </div>
            {cons.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
                No automated risk flags triggered from current XBRL filings.
              </p>
            ) : (
              <ul className="insight-list">
                {cons.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Indexed Exchange Filings Digest */}
        {documents.length > 0 && (
          <Card>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <strong style={{ fontSize: 15 }}>Exchange Filings Digest</strong>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                {documents.length} indexed NSE/BSE disclosures
              </span>
            </div>
            <div className="grid-3">
              <div className="digest-col digest-headwinds">
                <div
                  className="digest-col-title"
                  style={{ color: "var(--negative)" }}
                >
                  ● Risk / Governance Flags ({headwindDocs.length})
                </div>
                {headwindDocs.length === 0 ? (
                  <div className="digest-empty">
                    None flagged in recent announcements.
                  </div>
                ) : (
                  headwindDocs.slice(0, 3).map((d, i) => (
                    <div key={i} className="digest-item">
                      <div className="digest-item-title">{d.title}</div>
                      <div className="digest-item-meta">
                        {String(d.published_at || d.date || "").slice(0, 10)}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="digest-col digest-positives">
                <div
                  className="digest-col-title"
                  style={{ color: "var(--positive)" }}
                >
                  ● Corporate &amp; Earnings Filings ({positivesDocs.length})
                </div>
                {positivesDocs.length === 0 ? (
                  <div className="digest-empty">
                    No recent earnings/corporate actions indexed.
                  </div>
                ) : (
                  positivesDocs.slice(0, 3).map((d, i) => (
                    <div key={i} className="digest-item">
                      <div className="digest-item-title">{d.title}</div>
                      <div className="digest-item-meta">
                        {String(d.published_at || d.date || "").slice(0, 10)}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="digest-col digest-neutral">
                <div
                  className="digest-col-title"
                  style={{ color: "var(--muted)" }}
                >
                  ● General Disclosures ({neutralDocs.length})
                </div>
                {neutralDocs.length === 0 ? (
                  <div className="digest-empty">
                    No general disclosures in recent batch.
                  </div>
                ) : (
                  neutralDocs.slice(0, 3).map((d, i) => (
                    <div key={i} className="digest-item">
                      <div className="digest-item-title">{d.title}</div>
                      <div className="digest-item-meta">
                        {String(d.published_at || d.date || "").slice(0, 10)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
        )}
      </section>
    </>
  );
}
