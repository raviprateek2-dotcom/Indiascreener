"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  ErrorState,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";

interface NewsItem {
  id: number;
  symbol: string | null;
  company_name: string | null;
  sector: string | null;
  category: "EARNINGS" | "CORPORATE_ACTION" | "MARKET" | string;
  title: string;
  source_name: string;
  published_at: string;
  url: string;
}

const CATEGORIES = [
  { id: "ALL", label: "All News" },
  { id: "EARNINGS", label: "Earnings" },
  { id: "CORPORATE_ACTION", label: "Corporate Actions" },
  { id: "MARKET", label: "Market & Macro" },
] as const;

export default function NewsPage() {
  const [category, setCategory] = useState<string>("ALL");
  const [query, setQuery] = useState("");

  const newsQ = useQuery({
    queryKey: ["market-news", category],
    queryFn: async () => {
      const r = await fetch(
        `/api/v1/feed/news?category=${encodeURIComponent(category)}&limit=80`,
      );
      if (!r.ok) throw new Error(`Failed to fetch news (${r.status})`);
      return r.json() as Promise<NewsItem[]>;
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = newsQ.data || [];
    if (!q) return rows;
    return rows.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        (n.symbol || "").toLowerCase().includes(q) ||
        (n.company_name || "").toLowerCase().includes(q),
    );
  }, [newsQ.data, query]);

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Indian Equity News & Company Updates"
        subtitle="Curated market and company-specific news indexed separately from statutory NSE/BSE filings."
        pills={["Earnings", "Corporate Actions", "Market & Macro"]}
        motif="trend"
      />

      <Card className="section-gap">
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <input
            type="search"
            aria-label="Filter news by ticker or headline"
            placeholder="Filter by symbol (e.g. SBIN, TCS) or headline..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              height: 38,
              padding: "0 12px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              minWidth: 240,
              flex: "1 1 240px",
            }}
          />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`btn-chip ${category === c.id ? "active" : ""}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {newsQ.isLoading ? (
        <Skeleton height={260} />
      ) : newsQ.isError ? (
        <ErrorState
          message={(newsQ.error as Error).message}
          onRetry={() => newsQ.refetch()}
        />
      ) : filtered.length === 0 ? (
        <Card>
          <p style={{ margin: 0, color: "var(--muted)" }}>
            No news items match your filter.
          </p>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
          {filtered.map((item) => (
            <Card key={item.id} surface>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: "1 1 520px" }}>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                      marginBottom: 6,
                    }}
                  >
                    <Tag
                      tone={
                        item.category === "EARNINGS"
                          ? "good"
                          : item.category === "CORPORATE_ACTION"
                            ? "warn"
                            : "neutral"
                      }
                    >
                      {item.category}
                    </Tag>
                    {item.symbol && (
                      <Link
                        href={`/company/${item.symbol}`}
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color: "var(--accent)",
                          textDecoration: "none",
                        }}
                      >
                        {item.symbol}
                      </Link>
                    )}
                    {item.sector && (
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>
                        {item.sector}
                      </span>
                    )}
                    <span
                      className="mono"
                      style={{ fontSize: 11, color: "var(--muted)" }}
                    >
                      {item.published_at}
                    </span>
                  </div>
                  <div
                    style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.45 }}
                  >
                    {item.title}
                  </div>
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-chip"
                  style={{ textDecoration: "none", flexShrink: 0 }}
                >
                  Read Source ↗
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
