'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Banner, Card, PageHeroBand, Tag } from '@/components/Primitives';
import type { CardTheme, MotifKind } from '@/lib/visualThemes';

const PLANS: Array<{
  id: string;
  name: string;
  price: string;
  desc: string;
  features: string[];
  cta: string;
  href: string;
  paid: boolean;
  theme: CardTheme;
  motif: MotifKind;
}> = [
  {
    id: 'free',
    name: 'Free Account',
    price: '₹ 0 / forever',
    desc: 'Verified email account with saved watchlist & 5-year history.',
    features: [
      'Search 4,900+ NSE & BSE equities',
      '5-year quarterly & annual financials',
      '1 watchlist & 25 screener runs/day',
      'Forensic score summary',
    ],
    cta: 'Browse equities',
    href: '/companies',
    paid: false,
    theme: 'card-theme-emerald',
    motif: 'filter',
  },
  {
    id: 'pro_monthly',
    name: 'Pro Research',
    price: '₹ 499 / month',
    desc: 'Full 10-year XBRL history, Excel financial models, and daily alert digests.',
    features: [
      '10-year XBRL financial history',
      'Full Beneish M-Score & DuPont decomposition',
      'Multi-tab Excel financial model exports',
      'Unlimited saved screens & daily alert digests',
    ],
    cta: 'Upgrade to Pro',
    href: '/login?redirect=/pricing',
    paid: true,
    theme: 'card-theme-sapphire',
    motif: 'shield',
  },
  {
    id: 'institutional_annual',
    name: 'Institutional & Quant API',
    price: '₹ 19,999 / year',
    desc: 'Programmatic JSON API keys, bulk CSV dumps, and priority support.',
    features: [
      'Scoped API keys via /account',
      'High-throughput screener & EOD API',
      'Bulk sector & peer comparison exports',
      'Priority onboarding & SLA',
    ],
    cta: 'Get Quant API Access',
    href: '/account',
    paid: true,
    theme: 'card-theme-gold',
    motif: 'vault',
  },
];

export default function PricingPage() {
  const [billingEnabled, setBillingEnabled] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setToken(localStorage.getItem('indiscreener_token'));
    fetch('/api/v1/billing/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.enabled) setBillingEnabled(true);
      })
      .catch(() => {});
  }, []);

  const handleCheckout = async (planId: string) => {
    setMsg('');
    if (!token) {
      setMsg('Please sign in first to upgrade your plan.');
      return;
    }
    const r = await fetch('/api/v1/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ planId }),
    });
    const j = (await r.json().catch(() => ({}))) as { error?: string; order?: { id?: string } };
    if (!r.ok) {
      setMsg(j.error || `Checkout unavailable (${r.status})`);
      return;
    }
    setMsg(`Order ${j.order?.id || ''} created. Complete payment in Razorpay modal.`);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Plans & Entitlements"
        subtitle="Transparent tier limits defined in config/entitlements.yaml and enforced server-side."
        pills={['Free Forever', 'Pro Research', 'Quant API Keys']}
        motif="vault"
      />

      <div style={{ marginBottom: 20 }}>
        <Banner tone={billingEnabled ? 'info' : 'warn'}>
          <span>
            {billingEnabled ? (
              <><strong>Razorpay Live Ready:</strong> Subscriptions include RBI e-mandate compliance and instant Pro activation. Terms on <Link href="/legal">/legal</Link>.</>
            ) : (
              <><strong>Billing Test Mode:</strong> Configure <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> to enable live checkout. Refund and RBI e-mandate terms are published on <Link href="/legal">/legal</Link>.</>
            )}
          </span>
        </Banner>
      </div>

      {msg && (
        <div style={{ marginBottom: 16 }}>
          <Banner tone="info">{msg}</Banner>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 18 }}>
        <button type="button" className={`btn-chip ${billingCycle === 'monthly' ? 'active' : ''}`} onClick={() => setBillingCycle('monthly')}>
          Monthly Billing
        </button>
        <button type="button" className={`btn-chip ${billingCycle === 'annual' ? 'active' : ''}`} onClick={() => setBillingCycle('annual')}>
          Annual Billing (Save 17%)
        </button>
      </div>

      <div className="grid-3">
        {PLANS.map((plan) => {
          const displayPrice =
            plan.id === 'pro_monthly' && billingCycle === 'annual' ? '₹ 4,999 / year' : plan.price;
          const checkoutId =
            plan.id === 'pro_monthly' && billingCycle === 'annual' ? 'pro_annual' : plan.id;
          return (
          <Card key={plan.id} surface theme={plan.theme} motif={plan.motif} className="pricing-card">
            <div>
              <Tag>{plan.name}</Tag>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, margin: '10px 0 6px' }}>{displayPrice}</div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 14px' }}>{plan.desc}</p>
              <ul style={{ paddingLeft: 18, margin: '0 0 16px', fontSize: 13, lineHeight: 1.7 }}>
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              {plan.paid && billingEnabled ? (
                <button type="button" className="btn btn-primary" onClick={() => handleCheckout(checkoutId)}>
                  {plan.cta} →
                </button>
              ) : (
                <Link href={plan.href} className="btn btn-primary">{plan.cta} →</Link>
              )}
            </div>
          </Card>
          );
        })}
      </div>
    </div>
  );
}
