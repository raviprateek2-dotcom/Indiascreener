'use client';

import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, Skeleton } from '@/components/Primitives';
import { useAppSettings } from '@/components/Providers';
import { api } from '@/lib/api';
import { formatCurrencyCr, formatNumber, type NumberGrouping } from '@/lib/format';
import type { CaseStudyMetric } from '@/lib/schemas';
import styles from './CompanyCaseStudy.module.css';

const basisLabels = { CONSOLIDATED: 'Consolidated', STANDALONE: 'Standalone' };
const periodLabels = { FY: 'Full year', TTM: 'Trailing 12 months', QTR: 'Quarterly', MULTI_YEAR: 'Multi-year' };
const blockOrder = ['coreThesis', 'valueChain', 'unitEconomics', 'cashEngine', 'competitiveMoat', 'thesisBreakers'] as const;

function metricValue(metric: CaseStudyMetric, grouping: NumberGrouping) {
  if (metric.value === null) return '—';
  if (typeof metric.value === 'string' && !Number.isFinite(Number(metric.value))) return metric.value;
  if (metric.unit === 'INR_CR') return formatCurrencyCr(metric.value, grouping);
  const value = formatNumber(metric.value, grouping);
  if (value === '—') return value;
  return metric.unit === '%' || metric.unit === 'x' ? value + metric.unit : `${value} ${metric.unit}`;
}

function Metrics({ metrics, grouping }: { metrics: CaseStudyMetric[]; grouping: NumberGrouping }) {
  return (
    <dl className={styles.metrics}>
      {metrics.map(metric => (
        <div key={metric.label} className={styles.metric}>
          <dt>{metric.label}</dt>
          <dd className="mono">{metricValue(metric, grouping)}</dd>
          <dd className={styles.provenance}>
            {metric.source} · {periodLabels[metric.fiscalBasis]}
            {metric.asOfDate ? ` · ${metric.asOfDate}` : ''}
          </dd>
          {metric.tooltip && <dd className={styles.provenance}>{metric.tooltip}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function CompanyCaseStudy({ symbol }: { symbol: string }) {
  const { grouping } = useAppSettings();
  const section = useRef<HTMLElement>(null);
  const study = useQuery({
    queryKey: ['company-case-study', symbol],
    queryFn: ({ signal }) => api.getCaseStudy(symbol, signal),
  });
  useEffect(() => {
    if (window.location.hash === '#case-study') section.current?.scrollIntoView({ behavior: 'instant' });
  }, [symbol]);

  const record = study.data?.published ? study.data.caseStudy : null;
  return (
    <section id="case-study" ref={section} className={styles.section} aria-labelledby="case-study-title">
      <header className={styles.header}>
        <h2 id="case-study-title" className="serif-title">Case Study</h2>
        {record && (
          <p className={styles.meta}>
            {basisLabels[record.accountingBasis]} · Through <time dateTime={record.asOfDate}>{record.asOfDate}</time> · {record.source}
          </p>
        )}
      </header>
      {record ? (
        <>
          {record.content.analysisVersion === 2 && <p>{record.content.blocks.coreThesis.summary}</p>}
          <Metrics metrics={record.content.executiveSnapshot} grouping={grouping} />
          <div className={styles.blocks}>
            {blockOrder.map(id => {
              const block = record.content.blocks[id];
              return (
                <details className={styles.block} key={id}>
                  <summary>{block.title}</summary>
                  <div className={styles.blockContent}>
                    {(id !== 'coreThesis' || record.content.analysisVersion !== 2) && <p>{block.summary}</p>}
                    <ul>{block.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}</ul>
                    <Metrics metrics={block.metrics} grouping={grouping} />
                    {block.sources && block.sources.length > 0 && (
                      <ul aria-label="Sources">
                        {block.sources.map(source => (
                          <li key={source.url}><a href={source.url}>{source.title}</a></li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
          <p className={styles.disclaimer}>{record.content.disclaimer}</p>
        </>
      ) : study.isPending ? (
        <div aria-label="Loading company case study" role="status"><Skeleton height={76} /></div>
      ) : study.isError ? (
        <ErrorState title="Case study unavailable" message="The case study could not be loaded." onRetry={() => void study.refetch()} />
      ) : (
        <p className={styles.disclaimer}>A case study for {symbol} hasn’t been published yet.</p>
      )}
    </section>
  );
}
