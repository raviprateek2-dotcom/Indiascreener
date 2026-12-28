'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, EmptyState, PageHeroBand, Tag } from '@/components/Primitives';

interface NotificationRow {
  id: number;
  title: string;
  body: string;
  href: string | null;
  is_read: boolean;
  created_at: string;
}

interface ApiKeyRow {
  id: number;
  label: string;
  key_prefix: string;
  last_used_at: string | null;
  created_at: string;
}

interface AiUsageSummary {
  plan: 'FREE' | 'PAID';
  limits: { daily: number; monthly: number; premiumMonthly: number };
  used: { daily: number; monthly: number; premiumMonthly: number };
  remaining: { daily: number; monthly: number; premiumMonthly: number };
  resetsAt: { daily: string; monthly: string };
  cancellationPolicy: string;
}

export default function AccountPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ email?: string; full_name?: string; tier?: string } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageSummary | null>(null);
  const [extrasError, setExtrasError] = useState<{ notifications?: string; apiKeys?: string; aiUsage?: string }>({});
  const [newKeyLabel, setNewKeyLabel] = useState('');
  const [createdRawKey, setCreatedRawKey] = useState('');

  const loadExtras = useCallback(async (tok: string) => {
    setExtrasError({});
    try {
      const [nRes, kRes, uRes] = await Promise.all([
        fetch('/api/v1/user/notifications', { headers: { Authorization: `Bearer ${tok}` } }),
        fetch('/api/v1/user/api-keys', { headers: { Authorization: `Bearer ${tok}` } }),
        fetch('/api/v1/research-ai/usage', { headers: { Authorization: `Bearer ${tok}` } }),
      ]);
      const nextErr: { notifications?: string; apiKeys?: string; aiUsage?: string } = {};
      if (nRes.ok) {
        const nJson = (await nRes.json()) as { notifications?: NotificationRow[] };
        setNotifications(nJson.notifications || []);
      } else {
        nextErr.notifications = `Alert inbox failed to load (HTTP ${nRes.status}).`;
      }
      if (kRes.ok) {
        const kJson = (await kRes.json()) as { keys?: ApiKeyRow[] };
        setApiKeys(kJson.keys || []);
      } else {
        nextErr.apiKeys = `API keys failed to load (HTTP ${kRes.status}).`;
      }
      if (uRes.ok) {
        const uJson = (await uRes.json()) as AiUsageSummary;
        setAiUsage(uJson);
      } else {
        nextErr.aiUsage = `AI usage quota failed to load (HTTP ${uRes.status}).`;
      }
      setExtrasError(nextErr);
    } catch {
      setExtrasError({
        notifications: 'Unable to reach alert inbox.',
        apiKeys: 'Unable to reach API keys service.',
        aiUsage: 'Unable to reach AI usage service.',
      });
    }
  }, []);

  useEffect(() => {
    const tok = localStorage.getItem('indiscreener_token');
    setToken(tok);
    try {
      const raw = localStorage.getItem('indiscreener_user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
    if (tok) loadExtras(tok).catch(() => {});
  }, [loadExtras]);

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreatedRawKey('');
    const r = await fetch('/api/v1/user/api-keys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ label: newKeyLabel.trim() || 'Quant API Key' }),
    });
    const j = (await r.json().catch(() => ({}))) as { rawKey?: string; error?: string };
    if (!r.ok) {
      setStatusMsg(j.error || 'Could not create API key');
      return;
    }
    setCreatedRawKey(j.rawKey || '');
    setNewKeyLabel('');
    loadExtras(token);
  };

  const handleRevokeKey = async (id: number) => {
    if (!token) return;
    await fetch(`/api/v1/user/api-keys/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadExtras(token);
  };

  const handleMarkRead = async () => {
    if (!token) return;
    await fetch('/api/v1/user/notifications/read', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadExtras(token);
  };

  const handleExportDpdp = async () => {
    if (!token) return;
    setStatusMsg('');
    const r = await fetch('/api/v1/user/export-data', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) {
      setStatusMsg(`Export failed (${r.status})`);
      return;
    }
    const json = await r.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `indiscreener-dpdp-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Personal data JSON exported under DPDP Act, 2023 Section 11.');
  };

  const handleDeleteAccount = async () => {
    if (!token) return;
    const r = await fetch('/api/v1/user/delete-account', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      localStorage.removeItem('indiscreener_token');
      localStorage.removeItem('indiscreener_user');
      window.dispatchEvent(new Event('indiscreener-auth-changed'));
      router.push('/');
    } else {
      setStatusMsg('Failed to erase account.');
    }
  };

  const handleSignOut = async () => {
    if (token) {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    localStorage.removeItem('indiscreener_token');
    localStorage.removeItem('indiscreener_user');
    window.dispatchEvent(new Event('indiscreener-auth-changed'));
    setToken(null);
    setUser(null);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48, maxWidth: 820 }}>
      <PageHeroBand
        title="Account, API Keys & DPDP Controls"
        subtitle="Manage your profile, alert digest inbox, Quant API keys, DPDP Act 2023 data export (§11), and erasure (§12)."
        pills={['Alert Digest Inbox', 'Quant API Keys', 'DPDP §11 & §12']}
        motif="shield"
      />

      {!token ? (
        <EmptyState
          title="Not signed in"
          message="Sign in to view your account details, alert inbox, Quant API keys, or DPDP data controls."
          action={<Link href="/login?redirect=/account" className="btn btn-primary" style={{ textDecoration: 'none' }}>Sign In / Register →</Link>}
        />
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>Signed in as</div>
                <strong style={{ fontSize: 18 }}>{user?.full_name || user?.email || 'Member'}</strong>
                <div className="mono" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{user?.email}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Tag tone="good">{user?.tier || 'FREE'}</Tag>
                <Link href="/pricing" className="btn btn-sm" style={{ textDecoration: 'none' }}>Plans</Link>
                <button type="button" className="btn btn-sm" onClick={handleSignOut}>Sign Out</button>
              </div>
            </div>
          </Card>

          {aiUsage && (
            <Card surface>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h2 className="serif-title" style={{ margin: 0, fontSize: 18 }}>AI Research Usage &amp; Limits</h2>
                <Tag tone={aiUsage.plan === 'PAID' ? 'pos' : undefined}>{aiUsage.plan}</Tag>
              </div>
              <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Daily requests remaining</span>
                  <strong className="mono">{aiUsage.remaining.daily} / {aiUsage.limits.daily}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Monthly requests remaining</span>
                  <strong className="mono">{aiUsage.remaining.monthly} / {aiUsage.limits.monthly}</strong>
                </div>
                {aiUsage.plan === 'PAID' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Monthly premium model cap remaining</span>
                    <strong className="mono">{aiUsage.remaining.premiumMonthly} / {aiUsage.limits.premiumMonthly}</strong>
                  </div>
                )}
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Daily reset: {new Date(aiUsage.resetsAt.daily).toLocaleString()} · Monthly reset: {new Date(aiUsage.resetsAt.monthly).toLocaleDateString()}
                </div>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>{aiUsage.cancellationPolicy}</p>
              </div>
            </Card>
          )}

          <Card surface>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="serif-title" style={{ margin: 0, fontSize: 18 }}>Alert Digest Inbox</h2>
              {notifications.some((n) => !n.is_read) && (
                <button type="button" className="btn-chip" onClick={handleMarkRead}>Mark all read</button>
              )}
            </div>
            {extrasError.notifications ? (
              <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--negative)' }}>
                {extrasError.notifications}
              </p>
            ) : notifications.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                No screen alert digests yet. Enable alerts on any saved screen to receive daily matches.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {notifications.map((n) => (
                  <div key={n.id} style={{ padding: 10, borderRadius: 6, border: '1px solid var(--border)', background: n.is_read ? 'transparent' : 'var(--bg)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <strong>{n.title}</strong>
                      <span style={{ color: 'var(--muted)', fontSize: 11 }}>{String(n.created_at).slice(0, 10)}</span>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>{n.body}</p>
                    {n.href && <Link href={n.href} style={{ fontSize: 12, color: 'var(--accent)' }}>Open screen →</Link>}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card surface>
            <h2 className="serif-title" style={{ margin: '0 0 6px', fontSize: 18 }}>Developer &amp; Quant API Keys</h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
              Pass <code>x-api-key: indis_live_...</code> to query <code>/api/v1/screener/run</code> or <code>/api/v1/companies/:symbol</code> programmatically.
            </p>
            <form onSubmit={handleCreateApiKey} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                type="text"
                placeholder="Key label (e.g. Backtest Pipeline)"
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
                style={{ flex: 1, padding: '8px 10px', borderRadius: 6, border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)' }}
              />
              <button type="submit" className="btn btn-primary btn-sm">Generate Key</button>
            </form>
            {createdRawKey && (
              <div className="mono" style={{ padding: 10, borderRadius: 6, background: 'var(--bg)', border: '1px solid var(--positive)', fontSize: 12, marginBottom: 12, wordBreak: 'break-all' }}>
                Copy once (won&apos;t be shown again): <strong>{createdRawKey}</strong>
              </div>
            )}
            {extrasError.apiKeys && (
              <p role="alert" style={{ margin: '0 0 10px', fontSize: 12, color: 'var(--negative)' }}>
                {extrasError.apiKeys}
              </p>
            )}
            {apiKeys.length > 0 && (
              <div style={{ display: 'grid', gap: 6 }}>
                {apiKeys.map((k) => (
                  <div key={k.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '6px 0', borderTop: '1px solid var(--border)' }}>
                    <div>
                      <strong>{k.label}</strong> <span className="mono" style={{ color: 'var(--muted)' }}>{k.key_prefix}•••</span>
                    </div>
                    <button type="button" className="btn-chip" onClick={() => handleRevokeKey(k.id)}>Revoke</button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card surface>
            <h2 className="serif-title" style={{ margin: '0 0 6px', fontSize: 18 }}>
              DPDP Act (2023) Portable Data Export
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
              Download a JSON archive of your profile, watchlists, saved screens, alerts, and audit log.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleExportDpdp}>
              Download My Data (JSON)
            </button>
            {statusMsg && <p style={{ fontSize: 12, color: 'var(--positive)', marginTop: 10, marginBottom: 0 }}>{statusMsg}</p>}
          </Card>

          <Card>
            <h2 className="serif-title" style={{ margin: '0 0 6px', fontSize: 18, color: 'var(--negative)' }}>
              Permanent Account Erasure
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
              Permanently delete your account, watchlists, and saved screens under DPDP Act §12. This action cannot be undone.
            </p>
            {!confirmDelete ? (
              <button type="button" className="btn btn-sm" style={{ borderColor: 'var(--negative)', color: 'var(--negative)' }} onClick={() => setConfirmDelete(true)}>
                Request Account Erasure...
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button type="button" className="btn btn-sm" style={{ background: 'var(--negative)', color: '#fff', borderColor: 'var(--negative)' }} onClick={handleDeleteAccount}>
                  Confirm Permanent Delete
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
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
