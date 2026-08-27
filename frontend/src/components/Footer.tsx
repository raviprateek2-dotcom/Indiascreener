import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-base mt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="flex flex-col gap-3 md:col-span-1">
            <Link
              href="/"
              className="font-display text-card-heading text-text-primary tracking-tight font-bold"
            >
              IndiScreener
            </Link>
            <p className="text-body text-text-secondary leading-relaxed text-xs sm:text-sm">
              Zero clutter. Zero noise. Just signal. Navigate the Indian stock markets at the speed of thought.
            </p>
          </div>
          
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold">Product</h3>
            <Link href="/" className="text-text-secondary hover:text-text-primary transition-colors">Markets</Link>
            <Link href="/screener" className="text-text-secondary hover:text-text-primary transition-colors">Screener</Link>
            <Link href="/compare" className="text-text-secondary hover:text-text-primary transition-colors">Compare</Link>
            <Link href="/funds" className="text-text-secondary hover:text-text-primary transition-colors">Funds</Link>
            <Link href="/commodities" className="text-text-secondary hover:text-text-primary transition-colors">Commodities</Link>
            <Link href="/calculator" className="text-text-secondary hover:text-text-primary transition-colors">Calculator</Link>
            <Link href="/pricing" className="text-text-secondary hover:text-text-primary transition-colors">Pricing</Link>
          </div>

          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold">Explore</h3>
            <Link href="/about" className="text-text-secondary hover:text-text-primary transition-colors">About the Project</Link>
            <Link href="/learn" className="text-text-secondary hover:text-text-primary transition-colors">Learning Hub</Link>
            <Link href="/screener?share=top-dividend" className="text-text-secondary hover:text-text-primary transition-colors">Top Dividend Stocks</Link>
            <Link href="/screener?share=debt-free-midcaps" className="text-text-secondary hover:text-text-primary transition-colors">Debt-Free Midcaps</Link>
            <Link href="/discover" className="text-text-secondary hover:text-text-primary transition-colors">All Community Screens</Link>
          </div>

          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold">Legal &amp; Ethos</h3>
            <Link href="/about" className="text-text-secondary hover:text-text-primary transition-colors">Philosophy &amp; Team</Link>
            <Link href="/terms" className="text-text-secondary hover:text-text-primary transition-colors">Terms of Service</Link>
            <Link href="/privacy" className="text-text-secondary hover:text-text-primary transition-colors">Privacy Policy</Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm sm:text-base font-bold text-text-primary tracking-tight">
              Built by an Indian investor, for Indian investors ❤️ Made in India, for India 🇮🇳
            </p>
            <p className="text-text-secondary/80 text-[11px] leading-relaxed">
              &copy; {currentYear} IndiScreener. Not affiliated with any brokerage or SEBI-registered entity. Data is provided for informational and educational purposes only and does not constitute financial advice.
            </p>
          </div>
          <p className="text-text-secondary shrink-0 text-xs font-mono">
            Powered by NSE / BSE Fundamentals
          </p>
        </div>
      </div>
    </footer>
  );
}

