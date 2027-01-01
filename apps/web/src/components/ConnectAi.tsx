"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import styles from "./ConnectAi.module.css";

interface PeriodUsage {
  used: number;
  limit: number | null;
  resetsAt: string;
}
interface Usage {
  tier: string;
  burst: { used: number; limit: number; windowSeconds: number };
  daily: PeriodUsage;
  monthly: PeriodUsage;
  companies: PeriodUsage;
}

interface TokenRow {
  id: number;
  label: string;
  prefix: string;
  usage: Usage | null;
}

const endpoint = "/api/v1/user/mcp-tokens";
const clients = [
  "Claude Code",
  "Claude Desktop",
  "Cursor",
  "Gemini CLI",
] as const;
type Client = (typeof clients)[number];

function clientSnippet(client: Client, url: string, raw: string) {
  const token = raw || "YOUR_MCP_TOKEN";
  if (client === "Claude Code") {
    return `claude mcp add --transport http indiscreener "${url}" --header "Authorization: Bearer ${token}"`;
  }
  if (client === "Claude Desktop") {
    return JSON.stringify(
      {
        mcpServers: {
          indiscreener: {
            command: "npx",
            args: [
              "-y",
              "mcp-remote@0.18.3",
              url,
              "--transport",
              "http-only",
              "--header",
              "Authorization:${INDISCREENER_MCP_AUTH}",
            ],
            env: { INDISCREENER_MCP_AUTH: "Bearer " + token },
          },
        },
      },
      null,
      2,
    );
  }
  const headers = { Authorization: `Bearer ${token}` };
  const server =
    client === "Gemini CLI" ? { httpUrl: url, headers } : { url, headers };
  return JSON.stringify({ mcpServers: { indiscreener: server } }, null, 2);
}

function Counts({ usage }: { usage: Usage }) {
  const rows = [
    ["Requests in the last 60 seconds", usage.burst],
    ["Tool calls today", usage.daily],
    ["Tool calls this month", usage.monthly],
    ["Unique companies today", usage.companies],
  ] as const;
  return (
    <dl className={styles.usage}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value.limit === null
              ? `${value.used} used`
              : `${value.used} / ${value.limit}`}
            {"resetsAt" in value && (
              <small>
                Resets{" "}
                {new Intl.DateTimeFormat("en-IN", {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(value.resetsAt))}{" "}
                IST
              </small>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ConnectAi({ sessionToken }: { sessionToken: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [tokens, setTokens] = useState<TokenRow[] | null>(null);
  const [label, setLabel] = useState("");
  const [secret, setSecret] = useState<{ id: number; token: string } | null>(
    null,
  );
  const [client, setClient] = useState<Client>("Claude Code");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [notice, setNotice] = useState("");
  const base =
    process.env.NEXT_PUBLIC_INDISCREENER_MCP_URL ||
    "https://indiscreener-api.vercel.app/mcp";
  const snippet = clientSnippet(client, base, secret?.token || "");

  useEffect(() => {
    if (!open || !sessionToken) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${sessionToken}` },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Could not load MCP tokens.");
        const data = (await response.json()) as { tokens: TokenRow[] };
        if (!controller.signal.aborted) {
          setTokens(data.tokens);
          setUnavailable(false);
        }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 15_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [open, revision, sessionToken]);

  async function changeToken(method: "POST" | "DELETE", id?: number) {
    if (!sessionToken) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(
        id === undefined ? endpoint : `${endpoint}/${id}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            "Content-Type": "application/json",
          },
          body: method === "POST" ? JSON.stringify({ label }) : undefined,
        },
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error || "Could not update MCP tokens.");
      }
      if (method === "POST") {
        const token = (await response.json()) as { id: number; token: string };
        if (dialog.current?.open) {
          setSecret(token);
          setLabel("");
          setNotice("Token created. Copy it before closing this panel.");
        }
      } else {
        setSecret((previous) => (previous?.id === id ? null : previous));
        setTokens(
          (previous) => previous?.filter((token) => token.id !== id) ?? null,
        );
        setNotice("Token revoked.");
      }
      setRevision((value) => value + 1);
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not update MCP tokens.",
      );
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (label.trim()) void changeToken("POST");
  }

  function close() {
    setOpen(false);
    setSecret(null);
    setNotice("");
  }

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setNotice("Clipboard unavailable. Select the text and copy it manually.");
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        Connect AI (MCP)
      </button>
      <dialog
        className={styles.panel}
        ref={dialog}
        onClose={close}
        aria-labelledby="connect-ai-title"
      >
        <header className={styles.header}>
          <h2 id="connect-ai-title">Connect AI (MCP)</h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </header>
        <p>Use a read-only token to connect your AI client to Indiscreener.</p>
        {!sessionToken && (
          <p>
            <a href="/login?redirect=/screens">Sign in</a> to manage MCP tokens.
          </p>
        )}
        {sessionToken && (
          <form className={styles.form} onSubmit={create}>
            <label htmlFor="mcp-token-label">Token label</label>
            <div>
              <input
                id="mcp-token-label"
                required
                maxLength={100}
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Research laptop"
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={busy || !label.trim()}
              >
                Create token
              </button>
            </div>
          </form>
        )}
        {secret && (
          <div className={styles.secret}>
            <strong>New token</strong>
            <code>{secret.token}</code>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void copy(secret.token, "Token copied.")}
            >
              Copy token
            </button>
          </div>
        )}
        <p className={styles.status} role="status">
          {notice}
        </p>
        <section>
          <h3>Client setup</h3>
          <label htmlFor="mcp-client">Client</label>
          <select
            id="mcp-client"
            value={client}
            onChange={(event) => setClient(event.target.value as Client)}
          >
            {clients.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          {client === "Claude Desktop" && (
            <p>
              Add this local bridge to <code>claude_desktop_config.json</code>.
              The environment entry contains your MCP token.
            </p>
          )}
          {client === "Cursor" && (
            <p>
              Merge this entry into your <code>mcp.json</code> file.
            </p>
          )}
          {client === "Gemini CLI" && (
            <p>
              Merge this entry into your Gemini <code>settings.json</code> file.
            </p>
          )}
          <pre className={styles.snippet}>{snippet}</pre>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => void copy(snippet, "Client setup copied.")}
          >
            Copy setup
          </button>
        </section>
        {sessionToken && (
          <section>
            <div className={styles.header}>
              <h3>Active tokens and usage</h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setRevision((value) => value + 1)}
              >
                Refresh
              </button>
            </div>
            {unavailable && (
              <p role="status">Token status unavailable. Try refreshing.</p>
            )}
            {tokens === null && !unavailable && <p>Loading tokens…</p>}
            {tokens?.length === 0 && <p>No active MCP tokens.</p>}
            {tokens?.map((row) => (
              <article key={row.id} className={styles.token}>
                <div className={styles.header}>
                  <div>
                    <h4>{row.label}</h4>
                    <code>{row.prefix}…</code>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    aria-label={`Revoke ${row.label}`}
                    disabled={busy}
                    onClick={() => void changeToken("DELETE", row.id)}
                  >
                    Revoke
                  </button>
                </div>
                {row.usage ? (
                  <>
                    <p>{row.usage.tier}</p>
                    <Counts usage={row.usage} />
                  </>
                ) : (
                  <p>Live usage unavailable.</p>
                )}
              </article>
            ))}
          </section>
        )}
      </dialog>
    </>
  );
}
