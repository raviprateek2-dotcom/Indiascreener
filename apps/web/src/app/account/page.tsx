'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, EmptyState, Tag } from '@/components/Primitives';

export default function AccountPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<{ email?: string; full_name?: string; tier?: string } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem('indiscreener_token'));
    try {
      const raw = localStorage.getItem('indiscreener_user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);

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
      router.push('/');
    } else {
      setStatusMsg('Failed to erase account.');
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('indiscreener_token');
    localStorage.removeItem('indiscreener_user');
    setToken(null);
    setUser(null);
  };

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 680 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>
        Account &amp; DPDP Privacy Controls
      </h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        Manage your profile, export personal data (DPDP Act 2023 §11), or exercise account erasure (§12).
      </p>

      {!token ? (
        <EmptyState
          title="Not signed in"
          message="Sign in to view your account details, export DPDP data, or sync watchlists."
          action={<Link href="/login" className="btn btn-primary" style={{ textDecoration: 'none' }}>Sign In / Register →</Link>}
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
                <button type="button" className="btn btn-sm" onClick={handleSignOut}>Sign Out</button>
              </div>
            </div>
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
