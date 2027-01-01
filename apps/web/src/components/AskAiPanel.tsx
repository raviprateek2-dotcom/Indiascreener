"use client";

import {
  AUTH_CHANGED,
  AUTH_TOKEN_KEY,
  readBrowserToken,
} from "@/lib/browserSession";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { RESEARCH_STARTERS, writeResearchDraft } from "@/lib/research-entry";
import styles from "./AskAiPanel.module.css";

const ModelMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  provider: z.string(),
  planRequired: z.enum(["FREE", "PRO"]),
  creditCost: z.number(),
  available: z.boolean(),
  unavailableReason: z.string().nullable(),
});
const CatalogSchema = z.object({
  models: z.array(z.string()),
  defaultModel: z.string().optional(),
  catalog: z.array(ModelMetaSchema).optional(),
});
const MAX_QUESTION_LENGTH = 900;

const EvidenceSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  metric: z.string(),
  label: z.string(),
  value: z.union([z.number(), z.string(), z.null()]),
  unit: z.string(),
  source: z.string(),
  sourceUrl: z.string().nullable(),
  asOfDate: z.string().nullable(),
  fiscalBasis: z.string().nullable(),
  accountingBasis: z.string().nullable(),
  exchange: z.string().nullable(),
  isProvisional: z.boolean().nullable(),
  chunkOrdinal: z.number().nullable(),
  isTitleOnly: z.boolean(),
});

const AskResponseSchema = z.object({
  threadId: z.string(),
  model: z.string(),
  requestedModel: z.string().optional(),
  modelName: z.string().optional(),
  tierClass: z.enum(["standard", "premium"]).optional(),
  answer: z.string(),
  needsClarification: z.boolean(),
  clarificationPrompt: z.string().nullable(),
  suggestedQueries: z.array(z.string()),
  context: z.object({
    entities: z.array(
      z.object({ symbol: z.string(), name: z.string(), isLender: z.boolean() }),
    ),
    period: z.object({ kind: z.string(), label: z.string() }),
    basis: z.enum(["consolidated", "standalone"]),
  }),
  table: z
    .object({
      title: z.string(),
      columns: z.array(z.string()),
      rows: z.array(
        z.object({
          label: z.string(),
          cells: z.array(
            z.object({
              value: z.string(),
              evidenceId: z.string().nullable().optional(),
              muted: z.boolean().optional(),
            }),
          ),
        }),
      ),
    })
    .nullable(),
  chart: z
    .object({
      title: z.string(),
      unit: z.string(),
      xLabels: z.array(z.string()),
      series: z.array(
        z.object({
          symbol: z.string(),
          points: z.array(
            z.object({
              x: z.string(),
              y: z.number().nullable(),
              evidenceId: z.string().nullable(),
            }),
          ),
        }),
      ),
    })
    .nullable(),
  citations: z.array(EvidenceSchema),
  followUpSuggestions: z.array(z.string()),
  credits: z.object({
    used: z.number(),
    limit: z.number(),
    monthlyUsed: z.number().optional(),
    monthlyLimit: z.number().optional(),
    premiumUsed: z.number().optional(),
    premiumLimit: z.number().optional(),
    resetsAt: z.string().optional(),
  }),
  expiredThreadRecovered: z.boolean(),
  refundStatus: z.enum(["CONFIRMED", "UNCONFIRMED", "NOT_REQUIRED"]).optional(),
});

type AskResponse = z.infer<typeof AskResponseSchema>;
type EvidenceItem = z.infer<typeof EvidenceSchema>;
type ResearchTurn = { id: string; question: string; response: AskResponse };

let workspaceSession:
  | { owner: string; threads: Map<string, ResearchTurn[]> }
  | undefined;
if (typeof window !== "undefined") {
  window.addEventListener(AUTH_CHANGED, () => {
    workspaceSession = undefined;
  });
  window.addEventListener("storage", (event) => {
    if (event.key === AUTH_TOKEN_KEY || event.key === null)
      workspaceSession = undefined;
  });
}

