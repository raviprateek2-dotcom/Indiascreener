"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Banner,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  Tag,
} from "@/components/Primitives";

interface ReportRow {
  report_id: number;
  thread_id: number;
  reason: string;
  reported_at: string;
  title: string;
  category: string;
  author_name: string;
  upvotes: number;
  reply_count: number;
}

export default function CommunityModerationPage() {
  const [token, setToken] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    setToken(readBrowserToken());
  }, []);

  const q = useQuery({
    queryKey: ["forum-moderation", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const r = await fetch("/api/v1/forum/moderation", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`Moderation queue unavailable (${r.status})`);
      return r.json() as Promise<{ reports: ReportRow[] }>;
    },
  });

  const handleResolve = async (
    reportId: number,
    action: "dismiss" | "delete_thread",
  ) => {
    if (!token) return;
    setStatusMsg("");
    const r = await fetch(`/api/v1/forum/moderation/${reportId}/resolve`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) {
      setStatusMsg(j.error || `Action failed (${r.status})`);
      return;
    }
    setStatusMsg(
      action === "delete_thread" ? "Thread removed." : "Report dismissed.",
    );
    q.refetch();
  };

  return (
    <div
      className="container"
      style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 920 }}
    >
      <Link
        href="/community"
        style={{ fontSize: 13, color: "var(--accent)", textDecoration: "none" }}
      >
        ← Back to Community Forum
      </Link>
      <h1 className="serif-title" style={{ fontSize: 32, margin: "8px 0 6px" }}>
        Community Moderation Queue
      </h1>
      <p style={{ color: "var(--muted)", margin: "0 0 18px" }}>
        Review flagged threads for SEBI non-advisory compliance, spam, or
        promotional abuse.
      </p>

      {statusMsg && (
        <div style={{ marginBottom: 14 }}>
          <Banner tone="info">{statusMsg}</Banner>
        </div>
      )}

      {!token ? (
        <EmptyState
          title="Sign in required"
          message="Sign in with a moderator account to review flagged community threads."
          action={
            <Link
              href="/login?redirect=/community/moderation"
              className="btn btn-primary"
              style={{ textDecoration: "none" }}
            >
              Sign In →
            </Link>
          }
        />
      ) : q.isLoading ? (
        <Skeleton height={220} />
      ) : q.isError ? (
        <ErrorState
          message={(q.error as Error)?.message || "Failed to load queue"}
          onRetry={() => q.refetch()}
        />
      ) : (q.data?.reports || []).length === 0 ? (
        <EmptyState
          title="Queue is clear"
          message="No reported threads awaiting moderation review."
        />
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {q.data!.reports.map((rep) => (
            <Card key={rep.report_id} surface>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <Tag tone="warn">Report #{rep.report_id}</Tag>
                    <Tag>{rep.category}</Tag>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>
                      by {rep.author_name} ·{" "}
                      {String(rep.reported_at).slice(0, 10)}
                    </span>
                  </div>
                  <Link
                    href={`/community/${rep.thread_id}`}
                    style={{
                      fontWeight: 700,
                      fontSize: 16,
                      color: "var(--text)",
                      textDecoration: "none",
                    }}
                  >
                    {rep.title}
                  </Link>
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: 13,
                      color: "var(--text-secondary)",
                    }}
                  >
                    Reason: {rep.reason}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => handleResolve(rep.report_id, "dismiss")}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      borderColor: "var(--negative)",
                      color: "var(--negative)",
                    }}
                    onClick={() =>
                      handleResolve(rep.report_id, "delete_thread")
                    }
                  >
                    Remove Thread
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
