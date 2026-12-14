'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import styles from './AskAiPanel.module.css';

const CatalogSchema = z.object({ models: z.array(z.string()) });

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
  answer: z.string(),
  needsClarification: z.boolean(),
  clarificationPrompt: z.string().nullable(),
  suggestedQueries: z.array(z.string()),
  context: z.object({
    entities: z.array(z.object({ symbol: z.string(), name: z.string(), isLender: z.boolean() })),
    period: z.object({ kind: z.string(), label: z.string() }),
    basis: z.enum(['consolidated', 'standalone']),
  }),
  table: z.object({
    title: z.string(),
    columns: z.array(z.string()),
    rows: z.array(z.object({
      label: z.string(),
      cells: z.array(z.object({ value: z.string(), evidenceId: z.string().nullable().optional(), muted: z.boolean().optional() })),
    })),
  }).nullable(),
  chart: z.object({
    title: z.string(),
    unit: z.string(),
    xLabels: z.array(z.string()),
    series: z.array(z.object({
      symbol: z.string(),
      points: z.array(z.object({ x: z.string(), y: z.number().nullable(), evidenceId: z.string().nullable() })),
    })),
  }).nullable(),
  citations: z.array(EvidenceSchema),
  followUpSuggestions: z.array(z.string()),
  credits: z.object({ used: z.number(), limit: z.number() }),
  expiredThreadRecovered: z.boolean(),
});

type AskResponse = z.infer<typeof AskResponseSchema>;
type EvidenceItem = z.infer<typeof EvidenceSchema>;

const CHART_COLORS = ['#0072B2', '#D55E00', '#009E73', '#CC79A7'];