function workspaceThreads(token: string | null) {
  if (!token) {
    workspaceSession = undefined;
    return null;
  }
  if (workspaceSession?.owner !== token)
    workspaceSession = { owner: token, threads: new Map() };
  return workspaceSession.threads;
}

function CitationDetails({ citation }: { citation: EvidenceItem }) {
  return (
    <div className={styles.citationDetail} aria-label="Citation details">
      <strong>
        [{citation.id}] {citation.symbol} · {citation.label}
      </strong>
      <p>
        {citation.source}
        {citation.asOfDate && <> · As of {citation.asOfDate}</>}
        {citation.fiscalBasis && <> · {citation.fiscalBasis}</>}
        {citation.accountingBasis && <> · {citation.accountingBasis}</>}
      </p>
      {citation.isTitleOnly ? (
        <p>Title only. An indexed excerpt is unavailable.</p>
      ) : citation.unit === "TEXT" && typeof citation.value === "string" ? (
        <blockquote>{citation.value}</blockquote>
      ) : (
        citation.value != null && (
          <p className={styles.evidenceValue}>
            {citation.value} <span>{citation.unit}</span>
          </p>
        )
      )}
      {citation.sourceUrl && /^https?:\/\//i.test(citation.sourceUrl) && (
        <a href={citation.sourceUrl} target="_blank" rel="noreferrer">
          Open source document ↗
        </a>
      )}
    </div>
  );
}

const CHART_COLORS = ["#0072B2", "#D55E00", "#009E73", "#CC79A7"];

function TrendChart({ chart }: { chart: NonNullable<AskResponse["chart"]> }) {
  const allVals = chart.series
    .flatMap((s) => s.points.map((p) => p.y))
    .filter((v): v is number => v !== null && Number.isFinite(v));
  if (allVals.length < 2 || chart.xLabels.length < 2) return null;
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const span = max - min || 1;
  const w = 360;
  const h = 120;
  const padX = 24;
  const padY = 14;

  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: 10,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
        {chart.title}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{
          width: "100%",
          maxWidth: 420,
          height: "auto",
          display: "block",
        }}
        role="img"
        aria-label={chart.title}
      >
        {chart.series.map((s, si) => {
          const pts = s.points
            .map((p, idx) => {
              if (p.y === null) return null;
              const x =
                padX +
                (idx / Math.max(1, chart.xLabels.length - 1)) * (w - padX * 2);
              const y = h - padY - ((p.y - min) / span) * (h - padY * 2);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .filter(Boolean)
            .join(" ");
          return (
            <polyline
              key={s.symbol}
              fill="none"
              stroke={CHART_COLORS[si % CHART_COLORS.length]}
              strokeWidth="2.2"
              points={pts}
            />
          );
        })}
      </svg>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          fontSize: 11.5,
          marginTop: 6,
        }}
      >
        {chart.series.map((s, si) => (
          <span
            key={s.symbol}
            style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            <span
              style={{
                width: 10,
                height: 3,
                background: CHART_COLORS[si % CHART_COLORS.length],
                display: "inline-block",
              }}
            />
            <strong className="mono">{s.symbol}</strong>
          </span>
        ))}
        <span style={{ color: "var(--muted)" }}>
          ({chart.xLabels[0]} – {chart.xLabels[chart.xLabels.length - 1]})
        </span>
      </div>
    </div>
  );
}

