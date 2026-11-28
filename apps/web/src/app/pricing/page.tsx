'use client';

import React from 'react';
import Link from 'next/link';
import { Banner, Card, Tag } from '@/components/Primitives';

const PLANS = [
  {
    name: 'Anonymous',
    price: '₹ 0',
    desc: 'Instant read-only exploration without an account.',
    features: [
      'Search 4,900+ NSE & BSE equities',
      'Core company overview & ratios',
      '3 screener runs per day',
      'Compare up to 2 companies',
    ],
    cta: 'Start screening',
    href: '/screens',
  },
  {
    name: 'Free Account',
    price: '₹ 0 / forever',
    desc: 'Verified email account with saved watchlist & 5-year history.',
    features: [
      '5-year quarterly & annual financials',
      '1 watchlist (up to 10 equities)',
      'Forensic score summary',
      '25 screener runs per day',
    ],
    cta: 'Browse equities',
    href: '/companies',
  },
  {
    name: 'Pro Research',
    price: 'Test Mode (Paused)',
    desc: 'Full 10-year XBRL history, exports, and forensic decomposition.',
    features: [
      '10-year XBRL financial history',
      'Full Beneish M-Score & DuPont components',
      'Adjustable Reverse DCF sensitivity',
      'Unlimited saved screens, watchlists & CSV/Excel export',
    ],
    cta: 'Inspect methodology',
    href: '/methodology',
  },
];

export default function PricingPage() {
  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Plans &amp; Entitlements</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        Transparent tier limits defined in <code>config/entitlements.yaml</code> and enforced server-side.
      </p>

      <div style={{ marginBottom: 20 }}>
        <Banner tone="warn">
          <span>
            <strong>Billing Test Mode:</strong> Live payments are disabled behind a feature flag pending counsel review under WS7. Refund, cancellation, and RBI e-mandate terms are published on <Link href="/legal">/legal</Link>.
          </span>
        </Banner>
      </div>

      <div className="grid-3">
        {PLANS.map((plan) => (
          <Card key={plan.name} surface className="pricing-card">
            <div>
              <Tag>{plan.name}</Tag>
              <div className="mono" style={{ fontSize: 26, fontWeight: 700, margin: '10px 0 6px' }}>{plan.price}</div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 14px' }}>{plan.desc}</p>
              <ul style={{ paddingLeft: 18, margin: '0 0 16px', fontSize: 13, lineHeight: 1.7 }}>
                {plan.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
            <div>
              <Link href={plan.href} className="btn btn-primary">{plan.cta} →</Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
