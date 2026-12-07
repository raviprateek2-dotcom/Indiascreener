'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { RESEARCH_ARTICLES } from '@/content/articles';
import { Card, Tag } from '@/components/Primitives';

const CATS = ['All', 'Sector Playbooks', 'Forensics', 'Valuation', 'Platform Guides'] as const;

export default function BlogIndexPage() {
  const [cat, setCat] = useState<string>('All');

  const items = useMemo(
    () => (cat === 'All' ? RESEARCH_ARTICLES : RESEARCH_ARTICLES.filter((a) => a.category === cat)),
    [cat],
  );

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 8px' }}>
        Research Articles &amp; Playbooks
      </h1>
      <p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>
        Educational guides on Indian equity valuation, forensic accounting, and sector analysis. Non-advisory research notes only.
      </p>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20 }}>
        {CATS.map((c) => (
          <button
            key={c}
            type="button"
            className={`btn-chip ${cat === c ? 'active' : ''}`}
            onClick={() => setCat(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid-2">
        {items.map((art) => (
          <Card key={art.slug} surface>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Tag>{art.category}</Tag>
              <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                {art.readTime} · {art.publishedAt}
              </span>
            </div>
            <h2 className="serif-title" style={{ margin: '0 0 8px', fontSize: 20, lineHeight: 1.3 }}>
              <Link href={`/blog/${art.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                {art.title}
              </Link>
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.55 }}>
              {art.summary}
            </p>
            <Link href={`/blog/${art.slug}`} style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', textDecoration: 'none' }}>
              Read Article →
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
