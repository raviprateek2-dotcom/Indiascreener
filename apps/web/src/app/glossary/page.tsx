import React from 'react';
import { Card, Tag } from '@/components/Primitives';

const METRICS = [
  { name: 'Price-to-Earnings (P/E)', formula: 'Current Price / TTM Diluted EPS', note: 'Displayed as N/M when EPS <= 0.' },
  { name: 'Price-to-Book (P/B)', formula: 'Market Cap / (Equity Capital + Reserves)', note: 'Primary valuation anchor for Banks & NBFCs.' },
  { name: 'Return on Equity (ROE\u00A0%)', formula: '(TTM Net Profit / Average Shareholders Equity) × 100', note: 'Decomposed via 3-factor DuPont.' },
  { name: 'Return on Capital Employed (ROCE\u00A0%)', formula: '(EBIT / Capital Employed) × 100', note: 'Capital Employed = Total Equity + Total Debt.' },
  { name: 'Altman Z-Score', formula: '1.2×WC/TA + 1.4×RE/TA + 3.3×EBIT/TA + 0.6×MCap/TL + 1.0×Sales/TA', note: 'Not applicable to Banks, NBFCs & Insurance.' },
  { name: 'Beneish M-Score', formula: '8-component accruals & receivables index model', note: 'Values > -2.22 flag higher earnings manipulation risk.' },
  { name: 'Piotroski F-Score', formula: '9-point binary financial strength score (0–9)', note: 'Covers profitability, leverage, and operating efficiency.' },
  { name: 'Reverse DCF Implied CAGR', formula: 'Implied 5Y/10Y FCF CAGR equating PV of cash flows to Market Cap', note: 'Separates market expectations from intrinsic forecasts.' },
];

export default function GlossaryPage() {
  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Metric &amp; Formula Glossary</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 20px' }}>
        Every ratio is computed with Decimal.js / PostgreSQL NUMERIC following Indian April–March fiscal years (FY26 = year ended March 2026).
      </p>
      <div className="grid-auto">
        {METRICS.map((m) => (
          <Card key={m.name} surface>
            <Tag>Formula</Tag>
            <h2 style={{ fontSize: 16, margin: '8px 0 6px', overflowWrap: 'normal' }}>{m.name}</h2>
            <p className="mono" style={{ fontSize: 12, margin: '0 0 8px' }}>{m.formula}</p>
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>{m.note}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
