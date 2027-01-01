"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RESEARCH_ARTICLES, type ResearchArticle } from "@/content/articles";
import { Card, PageHeroBand, Skeleton, Tag } from "@/components/Primitives";

const CATS = [
  "All",
  "Daily Market Mood",
  "Sector Playbooks",
  "Forensics",
  "Valuation",
  "Technicals",
  "Platform Guides",
] as const;

export default function BlogIndexPage() {
  const [cat, setCat] = useState<string>("All");

  const q = useQuery({
    queryKey: ["research-articles"],
    queryFn: async () => {
      const r = await fetch("/api/v1/feed/articles?limit=60");
      if (!r.ok) return RESEARCH_ARTICLES;
      const rows = (await r.json()) as Array<Record<string, any>>;
      if (!Array.isArray(rows) || rows.length === 0) return RESEARCH_ARTICLES;
      return rows.map((row) => ({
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
      })) as ResearchArticle[];
    },
  });

  const allArticles = q.data || RESEARCH_ARTICLES;
  const dailyMood = allArticles.find((a) => a.isDailyMood);
  const items = useMemo(
    () =>
      cat === "All"
        ? allArticles
        : allArticles.filter((a) => a.category === cat),
    [allArticles, cat],
  );

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title={`Research Articles & Daily Market Mood (${allArticles.length})`}
        subtitle="50+ pictorial equity research playbooks plus an automated daily Market Mood brief driven by live NSE/BSE breadth & sector medians."
        pills={[
          `${allArticles.length} Playbooks`,
          "Daily Market Mood",
          "SEBI Educational",
        ]}
        motif="pulse"
      />

      {dailyMood && (
        <Card
          surface
          className="section-gap"
          style={{ borderLeft: "3px solid var(--accent)" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div style={{ flex: "1 1 520px" }}>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <Tag tone="good">Daily Market Mood</Tag>
                {dailyMood.mood && <Tag tone="neutral">{dailyMood.mood}</Tag>}
                <span
                  className="mono"
                  style={{ fontSize: 12, color: "var(--muted)" }}
                >
                  {dailyMood.publishedAt}
                </span>
              </div>
              <h2
                className="serif-title"
                style={{ margin: "0 0 6px", fontSize: 22 }}
              >
                <Link
                  href={`/blog/${dailyMood.slug}`}
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  {dailyMood.title}
                </Link>
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                }}
              >
                {dailyMood.summary}
              </p>
            </div>
            <Link
              href={`/blog/${dailyMood.slug}`}
              className="btn btn-primary"
              style={{ textDecoration: "none" }}
            >
              Read Today&apos;s Pulse →
            </Link>
          </div>
        </Card>
      )}

      <div
        style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 20 }}
      >
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            className={`btn-chip ${cat === c ? "active" : ""}`}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <Skeleton height={240} />
      ) : (
        <div className="grid-2">
          {items.map((art) => (
            <Card key={art.slug} surface>
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 6, alignItems: "center" }}
                  >
                    <Tag tone={art.isDailyMood ? "good" : "neutral"}>
                      {art.category}
                    </Tag>
                    <span
                      className="mono"
                      style={{
                        fontSize: 10,
                        color: "var(--accent)",
                        fontWeight: 700,
                      }}
                    >
                      OABC
                    </span>
                  </div>
                  <span
                    className="mono"
                    style={{ fontSize: 11, color: "var(--muted)" }}
                  >
                    {art.readTime} · {art.publishedAt}
                  </span>
                </div>
                <h2
                  className="serif-title"
                  style={{ margin: "0 0 8px", fontSize: 19, lineHeight: 1.3 }}
                >
                  <Link
                    href={`/blog/${art.slug}`}
                    style={{ color: "inherit", textDecoration: "none" }}
                  >
                    {art.title}
                  </Link>
                </h2>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--text-secondary)",
                    margin: 0,
                    lineHeight: 1.55,
                  }}
                >
                  {art.summary}
                </p>
              </div>
              <Link
                href={`/blog/${art.slug}`}
                className="link-accent"
                style={{ fontSize: 13 }}
              >
                Read OABC Guide →
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
