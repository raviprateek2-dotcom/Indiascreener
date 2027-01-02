"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { RESEARCH_ARTICLES, type ResearchArticle } from "@/content/articles";
import { Card, ErrorState, Skeleton, Tag } from "@/components/Primitives";

function barFillColor(tone?: string): string {
  if (tone === "good") return "var(--positive)";
  if (tone === "warn") return "var(--warning)";
  if (tone === "bad") return "var(--negative)";
  return "var(--accent)";
}

export default function BlogArticlePage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");
  const fallback = RESEARCH_ARTICLES.find((a) => a.slug === slug);
  const [readPct, setReadPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      if (docH > 0)
        setReadPct(
          Math.min(100, Math.max(0, Math.round((window.scrollY / docH) * 100))),
        );
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const q = useQuery({
    queryKey: ["research-article", slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const r = await fetch(
        `/api/v1/feed/articles/${encodeURIComponent(slug)}`,
      );
      if (!r.ok) {
        if (fallback) return fallback;
        throw new Error(`Article '${slug}' not found.`);
      }
      const row = (await r.json()) as Record<string, any>;
      return {
        slug: row.slug,
        title: row.title,
        category: row.category,
        mood: row.mood,
        readTime: row.read_time || "5 min read",
        publishedAt: row.published_at || "",
        summary: row.summary,
        keyTakeaways: row.key_takeaways || [],
        sections: row.sections || [],
        chartData: row.chart_data || undefined,
        ctaLinks: row.cta_links || [],
        isDailyMood: Boolean(row.is_daily_mood),
      } as ResearchArticle;
    },
  });

  if (q.isLoading && !fallback) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <Skeleton height={300} />
      </div>
    );
  }

  const article = q.data || fallback;
  if (!article) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState message={`Article '${slug}' not found.`} />
      </div>
    );
  }

  const maxBar = article.chartData
    ? Math.max(1, ...article.chartData.bars.map((b) => Math.abs(b.value)))
    : 1;

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          height: 3,
          width: `${readPct}%`,
          background: "var(--accent)",
          zIndex: 999,
          transition: "width 120ms linear",
        }}
      />
      <div
        className="container"
        style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 880 }}
      >
        <Link href="/blog" className="link-accent" style={{ fontSize: 13 }}>
          ← All Research Articles
        </Link>

        <div style={{ marginTop: 12, marginBottom: 18 }}>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              marginBottom: 8,
              flexWrap: "wrap",
            }}
          >
            <Tag tone={article.isDailyMood ? "good" : "neutral"}>
              {article.category}
            </Tag>
            {article.mood && <Tag tone="neutral">{article.mood}</Tag>}
            <span
              className="mono"
              style={{ fontSize: 12, color: "var(--muted)" }}
            >
              {article.readTime} · {article.publishedAt}
            </span>
          </div>
          <h1
            className="serif-title"
            style={{ fontSize: 32, margin: "0 0 10px", lineHeight: 1.25 }}
          >
            {article.title}
          </h1>
          <p
            style={{
              fontSize: 15,
              color: "var(--text-secondary)",
              margin: 0,
              lineHeight: 1.6,
            }}
          >
            {article.summary}
          </p>
        </div>

        {article.chartData && article.chartData.bars.length > 0 && (
          <Card className="section-gap">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                marginBottom: 12,
              }}
            >
              <strong style={{ fontSize: 15 }}>
                {article.chartData.title}
              </strong>
              <span
                className="mono"
                style={{ fontSize: 11, color: "var(--muted)" }}
              >
                {article.chartData.unit}
              </span>
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              {article.chartData.bars.map((b) => {
                const pct = Math.max(
                  4,
                  Math.round((Math.abs(b.value) / maxBar) * 100),
                );
                return (
                  <div
                    key={b.label}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "minmax(160px, 240px) 1fr 70px",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 600 }}>
                      {b.label}
                    </span>
                    <div
                      style={{
                        height: 12,
                        background: "var(--surface)",
                        borderRadius: 6,
                        overflow: "hidden",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          background: barFillColor(b.tone),
                          borderRadius: 6,
                        }}
                      />
                    </div>
                    <span
                      className="mono num"
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        textAlign: "right",
                      }}
                    >
                      {b.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Card
          surface
          className="section-gap"
          style={{ borderLeft: "3px solid var(--accent)" }}
        >
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <span
              className="mono"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "var(--accent)",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Learning Outcome · OABC Framework
            </span>
          </div>
          <p
            style={{
              margin: "0 0 12px",
              fontSize: 14,
              fontWeight: 600,
              lineHeight: 1.55,
            }}
          >
            {article.learningOutcome ||
              `After completing this OABC brief, you will be able to apply ${article.category.toLowerCase()} filing checks directly on NSE/BSE companies in Indiscreener.`}
          </p>
          <strong
            style={{
              fontSize: 12,
              textTransform: "uppercase",
              color: "var(--muted)",
              display: "block",
              marginBottom: 6,
            }}
          >
            Key Takeaways
          </strong>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: "grid",
              gap: 6,
              fontSize: 14,
              lineHeight: 1.55,
            }}
          >
            {article.keyTakeaways.map((kt, i) => (
              <li key={i}>{kt}</li>
            ))}
          </ul>
        </Card>

        {article.sections.length > 1 && (
          <Card surface className="section-gap">
            <strong
              style={{
                fontSize: 12,
                textTransform: "uppercase",
                color: "var(--muted)",
                display: "block",
                marginBottom: 8,
              }}
            >
              In This Playbook
            </strong>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {article.sections.map((sec, idx) => (
                <a
                  key={sec.heading}
                  href={`#sec-${idx}`}
                  className="btn-chip"
                  style={{ textDecoration: "none" }}
                >
                  {sec.heading}
                </a>
              ))}
            </div>
          </Card>
        )}

        <div style={{ display: "grid", gap: 18, marginTop: 20 }}>
          {article.sections.map((sec, idx) => {
            const oabcLabels = [
              "O · Observation",
              "A · Analysis",
              "B · Benchmark & Evidence",
              "C · Conclusion & Learning Outcome",
            ];
            const oabcTag = oabcLabels[idx] || `Section ${idx + 1}`;
            return (
              <Card key={sec.heading} id={`sec-${idx}`}>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--accent)",
                    fontWeight: 700,
                    marginBottom: 4,
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                  }}
                >
                  {oabcTag}
                </div>
                <h2
                  className="serif-title"
                  style={{ margin: "0 0 10px", fontSize: 20 }}
                >
                  {sec.heading}
                </h2>
                {sec.paragraphs.map((p, i) => (
                  <p
                    key={i}
                    style={{
                      margin: i === 0 ? 0 : "10px 0 0",
                      fontSize: 14,
                      lineHeight: 1.7,
                      color: "var(--text-secondary)",
                    }}
                  >
                    {p}
                  </p>
                ))}
              </Card>
            );
          })}
        </div>

        <div style={{ marginTop: 20 }}>
          <Card surface>
            <strong
              style={{ fontSize: 13, display: "block", marginBottom: 10 }}
            >
              Try Live on Indiscreener
            </strong>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {article.ctaLinks.map((lnk) => (
                <Link
                  key={lnk.href}
                  href={lnk.href}
                  className="btn btn-primary"
                  style={{ textDecoration: "none" }}
                >
                  {lnk.label}
                </Link>
              ))}
            </div>
            <p
              style={{
                fontSize: 11,
                color: "var(--muted)",
                marginTop: 12,
                marginBottom: 0,
              }}
            >
              Educational content only; not investment advice or a
              SEBI-registered recommendation.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
