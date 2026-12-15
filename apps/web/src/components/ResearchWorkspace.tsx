'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AskAiPanel } from './AskAiPanel';
import { readResearchDraft, RESEARCH_PATH, writeResearchDraft } from '@/lib/research-entry';
import styles from './AskAiPanel.module.css';

export function ResearchWorkspace({ company, basis }: {
  company?: string;
  basis: 'consolidated' | 'standalone';
}) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const backHref = company ? '/company/' + encodeURIComponent(company) : '/';
  const researchUrl = company ? RESEARCH_PATH + '?' + new URLSearchParams({ symbol: company, basis }) : RESEARCH_PATH;

  useEffect(() => setDraft(readResearchDraft()), [company, basis]);

  return (
    <div className={styles.workspace}>
      <div className={styles.workspaceHeading}>
        <Link href={backHref} className={styles.workspaceBack}>← {company ?? 'Stock search'}</Link>
        <h1>Stock research</h1>
        {company && <p>{company} · {basis === 'standalone' ? 'Standalone' : 'Consolidated'}</p>}
      </div>
      <AskAiPanel
        key={researchUrl}
        workspace
        company={company}
        basis={basis}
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
