"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Banner,
  Card,
  ErrorState,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";

interface ForumThread {
  id: number;
  symbol: string | null;
  sector: string | null;
  category: string;
  title: string;
  body: string;
  upvotes: number;
  reply_count: number;
  created_at: string;
  author_name: string;
}

const CATS = ["ALL", "THESIS", "EARNINGS", "VALUATION", "QUESTION"] as const;

export default function CommunityForumPage() {
  const [token, setToken] = useState<string | null>(null);
  const [cat, setCat] = useState<string>("ALL");
  const [symbolFilter, setSymbolFilter] = useState("");
  const [sort, setSort] = useState<"latest" | "top">("latest");

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [symbol, setSymbol] = useState("");
  const [postCat, setPostCat] = useState("THESIS");
  const [formErr, setFormErr] = useState("");

  useEffect(() => {
    setToken(readBrowserToken());
  }, []);

  const threadsQ = useQuery({
    queryKey: ["forum-threads", cat, symbolFilter, sort],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (cat !== "ALL") qs.set("category", cat);
      if (symbolFilter.trim())
        qs.set("symbol", symbolFilter.trim().toUpperCase());
      qs.set("sort", sort);
      const r = await fetch(`/api/v1/forum/threads?${qs.toString()}`);
      if (!r.ok) throw new Error(`Failed to load threads (${r.status})`);
      return r.json() as Promise<ForumThread[]>;
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFormErr("");
    const r = await fetch("/api/v1/forum/threads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title,
        body,
        symbol: symbol.trim().toUpperCase() || null,
        category: postCat,
      }),
    });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) {
      setFormErr(j.error || "Failed to publish thread");
    } else {
      setTitle("");
      setBody("");
      setSymbol("");
      setShowForm(false);
      threadsQ.refetch();
    }
  };

  const handleVote = async (id: number) => {
    if (!token) {
      setFormErr("Please sign in to upvote discussions.");
      return;
    }
    await fetch(`/api/v1/forum/threads/${id}/vote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    threadsQ.refetch();
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Community Research Forum"
        subtitle="Ticker-tagged fundamental theses, earnings notes, and valuation Q&A."
        pills={[
          "Fundamental Theses",
          "Earnings Breakdown",
          "SEBI Non-Advisory",
        ]}
        motif="signal"
      />
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 14,
        }}
      >
        {token ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? "Cancel" : "+ New Discussion"}
          </button>
        ) : (
          <Link
            href="/login?redirect=/community"
            className="btn btn-primary"
            style={{ textDecoration: "none" }}
          >
            Sign In to Post →
          </Link>
        )}
      </div>

      <Banner tone="info">
        <strong>SEBI Non-Advisory Guideline:</strong> Educational fundamental
        &amp; valuation discussion only. Buy/sell tips, guaranteed-return
        claims, and Telegram/WhatsApp links are automatically blocked.
      </Banner>

      {showForm && token && (
        <div style={{ marginTop: 14 }}>
          <Card>
            <form onSubmit={handleCreate} style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  type="text"
                  placeholder="Ticker (optional, e.g. SBIN)"
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  style={{
                    height: 38,
                    padding: "0 10px",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 6,
                    background: "var(--bg)",
                    color: "var(--text)",
                    width: 180,
                  }}
                />
                <select
                  value={postCat}
                  onChange={(e) => setPostCat(e.target.value)}
                  style={{
                    height: 38,
                    padding: "0 10px",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 6,
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                >
                  <option value="THESIS">THESIS</option>
                  <option value="EARNINGS">EARNINGS</option>
                  <option value="VALUATION">VALUATION</option>
                  <option value="QUESTION">QUESTION</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Discussion title (min 6 chars)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                style={{
                  height: 40,
                  padding: "0 12px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  Recommended format: <strong>OABC</strong> (Observation →
                  Analysis → Benchmark → Conclusion &amp; Learning Outcome)
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setBody(
                      "Observation: What do the latest XBRL filings, margins, or multiples show?\n\nAnalysis: What operational or accounting driver explains this?\n\nBenchmark: How does it compare to sector peers or 5Y historical medians?\n\nConclusion & Learning Outcome: Key takeaway and what this teaches for similar stocks.",
                    )
                  }
                >
                  Insert OABC Template
                </button>
              </div>
              <textarea
                rows={6}
                placeholder="Share your OABC fundamental reasoning (Observation, Analysis, Benchmark, Conclusion & Learning Outcome)..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                required
                style={{
                  padding: 12,
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
              {formErr && (
                <div style={{ color: "var(--negative)", fontSize: 13 }}>
                  {formErr}
                </div>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                style={{ justifySelf: "start" }}
              >
                Publish Thread
              </button>
            </form>
          </Card>
        </div>
      )}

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
            placeholder="Filter by ticker (e.g. SBIN)..."
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            style={{
              height: 36,
              padding: "0 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              width: 200,
            }}
          />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
          <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
            <button
              type="button"
              className={`btn-chip ${sort === "latest" ? "active" : ""}`}
              onClick={() => setSort("latest")}
            >
              Latest
            </button>
            <button
              type="button"
              className={`btn-chip ${sort === "top" ? "active" : ""}`}
              onClick={() => setSort("top")}
            >
              Top
            </button>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            marginTop: 10,
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--muted)" }}>
            Popular Tickers:
          </span>
          {["", "SBIN", "TCS", "HDFCBANK", "RELIANCE", "INFY", "LT"].map(
            (sym) => (
              <button
                key={sym || "ALL"}
                type="button"
                className={`btn-chip mono ${symbolFilter.toUpperCase() === sym ? "active" : ""}`}
                onClick={() => setSymbolFilter(sym)}
              >
                {sym ? `$${sym}` : "All Tickers"}
              </button>
            ),
          )}
        </div>
      </Card>

      {threadsQ.isLoading ? (
        <Skeleton height={220} />
      ) : threadsQ.isError ? (
        <ErrorState
          message={(threadsQ.error as Error).message}
          onRetry={() => threadsQ.refetch()}
        />
      ) : (threadsQ.data || []).length === 0 ? (
        <Card>
          <p style={{ margin: 0, color: "var(--muted)" }}>
            No discussions yet. Sign in to start the first fundamental research
            thread!
          </p>
        </Card>
      ) : (
        <div style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {(threadsQ.data || []).map((t) => (
            <Card key={t.id} surface>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    <Tag>{t.category}</Tag>
                    {t.symbol && (
                      <Link
                        href={`/company/${t.symbol}`}
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color: "var(--accent)",
                          textDecoration: "none",
                        }}
                      >
                        ${t.symbol}
                      </Link>
                    )}
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>
                      by {t.author_name} · {String(t.created_at).slice(0, 10)}
                    </span>
                  </div>
                  <h2
                    className="serif-title"
                    style={{ margin: "0 0 6px", fontSize: 18 }}
                  >
                    <Link
                      href={`/community/${t.id}`}
                      style={{ color: "inherit", textDecoration: "none" }}
                    >
                      {t.title}
                    </Link>
                  </h2>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      lineHeight: 1.55,
                      whiteSpace: "pre-line",
                    }}
                  >
                    {t.body}
                  </p>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    className="btn-chip mono"
                    onClick={() => handleVote(t.id)}
                  >
                    ▲ {t.upvotes}
                  </button>
                  <span
                    className="mono"
                    style={{ fontSize: 11, color: "var(--muted)" }}
                  >
                    {t.reply_count} replies
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
