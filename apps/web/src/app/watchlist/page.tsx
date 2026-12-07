'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useAppSettings } from '@/components/Providers';
import { Card, EmptyState, Skeleton } from '@/components/Primitives';
import { formatNumber } from '@/lib/format';

export default function WatchlistPage() {
  const { grouping } = useAppSettings();
  const [token, setToken] = useState<string | null>(null);
  const [newSymbol, setNewSymbol] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setToken(localStorage.getItem('indiscreener_token'));
  }, []);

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
    const r = await fetch(`/api/v1/watchlists/${watchlistId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ symbol: newSymbol.trim().toUpperCase() }),
    });
    if (r.ok) {
      setNewSymbol('');
      wlQ.refetch();
    } else {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setStatusMsg(j.error || 'Could not add symbol');
    }
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>My Watchlists</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>Track NSE/BSE equities with live EOD prices, P/E, ROE, and ROCE.</p>

      {!token ? (
        <EmptyState
          title="Sign in to view your Watchlist"
          message="Create a free account or sign in to save stocks and track fundamentals across sessions."
          action={<Link href="/login" className="btn btn-primary" style={{ textDecoration: 'none' }}>Sign In / Register →</Link>}
        />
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
