import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-base mt-20">
      <div className="mx-auto max-w-6xl px-6 py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="flex flex-col gap-4 md:col-span-1">
            <Link
              href="/"
              className="font-display text-card-heading text-text-primary"
            >
              IndiScreener
            </Link>
            <p className="text-body text-text-secondary">
              Zero clutter. Zero noise. Just signal. Navigate the markets at the speed of thought.
            </p>
          </div>
          
          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary">Product</h3>
            <Link href="/markets" className="text-body text-text-secondary hover:text-text-primary transition-colors">Markets</Link>
            <Link href="/screener" className="text-body text-text-secondary hover:text-text-primary transition-colors">Screener</Link>
            <Link href="/compare" className="text-body text-text-secondary hover:text-text-primary transition-colors">Compare</Link>
            <Link href="/funds" className="text-body text-text-secondary hover:text-text-primary transition-colors">Funds</Link>
            <Link href="/calculator" className="text-body text-text-secondary hover:text-text-primary transition-colors">Calculator</Link>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary">Popular Screens</h3>
            <Link href="/screener?share=top-dividend" className="text-body text-text-secondary hover:text-text-primary transition-colors">Top Dividend Stocks</Link>
            <Link href="/screener?share=debt-free-midcaps" className="text-body text-text-secondary hover:text-text-primary transition-colors">Debt-Free Midcaps</Link>
            <Link href="/screener?share=high-growth" className="text-body text-text-secondary hover:text-text-primary transition-colors">High Growth & ROE</Link>
            <Link href="/screener?share=value-buys" className="text-body text-text-secondary hover:text-text-primary transition-colors">Undervalued Gems</Link>
            <Link href="/discover" className="text-body text-text-secondary hover:text-text-primary transition-colors">All Community Screens</Link>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary">Legal</h3>
            <span className="text-body text-text-secondary">Terms of Service</span>
            <span className="text-body text-text-secondary">Privacy Policy</span>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border/50 pt-8 sm:flex-row sm:items-center">
          <p className="text-label text-text-secondary text-left">
            &copy; {currentYear} IndiScreener. All rights reserved. Data is provided for informational purposes only and does not constitute investment advice.
          </p>
          <p className="text-label text-text-secondary shrink-0">
            Powered by NSE / BSE Data
          </p>
        </div>
      </div>
    </footer>
  );
}