export function AskAiPanel({
  draft,
  onDraftChange,
  onCloseToSearch,
  workspace = false,
  company,
  basis,
  filing,
  optionContext,
  mfCodes,
  loginRedirect,
}: {
  draft: string;
  onDraftChange: (value: string) => void;
  onCloseToSearch: () => void;
  workspace?: boolean;
  company?: string;
  basis?: "consolidated" | "standalone";
  filing?: {
    id: number;
    title: string;
    date?: string;
    category?: string;
    isTitleOnly?: boolean;
  };
  optionContext?: {
    indexSymbol: string;
    expiryDate?: string;
    snapshotTime?: string;
    source?: string;
  };
  mfCodes?: string[];
  loginRedirect?: string;
}) {
  const headingId = useId();
  const [activeFiling, setActiveFiling] = useState(filing);
  const [activeOptionContext, setActiveOptionContext] = useState(optionContext);
  const [activeMfCodes, setActiveMfCodes] = useState(mfCodes);
  const [models, setModels] = useState<string[] | null>(null);
  const [catalog, setCatalog] = useState<
    Array<z.infer<typeof ModelMetaSchema>>
  >([]);
  const [model, setModel] = useState("");
  const [modelStaleNotice, setModelStaleNotice] = useState("");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ResearchTurn[]>([]);
  const [activeCitation, setActiveCitation] = useState<EvidenceItem | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [canSwitchAfterFailure, setCanSwitchAfterFailure] = useState(false);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const scope =
    (company ? company + "/" + basis : "general") +
    (activeFiling ? `/filing/${activeFiling.id}` : "") +
    (activeOptionContext
      ? `/opt/${activeOptionContext.indexSymbol}/${activeOptionContext.expiryDate || "next"}`
      : "") +
    (activeMfCodes?.length ? `/mf/${activeMfCodes.join("-")}` : "");

  const inflightRef = useRef<AbortController | null>(null);
  const turnSeqRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const citationDialogRef = useRef<HTMLDialogElement>(null);
  const modelDialogRef = useRef<HTMLDialogElement>(null);
  const modelTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!workspace) {
      textareaRef.current?.focus();
      return;
    }
    const restore = () => {
      const saved = workspaceThreads(readBrowserToken())?.get(scope) ?? [];
      const latest = saved.at(-1)?.response;
      setTurns(saved);
      setThreadId(latest?.threadId ?? null);
      setActiveCitation(latest?.citations[0] ?? null);
    };
    restore();
    const onAuthChange = () => {
      turnSeqRef.current += 1;
      inflightRef.current?.abort();
      inflightRef.current = null;
      setLoading(false);
      restore();
    };
    window.addEventListener("indiscreener-auth-changed", onAuthChange);
    return () =>
      window.removeEventListener("indiscreener-auth-changed", onAuthChange);
  }, [scope, workspace]);

  useEffect(() => {
    let savedModel = "";
    try {
      savedModel = localStorage.getItem("indiscreener_ask_model") || "";
    } catch {
      // Ignore storage access failures
    }
    const controller = new AbortController();
    fetch("/api/v1/research-ai/models", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Catalog unavailable");
        const data = CatalogSchema.parse(await r.json());
        if (controller.signal.aborted) return;
        setModels(data.models);
        setCatalog(
          data.catalog && data.catalog.length > 0
            ? data.catalog
            : data.models.map((id) => ({
                id,
                name: id,
                provider: "Approved Provider",
                planRequired: "FREE" as const,
                creditCost: 1,
                available: true,
                unavailableReason: null,
              })),
        );
        setModel((prev) => {
          const candidate = prev || savedModel;
          if (candidate && !data.models.includes(candidate)) {
            setModelStaleNotice(
              `Previously selected model (${candidate}) is unavailable; switched to Auto.`,
            );
            return data.defaultModel || data.models[0] || "";
          }
          return candidate || data.defaultModel || data.models[0] || "";
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setModels([]);
          setStatus("Model catalog is temporarily unavailable.");
        }
      });
    return () => controller.abort();
  }, [catalogAttempt]);

  useEffect(() => {
    if (!model) return;
    try {
      localStorage.setItem("indiscreener_ask_model", model);
    } catch {
      // Ignore storage access failures
    }
  }, [model]);

  useEffect(() => () => inflightRef.current?.abort(), []);

  async function submitQuestion(questionText?: string) {
    const q = (questionText ?? draft).trim();
    if (q.length < 2 || loading) return;
    if (q.length > MAX_QUESTION_LENGTH) {
      setStatus(
        "Shorten your question to " +
          MAX_QUESTION_LENGTH +
          " characters or fewer.",
      );
      return;
    }
    if (!model || !models?.includes(model)) {
      setStatus("Select an available model before asking.");
      return;
    }
    const token = readBrowserToken();
    if (!token) {
      writeResearchDraft(q);
      setNeedsAuth(true);
      setStatus(
        "Sign in to ask AI research questions. Your draft and context are preserved.",
      );
      return;
    }

    setNeedsAuth(false);
    setCanSwitchAfterFailure(false);
    setStatus("");
    setModelStaleNotice("");
    inflightRef.current?.abort();
    const controller = new AbortController();
    inflightRef.current = controller;
    const seq = ++turnSeqRef.current;
    setLoading(true);

    try {
      const question =
        company && !threadId
          ? q + "\nCompany context: " + company + ". Use " + basis + " figures."
          : q;
      const res = await fetch("/api/v1/research-ai/ask", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question,
          model,
          requestId: crypto.randomUUID(),
          ...(threadId ? { threadId } : {}),
          ...(activeFiling ? { filingId: activeFiling.id } : {}),
          ...(activeOptionContext
            ? {
                optionContext: {
                  indexSymbol: activeOptionContext.indexSymbol,
                  ...(activeOptionContext.expiryDate
                    ? { expiryDate: activeOptionContext.expiryDate }
                    : {}),
                },
              }
            : {}),
          ...(activeMfCodes && activeMfCodes.length > 0
            ? { mfCodes: activeMfCodes }
            : {}),
        }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (controller.signal.aborted || seq !== turnSeqRef.current) return;

      if (!res.ok) {
        if (res.status === 401) setNeedsAuth(true);
        if ([502, 503, 504].includes(res.status))
          setCanSwitchAfterFailure(true);
        const msg =
          body &&
          typeof body === "object" &&
          "error" in body &&
          typeof (body as { error: unknown }).error === "string"
            ? (body as { error: string }).error
            : "Could not complete research request.";
        const unresolved =
          body &&
          typeof body === "object" &&
          "refundStatus" in body &&
          body.refundStatus === "UNCONFIRMED";
        setStatus(
          unresolved
            ? `${msg} Credit release could not be confirmed; check account usage before retrying.`
            : msg,
        );
        return;
      }

      const parsed = AskResponseSchema.parse(body);
      if (seq !== turnSeqRef.current) return;
      setThreadId(parsed.threadId);
      const nextTurns = [
        ...(parsed.expiredThreadRecovered ? [] : turns),
        { id: crypto.randomUUID(), question: q, response: parsed },
      ];
      setTurns(nextTurns);
      if (workspace && readBrowserToken() === token)
        workspaceThreads(token)?.set(scope, nextTurns);
      setActiveCitation(parsed.citations[0] ?? null);
      if (!parsed.needsClarification) onDraftChange("");
      if (parsed.refundStatus === "UNCONFIRMED") {
        setStatus(
          "Credit release could not be confirmed; check account usage before retrying.",
        );
      } else if (parsed.expiredThreadRecovered) {
        setStatus("Previous thread expired; started a fresh thread.");
      }
    } catch (err) {
      if (controller.signal.aborted || seq !== turnSeqRef.current) return;
      setStatus("Research request failed. Your draft is preserved.");
    } finally {
      if (inflightRef.current === controller) {
        inflightRef.current = null;
        setLoading(false);
      }
    }
  }

  function cancelInflight() {
    turnSeqRef.current += 1;
    inflightRef.current?.abort();
    inflightRef.current = null;
    setLoading(false);
    setStatus("Request canceled. Your draft is preserved.");
  }

  function startNewThread() {
    turnSeqRef.current += 1;
    inflightRef.current?.abort();
    inflightRef.current = null;
    setLoading(false);
    setThreadId(null);
    setTurns([]);
    if (workspace) workspaceThreads(readBrowserToken())?.delete(scope);
    setActiveCitation(null);
    setStatus("");
    setCanSwitchAfterFailure(false);
    textareaRef.current?.focus();
  }

  const latestTurn = turns[turns.length - 1]?.response ?? null;
  const alternateModel = canSwitchAfterFailure
    ? models?.find((candidate) => candidate !== model)
    : undefined;

  function inspectCitation(citation: EvidenceItem) {
    setActiveCitation(citation);
    if (workspace && window.matchMedia("(max-width: 760px)").matches) {
      const dialog = citationDialogRef.current;
      if (dialog && !dialog.open) dialog.showModal();
    }
  }

  return (
    <section
      className={workspace ? styles.workspacePanel : styles.panel}
      aria-labelledby={headingId}
    >
      <div className={styles.topBar}>
        <div className={styles.modelRow}>
          <strong id={headingId}>
            {workspace ? "Ask AI" : "Ask AI Research"}
          </strong>
          <button
            ref={modelTriggerRef}
            type="button"
            className="btn btn-sm"
            aria-label="Choose AI research model"
            disabled={loading || !models || models.length === 0}
            onClick={() => modelDialogRef.current?.showModal()}
          >
            Model:{" "}
            <strong>
              {!models
                ? "Loading…"
                : models.length === 0
                  ? "Unavailable"
                  : catalog.find((c) => c.id === model)?.name ||
                    model ||
                    "Select"}
            </strong>{" "}
            ▾
          </button>
          <dialog
            ref={modelDialogRef}
            aria-label="Select AI research model"
            className={styles.citationDialog}
            onClose={() => modelTriggerRef.current?.focus()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <strong>Select AI Research Model</strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => modelDialogRef.current?.close()}
              >
                Close
              </button>
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {catalog.map((item) => {
                const selected = item.id === model;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.available}
                    className="btn btn-sm"
                    style={{
                      display: "grid",
                      textAlign: "left",
                      gap: 3,
                      padding: "10px 12px",
                      height: "auto",
                      borderColor: selected ? "var(--accent)" : undefined,
                      opacity: item.available ? 1 : 0.6,
                    }}
                    onClick={() => {
                      setModel(item.id);
                      setModelStaleNotice("");
                      setCanSwitchAfterFailure(false);
                      modelDialogRef.current?.close();
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        width: "100%",
                      }}
                    >
                      <strong>
                        {item.name} ({item.provider})
                      </strong>
                      <span className="mono" style={{ fontSize: 11 }}>
                        {item.available
                          ? selected
                            ? "Selected"
                            : `${item.planRequired} · ${item.creditCost} credit`
                          : "Unavailable"}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      {item.available
                        ? `${item.id} · Preserves current thread & filing citations`
                        : item.unavailableReason}
                    </span>
                  </button>
                );
              })}
            </div>
          </dialog>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {turns.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={startNewThread}
            >
              New Thread
            </button>
          )}
          {!workspace && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onCloseToSearch}
            >
              Back to Search
            </button>
          )}
        </div>
      </div>

      {(activeFiling ||
        activeOptionContext ||
        (activeMfCodes && activeMfCodes.length > 0)) && (
        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            padding: "0 14px 8px",
          }}
          aria-label="Attached research context"
        >
          {activeFiling && (
            <button
              type="button"
              className="btn-chip active"
              onClick={() => setActiveFiling(undefined)}
            >
              Filing: {activeFiling.title.slice(0, 48)} (
              {activeFiling.isTitleOnly ? "Title-only" : "Indexed"}) ×
            </button>
          )}
          {activeOptionContext && (
            <button
              type="button"
              className="btn-chip active"
              onClick={() => setActiveOptionContext(undefined)}
            >
              Options: {activeOptionContext.indexSymbol}
              {activeOptionContext.expiryDate
                ? ` ${activeOptionContext.expiryDate}`
                : ""}{" "}
              ×
            </button>
          )}
          {activeMfCodes && activeMfCodes.length > 0 && (
            <button
              type="button"
              className="btn-chip active"
              onClick={() => setActiveMfCodes(undefined)}
            >
              MF Compare: {activeMfCodes.join(" vs ")} ×
            </button>
          )}
        </div>
      )}

      <div className={styles.composerArea}>
        <div className={styles.composer}>
          <textarea
            ref={textareaRef}
            className={styles.textarea}
            aria-label="Ask an equity research question"
            placeholder={
              latestTurn
                ? "Ask a follow-up…"
                : company
                  ? "What would you like to research about " + company + "?"
                  : "Compare HDFC Bank and ICICI Bank on ROE and valuation"
            }
            maxLength={MAX_QUESTION_LENGTH}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void submitQuestion();
              } else if (e.key === "Escape" && !workspace) {
                e.preventDefault();
                onCloseToSearch();
              }
            }}
          />
          <div className={styles.actions}>
            <small style={{ color: "var(--muted)" }}>
              {latestTurn
                ? `${latestTurn.credits.used}/${latestTurn.credits.limit} daily${latestTurn.credits.monthlyLimit != null ? ` · ${latestTurn.credits.monthlyUsed ?? 0}/${latestTurn.credits.monthlyLimit} monthly` : ""}`
                : "Enter to send · Shift+Enter for a new line"}
            </small>
            <div style={{ display: "flex", gap: 8 }}>
              {loading && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={cancelInflight}
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={
                  loading ||
                  draft.trim().length < 2 ||
                  !model ||
                  !models?.includes(model)
                }
                onClick={() => void submitQuestion()}
              >
                {loading ? "Analyzing…" : "Ask"}
              </button>
            </div>
          </div>
        </div>

        {modelStaleNotice && (
          <p className={styles.message} role="status">
            {modelStaleNotice}
          </p>
        )}
        {(status || loading || models?.length === 0) && (
          <div role={loading ? "status" : "alert"} className={styles.message}>
            {loading
              ? "Researching the available data…"
              : status || "No research models are available."}{" "}
            {needsAuth && (
              <Link
                href={
                  loginRedirect
                    ? "/login?redirect=" + encodeURIComponent(loginRedirect)
                    : "/login"
                }
                style={{ textDecoration: "underline", color: "inherit" }}
              >
                Sign in
              </Link>
            )}
            {alternateModel && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setModel(alternateModel);
                  setCanSwitchAfterFailure(false);
                  setStatus(
                    "Model switched. Your question is ready to resend.",
                  );
                  textareaRef.current?.focus();
                }}
              >
                Switch model
              </button>
            )}
            {models?.length === 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setStatus("");
                  setModels(null);
                  setCatalogAttempt((attempt) => attempt + 1);
                }}
              >
                Reload models
              </button>
            )}
          </div>
        )}
      </div>

      <span className="sr-only" aria-live="polite">
        {latestTurn && !loading
          ? "Research response " + turns.length + " is available."
          : ""}
      </span>
      <div
        className={styles.conversation}
        aria-label="Research conversation"
        aria-busy={loading}
      >
        {workspace && turns.length === 0 && !loading && !draft && (
          <div className={styles.starters}>
            {(company
              ? [
                  {
                    label: "Summarize the latest reported results",
                    question:
                      "Summarize the latest reported results for " +
                      company +
                      ".",
                  },
                ]
              : RESEARCH_STARTERS
            ).map(({ label, question }) => (
              <button
                key={label}
                type="button"
                className="btn-chip"
                onClick={() => {
                  onDraftChange(question);
                  textareaRef.current?.focus();
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {turns.map((turn) => (
          <article key={turn.id} className={styles.turnCard}>
            <div className={styles.turnHeader}>
              <strong style={{ fontSize: 13.5 }}>{turn.question}</strong>
              <span className="tag mono">
                Answered by {turn.response.modelName || turn.response.model}
                {turn.response.requestedModel === "auto" ? " (Auto)" : ""}
              </span>
            </div>

            <div className={styles.contextStrip}>
              {turn.response.context.entities.map((entity) => (
                <Link
                  key={entity.symbol}
                  href={"/company/" + encodeURIComponent(entity.symbol)}
                  className="tag"
                >
                  {entity.symbol}
                </Link>
              ))}
              <span className="tag">{turn.response.context.period.label}</span>
              <span className="tag">{turn.response.context.basis}</span>
            </div>
            <p className={styles.answerText}>
              {turn.response.answer.split(/(\[E\d+\])/).map((part, index) => {
                const citation = part.startsWith("[E")
                  ? turn.response.citations.find(
                      (item) => item.id === part.slice(1, -1),
                    )
                  : undefined;
                return citation ? (
                  <button
                    key={index}
                    type="button"
                    className={styles.inlineCitation}
                    aria-label={
                      "Inspect citation " +
                      citation.id +
                      " for " +
                      citation.symbol
                    }
                    onClick={() => inspectCitation(citation)}
                  >
                    {part}
                  </button>
                ) : (
                  part
                );
              })}
            </p>

            {turn.response.needsClarification &&
              turn.response.suggestedQueries.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {turn.response.suggestedQueries.map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      className="btn-chip"
                      onClick={() => {
                        onDraftChange(sq);
                        void submitQuestion(sq);
                      }}
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              )}

            {turn.response.table && (
              <div
                className={styles.tableWrap}
                tabIndex={0}
                role="region"
                aria-label={turn.response.table.title}
              >
                {workspace && <h2>{turn.response.table.title}</h2>}
                <table
                  className={styles.table}
                  aria-label={turn.response.table.title}
                >
                  <thead>
                    <tr>
                      {turn.response.table.columns.map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {turn.response.table.rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        {row.cells.map((cell, ci) => {
                          const cit = cell.evidenceId
                            ? (turn.response.citations.find(
                                (c) => c.id === cell.evidenceId,
                              ) ?? null)
                            : null;
                          return (
                            <td
                              key={ci}
                              style={
                                cell.muted
                                  ? { color: "var(--muted)" }
                                  : undefined
                              }
                            >
                              {cell.value}{" "}
                              {cit && (
                                <button
                                  type="button"
                                  className={styles.citationBtn}
                                  aria-label={`Inspect citation ${cit.id}`}
                                  onClick={() => inspectCitation(cit)}
                                >
                                  [{cit.id}]
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {turn.response.chart && <TrendChart chart={turn.response.chart} />}

            {turn.response.citations.length > 0 && (
              <div
                className={styles.citationList}
                aria-label="Evidence citations"
              >
                {turn.response.citations.map((cit) => (
                  <button
                    key={cit.id}
                    type="button"
                    className={`${styles.citationBtn} ${activeCitation === cit ? styles.citationBtnActive : ""}`}
                    aria-pressed={activeCitation === cit}
                    onClick={() => inspectCitation(cit)}
                  >
                    [{cit.id}] {cit.symbol} · {cit.label}
                  </button>
                ))}
              </div>
            )}

            {turn.response.followUpSuggestions.length > 0 && (
              <div
                style={{
                  display: "flex",
                  gap: 6,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  Follow-up:
                </span>
                {turn.response.followUpSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="btn-chip"
                    onClick={() => {
                      onDraftChange(s);
                      void submitQuestion(s);
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>

      {activeCitation &&
        (workspace ? (
          <aside className={styles.evidenceRail} aria-label="Research evidence">
            <h2>Evidence</h2>
            <div aria-live="polite">
              <CitationDetails citation={activeCitation} />
            </div>
          </aside>
        ) : (
          <CitationDetails citation={activeCitation} />
        ))}
      {workspace && (
        <dialog
          ref={citationDialogRef}
          className={styles.evidenceDialog}
          aria-label="Research evidence"
        >
          <form method="dialog">
            <h2>Evidence</h2>
            <button className="btn btn-sm" type="submit">
              Close
            </button>
          </form>
          {activeCitation && <CitationDetails citation={activeCitation} />}
        </dialog>
      )}
    </section>
  );
}
