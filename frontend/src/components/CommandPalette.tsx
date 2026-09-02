"use client";

/**
 * Command palette (⌘K) — Multi-Asset Unified Search & Global Action Studio.
 *
 * Built on `cmdk`, styled entirely from design tokens.
 * Global: mounted once in the root layout, listens for Cmd/Ctrl+K from
 * anywhere. Indexes:
 * 1. Stocks (998 listed companies with direct valuation/forensic/financial shortcuts)
 * 2. Commodities (MCX Gold, Silver, Crude Oil, Natural Gas, Base Metals)
 * 3. Mutual Funds (Large Cap, Mid Cap, Small Cap, Flexi Cap, ELSS, Hybrid, Debt)
 * 4. Super Investors (Radhakishan Damani, Rakesh Jhunjhunwala, Ashish Kacholia, Vijay Kedia, Mukul Agrawal, Dolly Khanna)
 * 5. Preset & Community Screens
 * 6. Quick Theme & System Actions
 */

import { Command } from "cmdk";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createStockSlug } from "@/lib/slugify";

import { CompanyLogo } from "./CompanyLogo";
import { useSession } from "./SessionProvider";
import { useTheme } from "./ThemeProvider";
import { useWorkspaceTabs } from "./workspace/WorkspaceTabsContext";
import { useKeyboardShortcuts } from "./ui/KeyboardShortcutProvider";
import { fetchCompanyList, fetchDiscoverFeed, fetchScreenerPresets } from "@/lib/session";
import type { CompanyRosterItem, DiscoverScreen, ScreenerPreset } from "@/lib/types";

const RECENTS_KEY = "thescreener:recent-searches-v2";
const MAX_RECENTS = 5;

type RecentEntry = { label: string; sublabel?: string; href: string };

function readRecents(): RecentEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENTS_KEY);
    return raw ? (JSON.parse(raw) as RecentEntry[]) : [];
  } catch {
    return [];
  }
}

