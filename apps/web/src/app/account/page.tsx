"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Card, EmptyState, PageHeroBand, Tag } from "@/components/Primitives";

import {
  fetchInbox,
  inboxLoading,
  inboxResult,
  type InboxState,
} from "@/lib/accountInbox";
import { EmailVerification } from "@/components/account/EmailVerification";
import { readBrowserToken, replaceBrowserSession } from "@/lib/browserSession";

interface ApiKeyRow {
  id: number;
  label: string;
  key_prefix: string;
  last_used_at: string | null;
  created_at: string;
}

interface AiUsageSummary {
  plan: "FREE" | "PAID";
  limits: { daily: number; monthly: number; premiumMonthly: number };
  used: { daily: number; monthly: number; premiumMonthly: number };
  remaining: { daily: number; monthly: number; premiumMonthly: number };
  resetsAt: { daily: string; monthly: string };
  cancellationPolicy: string;
}

export default function AccountPage() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{
    email?: string;
    fullName?: string;
    tier?: string;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [inbox, setInbox] = useState<InboxState>({
    status: "loading",
    rows: null,
  });
  const inboxRequest = useRef({ id: 0, token: "" });
  const notifications = inbox.rows ?? [];
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageSummary | null>(null);
  const [extrasError, setExtrasError] = useState<{
    apiKeys?: string;
    aiUsage?: string;
  }>({});
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [createdRawKey, setCreatedRawKey] = useState("");

  const loadInbox = useCallback(async (tok: string) => {
    const sameAccount = inboxRequest.current.token === tok;
    const id = inboxRequest.current.id + 1;
    inboxRequest.current = { id, token: tok };
    setInbox((previous) =>
      sameAccount ? inboxLoading(previous) : { status: "loading", rows: null },
    );
    const result = await fetchInbox(tok);
    if (inboxRequest.current.id === id && inboxRequest.current.token === tok) {
      setInbox((previous) => inboxResult(previous, result));
    }
  }, []);

  const loadExtras = useCallback(
    async (tok: string) => {
      setExtrasError({});
      // An unavailable quota/API-key endpoint must not suppress a successful inbox response.
      const inboxLoad = loadInbox(tok);
      const [kRes, uRes] = await Promise.allSettled([
        fetch("/api/v1/user/api-keys", {
          headers: { Authorization: `Bearer ${tok}` },
        }),
        fetch("/api/v1/research-ai/usage", {
          headers: { Authorization: `Bearer ${tok}` },
        }),
      ]);
      const nextErr: { apiKeys?: string; aiUsage?: string } = {};
      try {
        if (kRes.status === "rejected" || !kRes.value.ok)
          throw new Error("API keys service unavailable");
        const kJson = (await kRes.value.json()) as { keys?: ApiKeyRow[] };
        if (!Array.isArray(kJson.keys))
          throw new Error("Invalid API keys response");
        setApiKeys(kJson.keys);
      } catch {
        nextErr.apiKeys = "API keys failed to load.";
      }
      try {
        if (uRes.status === "rejected" || !uRes.value.ok)
          throw new Error("AI usage quota unavailable");
        setAiUsage((await uRes.value.json()) as AiUsageSummary);
      } catch {
        nextErr.aiUsage = "AI usage quota failed to load.";
      }
      setExtrasError(nextErr);
      await inboxLoad;
    },
    [loadInbox],
  );

  useEffect(() => {
    const tok = readBrowserToken();
    setToken(tok);
    setUser(null);
    const controller = new AbortController();
    if (tok) {
      fetch("/api/v1/auth/me", {
        headers: { Authorization: `Bearer ${tok}` },
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (response) => {
          if (response.status === 401 && readBrowserToken() === tok) {
            replaceBrowserSession(null);
            return;
          }
          if (!response.ok) throw new Error("Profile unavailable");
          const data = (await response.json()) as {
            user?: { email?: string; fullName?: string; tier?: string };
          };
          if (!controller.signal.aborted && readBrowserToken() === tok)
            setUser(data.user ?? null);
        })
        .catch(() => {
          if (!controller.signal.aborted && readBrowserToken() === tok)
            setStatusMsg("Profile unavailable; retry after refreshing.");
        });
      loadExtras(tok).catch(() => {});
    }
    return () => controller.abort();
  }, [loadExtras]);

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreatedRawKey("");
    const r = await fetch("/api/v1/user/api-keys", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ label: newKeyLabel.trim() || "Quant API Key" }),
    });
    const j = (await r.json().catch(() => ({}))) as {
      rawKey?: string;
      error?: string;
    };
    if (!r.ok) {
      setStatusMsg(j.error || "Could not create API key");
      return;
    }
    setCreatedRawKey(j.rawKey || "");
    setNewKeyLabel("");
    loadExtras(token);
  };

  const handleRevokeKey = async (id: number) => {
    if (!token) return;
    await fetch(`/api/v1/user/api-keys/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadExtras(token);
  };

  const handleMarkRead = async () => {
    if (!token) return;
    const result = await fetch("/api/v1/user/notifications/read", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (!result?.ok) {
      setStatusMsg("Could not mark alerts as read. Please retry.");
      return;
    }
    await loadInbox(token);
  };

  const handleExportDpdp = async () => {
    if (!token) return;
    setStatusMsg("");
    const r = await fetch("/api/v1/user/export-data", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) {
      setStatusMsg(`Export failed (${r.status})`);
      return;
    }
    const json = await r.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `indiscreener-dpdp-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(
      "Personal data JSON exported under DPDP Act, 2023 Section 11.",
    );
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    const r = await fetch("/api/v1/user/delete-account", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      if (readBrowserToken() !== token) return;
      replaceBrowserSession(null);
      // Do not imply all downstream/backup copies were erased. Show a
      // scoped receipt before navigating away.
      setToken(null);
      setUser(null);
      setApiKeys([]);
      setCreatedRawKey("");
      setAiUsage(null);
      setInbox({ status: "loading", rows: null });
      setStatusMsg(
        "Active account deleted. Audit/billing evidence, processors, backups and in-flight copies may remain.",
      );
    } else {
      const body = await r.json().catch(() => null);
      setStatusMsg(body?.error || "Could not confirm account deletion.");
    }
  };

  const handleSignOut = async () => {
    if (token) {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    if (readBrowserToken() === token) replaceBrowserSession(null);
    setToken(null);
    setUser(null);
  };

  return (
    <div
      className="container"
      style={{ paddingTop: 24, paddingBottom: 48, maxWidth: 820 }}
    >
      <PageHeroBand
        title="Account, API Keys & DPDP Controls"
        subtitle="Manage your profile, alert digest inbox, Quant API keys, DPDP Act 2023 data export (§11), and erasure (§12)."
        pills={["Alert Digest Inbox", "Quant API Keys", "DPDP §11 & §12"]}
        motif="shield"
      />

      {!token && statusMsg && <p role="status">{statusMsg}</p>}
      {!token ? (
        <EmptyState
          title="Not signed in"
          message="Sign in to view your account details, alert inbox, Quant API keys, or DPDP data controls."
          action={
            <Link
              href="/login?redirect=/account"
              className="btn btn-primary"
              style={{ textDecoration: "none" }}
            >
              Sign In / Register →
            </Link>
          }
        />
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          <Card>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Signed in as
                </div>
                <strong style={{ fontSize: 18 }}>
                  {user?.fullName || user?.email || "Member"}
                </strong>
                <div
                  className="mono"
                  style={{ fontSize: 13, color: "var(--text-secondary)" }}
                >
                  {user?.email}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Tag tone="good">{user?.tier || "Unavailable"}</Tag>
                <Link
                  href="/pricing"
                  className="btn btn-sm"
                  style={{ textDecoration: "none" }}
                >
                  Plans
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </div>
            </div>
            <EmailVerification key={token} token={token} />
          </Card>

          {aiUsage && (
            <Card surface>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <h2 className="serif-title" style={{ margin: 0, fontSize: 18 }}>
                  AI Research Usage &amp; Limits
                </h2>
                <Tag tone={aiUsage.plan === "PAID" ? "pos" : undefined}>
                  {aiUsage.plan}
                </Tag>
              </div>
              <div style={{ display: "grid", gap: 8, fontSize: 13 }}>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span>Daily requests remaining</span>
                  <strong className="mono">
                    {aiUsage.remaining.daily} / {aiUsage.limits.daily}
                  </strong>
                </div>
                <div
                  style={{ display: "flex", justifyContent: "space-between" }}
                >
                  <span>Monthly requests remaining</span>
                  <strong className="mono">
                    {aiUsage.remaining.monthly} / {aiUsage.limits.monthly}
                  </strong>
                </div>
                {aiUsage.plan === "PAID" && (
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>Monthly premium model cap remaining</span>
                    <strong className="mono">
                      {aiUsage.remaining.premiumMonthly} /{" "}
                      {aiUsage.limits.premiumMonthly}
                    </strong>
                  </div>
                )}
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  Daily reset:{" "}
                  {new Date(aiUsage.resetsAt.daily).toLocaleString()} · Monthly
                  reset:{" "}
                  {new Date(aiUsage.resetsAt.monthly).toLocaleDateString()}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: "var(--text-secondary)",
                  }}
                >
                  {aiUsage.cancellationPolicy}
                </p>
              </div>
            </Card>
          )}

          <Card surface>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <h2 className="serif-title" style={{ margin: 0, fontSize: 18 }}>
                Alert Digest Inbox
              </h2>
              {inbox.status !== "ready" &&
                inbox.status !== "loading" &&
                token && (
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() => loadInbox(token)}
                  >
                    Retry inbox
                  </button>
                )}
              {inbox.status === "ready" &&
                notifications.some((n) => !n.is_read) && (
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={handleMarkRead}
                  >
                    Mark all read
                  </button>
                )}
            </div>
            {inbox.status === "loading" && (
              <p role="status" style={{ fontSize: 13, color: "var(--muted)" }}>
                Loading alert inbox…
              </p>
            )}
            {(inbox.status === "failed" || inbox.status === "stale") && (
              <p
                role="alert"
                style={{ margin: 0, fontSize: 13, color: "var(--negative)" }}
              >
                {inbox.error}
                {inbox.status === "stale"
                  ? " Showing the last loaded inbox; it may be out of date."
                  : ""}
              </p>
            )}
            {inbox.status === "ready" && notifications.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                No screen alert digests yet. Enable alerts on any saved screen
                to receive daily matches.
              </p>
            ) : notifications.length > 0 ? (
              <div style={{ display: "grid", gap: 8 }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: 10,
                      borderRadius: 6,
                      border: "1px solid var(--border)",
                      background: n.is_read ? "transparent" : "var(--bg)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 13,
                      }}
                    >
                      <strong>{n.title}</strong>
                      <span style={{ color: "var(--muted)", fontSize: 11 }}>
                        {String(n.created_at).slice(0, 10)}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: "4px 0 0",
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {n.body}
                    </p>
                    {n.href && (
                      <Link
                        href={n.href}
                        style={{ fontSize: 12, color: "var(--accent)" }}
                      >
                        Open screen →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          <Card surface>
            <h2
              className="serif-title"
              style={{ margin: "0 0 6px", fontSize: 18 }}
            >
              Developer &amp; Quant API Keys
            </h2>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              Pass <code>x-api-key: indis_live_...</code> to query{" "}
              <code>/api/v1/screener/run</code> or{" "}
              <code>/api/v1/companies/:symbol</code> programmatically.
            </p>
            <form
              onSubmit={handleCreateApiKey}
              style={{ display: "flex", gap: 8, marginBottom: 12 }}
            >
              <input
                type="text"
                placeholder="Key label (e.g. Backtest Pipeline)"
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--border-strong)",
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Generate Key
              </button>
            </form>
            {createdRawKey && (
              <div
                className="mono"
                style={{
                  padding: 10,
                  borderRadius: 6,
                  background: "var(--bg)",
                  border: "1px solid var(--positive)",
                  fontSize: 12,
                  marginBottom: 12,
                  wordBreak: "break-all",
                }}
              >
                Copy once (won&apos;t be shown again):{" "}
                <strong>{createdRawKey}</strong>
              </div>
            )}
            {extrasError.apiKeys && (
              <p
                role="alert"
                style={{
                  margin: "0 0 10px",
                  fontSize: 12,
                  color: "var(--negative)",
                }}
              >
                {extrasError.apiKeys}
              </p>
            )}
            {apiKeys.length > 0 && (
              <div style={{ display: "grid", gap: 6 }}>
                {apiKeys.map((k) => (
                  <div
                    key={k.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 12,
                      padding: "6px 0",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <strong>{k.label}</strong>{" "}
                      <span className="mono" style={{ color: "var(--muted)" }}>
                        {k.key_prefix}•••
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-chip"
                      onClick={() => handleRevokeKey(k.id)}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card surface>
            <h2
              className="serif-title"
              style={{ margin: "0 0 6px", fontSize: 18 }}
            >
              DPDP Act (2023) Portable Data Export
            </h2>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              Download a JSON archive of your profile, watchlists, saved
              screens, alerts, and audit log.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleExportDpdp}
            >
              Download My Data (JSON)
            </button>
            {statusMsg && (
              <p
                style={{
                  fontSize: 12,
                  color: "var(--positive)",
                  marginTop: 10,
                  marginBottom: 0,
                }}
              >
                {statusMsg}
              </p>
            )}
          </Card>

          <Card>
            <h2
              className="serif-title"
              style={{
                margin: "0 0 6px",
                fontSize: 18,
                color: "var(--negative)",
              }}
            >
              Permanent Account Erasure
            </h2>
            <p
              style={{
                margin: "0 0 12px",
                fontSize: 13,
                color: "var(--text-secondary)",
              }}
            >
              Delete your active account, watchlists, saved screens and linked
              records. This action cannot be undone. Audit or billing evidence,
              provider records, delivered emails and backups may remain; full
              downstream erasure is not confirmed.
            </p>
            {!confirmDelete ? (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  borderColor: "var(--negative)",
                  color: "var(--negative)",
                }}
                onClick={() => setConfirmDelete(true)}
              >
                Request Account Erasure...
              </button>
            ) : (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: "var(--negative)",
                    color: "#fff",
                    borderColor: "var(--negative)",
                  }}
                  onClick={handleDeleteAccount}
                >
                  Confirm Permanent Delete
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
