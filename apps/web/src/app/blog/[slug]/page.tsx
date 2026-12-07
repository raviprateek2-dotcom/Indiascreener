'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { RESEARCH_ARTICLES } from '@/content/articles';
import { Card, ErrorState, Tag } from '@/components/Primitives';

export default function BlogArticlePage() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || '');
  const article = RESEARCH_ARTICLES.find((a) => a.slug === slug);

  if (!article) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState message={`Article '${slug}' not found.`} />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48, maxWidth: 860 }}>
      <Link href="/blog" style={{ fontSize: 13, color: 'var(--accent)', textDecoration: 'none' }}>
        ← All Research Articles
      </Link>

      <div style={{ marginTop: 12, marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <Tag>{article.category}</Tag>
          <span className="mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
            {article.readTime} · {article.publishedAt}
          </span>
        </div>
        <h1 className="serif-title" style={{ fontSize: 32, margin: '0 0 10px', lineHeight: 1.25 }}>
          {article.title}
        </h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
          {article.summary}
        </p>
      </div>

      <Card surface className="section-gap">
        <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>Key Takeaways</strong>
        <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontSize: 14, lineHeight: 1.55 }}>
          {article.keyTakeaways.map((kt, i) => (
            <li key={i}>{kt}</li>
          ))}
        </ul>
      </Card>

      <div style={{ display: 'grid', gap: 18, marginTop: 20 }}>
        {article.sections.map((sec) => (
          <Card key={sec.heading}>
            <h2 className="serif-title" style={{ margin: '0 0 10px', fontSize: 20 }}>
              {sec.heading}
            </h2>
            {sec.paragraphs.map((p, i) => (
              <p key={i} style={{ margin: i === 0 ? 0 : '10px 0 0', fontSize: 14, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {p}
              </p>
            ))}
          </Card>
        ))}
      </div>

      <div style={{ marginTop: 20 }}>
        <Card surface>
          <strong style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>Try Live on Indiscreener</strong>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {article.ctaLinks.map((lnk) => (
              <Link key={lnk.href} href={lnk.href} className="btn btn-primary" style={{ textDecoration: 'none' }}>
                {lnk.label}
              </Link>
            ))}
          </div>
          <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 12, marginBottom: 0 }}>
            Educational content only — not investment advice or a SEBI-registered recommendation.
          </p>
        </Card>
      </div>
    </div>
  );
}