function pushRecent(entry: RecentEntry) {
  try {
    const existing = readRecents().filter((r) => r.href !== entry.href);
    const next = [entry, ...existing].slice(0, MAX_RECENTS);
    window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch {
    // Private browsing / quota exceeded -- recents just don't persist.
  }
}

const PAGES: { label: string; href: string; privateLink?: boolean }[] = [
  { label: "Home", href: "/" },
  { label: "Markets & Sector Rotation", href: "/market" },
  { label: "Screener", href: "/screener" },
  { label: "Compare", href: "/compare" },
  { label: "Mutual Funds", href: "/funds" },
  { label: "Commodities & MCX Futures", href: "/commodities" },
  { label: "Learn", href: "/learn" },
  { label: "SIP & Financial Calculators", href: "/calculator" },
  { label: "Discover Screens", href: "/discover" },
  { label: "About the Project", href: "/about" },
  { label: "Watchlist", href: "/watchlist", privateLink: true },
  { label: "Alerts", href: "/alerts", privateLink: true },
  { label: "Portfolio", href: "/portfolio", privateLink: true },
  { label: "My Screens", href: "/my-screens", privateLink: true },
  { label: "Account Settings", href: "/account", privateLink: true },
];

const COMMODITIES = [
  { name: "Gold", symbol: "GOLD", unit: "10 g", href: "/commodities", category: "Precious Metals" },
  { name: "Silver", symbol: "SILVER", unit: "1 kg", href: "/commodities", category: "Precious Metals" },
  { name: "Crude Oil", symbol: "CRUDEOIL", unit: "1 bbl", href: "/commodities", category: "Energy" },
  { name: "Natural Gas", symbol: "NATURALGAS", unit: "1 mmBtu", href: "/commodities", category: "Energy" },
  { name: "Copper", symbol: "COPPER", unit: "1 kg", href: "/commodities", category: "Base Metals" },
  { name: "Aluminium", symbol: "ALUMINIUM", unit: "1 kg", href: "/commodities", category: "Base Metals" },
  { name: "Zinc", symbol: "ZINC", unit: "1 kg", href: "/commodities", category: "Base Metals" },
  { name: "Lead", symbol: "LEAD", unit: "1 kg", href: "/commodities", category: "Base Metals" },
];

const MUTUAL_FUND_CATEGORIES = [
  { name: "Large Cap Funds", category: "Equity", href: "/funds?category=Equity%3A%20Large%20Cap" },
  { name: "Mid Cap Funds", category: "Equity", href: "/funds?category=Equity%3A%20Mid%20Cap" },
  { name: "Small Cap Funds", category: "Equity", href: "/funds?category=Equity%3A%20Small%20Cap" },
  { name: "Flexi Cap Funds", category: "Equity", href: "/funds?category=Equity%3A%20Flexi%20Cap" },
  { name: "ELSS Tax Saver Funds", category: "Equity", href: "/funds?category=Equity%3A%20ELSS" },
  { name: "Index & ETF Funds", category: "Passive", href: "/funds?category=Other%3A%20Index%20Funds" },
  { name: "Aggressive Hybrid Funds", category: "Hybrid", href: "/funds?category=Hybrid%3A%20Aggressive%20Hybrid" },
  { name: "Liquid & Overnight Debt Funds", category: "Debt", href: "/funds?category=Debt%3A%20Liquid" },
];

const SUPER_INVESTORS = [
  { name: "Radhakishan Damani", slug: "radhakishan-damani", desc: "Founder of DMart, Value Focus" },
  { name: "Rakesh Jhunjhunwala (Rare Ent.)", slug: "rakesh-jhunjhunwala", desc: "Legendary Indian Bull & Growth Portfolio" },
  { name: "Ashish Kacholia", slug: "ashish-kacholia", desc: "Small & Midcap Multibagger Hunter" },
  { name: "Vijay Kedia", slug: "vijay-kedia", desc: "SMILE Framework & Turnaround Specialist" },
  { name: "Mukul Agrawal", slug: "mukul-agrawal", desc: "Aggressive High-Growth Portfolio" },
  { name: "Dolly Khanna", slug: "dolly-khanna", desc: "Traditional Value & Niche Manufacturing" },
  { name: "Nemish Shah", slug: "nemish-shah", desc: "ENAM Co-founder, Deep Value & Moat" },
];

export function CommandPalette() {
  const { status } = useSession();
  const { setPreference } = useTheme();
  const { openTab } = useWorkspaceTabs();
  const { openHelp } = useKeyboardShortcuts();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<RecentEntry[]>([]);

  const [companies, setCompanies] = useState<CompanyRosterItem[] | null>(null);
  const [presets, setPresets] = useState<ScreenerPreset[] | null>(null);
  const [publicScreens, setPublicScreens] = useState<DiscoverScreen[] | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);

  const openPalette = useCallback(() => {
    setRecents(readRecents());
    setOpen(true);
    if (!loadedOnce) {
      setLoadedOnce(true);
      fetchCompanyList()
        .then((r) => setCompanies(r.companies))
        .catch(() => setCompanies([]));
      fetchScreenerPresets()
        .then(setPresets)
        .catch(() => setPresets([]));
      fetchDiscoverFeed()
        .then(setPublicScreens)
        .catch(() => setPublicScreens([]));
    }
  }, [loadedOnce]);

  useEffect(() => {
    if (open) {
      openPalette(); // eslint-disable-line react-hooks/set-state-in-effect -- sync external `open` prop into internal state
    }
  }, [open, openPalette]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (
        event.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement)?.tagName) &&
        !(event.target as HTMLElement)?.isContentEditable
      ) {
        event.preventDefault();
        openPalette();
      }
    }
    function onCustomOpen(e?: Event) {
      const customEvent = e as CustomEvent<{ query?: string }>;
      if (customEvent?.detail?.query) {
        setQuery(customEvent.detail.query);
      }
      openPalette();
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("open-command-palette", onCustomOpen);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("open-command-palette", onCustomOpen);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- global keyboard shortcuts listener mounted once

  function go(
    href: string,
    entry?: RecentEntry,
    tabInfo?: {
      title?: string;
      symbol?: string;
      iconType?: "stock" | "route" | "compare" | "screen" | "fund" | "commodity";
    }
  ) {
    if (entry) pushRecent(entry);
    setOpen(false);
    setQuery("");
    openTab({
      href,
      title: tabInfo?.title || entry?.label || "Page",
      subtitle: entry?.sublabel,
      symbol: tabInfo?.symbol,
      iconType: tabInfo?.iconType || (href.startsWith("/stocks/") ? "stock" : "route"),
    });
  }

  const visiblePages = useMemo(
    () => PAGES.filter((p) => !p.privateLink || status === "signed-in"),
    [status],
  );

  const showRecents = query.trim() === "" && recents.length > 0;

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-label text-text-secondary transition-colors hover:text-text-primary"
        aria-label="Open command palette (Ctrl+K or Cmd+K)"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-4"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
            clipRule="evenodd"
          />
        </svg>
        <kbd className="hidden rounded border border-border bg-elevated px-1.5 py-0.5 text-label text-text-secondary sm:inline-block">
          ⌘K
        </kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Command palette"
        shouldFilter
        className="fixed inset-0 z-50 flex items-start justify-center bg-base/70 pt-[10vh]"
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="flex w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-2xl">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search stocks, screens, pages, commodities, mutual funds, super investors…"
            aria-label="Search stocks, screens, pages, commodities, mutual funds, super investors, and actions"
            className="border-b border-border bg-transparent px-4 py-3.5 text-body text-text-primary outline-none placeholder:text-text-secondary font-medium"
          />
          <Command.List className="max-h-[28rem] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-center text-body text-text-secondary">
              Nothing found.
            </Command.Empty>

            {showRecents ? (
              <Command.Group
                heading={
                  <div className="flex items-center justify-between pr-1">
                    <span>Recent Searches</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        try {
                          window.localStorage.removeItem(RECENTS_KEY);
                        } catch {}
                        setRecents([]);
                      }}
                      className="text-[10px] font-semibold text-text-secondary hover:text-loss transition-colors lowercase"
                    >
                      clear
                    </button>
                  </div>
                }
                className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
              >
                {recents.map((r) => (
                  <Command.Item
                    key={`recent-${r.href}`}
                    value={`recent ${r.label} ${r.href}`}
                    onSelect={() => go(r.href, r)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                  >
                    <span>{r.label}</span>
                    {r.sublabel ? (
                      <span className="text-label text-text-secondary">{r.sublabel}</span>
                    ) : null}
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {/* Stocks */}
            {companies && companies.length > 0 ? (
              <Command.Group
                heading="Stocks"
                className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
              >
                {companies.map((c) => (
                  <Command.Item
                    key={c.symbol}
                    value={`stock ${c.symbol} ${c.name} ${c.industry || ""} equity shares`}
                    onSelect={() =>
                      go(
                        `/stocks/${createStockSlug(c.symbol, c.name)}`,
                        {
                          label: c.name,
                          sublabel: `${c.symbol} • ${c.industry || "Stock"}`,
                          href: `/stocks/${createStockSlug(c.symbol, c.name)}`,
                        },
                        {
                          title: c.symbol,
                          symbol: c.symbol,
                          iconType: "stock",
                        }
                      )
                    }
                    className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                  >
                    <CompanyLogo symbol={c.symbol} name={c.name} size={24} />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{c.name}</span>
                      {c.industry ? (
                        <span className="truncate text-[11px] text-text-secondary">{c.industry}</span>
                      ) : null}
                    </div>
                    <span className="ml-auto shrink-0 rounded border border-border px-1.5 py-0.5 text-xs font-semibold font-mono text-text-secondary">
                      {c.symbol}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {/* Commodities */}
            <Command.Group
              heading="Commodities & MCX Futures"
              className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              {COMMODITIES.map((com) => (
                <Command.Item
                  key={com.symbol}
                  value={`commodity ${com.name} ${com.symbol} ${com.category} mcx futures`}
                  onSelect={() =>
                    go(com.href, {
                      label: `${com.name} (${com.symbol})`,
                      sublabel: `Commodity • ${com.category}`,
                      href: com.href,
                    })
                  }
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/10 text-[11px] font-bold text-accent">
                      {com.symbol.slice(0, 2)}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-medium">{com.name}</span>
                      <span className="text-[11px] text-text-secondary">{com.category} • {com.unit}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-label text-text-secondary font-mono">
                    MCX
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            {/* Mutual Funds */}
            <Command.Group
              heading="Mutual Funds & ETF Categories"
              className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              {MUTUAL_FUND_CATEGORIES.map((mf) => (
                <Command.Item
                  key={mf.name}
                  value={`fund mutual fund etf ${mf.name} ${mf.category}`}
                  onSelect={() =>
                    go(mf.href, {
                      label: mf.name,
                      sublabel: `Mutual Fund • ${mf.category}`,
                      href: mf.href,
                    })
                  }
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                >
                  <span className="font-medium">{mf.name}</span>
                  <span className="shrink-0 text-label text-text-secondary">{mf.category}</span>
                </Command.Item>
              ))}
            </Command.Group>

            {/* Super Investors */}
            <Command.Group
              heading="Super Investors & Trackers"
              className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              {SUPER_INVESTORS.map((inv) => (
                <Command.Item
                  key={inv.slug}
                  value={`super investor ace superstar ${inv.name} ${inv.desc}`}
                  onSelect={() =>
                    go(`/market/super-investors/${inv.slug}`, {
                      label: inv.name,
                      sublabel: "Ace Investor",
                      href: `/market/super-investors/${inv.slug}`,
                    })
                  }
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                >
                  <div className="flex flex-col">
                    <span className="font-medium">{inv.name}</span>
                    <span className="text-[11px] text-text-secondary">{inv.desc}</span>
                  </div>
                  <span className="shrink-0 text-label text-text-secondary">Tracker</span>
                </Command.Item>
              ))}
            </Command.Group>

            {/* Preset screens */}
            {presets && presets.length > 0 ? (
              <Command.Group
                heading="Preset screens"
                className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
              >
                {presets.map((p) => (
                  <Command.Item
                    key={p.slug}
                    value={`screen preset ${p.name}`}
                    onSelect={() =>
                      go(`/screener?share=${p.slug}`, {
                        label: p.name,
                        sublabel: "Preset screen",
                        href: `/screener?share=${p.slug}`,
                      })
                    }
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                  >
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="shrink-0 text-label text-text-secondary">Preset</span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {/* Community screens */}
            {publicScreens && publicScreens.length > 0 ? (
              <Command.Group
                heading="Community screens"
                className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
              >
                {publicScreens.map((s) => (
                  <Command.Item
                    key={s.share_slug}
                    value={`screen community ${s.name}`}
                    onSelect={() =>
                      go(`/screener?share=${s.share_slug}`, {
                        label: s.name,
                        sublabel: "Community screen",
                        href: `/screener?share=${s.share_slug}`,
                      })
                    }
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                  >
                    <span className="truncate font-medium">{s.name}</span>
                    <span className="shrink-0 text-label text-text-secondary">Community</span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            {/* Pages */}
            <Command.Group
              heading="Pages"
              className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              {visiblePages.map((p) => (
                <Command.Item
                  key={p.href}
                  value={`page ${p.label}`}
                  onSelect={() => go(p.href, { label: p.label, href: p.href, sublabel: "Page" })}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
                >
                  <span className="font-medium">{p.label}</span>
                  <span className="text-label text-text-secondary">Page</span>
                </Command.Item>
              ))}
            </Command.Group>

            {/* Actions */}
            <Command.Group
              heading="Actions"
              className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
            >
              <Command.Item
                value="action theme light"
                onSelect={() => {
                  setPreference("light");
                  setOpen(false);
                }}
                className="cursor-pointer rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
              >
                Switch to light theme
              </Command.Item>
              <Command.Item
                value="action theme dark"
                onSelect={() => {
                  setPreference("dark");
                  setOpen(false);
                }}
                className="cursor-pointer rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
              >
                Switch to dark theme
              </Command.Item>
              <Command.Item
                value="action theme system"
                onSelect={() => {
                  setPreference("system");
                  setOpen(false);
                }}
                className="cursor-pointer rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
              >
                Match system theme
              </Command.Item>
              <Command.Item
                value="action keyboard shortcuts help cheat sheet"
                onSelect={() => {
                  setOpen(false);
                  openHelp();
                }}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-body text-text-primary aria-selected:bg-elevated"
              >
                <span className="font-medium">Keyboard shortcuts cheat sheet</span>
                <kbd className="inline-flex items-center rounded border border-border/80 bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-secondary">
                  ?
                </kbd>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </div>
      </Command.Dialog>
    </>
  );
}