function TrendChart({ chart }: { chart: NonNullable<AskResponse['chart']> }) {
  const allVals = chart.series.flatMap(s => s.points.map(p => p.y)).filter((v): v is number => v !== null && Number.isFinite(v));
  if (allVals.length < 2 || chart.xLabels.length < 2) return null;
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const span = max - min || 1;
  const w = 360;
  const h = 120;
  const padX = 24;
  const padY = 14;

  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{chart.title}</div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', maxWidth: 420, height: 'auto', display: 'block' }} role="img" aria-label={chart.title}>
        {chart.series.map((s, si) => {
          const pts = s.points
            .map((p, idx) => {
              if (p.y === null) return null;
              const x = padX + (idx / Math.max(1, chart.xLabels.length - 1)) * (w - padX * 2);
              const y = h - padY - ((p.y - min) / span) * (h - padY * 2);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .filter(Boolean)
            .join(' ');
          return <polyline key={s.symbol} fill="none" stroke={CHART_COLORS[si % CHART_COLORS.length]} strokeWidth="2.2" points={pts} />;
        })}
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11.5, marginTop: 6 }}>
        {chart.series.map((s, si) => (
          <span key={s.symbol} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 10, height: 3, background: CHART_COLORS[si % CHART_COLORS.length], display: 'inline-block' }} />
            <strong className="mono">{s.symbol}</strong>
          </span>
        ))}
        <span style={{ color: 'var(--muted)' }}>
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
}: {
  draft: string;
  onDraftChange: (value: string) => void;
  onCloseToSearch: () => void;
}) {
  const headingId = useId();
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState('');
  const [modelStaleNotice, setModelStaleNotice] = useState('');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Array<{ id: string; question: string; response: AskResponse }>>([]);
  const [activeCitation, setActiveCitation] = useState<EvidenceItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [needsAuth, setNeedsAuth] = useState(false);

  const inflightRef = useRef<AbortController | null>(null);
  const turnSeqRef = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    let savedModel = '';
    try {
      savedModel = localStorage.getItem('indiscreener_ask_model') || '';
    } catch {
      // Ignore storage access failures
    }
    const controller = new AbortController();
    fetch('/api/v1/research-ai/models', { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error('Catalog unavailable');
        const data = CatalogSchema.parse(await r.json());
        if (controller.signal.aborted) return;
        setModels(data.models);
        setModel((prev) => {
          const candidate = prev || savedModel;
          if (candidate && !data.models.includes(candidate)) {
            setModelStaleNotice(`Previously selected model (${candidate}) is unavailable; select an active model.`);
            return '';
          }
          return candidate || data.models[0] || '';
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('Model catalog is temporarily unavailable.');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!model) return;
    try {
      localStorage.setItem('indiscreener_ask_model', model);
    } catch {
      // Ignore storage access failures
    }
  }, [model]);

  useEffect(() => () => inflightRef.current?.abort(), []);

  async function submitQuestion(questionText?: string) {
    const q = (questionText ?? draft).trim();
    if (q.length < 2 || loading) return;
    if (!model || !models?.includes(model)) {
      setStatus('Select an available model before asking.');
      return;
    }
    const token = typeof window !== 'undefined' ? localStorage.getItem('indiscreener_token') : null;
    if (!token) {
      setNeedsAuth(true);
      setStatus('Sign in to ask AI research questions. Your draft is preserved.');
      return;
    }

    setNeedsAuth(false);
    setStatus('');
    setModelStaleNotice('');
    inflightRef.current?.abort();
    const controller = new AbortController();
    inflightRef.current = controller;
    const seq = ++turnSeqRef.current;
    setLoading(true);

    try {
      const res = await fetch('/api/v1/research-ai/ask', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          question: q,
          model,
          requestId: crypto.randomUUID(),
          ...(threadId ? { threadId } : {}),
        }),
      });
      const body: unknown = await res.json().catch(() => null);
      if (controller.signal.aborted || seq !== turnSeqRef.current) return;

      if (!res.ok) {
        if (res.status === 401) setNeedsAuth(true);
        const msg = body && typeof body === 'object' && 'error' in body && typeof (body as { error: unknown }).error === 'string'
          ? (body as { error: string }).error
          : 'Could not complete research request.';
        setStatus(msg);
        return;
      }

      const parsed = AskResponseSchema.parse(body);
      if (seq !== turnSeqRef.current) return;
      setThreadId(parsed.threadId);
      setTurns((prev) => [...prev, { id: crypto.randomUUID(), question: q, response: parsed }]);
      setActiveCitation(parsed.citations[0] ?? null);
      if (!parsed.needsClarification) onDraftChange('');
      if (parsed.expiredThreadRecovered) {
        setStatus('Previous thread expired; started a fresh thread.');
      }
    } catch (err) {
      if (controller.signal.aborted || seq !== turnSeqRef.current) return;
      setStatus(err instanceof Error ? err.message : 'Research request failed. Your draft is preserved.');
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
    setStatus('Request canceled. Your draft is preserved.');
  }

  function startNewThread() {
    turnSeqRef.current += 1;
    inflightRef.current?.abort();
    inflightRef.current = null;
    setLoading(false);
    setThreadId(null);
    setTurns([]);
    setActiveCitation(null);
    setStatus('');
    textareaRef.current?.focus();
  }

  const latestTurn = turns[turns.length - 1]?.response ?? null;

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <div className={styles.topBar}>
        <div className={styles.modelRow}>
          <strong id={headingId} style={{ fontSize: 13.5 }}>Ask AI Research</strong>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            <span>Model</span>
            <select
              aria-label="AI research model"
              className={styles.modelSelect}
              value={model}
              disabled={loading || !models || models.length === 0}
              onChange={(e) => {
                setModel(e.target.value);
                setModelStaleNotice('');
              }}
            >
              {!models && <option value="">Loading…</option>}
              {models?.length === 0 && <option value="">Unavailable</option>}
              {models?.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {turns.length > 0 && (
            <button type="button" className="btn btn-sm" onClick={startNewThread}>
              New Thread
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={onCloseToSearch}>
            Back to Search
          </button>
        </div>
      </div>

      {latestTurn && (
        <div className={styles.contextStrip}>
          <span>Context:</span>
          {latestTurn.context.entities.map((e) => (
            <span key={e.symbol} className="tag">{e.symbol}{e.isLender ? ' · Lender' : ''}</span>
          ))}
          <span className="tag">{latestTurn.context.period.label}</span>
          <span className="tag">{latestTurn.context.basis}</span>
          <span className="mono" style={{ marginLeft: 'auto', color: 'var(--muted)' }}>
            {latestTurn.credits.used}/{latestTurn.credits.limit} AI credits
          </span>
        </div>
      )}

      <div className={styles.composer}>
        <textarea
          ref={textareaRef}
          className={styles.textarea}
          aria-label="Ask an equity research question"
          placeholder="Ask a question, e.g. Compare HDFC Bank and ICICI Bank on ROE and valuation (Enter to send, Shift+Enter for new line)"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void submitQuestion();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              onCloseToSearch();
            }
          }}
        />
        <div className={styles.actions}>
          <small style={{ color: 'var(--muted)' }}>
            Educational research from reported NSE/BSE data. Not investment advice.
          </small>
          <div style={{ display: 'flex', gap: 8 }}>
            {loading && (
              <button type="button" className="btn btn-sm" onClick={cancelInflight}>
                Cancel
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={loading || draft.trim().length < 2 || !model || !models?.includes(model)}
              onClick={() => void submitQuestion()}
            >
              {loading ? 'Analyzing…' : 'Ask'}
            </button>
          </div>
        </div>
      </div>

      {(modelStaleNotice || status) && (
        <div role={status ? 'alert' : 'status'} style={{ fontSize: 13, color: 'var(--warning, #b45309)' }}>
          {modelStaleNotice || status}{' '}
          {needsAuth && <Link href="/login" style={{ textDecoration: 'underline', color: 'inherit' }}>Sign in</Link>}
        </div>
      )}

      {turns.map((turn) => (
        <div key={turn.id} className={styles.turnCard}>
          <div className={styles.turnHeader}>
            <strong style={{ fontSize: 13.5 }}>{turn.question}</strong>
            <span className="tag mono">{turn.response.model}</span>
          </div>

          <p className={styles.answerText}>{turn.response.answer}</p>

          {turn.response.needsClarification && turn.response.suggestedQueries.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {turn.response.suggestedQueries.map((sq) => (
                <button key={sq} type="button" className="btn-chip" onClick={() => { onDraftChange(sq); void submitQuestion(sq); }}>
                  {sq}
                </button>
              ))}
            </div>
          )}

          {turn.response.table && (
            <div className={styles.tableWrap}>
              <table className={styles.table} aria-label={turn.response.table.title}>
                <thead>
                  <tr>
                    {turn.response.table.columns.map((col) => <th key={col}>{col}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {turn.response.table.rows.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      {row.cells.map((cell, ci) => {
                        const cit = cell.evidenceId
                          ? turn.response.citations.find((c) => c.id === cell.evidenceId) ?? null
                          : null;
                        return (
                          <td key={ci} style={cell.muted ? { color: 'var(--muted)' } : undefined}>
                            {cell.value}{' '}
                            {cit && (
                              <button
                                type="button"
                                className={styles.citationBtn}
                                aria-label={`Inspect citation ${cit.id}`}
                                onClick={() => setActiveCitation(cit)}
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
            <div className={styles.citationList} aria-label="Evidence citations">
              {turn.response.citations.map((cit) => (
                <button
                  key={cit.id}
                  type="button"
                  className={`${styles.citationBtn} ${activeCitation?.id === cit.id ? styles.citationBtnActive : ''}`}
                  onClick={() => setActiveCitation(cit)}
                >
                  [{cit.id}] {cit.symbol} · {cit.label}
                </button>
              ))}
            </div>
          )}

          {turn.response.followUpSuggestions.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Follow-up:</span>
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
        </div>
      ))}

      {activeCitation && (
        <div className={styles.citationDetail} aria-label="Citation details">
          <strong>[{activeCitation.id}] {activeCitation.symbol} — {activeCitation.label}</strong>
          <div>
            Source: {activeCitation.source}
            {activeCitation.asOfDate ? ` · As of ${activeCitation.asOfDate}` : ''}
            {activeCitation.fiscalBasis ? ` · ${activeCitation.fiscalBasis}` : ''}
            {activeCitation.accountingBasis ? ` · ${activeCitation.accountingBasis}` : ''}
            {activeCitation.unit !== 'TEXT' ? ` · Unit: ${activeCitation.unit}` : ''}
            {activeCitation.chunkOrdinal !== null ? ` · Chunk #${activeCitation.chunkOrdinal}` : ''}
            {activeCitation.isTitleOnly ? ' · Title-only metadata' : ''}
          </div>
          {activeCitation.sourceUrl && (
            <div>
              <a href={activeCitation.sourceUrl} target="_blank" rel="noreferrer">
                Open source document
              </a>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
