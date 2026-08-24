import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-base mt-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="flex flex-col gap-4 md:col-span-1">
            <Link
              href="/"
              className="font-display text-card-heading text-text-primary tracking-tight"
            >
              IndiScreener
            </Link>
            <p className="text-body text-text-secondary leading-relaxed">
              Zero clutter. Zero noise. Just signal. Navigate the Indian stock markets at the speed of thought.
            </p>
          </div>
          
          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary font-semibold">Product</h3>
            <Link href="/" className="text-body text-text-secondary hover:text-text-primary transition-colors">Markets</Link>
            <Link href="/screener" className="text-body text-text-secondary hover:text-text-primary transition-colors">Screener</Link>
            <Link href="/compare" className="text-body text-text-secondary hover:text-text-primary transition-colors">Compare</Link>
            <Link href="/funds" className="text-body text-text-secondary hover:text-text-primary transition-colors">Funds</Link>
            <Link href="/commodities" className="text-body text-text-secondary hover:text-text-primary transition-colors">Commodities</Link>
            <Link href="/calculator" className="text-body text-text-secondary hover:text-text-primary transition-colors">Calculator</Link>
            <Link href="/pricing" className="text-body text-text-secondary hover:text-text-primary transition-colors">Pricing</Link>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary font-semibold">Explore</h3>
            <Link href="/about" className="text-body text-text-secondary hover:text-text-primary transition-colors">About the Project</Link>
            <Link href="/learn" className="text-body text-text-secondary hover:text-text-primary transition-colors">Learning Hub</Link>
            <Link href="/screener?share=top-dividend" className="text-body text-text-secondary hover:text-text-primary transition-colors">Top Dividend Stocks</Link>
            <Link href="/screener?share=debt-free-midcaps" className="text-body text-text-secondary hover:text-text-primary transition-colors">Debt-Free Midcaps</Link>
            <Link href="/discover" className="text-body text-text-secondary hover:text-text-primary transition-colors">All Community Screens</Link>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-label uppercase text-text-primary font-semibold">Legal &amp; Ethos</h3>
            <Link href="/about" className="text-body text-text-secondary hover:text-text-primary transition-colors">Philosophy &amp; Team</Link>
            <Link href="/terms" className="text-body text-text-secondary hover:text-text-primary transition-colors">Terms of Service</Link>
            <Link href="/privacy" className="text-body text-text-secondary hover:text-text-primary transition-colors">Privacy Policy</Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-border/50 pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <p className="text-label text-text-secondary text-left text-xs font-medium">
              Built by an Indian investor, for Indian investors. Not affiliated with any brokerage or SEBI-registered entity.
            </p>
            <p className="text-label text-text-secondary/70 text-left text-[11px]">
              &copy; {currentYear} IndiScreener. All rights reserved. Data is provided for informational purposes only and does not constitute investment advice.
            </p>
          </div>
          <p className="text-label text-text-secondary shrink-0 text-xs">
            Powered by NSE / BSE Historical Fundamentals
          </p>
        </div>
      </div>
    </footer>
  );
}
