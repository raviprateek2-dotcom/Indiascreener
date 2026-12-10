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
        title="My Watchlists"
        subtitle="Track NSE/BSE equities with live EOD prices, P/E, ROE, and ROCE."
        pills={['Synced EOD', 'Custom Notes', 'Alert Ready']}
        motif="pie"
      />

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
