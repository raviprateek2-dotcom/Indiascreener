import type { Metadata } from 'next';
import { ResearchWorkspace } from '@/components/ResearchWorkspace';

export const metadata: Metadata = {
  title: 'Stock Research',
  description: 'Ask about NSE and BSE equities, compare companies, and inspect the sources behind your answers.',
};

export default async function ResearchPage({ searchParams }: {
  searchParams: Promise<{ symbol?: string | string[]; basis?: string | string[] }>;
}) {
  const { symbol, basis } = await searchParams;
  const company = typeof symbol === 'string' && /^[A-Z\d&.-]{1,32}$/i.test(symbol) ? symbol.toUpperCase() : undefined;
  return <ResearchWorkspace company={company} basis={basis === 'standalone' ? 'standalone' : 'consolidated'} />;
}
