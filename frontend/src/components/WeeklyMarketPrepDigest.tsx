"use client";

import { useState } from "react";
import Link from "next/link";
import { formatCurrency, formatPercent } from "@/lib/format";

export interface MacroIndicator {
  name: string;
  value: number;
  change_pct: number;
  is_index: boolean;
  status: "bullish" | "bearish" | "neutral";
}

export interface WatchlistSetup {
  symbol: string;
  company_name: string;
  category: "breakout" | "pullback" | "smart_money";
  cmp: number;
  week_change_pct: number;
  delivery_pct: number;
  trigger_level: number;
  support_level: number;
  thesis: string;
}

export interface EarningsEvent {
  date: string;
  day_label: string;
  symbol: string;
  company_name: string;
  market_cap_cr: number;
  expected_growth_yoy: number;
  focus_metric: string;
}

export interface WeeklyInsiderTrade {
  symbol: string;
  company_name: string;
  insider_name: string;
  category: string;
  type: "BUY" | "SELL";
  value_cr: number;
  date: string;
}

export const SAMPLE_MACRO_INDICATORS: MacroIndicator[] = [
  { name: "Nifty 50", value: 24850.3, change_pct: 1.45, is_index: true, status: "bullish" },
  { name: "Nifty Bank", value: 51240.8, change_pct: 0.85, is_index: true, status: "bullish" },
  { name: "Nifty Midcap 100", value: 58920.4, change_pct: 2.15, is_index: true, status: "bullish" },
  { name: "India VIX", value: 13.25, change_pct: -4.8, is_index: false, status: "bullish" },
];

export const SAMPLE_WATCHLIST_SETUPS: WatchlistSetup[] = [
  {
    symbol: "BEL",
    company_name: "Bharat Electronics Ltd",
    category: "breakout",
    cmp: 312.4,
    week_change_pct: 4.8,
    delivery_pct: 68.5,
    trigger_level: 318.0,
    support_level: 298.0,
    thesis: "Defence export order pipeline expanding; consolidating near all-time high with 68% delivery accumulation.",
  },
  {
    symbol: "TRENT",
    company_name: "Trent Limited",
    category: "breakout",
    cmp: 7180.0,
    week_change_pct: 5.2,
    delivery_pct: 62.1,
    trigger_level: 7250.0,
    support_level: 6850.0,
    thesis: "Zudio store expansion momentum accelerating; high relative strength versus retail sector peers.",
  },
  {
    symbol: "TITAN",
    company_name: "Titan Company Ltd",
    category: "pullback",
    cmp: 3420.0,
    week_change_pct: -1.2,
    delivery_pct: 59.4,
    trigger_level: 3500.0,
    support_level: 3360.0,
    thesis: "Healthy pullback to 50-day EMA support; custom jewellery duty cuts expected to expand operating margins.",
  },
  {
    symbol: "POLYCAB",
    company_name: "Polycab India Ltd",
    category: "pullback",
    cmp: 6540.0,
    week_change_pct: 0.4,
    delivery_pct: 64.0,
    trigger_level: 6700.0,
    support_level: 6350.0,
    thesis: "Cables & wires institutional volume rebound following infrastructure capex revival.",
  },
  {
    symbol: "TATACHEM",
    company_name: "Tata Chemicals Ltd",
    category: "smart_money",
    cmp: 1048.5,
    week_change_pct: 3.1,
    delivery_pct: 72.4,
    trigger_level: 1080.0,
    support_level: 1010.0,
    thesis: "Promoter entity Tata Sons accumulated ₹14.8 Cr via open market; heavy delivery volume spike.",
  },
];

