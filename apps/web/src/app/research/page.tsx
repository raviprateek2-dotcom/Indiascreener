import type { Metadata } from 'next';
import { ResearchWorkspace } from '@/components/ResearchWorkspace';

export const metadata: Metadata = {
  title: 'Stock Research',
  description: 'Ask about NSE and BSE equities, compare companies, and inspect the sources behind your answers.',
};

export default async function ResearchPage({ searchParams }: {
  searchParams: Promise<{
    symbol?: string | string[];
    basis?: string | string[];
    filingId?: string | string[];
    filingTitle?: string | string[];
    filingDate?: string | string[];
    filingCategory?: string | string[];
    titleOnly?: string | string[];
  }>;
}) {
  const { symbol, basis, filingId, filingTitle, filingDate, filingCategory, titleOnly } = await searchParams;
  const company = typeof symbol === 'string' && /^[A-Z\d&.-]{1,32}$/i.test(symbol) ? symbol.toUpperCase() : undefined;
  const parsedFilingId = typeof filingId === 'string' && /^\d+$/.test(filingId) ? Number(filingId) : undefined;
  const filing = parsedFilingId
    ? {
        id: parsedFilingId,
        title: typeof filingTitle === 'string' ? filingTitle : `Filing #${parsedFilingId}`,
        date: typeof filingDate === 'string' ? filingDate : undefined,
        category: typeof filingCategory === 'string' ? filingCategory : undefined,
        isTitleOnly: titleOnly === '1',
      }
    : undefined;
  return <ResearchWorkspace company={company} basis={basis === 'standalone' ? 'standalone' : 'consolidated'} filing={filing} />;
}
