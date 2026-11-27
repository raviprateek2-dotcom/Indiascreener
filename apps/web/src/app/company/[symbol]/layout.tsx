import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const upper = decodeURIComponent(symbol || 'TCS').toUpperCase();
  return {
    title: `${upper} Financials, Forensic Scores & Reverse DCF | Indiscreener`,
    description: `10-year NSE & BSE filings, Beneish M-Score, Altman Z, Piotroski F-Score, Reverse DCF, and peer comparison for ${upper}.`,
    alternates: { canonical: `/company/${encodeURIComponent(upper)}` },
    openGraph: {
      title: `${upper} Equity Research | Indiscreener`,
      description: `End-of-day filings, forensic scores, and valuation sensitivity for ${upper}.`,
      type: 'article',
    },
  };
}

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
