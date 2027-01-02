"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Banner,
  Card,
  ErrorState,
  Skeleton,
  Tag,
} from "@/components/Primitives";

interface ThreadDetail {
  thread: {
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
  };
  replies: Array<{
    id: number;
    body: string;
    upvotes: number;
    created_at: string;
    author_name: string;
  }>;
}

export default function ForumThreadPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || "");
  const [token, setToken] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [reported, setReported] = useState(false);

  useEffect(() => {
    setToken(readBrowserToken());
  }, []);

  const q = useQuery({
    queryKey: ["forum-thread", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const r = await fetch(`/api/v1/forum/threads/${encodeURIComponent(id)}`);
      if (!r.ok) throw new Error(`Thread not found (${r.status})`);
      return r.json() as Promise<ThreadDetail>;
    },
  });

  const sym = q.data?.thread?.symbol;
  const stockQ = useQuery({
    queryKey: ["forum-thread-stock", sym],
    enabled: Boolean(sym),
    queryFn: async () => {
      const r = await fetch(`/api/v1/companies/${encodeURIComponent(sym!)}`);
      if (!r.ok) return null;
      return r.json() as Promise<{
        company?: {
          current_price?: number;
          market_cap?: number;
          name?: string;
        };
        ttmRatios?: { pe_ratio?: number; roe?: number };
      }>;
    },
  });

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !replyBody.trim()) return;
    setErrMsg("");
    const r = await fetch(
      `/api/v1/forum/threads/${encodeURIComponent(id)}/replies`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: replyBody.trim() }),
      },
    );
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) {
      setErrMsg(j.error || "Could not post reply");
    } else {
      setReplyBody("");
      q.refetch();
    }
  };

  const handleVote = async () => {
    if (!token) {
      setErrMsg("Please sign in to upvote.");
      return;
    }
    await fetch(`/api/v1/forum/threads/${encodeURIComponent(id)}/vote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    q.refetch();
  };

  const handleReplyVote = async (replyId: number) => {
    if (!token) {
      setErrMsg("Please sign in to upvote.");
      return;
    }
    await fetch(`/api/v1/forum/replies/${replyId}/vote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    q.refetch();
  };

  const handleReport = async () => {
    if (!token) {
      setErrMsg("Please sign in to report.");
      return;
    }
    await fetch(`/api/v1/forum/threads/${encodeURIComponent(id)}/report`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        reason: "Flagged by community member for review",
      }),
    });
    setReported(true);
  };

  if (q.isLoading) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <Skeleton height={280} />
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState
          message={(q.error as Error)?.message || "Thread not found"}
        />
      </div>
    );
  }

  const { thread, replies } = q.data;

  return (
    <div
      className="container"
      style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 860 }}
    >
      <Link
        href="/community"
        style={{ fontSize: 13, color: "var(--accent)", textDecoration: "none" }}
      >
        ← All Community Discussions
      </Link>

      <div style={{ marginTop: 12 }}>
        {sym && stockQ.data?.company && (
          <Card surface className="section-gap">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: 14,
                  alignItems: "center",
                  flexWrap: "wrap",
                  fontSize: 13,
                }}
              >
                <strong className="mono" style={{ color: "var(--accent)" }}>
                  ${sym}
                </strong>
                <span>{stockQ.data.company.name}</span>
                {stockQ.data.company.current_price != null && (
                  <span className="mono">
                    Price:{" "}
                    <strong>
                      ₹
                      {Number(stockQ.data.company.current_price).toLocaleString(
                        "en-IN",
                      )}
                    </strong>
                  </span>
                )}
                {stockQ.data.ttmRatios?.pe_ratio != null && (
                  <span className="mono">
                    P/E:{" "}
                    <strong>
                      {Number(stockQ.data.ttmRatios.pe_ratio).toFixed(1)}
                    </strong>
                  </span>
                )}
                {stockQ.data.ttmRatios?.roe != null && (
                  <span className="mono">
                    ROE:{" "}
                    <strong>
                      {Number(stockQ.data.ttmRatios.roe).toFixed(1)}%
                    </strong>
                  </span>
                )}
              </div>
              <Link
                href={`/company/${sym}`}
                className="link-accent"
                style={{ fontSize: 12 }}
              >
                Open Company Terminal →
              </Link>
            </div>
          </Card>
        )}
        <Card>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  marginBottom: 8,
                  flexWrap: "wrap",
                }}
              >
                <Tag>{thread.category}</Tag>
                {thread.symbol && (
                  <Link
                    href={`/company/${thread.symbol}`}
                    className="mono"
                    style={{
                      fontWeight: 700,
                      color: "var(--accent)",
                      textDecoration: "none",
                    }}
                  >
                    ${thread.symbol}
                  </Link>
                )}
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  by {thread.author_name} ·{" "}
                  {String(thread.created_at).slice(0, 10)}
                </span>
              </div>
              <h1
                className="serif-title"
                style={{ margin: "0 0 10px", fontSize: 26 }}
              >
                {thread.title}
              </h1>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="btn-chip mono"
                onClick={handleVote}
              >
                ▲ {thread.upvotes}
              </button>
              <button
                type="button"
                className="btn-chip"
                onClick={handleReport}
                disabled={reported}
              >
                {reported ? "Reported" : "Report"}
              </button>
            </div>
          </div>
          {(() => {
            const parts = thread.body
              .split(/\n{2,}/)
              .map((p) => p.trim())
              .filter(Boolean);
            const hasOabc = parts.some((p) =>
              /^(Observation|Analysis|Benchmark|Conclusion|Learning Outcome)\b/i.test(
                p,
              ),
            );
            if (!hasOabc) {
              return (
                <p
                  style={{
                    margin: 0,
                    fontSize: 14,
                    lineHeight: 1.7,
                    color: "var(--text-secondary)",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {thread.body}
                </p>
              );
            }
            return (
              <div style={{ display: "grid", gap: 12, marginTop: 8 }}>
                {parts.map((part, idx) => {
                  const m = part.match(/^([^:]{3,40}):\s*([\s\S]+)$/);
                  const label = m ? m[1] : `Point ${idx + 1}`;
                  const content = m ? m[2] : part;
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 6,
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderLeft: /Learning Outcome|Conclusion/i.test(label)
                          ? "3px solid var(--accent)"
                          : undefined,
                      }}
                    >
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--accent)",
                          textTransform: "uppercase",
                          marginBottom: 4,
                        }}
                      >
                        {label}
                      </div>
                      <div
                        style={{
                          fontSize: 14,
                          lineHeight: 1.65,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {content}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Banner tone="info">
          Educational research &amp; XBRL analysis only; buy/sell tips and
          promotional links are blocked.
        </Banner>
      </div>

      <div style={{ marginTop: 18 }}>
        <h2
          className="serif-title"
          style={{ fontSize: 20, margin: "0 0 12px" }}
        >
          Replies ({replies.length})
        </h2>
        <div style={{ display: "grid", gap: 10 }}>
          {replies.length === 0 ? (
            <Card surface>
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                No replies yet. Add your perspective below.
              </p>
            </Card>
          ) : (
            replies.map((r) => (
              <Card key={r.id} surface>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 6,
                  }}
                >
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    <strong>{r.author_name}</strong> ·{" "}
                    {String(r.created_at).slice(0, 10)}
                  </div>
                  <button
                    type="button"
                    className="btn-chip mono"
                    onClick={() => handleReplyVote(r.id)}
                  >
                    ▲ {r.upvotes}
                  </button>
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {r.body}
                </p>
              </Card>
            ))
          )}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        {token ? (
          <Card>
            <form onSubmit={handleReply} style={{ display: "grid", gap: 10 }}>
              <textarea
                rows={3}
                placeholder="Write a constructive fundamental reply..."
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                required
                style={{
                  padding: 12,
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
              {errMsg && (
                <div style={{ color: "var(--negative)", fontSize: 12 }}>
                  {errMsg}
                </div>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                style={{ justifySelf: "start" }}
              >
                Post Reply
              </button>
            </form>
          </Card>
        ) : (
          <Card surface>
            <Link
              href={`/login?redirect=${encodeURIComponent(`/community/${id}`)}`}
              className="btn btn-primary"
              style={{ textDecoration: "none" }}
            >
              Sign In to Reply →
            </Link>
          </Card>
        )}
      </div>
    </div>
  );
}