export const SAMPLE_EARNINGS_CALENDAR: EarningsEvent[] = [
  {
    date: "2026-09-07",
    day_label: "Monday",
    symbol: "TCS",
    company_name: "Tata Consultancy Services",
    market_cap_cr: 1540000,
    expected_growth_yoy: 7.2,
    focus_metric: "BFSI deal ramp-ups & GenAI TCV",
  },
  {
    date: "2026-09-08",
    day_label: "Tuesday",
    symbol: "INFY",
    company_name: "Infosys Limited",
    market_cap_cr: 685000,
    expected_growth_yoy: 6.8,
    focus_metric: "Full-year revenue guidance revision",
  },
  {
    date: "2026-09-09",
    day_label: "Wednesday",
    symbol: "HDFCBANK",
    company_name: "HDFC Bank Limited",
    market_cap_cr: 1280000,
    expected_growth_yoy: 14.5,
    focus_metric: "Credit-deposit ratio & NIM stabilization",
  },
  {
    date: "2026-09-10",
    day_label: "Thursday",
    symbol: "LT",
    company_name: "Larsen & Toubro Ltd",
    market_cap_cr: 495000,
    expected_growth_yoy: 12.0,
    focus_metric: "Middle East order book & execution margins",
  },
  {
    date: "2026-09-11",
    day_label: "Friday",
    symbol: "RELIANCE",
    company_name: "Reliance Industries Ltd",
    market_cap_cr: 1980000,
    expected_growth_yoy: 9.5,
    focus_metric: "Jio ARPU expansion & Retail margin trajectory",
  },
];

export const SAMPLE_WEEKLY_INSIDER_TRADES: WeeklyInsiderTrade[] = [
  {
    symbol: "TATACHEM",
    company_name: "Tata Chemicals Ltd",
    insider_name: "Tata Sons Private Limited",
    category: "Promoter",
    type: "BUY",
    value_cr: 14.8,
    date: "2026-09-03",
  },
  {
    symbol: "MAHSCOOTER",
    company_name: "Maharashtra Scooters Ltd",
    insider_name: "Bajaj Holdings & Investment",
    category: "Promoter Group",
    type: "BUY",
    value_cr: 8.2,
    date: "2026-09-02",
  },
  {
    symbol: "GODREJCP",
    company_name: "Godrej Consumer Products",
    insider_name: "Godrej Seeds & Genetics",
    category: "Promoter",
    type: "BUY",
    value_cr: 5.6,
    date: "2026-09-01",
  },
];

