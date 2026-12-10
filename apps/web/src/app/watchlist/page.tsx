'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useAppSettings } from '@/components/Providers';
import { Card, EmptyState, PageHeroBand, Skeleton, Tag } from '@/components/Primitives';
import { buildCsv, formatCurrencyCr, formatNumber } from '@/lib/format';

function getWatchlistHealth(it: Record<string, any>): { label: string; tone: 'good' | 'warn' | 'bad' } {
  const roe = it.roe != null ? Number(it.roe) : null;
  const roce = it.roce != null ? Number(it.roce) : null;
  const pe = it.pe_ratio != null ? Number(it.pe_ratio) : null;
  if (roe !== null && roe < 5) return { label: 'Weak ROE', tone: 'bad' };
  if (pe !== null && pe > 60) return { label: 'Rich P/E', tone: 'warn' };
  if ((roe !== null && roe >= 15) || (roce !== null && roce >= 15)) return { label: 'Healthy', tone: 'good' };
  return { label: 'Review', tone: 'warn' };
}

export default function WatchlistPage() {
  const { grouping } = useAppSettings();
  const [token, setToken] = useState<string | null>(null);
  const [localSymbols, setLocalSymbols] = useState<string[]>([]);
  const [newSymbol, setNewSymbol] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [brokerMsg, setBrokerMsg] = useState('');
  const [selectedBroker, setSelectedBroker] = useState('Zerodha Kite');

  const BROKERS = [
    { name: 'Zerodha Kite', hint: 'Console → Portfolio → Holdings → Download CSV' },
    { name: 'Groww', hint: 'Reports → Holdings Statement → Export CSV' },
    { name: 'Upstox', hint: 'Portfolio → Holdings → Export CSV' },
    { name: 'Angel One', hint: 'Portfolio → Equity Holdings → Download CSV' },
    { name: 'ICICI Direct', hint: 'Portfolio → Equity → Export to CSV' },
    { name: 'Dhan', hint: 'Portfolio → Holdings → Export CSV' },
    { name: '5paisa', hint: 'Portfolio → Holdings → Download CSV' },
    { name: 'CDSL / NSDL CAS', hint: 'Upload CSV with Symbol / Trading Symbol / Instrument column' },
  ];

  const parseBrokerCsv = (csvText: string) => {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const headerCols = lines[0]!.split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
    const symIdx = headerCols.findIndex((h) =>
      ['symbol', 'tradingsymbol', 'trading symbol', 'instrument', 'scrip', 'ticker', 'nse symbol', 'company symbol'].includes(h),
    );
    const extracted = new Set<string>();
    const startRow = symIdx >= 0 ? 1 : 0;
    const col = symIdx >= 0 ? symIdx : 0;
    for (let i = startRow; i < lines.length; i++) {
      const cells = lines[i]!.split(',').map((c) => c.replace(/^"|"$/g, '').trim().toUpperCase());
      const raw = (cells[col] || '').replace(/-EQ$|-BE$/i, '').replace(/[^A-Z0-9._&-]/g, '');
      if (raw && raw.length >= 2 && raw.length <= 20 && !/^(TOTAL|SYMBOL|INSTRUMENT)$/.test(raw)) {
        extracted.add(raw);
      }
    }
    return Array.from(extracted).slice(0, 50);
  };

  const handleBrokerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const syms = parseBrokerCsv(text);
    if (syms.length === 0) {
      setBrokerMsg('No valid NSE/BSE symbols found in CSV. Ensure a Symbol or Instrument column is present.');
      return;
    }
    const merged = Array.from(new Set([...localSymbols, ...syms]));
    setLocalSymbols(merged);
    try {
      localStorage.setItem('indiscreener_watchlist', JSON.stringify(merged));
    } catch {}
    setBrokerMsg(`Imported ${syms.length} holdings from ${selectedBroker} CSV into your Step-5 Review Watchlist.`);
    e.target.value = '';
  };

  useEffect(() => {
    setToken(localStorage.getItem('indiscreener_token'));
    try {
      const raw = localStorage.getItem('indiscreener_watchlist');
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) setLocalSymbols(arr);
    } catch {}
  }, []);

  const localQ = useQuery({
    queryKey: ['local-watchlist', localSymbols],
    enabled: !token && localSymbols.length > 0,
    queryFn: async () => {
      const rows = await Promise.all(
        localSymbols.map(async (sym) => {
          const r = await fetch(`/api/v1/companies/${encodeURIComponent(sym)}`);
          if (!r.ok) return null;
          const d = await r.json();
          return {
            symbol: sym,
            name: d.company?.name || sym,
            current_price: d.company?.current_price,
            market_cap: d.company?.market_cap,
            low_52w: d.company?.low_52w,
            high_52w: d.company?.high_52w,
            pe_ratio: d.ttmRatios?.pe_ratio,
            roe: d.ttmRatios?.roe,
            roce: d.ttmRatios?.roce,
          };
        }),
      );
      return rows.filter(Boolean) as Array<Record<string, any>>;
    },
  });

  const wlQ = useQuery({
    queryKey: ['watchlists', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const r = await fetch('/api/v1/watchlists', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Array<{ id: number; name: string; items: Array<Record<string, any>> }>>;
    },
  });

  const handleAdd = async (watchlistId: number, e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newSymbol.trim()) return;
    setStatusMsg('');
    const r = await fetch(`/api/v1/watchlists/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ watchlistId, companySymbol: newSymbol.trim().toUpperCase() }),
    });
    if (r.ok) {
      setNewSymbol('');
      wlQ.refetch();
    } else {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setStatusMsg(j.error || 'Could not add symbol');
    }
  };

  const removeLocalSymbol = (sym: string) => {
    const next = localSymbols.filter((s) => s !== sym);
    setLocalSymbols(next);
    try {
      localStorage.setItem('indiscreener_watchlist', JSON.stringify(next));
    } catch {}
  };

  const exportWatchlistCsv = (items: Array<Record<string, any>>, filename: string) => {
    const csv = buildCsv(
      ['Symbol', 'Company', 'Price INR', 'Market Cap Cr', 'P/E', 'ROE %', 'ROCE %'],
      items.map((it) => [it.symbol, it.name, it.current_price ?? '', it.market_cap ?? '', it.pe_ratio ?? '', it.roe ?? '', it.roce ?? '']),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="My Watchlists & Step-5 Portfolio Review"
        subtitle="Connect your broker holdings CSV (Zerodha, Groww, Upstox, Angel One, Dhan, ICICI Direct, 5paisa, CDSL) to audit thesis health and course-correct."
        pills={['8+ Broker CSVs', 'Thesis Health Audit', 'Zero Credential Risk']}
        motif="pie"
      />

      {/* Broker Holdings Connection & Step-5 Review Panel */}
      <Card className="section-gap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div>
            <strong style={{ fontSize: 15 }}>Connect Stock Broker Holdings (Step 5: Review &amp; Course-Correct)</strong>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Import your holdings CSV locally in your browser—no broker password or OAuth token stored.
            </div>
          </div>
          <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
            Upload {selectedBroker} CSV
            <input type="file" accept=".csv,text/csv" onChange={handleBrokerFile} style={{ display: 'none' }} />
          </label>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
          {BROKERS.map((b) => (
            <button
              key={b.name}
              type="button"
              className={`btn-chip ${selectedBroker === b.name ? 'active' : ''}`}
              onClick={() => setSelectedBroker(b.name)}
            >
              {b.name}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          <strong>How to export from {selectedBroker}:</strong>{' '}
          {BROKERS.find((b) => b.name === selectedBroker)?.hint}
        </div>
        {brokerMsg && (
          <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: brokerMsg.startsWith('Imported') ? 'var(--positive)' : 'var(--negative)' }}>
            {brokerMsg}
          </div>
        )}
        {(localQ.data?.length ?? 0) > 0 && (() => {
          const items = localQ.data || [];
          const healthy = items.filter((it) => getWatchlistHealth(it).tone === 'good').length;
          const review = items.filter((it) => getWatchlistHealth(it).tone === 'warn').length;
          const risk = items.filter((it) => getWatchlistHealth(it).tone === 'bad').length;
          return (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12 }}>
              <Tag tone="good">Healthy: {healthy}</Tag>
              <Tag tone="warn">Review: {review}</Tag>
              <Tag tone="bad">Thesis Risk: {risk}</Tag>
            </div>
          );
        })()}
      </Card>

      {!token ? (
        localSymbols.length > 0 ? (
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
              <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>Saved Watchlist ({localSymbols.length})</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {localSymbols.length >= 2 && (
                  <Link
                    href={`/compare?symbols=${encodeURIComponent(localSymbols.slice(0, 4).join(','))}`}
                    className="btn-chip"
                    style={{ textDecoration: 'none' }}
                  >
                    Compare Top {Math.min(4, localSymbols.length)} →
                  </Link>
                )}
                {(localQ.data?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() => exportWatchlistCsv(localQ.data || [], 'indiscreener-watchlist.csv')}
                  >
                    Export CSV
                  </button>
                )}
                <Link href="/login" className="btn-chip" style={{ textDecoration: 'none' }}>Sign in to sync across devices →</Link>
              </div>
            </div>
            {localQ.isLoading ? (
              <Skeleton height={160} />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Company</th>
                      <th className="num">Price ₹</th>
                      <th className="num">Mkt Cap</th>
                      <th className="num">P/E</th>
                      <th className="num">ROE %</th>
                      <th className="num">ROCE %</th>
                      <th>Thesis Health</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(localQ.data || []).map((it) => {
                      const health = getWatchlistHealth(it);
                      return (
                      <tr key={it.symbol}>
                        <td><Link href={`/company/${it.symbol}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>{it.symbol}</Link></td>
                        <td>{it.name}</td>
                        <td className="num mono">{formatNumber(it.current_price, grouping, 2)}</td>
                        <td className="num mono">{formatCurrencyCr(Number(it.market_cap) || null, grouping)}</td>
                        <td className="num mono">{it.pe_ratio != null ? Number(it.pe_ratio).toFixed(1) : '—'}</td>
                        <td className="num mono">{it.roe != null ? `${Number(it.roe).toFixed(1)}%` : '—'}</td>
                        <td className="num mono">{it.roce != null ? `${Number(it.roce).toFixed(1)}%` : '—'}</td>
                        <td><Tag tone={health.tone}>{health.label}</Tag></td>
                        <td>
                          <button
                            type="button"
                            className="btn-chip"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            aria-label={`Remove ${it.symbol} from watchlist`}
                            onClick={() => removeLocalSymbol(it.symbol)}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : (
          <EmptyState
            title="Your Watchlist is empty"
            message="Click ★ Watchlist on any company page or sign in to save stocks across sessions."
            action={<Link href="/login" className="btn btn-primary" style={{ textDecoration: 'none' }}>Sign In / Register →</Link>}
          />
        )
      ) : wlQ.isLoading ? (
        <Skeleton height={220} />
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {(wlQ.data || []).length === 0 ? (
            <EmptyState
              title="No watchlists yet"
              message="Your default watchlist will be created when you add your first stock."
            />
          ) : (
            (wlQ.data || []).map((wl) => (
              <Card key={wl.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>{wl.name} ({wl.items.length})</h2>
                  <form onSubmit={(e) => handleAdd(wl.id, e)} style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      placeholder="Add symbol (e.g. SBIN)"
                      value={newSymbol}
                      onChange={(e) => setNewSymbol(e.target.value)}
                      style={{ height: 34, padding: '0 10px', border: '1px solid var(--border-strong)', borderRadius: 6, background: 'var(--bg)', color: 'var(--text)' }}
                    />
                    <button type="submit" className="btn btn-primary">Add</button>
                  </form>
                </div>
                {statusMsg && <p style={{ color: 'var(--negative)', fontSize: 12 }}>{statusMsg}</p>}
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Symbol</th>
                        <th>Company</th>
                        <th className="num">Price ₹</th>
                        <th className="num">P/E</th>
                        <th className="num">ROE %</th>
                        <th className="num">ROCE %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wl.items.map((it) => (
                        <tr key={it.symbol}>
                          <td><Link href={`/company/${it.symbol}`} className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>{it.symbol}</Link></td>
                          <td>{it.name}</td>
                          <td className="num mono">{formatNumber(it.current_price, grouping, 2)}</td>
                          <td className="num mono">{it.pe_ratio != null ? Number(it.pe_ratio).toFixed(1) : '—'}</td>
                          <td className="num mono">{it.roe != null ? `${Number(it.roe).toFixed(1)}%` : '—'}</td>
                          <td className="num mono">{it.roce != null ? `${Number(it.roce).toFixed(1)}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
