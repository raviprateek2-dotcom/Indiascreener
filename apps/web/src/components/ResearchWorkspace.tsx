'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AskAiPanel } from './AskAiPanel';
import { readResearchDraft, RESEARCH_PATH, writeResearchDraft } from '@/lib/research-entry';
import styles from './AskAiPanel.module.css';

export interface SelectedFilingContext {
  id: number;
  title: string;
  date?: string;
  category?: string;
  isTitleOnly?: boolean;
}

export function ResearchWorkspace({ company, basis, filing }: {
  company?: string;
  basis: 'consolidated' | 'standalone';
  filing?: SelectedFilingContext;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const backHref = company ? '/company/' + encodeURIComponent(company) + (filing ? '#documents' : '') : '/';
  const params = new URLSearchParams();
  if (company) {
    params.set('symbol', company);
    params.set('basis', basis);
  }
  if (filing) {
    params.set('filingId', String(filing.id));
    params.set('filingTitle', filing.title);
    if (filing.date) params.set('filingDate', filing.date);
    if (filing.category) params.set('filingCategory', filing.category);
    params.set('titleOnly', filing.isTitleOnly ? '1' : '0');
  }
  const researchUrl = params.toString() ? `${RESEARCH_PATH}?${params.toString()}` : RESEARCH_PATH;

  useEffect(() => setDraft(readResearchDraft()), [company, basis, filing?.id]);

  return (
    <div className={styles.workspace}>
      <div className={styles.workspaceHeading}>
        <Link href={backHref} className={styles.workspaceBack}>← {company ?? 'Stock search'}</Link>
        <h1>Stock research</h1>
        {company && (
          <p>
            {company} · {basis === 'standalone' ? 'Standalone' : 'Consolidated'}
            {filing && <> · {filing.title}{filing.date ? ` (${filing.date})` : ''} · {filing.isTitleOnly ? 'Title-only' : 'Indexed excerpt'}</>}
          </p>
        )}
      </div>
      <AskAiPanel
        key={researchUrl}
        workspace
        company={company}
        basis={basis}
        filing={filing}
        loginRedirect={researchUrl}
        draft={draft}
        onDraftChange={(value) => {
          setDraft(value);
          writeResearchDraft(value);
        }}
        onCloseToSearch={() => router.push(backHref)}
      />
    </div>
  );
}
