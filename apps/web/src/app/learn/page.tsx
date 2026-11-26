import React from 'react';
import Link from 'next/link';
import { Card, Tag } from '@/components/Primitives';

export default function LearnPage() {
  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>Reading the Filings</h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 24px' }}>Plain-English explainers on Ind-AS XBRL, forensic scores, and Reverse DCF.</p>
      <div className="grid-3">
        <Card surface>
          <Tag>Explainer | XBRL</Tag>
          <h2 style={{ fontSize: 18, margin: '10px 0 6px' }}>1. Reading Ind-AS XBRL Contexts</h2>
          <p style={{ color: 'var(--text-secondary)' }}>How quarterly (OneD) and annual (FourD / OneI) XML tags map cleanly to P&amp;L, Balance Sheet, and Cash Flow rows.</p>
          <Link href="/methodology">Read methodology →</Link>
        </Card>
        <Card surface>
          <Tag>Explainer | Forensics</Tag>
          <h2 style={{ fontSize: 18, margin: '10px 0 6px' }}>2. Beneish M-Score &amp; Accruals</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Why DSRI, GMI, and TATA highlight receivable build-ups and earnings quality divergence.</p>
          <Link href="/company/TCS#forensics">Inspect TCS forensics →</Link>
        </Card>
        <Card surface>
          <Tag>Explainer | Valuation</Tag>
          <h2 style={{ fontSize: 18, margin: '10px 0 6px' }}>3. Reverse DCF Sensitivity Grids</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Solving for market-implied 10-year FCF growth across WACC and terminal multiple bands.</p>
          <Link href="/company/ABB#forensics">Inspect ABB Reverse DCF →</Link>
        </Card>
      </div>
    </div>
  );
}