export function WeeklyMarketPrepDigest() {
  const [activeWatchlistTab, setActiveWatchlistTab] = useState<"all" | "breakout" | "pullback" | "smart_money">("all");
  const [copiedChannel, setCopiedChannel] = useState<string | null>(null);

  const filteredWatchlist = activeWatchlistTab === "all"
    ? SAMPLE_WATCHLIST_SETUPS
    : SAMPLE_WATCHLIST_SETUPS.filter((s) => s.category === activeWatchlistTab);

  function generateDigestText(format: "telegram" | "whatsapp"): string {
    const header = format === "telegram"
      ? "📊 *SUNDAY MARKET PREP DIGEST* | *Week Ahead*\n━━━━━━━━━━━━━━━━━━━━\n"
      : "🚨 *THESCREENER SUNDAY MARKET PREP*\n*Weekly Indian Equities Dossier*\n\n";

    const macro = `📈 *Market Regime & Macro Pulse*\n• Nifty 50: 24,850 (+1.45% WoW)\n• India VIX: 13.25 (Low Volatility)\n• FII Net: +₹4,820 Cr | DII Net: +₹6,150 Cr\n\n`;

    const setups = `🎯 *Top Setups For The Week:*\n` + SAMPLE_WATCHLIST_SETUPS.map(
      (s) => `• *${s.symbol}* (₹${s.cmp}) | Trigger: ₹${s.trigger_level} | Delivery: ${s.delivery_pct}%\n  ↳ ${s.thesis}`,
    ).join("\n\n");

    const earnings = `\n\n🗓️ *Key Earnings Scheduled:*\n` + SAMPLE_EARNINGS_CALENDAR.map(
      (e) => `• ${e.day_label}: *${e.symbol}* (${e.focus_metric})`,
    ).join("\n");

    const footer = `\n\n🔗 *Full Interactive Dossier:* https://www.thescreener.in/digest/weekly-prep`;

    return header + macro + setups + earnings + footer;
  }

  function handleCopy(format: "telegram" | "whatsapp") {
    const text = generateDigestText(format);
    navigator.clipboard.writeText(text).then(() => {
      setCopiedChannel(format);
      setTimeout(() => setCopiedChannel(null), 2000);
    });
  }

  return (
    <div className="space-y-8">
      {/* Digest Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="rounded-md bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
              Weekly Institutional Intelligence
            </span>
            <span className="text-caption text-text-secondary">
              Published Every Sunday 18:00 IST
            </span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-text-primary">
            Sunday Market Prep Digest
          </h1>
          <p className="text-body text-text-secondary mt-1">
            Macro regime assessment, high-conviction momentum & value setups, scheduled earnings calendar, and smart money filings.
          </p>
        </div>

        {/* 1-Click Copy and Share Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("telegram")}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-caption font-medium text-text-primary hover:bg-elevated transition-colors"
          >
            <span>✈️</span>
            <span>{copiedChannel === "telegram" ? "Copied Telegram Text!" : "Copy Telegram Text"}</span>
          </button>
          <button
            type="button"
            onClick={() => handleCopy("whatsapp")}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-caption font-medium text-text-primary hover:bg-elevated transition-colors"
          >
            <span>💬</span>
            <span>{copiedChannel === "whatsapp" ? "Copied WhatsApp Text!" : "Copy WhatsApp Text"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-caption font-semibold text-accent-contrast hover:opacity-90 transition-opacity"
          >
            <span>🖨️</span>
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* 1. Macro Regime & Institutional Flows */}
      <section aria-labelledby="macro-pulse" className="space-y-4">
        <h2 id="macro-pulse" className="font-display text-card-heading text-text-primary flex items-center gap-2">
          <span>🌐</span>
          <span>Market Regime & Macro Pulse</span>
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {SAMPLE_MACRO_INDICATORS.map((item) => {
            const isPositive = item.change_pct >= 0;
            return (
              <div
                key={item.name}
                className="rounded-xl border border-border bg-surface p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-caption text-text-secondary">
                  <span>{item.name}</span>
                  <span className="rounded bg-gain/10 px-1.5 py-0.5 text-[10px] font-semibold text-gain uppercase">
                    {item.status}
                  </span>
                </div>
                <div className="mt-2">
                  <div className="text-xl font-bold tabular-nums text-text-primary">
                    {item.is_index ? item.value.toLocaleString("en-IN") : item.value.toFixed(2)}
                  </div>
                  <div className={`text-caption font-medium tabular-nums ${isPositive ? "text-gain" : "text-loss"}`}>
                    {isPositive ? "+" : ""}{formatPercent(item.change_pct)} (1W)
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Institutional Flow Summary Banner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-border bg-elevated/20 p-4">
          <div className="flex items-center justify-between border-b md:border-b-0 md:border-r border-border pb-3 md:pb-0 md:pr-4">
            <span className="text-body font-medium text-text-secondary">FII Weekly Net Flow</span>
            <span className="text-body font-bold tabular-nums text-gain">+₹4,820 Cr (Net Buyers)</span>
          </div>
          <div className="flex items-center justify-between md:pl-4">
            <span className="text-body font-medium text-text-secondary">DII Weekly Net Flow</span>
            <span className="text-body font-bold tabular-nums text-gain">+₹6,150 Cr (Net Buyers)</span>
          </div>
        </div>
      </section>

      {/* 2. Top Algorithmic Setups For The Week */}
      <section aria-labelledby="top-setups" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 id="top-setups" className="font-display text-card-heading text-text-primary flex items-center gap-2">
            <span>🎯</span>
            <span>Curated Setups for the Coming Week</span>
          </h2>

          {/* Setup Category Tabs */}
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
            {(
              [
                { id: "all", label: "All Setups" },
                { id: "breakout", label: "Breakouts" },
                { id: "pullback", label: "Pullbacks" },
                { id: "smart_money", label: "Smart Money" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveWatchlistTab(tab.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeWatchlistTab === tab.id
                    ? "bg-accent text-accent-contrast font-semibold shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Setups Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWatchlist.map((setup) => (
            <div
              key={setup.symbol}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 hover:border-accent transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Link
                    href={`/stocks/${setup.symbol.toLowerCase()}`}
                    className="font-bold text-body text-text-primary hover:text-accent transition-colors"
                  >
                    {setup.symbol}
                  </Link>
                  <span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent uppercase">
                    {setup.category.replace("_", " ")}
                  </span>
                </div>
                <p className="text-caption text-text-secondary line-clamp-1 mb-3">
                  {setup.company_name}
                </p>

                <div className="grid grid-cols-2 gap-2 border-y border-border/60 py-2 mb-3 text-caption">
                  <div>
                    <span className="text-text-secondary block">CMP</span>
                    <span className="font-semibold tabular-nums text-text-primary">
                      {formatCurrency(setup.cmp)}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Delivery %</span>
                    <span className="font-semibold tabular-nums text-gain">
                      {setup.delivery_pct}%
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Key Trigger</span>
                    <span className="font-semibold tabular-nums text-accent">
                      ₹{setup.trigger_level}
                    </span>
                  </div>
                  <div>
                    <span className="text-text-secondary block">Support</span>
                    <span className="font-semibold tabular-nums text-text-secondary">
                      ₹{setup.support_level}
                    </span>
                  </div>
                </div>

                <p className="text-caption text-text-secondary">
                  {setup.thesis}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between">
                <Link
                  href={`/stocks/${setup.symbol.toLowerCase()}`}
                  className="text-caption font-semibold text-accent hover:underline"
                >
                  View Full Dossier →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Upcoming Earnings Announcement Calendar */}
      <section aria-labelledby="earnings-calendar" className="space-y-4">
        <h2 id="earnings-calendar" className="font-display text-card-heading text-text-primary flex items-center gap-2">
          <span>🗓️</span>
          <span>Upcoming Earnings Calendar (Next 5 Trading Days)</span>
        </h2>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-table-cell">
            <thead className="border-b border-border bg-elevated/40 text-caption font-medium uppercase text-text-secondary">
              <tr>
                <th className="px-4 py-3">Day / Date</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3 text-right">Market Cap (₹ Cr)</th>
                <th className="px-4 py-3 text-right">Est. YoY Growth</th>
                <th className="px-4 py-3">Key Analyst Focus Metric</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {SAMPLE_EARNINGS_CALENDAR.map((event) => (
                <tr key={event.symbol} className="hover:bg-elevated/20 transition-colors">
                  <td className="px-4 py-3 font-medium text-text-primary">
                    <span className="block font-semibold">{event.day_label}</span>
                    <span className="text-caption text-text-secondary">{event.date}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/stocks/${event.symbol.toLowerCase()}`}
                      className="font-bold text-text-primary hover:text-accent"
                    >
                      {event.symbol}
                    </Link>
                    <span className="block text-caption text-text-secondary">{event.company_name}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-text-primary font-medium">
                    ₹{event.market_cap_cr.toLocaleString("en-IN")} Cr
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-gain">
                    +{event.expected_growth_yoy}%
                  </td>
                  <td className="px-4 py-3 text-caption text-text-secondary">
                    {event.focus_metric}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Weekly Insider & Promoter Stake Changes */}
      <section aria-labelledby="insider-radar" className="space-y-4">
        <h2 id="insider-radar" className="font-display text-card-heading text-text-primary flex items-center gap-2">
          <span>🕵️</span>
          <span>Promoter & Insider Trading Radar (Past Week)</span>
        </h2>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-table-cell">
            <thead className="border-b border-border bg-elevated/40 text-caption font-medium uppercase text-text-secondary">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Acquirer / Insider</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3 text-right">Value (₹ Cr)</th>
                <th className="px-4 py-3 text-right">Filing Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {SAMPLE_WEEKLY_INSIDER_TRADES.map((trade, idx) => (
                <tr key={`${trade.symbol}_${idx}`} className="hover:bg-elevated/20 transition-colors">
                  <td className="px-4 py-3">
                    <Link
                      href={`/stocks/${trade.symbol.toLowerCase()}`}
                      className="font-bold text-text-primary hover:text-accent"
                    >
                      {trade.symbol}
                    </Link>
                    <span className="block text-caption text-text-secondary">{trade.company_name}</span>
                  </td>
                  <td className="px-4 py-3 font-medium text-text-primary">{trade.insider_name}</td>
                  <td className="px-4 py-3 text-caption text-text-secondary">{trade.category}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-gain/10 px-2 py-0.5 text-caption font-semibold text-gain">
                      {trade.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-gain">
                    ₹{trade.value_cr.toFixed(1)} Cr
                  </td>
                  <td className="px-4 py-3 text-right text-caption text-text-secondary tabular-nums">
                    {trade.date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compliance Disclaimer */}
      <footer className="rounded-xl border border-border/80 bg-surface/50 p-4 text-caption text-text-secondary">
        <p>
          <strong>SEBI Research Analyst Compliance Note:</strong> The Sunday Market Prep Digest is generated algorithmically for educational and quantitative market observation purposes only. It does not constitute investment advice or recommendations to buy or sell securities. Consult a SEBI-registered investment advisor before making capital allocation decisions.
        </p>
      </footer>
    </div>
  );
}
