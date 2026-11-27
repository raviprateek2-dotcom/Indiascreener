'use client';

import React, { useEffect, useState } from 'react';
import { useAppSettings } from '@/components/Providers';
import { formatNumber } from '@/lib/format';

export const COMPANY_SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'peers', label: 'Peers' },
  { id: 'score', label: 'Score' },
  { id: 'technicals', label: 'Technicals' },
  { id: 'growth', label: 'Growth' },
  { id: 'insights', label: 'Filings Digest' },
  { id: 'financials', label: 'Financials' },
  { id: 'shareholding', label: 'Shareholding' },
  { id: 'documents', label: 'Documents' },
] as const;

export function CompanySubNav({
  symbol,
  price,
  dayPct,
}: {
  symbol: string;
  price: number | null;
  dayPct: number | null;
}) {
  const { grouping } = useAppSettings();
  const [activeId, setActiveId] = useState<string>('overview');
  const [showPinnedPrice, setShowPinnedPrice] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowPinnedPrice(window.scrollY > 220);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const elements = COMPANY_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-120px 0px -65% 0px', threshold: 0.05 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="company-subnav" aria-label="Company sections">
      <div className="company-subnav-links">
        {COMPANY_SECTIONS.map((sec) => {
          const isActive = activeId === sec.id;
          return (
            <a
              key={sec.id}
              href={`#${sec.id}`}
              className={`company-subnav-link ${isActive ? 'active' : ''}`}
              onClick={() => setActiveId(sec.id)}
            >
              {sec.label}
            </a>
          );
        })}
      </div>

      {showPinnedPrice && (
        <div className="company-subnav-pinned mono num">
          <strong>{symbol}</strong>
          <span>{price !== null && price > 0 ? `₹${formatNumber(price, grouping, 2)}` : '—'}</span>
          {dayPct !== null && (
            <span style={{ color: dayPct >= 0 ? 'var(--positive)' : 'var(--negative)', fontWeight: 700 }}>
              {dayPct >= 0 ? `+${dayPct.toFixed(2)}%` : `${dayPct.toFixed(2)}%`}
            </span>
          )}
        </div>
      )}
    </nav>
  );
}
