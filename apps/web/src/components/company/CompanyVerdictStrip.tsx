'use client';

import React from 'react';
import Link from 'next/link';
import { useAppSettings } from '@/components/Providers';
import { formatCurrencyCr, formatNumber, formatPercent } from '@/lib/format';

function medianVal(nums: number[]): number | null {
  const v = nums.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 === 0 ? (v[m - 1]! + v[m]!) / 2 : v[m]!;
}

export function CompanyVerdictStrip({
  symbol,
  ttmRatios,
  peers,
  annualStatements,
  quarterlyStatements,
  shareholding,
  scorecard,
  technicals,
  growth,
}: {
  symbol: string;
  ttmRatios: Record<string, any>;
  peers: Array<Record<string, any>>;
  annualStatements: Array<Record<string, any>>;
  quarterlyStatements: Array<Record<string, any>>;
  shareholding: Array<Record<string, any>>;
  scorecard?: Record<string, any>;
  technicals?: Record<string, any>;
  growth?: Record<string, any>;
}) {
  const { grouping } = useAppSettings();

  const sortedAnn = [...(annualStatements || [])].sort((a, b) =>
    String(a.period_end || '').localeCompare(String(b.period_end || '')),
  );
  const latestAnn = sortedAnn[sortedAnn.length - 1];

  const sortedQtr = [...(quarterlyStatements || [])].sort((a, b) =>
    String(a.period_end || '').localeCompare(String(b.period_end || '')),
  );
  const latestQtr = sortedQtr[sortedQtr.length - 1];
  const yoyQtr = sortedQtr.length >= 5 ? sortedQtr[sortedQtr.length - 5] : null;
  const qtrNp = latestQtr?.net_profit != null ? Number(latestQtr.net_profit) : null;
  const yoyNp = yoyQtr?.net_profit != null ? Number(yoyQtr.net_profit) : null;
  const qtrYoyPct =
    qtrNp !== null && yoyNp !== null && yoyNp > 0 ? ((qtrNp - yoyNp) / yoyNp) * 100 : null;

  const sortedShp = [...(shareholding || [])].sort((a, b) =>
    String(a.quarter_end || '').localeCompare(String(b.quarter_end || '')),
  );
  const latestShp = sortedShp[sortedShp.length - 1];
  const prevShp = sortedShp[sortedShp.length - 2];
  const fiiDelta =
    latestShp && prevShp && Number(latestShp.fii_holding) > 0 && Number(prevShp.fii_holding) > 0
      ? Number(latestShp.fii_holding) - Number(prevShp.fii_holding)
      : null;
  const diiDelta =
    latestShp && prevShp && Number(latestShp.dii_holding) > 0 && Number(prevShp.dii_holding) > 0
      ? Number(latestShp.dii_holding) - Number(prevShp.dii_holding)
      : null;

  const peerCompareList = [
    symbol,
    ...(peers || [])
      .map((p) => String(p.symbol || '').toUpperCase())
      .filter((s) => s && s !== symbol)
      .slice(0, 3),
  ].join(',');

  const peNum = Number(ttmRatios.pe_ratio);
  const roeNum = Number(ttmRatios.roe);
  const peerMedianPe = medianVal((peers || []).map((p) => Number(p.pe_ratio)));
  const peDiscountPct =
    Number.isFinite(peNum) && peNum > 0 && peerMedianPe && peerMedianPe > 0
      ? ((peNum - peerMedianPe) / peerMedianPe) * 100
      : null;

  const cagr5yNp = typeof growth?.netProfit?.cagr5Y === 'number' ? growth.netProfit.cagr5Y : null;
  const overallScore = typeof scorecard?.overallScore === 'number' ? scorecard.overallScore : null;
  const overallRating = scorecard?.overallRating || '—';
  const techVerdict = technicals?.overall?.verdict || '—';

  const storyParts: string[] = [];
  if (Number.isFinite(peNum) && peNum > 0 && peDiscountPct !== null && peerMedianPe !== null) {
    const absDiff = Math.abs(peDiscountPct).toFixed(0);
    storyParts.push(
      peDiscountPct <= -5
        ? `Trading at ${peNum.toFixed(1)}x P/E (${absDiff}% below sector median ${peerMedianPe.toFixed(1)}x)`
        : peDiscountPct >= 5
          ? `Trading at ${peNum.toFixed(1)}x P/E (${absDiff}% above sector median ${peerMedianPe.toFixed(1)}x)`
          : `Trading in line with sector median P/E (${peerMedianPe.toFixed(1)}x)`,
    );
  }
  if (Number.isFinite(roeNum) && roeNum > 0) {
    storyParts.push(`${roeNum.toFixed(1)}% ROE`);
  }
  if (cagr5yNp !== null) {
    storyParts.push(`${cagr5yNp >= 0 ? '+' : ''}${cagr5yNp.toFixed(1)}% 5Y profit CAGR`);
  }
  if (techVerdict !== '—' && techVerdict !== 'Insufficient Data') {
    storyParts.push(`${techVerdict.toLowerCase()} technical trend`);
  }
  const bottomLine =
    storyParts.length > 0
      ? `${storyParts.join(' · ')}.`
      : 'End-of-day filings, technicals, and peer ratios summarized below.';

  return (
    <section className="verdict-strip-card" aria-label="At-a-Glance Executive Summary">
      <div className="verdict-strip-header">
        <div>
          <strong style={{ fontSize: 14 }}>30-Second Executive Snapshot</strong>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
            {bottomLine}
          </div>
        </div>
        <Link href={`/compare?symbols=${encodeURIComponent(peerCompareList)}`} className="btn-chip" style={{ textDecoration: 'none' }}>
          Compare with Top Peers →
        </Link>
      </div>

      <div className="verdict-grid">
        <div className="verdict-tile">
          <div className="verdict-label">Valuation Anchor</div>
          <div className="verdict-val mono num">
            P/E {formatNumber(ttmRatios.pe_ratio, grouping, 2)}x · P/B {formatNumber(ttmRatios.price_to_book, grouping, 2)}x
          </div>
          <div className="verdict-sub">
            {peDiscountPct !== null && peerMedianPe !== null ? (
              <span>
                Peer median P/E: <strong className="mono">{peerMedianPe.toFixed(1)}x</strong>
              </span>
            ) : (
              <span>
                Score: <strong>{overallScore !== null ? `${overallScore}/100 (${overallRating})` : '—'}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">Profitability ({latestAnn ? String(latestAnn.period_end).slice(0, 7) : 'Annual'})</div>
          <div className="verdict-val mono num">
            ROE {formatPercent(ttmRatios.roe)}
          </div>
          <div className="verdict-sub">
            Net Profit: <strong className="mono">{latestAnn ? formatCurrencyCr(latestAnn.net_profit, grouping) : '—'}</strong>
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">Latest Quarter ({latestQtr ? String(latestQtr.period_end).slice(0, 7) : 'QTR'})</div>
          <div className="verdict-val mono num">
            {qtrNp !== null ? formatCurrencyCr(qtrNp, grouping) : '—'}
          </div>
          <div className="verdict-sub">
            {qtrYoyPct !== null ? (
              <span style={{ color: qtrYoyPct >= 0 ? 'var(--positive)' : 'var(--negative)', fontWeight: 700 }} className="mono">
                {qtrYoyPct >= 0 ? `+${qtrYoyPct.toFixed(1)}%` : `${qtrYoyPct.toFixed(1)}%`} YoY Net Profit
              </span>
            ) : (
              'Quarterly XBRL / Exchange Filing'
            )}
          </div>
        </div>

        <div className="verdict-tile">
          <div className="verdict-label">Institutional Flow &amp; Trend</div>
          <div className="verdict-val mono num" style={{ fontSize: 14 }}>
            {fiiDelta !== null && diiDelta !== null ? (
              <>
                FII {fiiDelta >= 0 ? `+${fiiDelta.toFixed(2)}` : fiiDelta.toFixed(2)}pp · DII {diiDelta >= 0 ? `+${diiDelta.toFixed(2)}` : diiDelta.toFixed(2)}pp
              </>
            ) : (
              `Technicals: ${techVerdict}`
            )}
          </div>
          <div className="verdict-sub">
            Score: <strong>{overallScore !== null ? `${overallScore}/100 (${overallRating})` : '—'}</strong> · {techVerdict}
          </div>
        </div>
      </div>
    </section>
  );
}
