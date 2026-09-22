"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MarketSaying } from "./MarketSaying";
import { TheScreenerLogo } from "./TheScreenerLogo";
import { ThemeToggle } from "./ThemeToggle";

export function Footer() {
  const currentYear = new Date().getFullYear();
  const [marketStatus, setMarketStatus] = useState<{ isOpen: boolean; timeStr: string }>({
    isOpen: false,
    timeStr: "",
  });

  useEffect(() => {
    const updateTime = () => {
      // IST is UTC + 5:30
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const istDate = new Date(utc + 3600000 * 5.5);

      const day = istDate.getDay(); // 0 = Sun, 6 = Sat
      const hours = istDate.getHours();
      const mins = istDate.getMinutes();
      const totalMins = hours * 60 + mins;

      // Market hours: 09:15 to 15:30 (555 to 930 mins) Mon-Fri
      const isWeekday = day >= 1 && day <= 5;
      const isDuringTradingHours = totalMins >= 555 && totalMins <= 930;
      const isOpen = isWeekday && isDuringTradingHours;

      const timeString = istDate.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });

      setMarketStatus({ isOpen, timeStr: `${timeString} IST` });
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const QUICK_TICKERS = [
    { symbol: "RELIANCE", name: "Reliance Industries" },
    { symbol: "TCS", name: "Tata Consultancy" },
    { symbol: "HDFCBANK", name: "HDFC Bank" },
    { symbol: "INFY", name: "Infosys" },
    { symbol: "ITC", name: "ITC Ltd" },
    { symbol: "ICICIBANK", name: "ICICI Bank" },
    { symbol: "LT", name: "Larsen & Toubro" },
    { symbol: "BHARTIARTL", name: "Bharti Airtel" },
    { symbol: "SBIN", name: "State Bank of India" },
  ];

  return (
    <footer className="border-t border-border bg-base/80 mt-16 backdrop-blur-xs">
      {/* Top Banner: Market Status Bar & Fast Tickers */}
      <div className="border-b border-border/60 bg-surface/40 py-2.5 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-2 w-2 rounded-full ${
                marketStatus.isOpen ? "bg-gain-strong animate-pulse" : "bg-text-secondary/50"
              }`}
            />
            <span className="font-semibold text-text-primary">
              NSE / BSE Markets: {marketStatus.isOpen ? "OPEN" : "CLOSED"}
            </span>
            <span className="text-text-secondary font-mono">({marketStatus.timeStr || "IST"})</span>
          </div>

          {/* Quick Ticker Marquee Links */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-text-secondary text-[11px] uppercase font-bold shrink-0">
              Popular Stocks:
            </span>
            {QUICK_TICKERS.map((t) => (
              <Link
                key={t.symbol}
                href={`/stocks/${t.symbol.toLowerCase()}`}
                className="px-2 py-0.5 rounded bg-surface hover:bg-elevated text-text-primary text-[11px] font-mono border border-border/60 transition-colors shrink-0"
              >
                {t.symbol}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Main 5-Column Navigation Grid */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-6">
          {/* Brand & Manifesto */}
          <div className="flex flex-col gap-4 sm:col-span-2">
            <TheScreenerLogo size="lg" />
            <p className="text-body text-text-secondary leading-relaxed text-xs sm:text-sm max-w-sm">
              The next-generation financial terminal for Indian equity markets. 10-year financials, 5-stage DuPont ROE decomposition, forensic accounting, and intrinsic DCF models, engineered with zero broker noise.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gain/10 text-gain-strong text-xs font-semibold border border-gain/20">
                <span className="h-1.5 w-1.5 rounded-full bg-gain-strong animate-pulse" />
                Live EOD Synced
              </span>
              <span className="text-xs text-text-secondary font-mono">1,000+ NSE/BSE Equities</span>
            </div>
          </div>

          {/* Column 1: Products */}
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold tracking-wider text-xs">
              Terminal
            </h3>
            <Link href="/" className="text-text-secondary hover:text-text-primary transition-colors">
              Markets Overview
            </Link>
            <Link href="/screener" className="text-text-secondary hover:text-text-primary transition-colors">
              Stock Screener
            </Link>
            <Link href="/compare" className="text-text-secondary hover:text-text-primary transition-colors">
              Compare Studio
            </Link>
            <Link href="/funds" className="text-text-secondary hover:text-text-primary transition-colors">
              Mutual Funds
            </Link>
            <Link href="/commodities" className="text-text-secondary hover:text-text-primary transition-colors">
              Commodities
            </Link>
            <Link href="/calculator" className="text-text-secondary hover:text-text-primary transition-colors">
              SIP Calculator
            </Link>
            <Link href="/pricing" className="text-text-secondary hover:text-text-primary transition-colors">
              Pro Terminal Pricing
            </Link>
          </div>

          {/* Column 2: Quantitative Tools */}
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold tracking-wider text-xs">
              Analytics
            </h3>
            <Link href="/backtest" className="text-text-secondary hover:text-text-primary transition-colors">
              Strategy Backtesting
            </Link>
            <Link href="/learn/dupont-analysis-5-stage" className="text-text-secondary hover:text-text-primary transition-colors">
              5-Stage DuPont ROE
            </Link>
            <Link href="/stocks/reliance#valuation" className="text-text-secondary hover:text-text-primary transition-colors">
              Intrinsic DCF Simulator
            </Link>
            <Link href="/stocks/tcs#valuation" className="text-text-secondary hover:text-text-primary transition-colors">
              Valuation Bands (±2σ)
            </Link>
            <Link href="/stocks/infy#forensics" className="text-text-secondary hover:text-text-primary transition-colors">
              Piotroski &amp; Altman Z
            </Link>
            <Link href="/market" className="text-text-secondary hover:text-text-primary transition-colors">
              Sector Rotation &amp; Alpha
            </Link>
            <Link href="/market" className="text-text-secondary hover:text-text-primary transition-colors">
              FII / DII Flows &amp; Breadth
            </Link>
          </div>

          {/* Column 3: Curated Screens */}
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold tracking-wider text-xs">
              Curated Screens
            </h3>
            <Link href="/screener?preset=dividend-champions" className="text-text-secondary hover:text-text-primary transition-colors">
              High Dividend Yield
            </Link>
            <Link href="/screener?preset=low-debt" className="text-text-secondary hover:text-text-primary transition-colors">
              Zero-Debt Midcaps
            </Link>
            <Link href="/screener?preset=quality-compounders" className="text-text-secondary hover:text-text-primary transition-colors">
              High ROCE Compounders
            </Link>
            <Link href="/screener?preset=deep-value-graham" className="text-text-secondary hover:text-text-primary transition-colors">
              Graham Deep Value
            </Link>
            <Link href="/discover" className="text-text-secondary hover:text-text-primary transition-colors">
              Community Screens
            </Link>
          </div>

          {/* Column 4: Academy & Legal */}
          <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
            <h3 className="text-label uppercase text-text-primary font-bold tracking-wider text-xs">
              Academy &amp; Legal
            </h3>
            <Link href="/learn" className="text-text-secondary hover:text-text-primary transition-colors">
              TheScreener Academy
            </Link>
            <Link href="/about" className="text-text-secondary hover:text-text-primary transition-colors">
              Philosophy &amp; Team
            </Link>
            <Link href="/terms" className="text-text-secondary hover:text-text-primary transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy" className="text-text-secondary hover:text-text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link href="/refund" className="text-text-secondary hover:text-text-primary transition-colors">
              Refund &amp; Cancellation
            </Link>
            <Link href="/contact" className="text-text-secondary hover:text-text-primary transition-colors">
              Contact
            </Link>
            <Link href="/about#methodology-heading" className="text-text-secondary hover:text-text-primary transition-colors">
              Methodology &amp; Disclaimer
            </Link>
          </div>
        </div>

        {/* A quiet market aphorism — a little wisdom on every page. */}
        <div className="mt-12 flex justify-center border-t border-border/60 pt-8">
          <MarketSaying variant="centered" />
        </div>

        {/* Bottom Bar: Copyright & Heritage */}
        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-8 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-bold text-text-primary tracking-tight">
              Built with precision by Indian investors, for Indian investors ❤️ Made in India, for India 🇮🇳
            </p>
            <p className="text-text-secondary/80 text-[11px] leading-relaxed max-w-2xl">
              &copy; {currentYear} TheScreener. Not affiliated with any brokerage or SEBI-registered advisory entity. Data and quantitative simulations are provided strictly for educational and informational purposes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0 text-xs font-mono text-text-secondary">
            <ThemeToggle />
            <div className="flex items-center gap-2">
              <span>Powered by NSE/BSE Open Data</span>
              <span>•</span>
              <span className="text-accent font-bold">Terminal 2.0</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
