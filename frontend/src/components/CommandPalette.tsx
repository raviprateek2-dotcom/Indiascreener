"use client";

/**
 * Command palette (⌘K) — BUILD_PLAN_V2 Prompt 19.
 *
 * Built on `cmdk` (the fixed library choice per the prompt), styled
 * entirely from design tokens rather than the library's own theming.
 * Global: mounted once in the root layout, listens for Cmd/Ctrl+K from
 * anywhere, and is the intended primary path to a stock, a screen, a
 * page, or a handful of actions — the existing header nav links stay
 * (removing the only other way to navigate would be a real regression
 * for anyone without a keyboard, e.g. a touch-only visitor who hasn't
 * found the trigger button yet), but the palette is what searching for
 * "TCS" or "screener" from anywhere on the site now resolves through.
 *
 * Stocks and screens are fetched lazily, on first open, not on every
 * page load — this mounts globally, so an eager fetch would mean three
 * extra requests on every single page view whether or not anyone ever
 * opens the palette.
 *
 * Recent searches persist to localStorage (last 5, most-recent-first,
 * deduped by href) and show by default when the query is empty, same
 * "recent searches by default" requirement the prompt names. Storage
 * failures (private browsing, quota) degrade to "no recents" rather
 * than breaking the palette.
 */

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createStockSlug } from "@/lib/slugify";

import { CompanyLogo } from "./CompanyLogo";
import { useSession } from "./SessionProvider";
import { useTheme } from "./ThemeProvider";
import { fetchCompanyList, fetchDiscoverFeed, fetchScreenerPresets } from "@/lib/session";
import type { CompanyRosterItem, DiscoverScreen, ScreenerPreset } from "@/lib/types";

const RECENTS_KEY = "indiscreener:recent-searches-v2";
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
  { label: "Funds", href: "/funds" },
  { label: "Commodities", href: "/commodities" },
  { label: "Learn", href: "/learn" },
  { label: "Calculator", href: "/calculator" },
  { label: "Discover Screens", href: "/discover" },
  { label: "About the Project", href: "/about" },
  { label: "Watchlist", href: "/watchlist", privateLink: true },
  { label: "Alerts", href: "/alerts", privateLink: true },
  { label: "Portfolio", href: "/portfolio", privateLink: true },
  { label: "My Screens", href: "/my-screens", privateLink: true },
  { label: "Account Settings", href: "/account", privateLink: true },
];

export function CommandPalette() {
  const router = useRouter();
  const { status } = useSession();
  const { setPreference } = useTheme();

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
      }
    }
    function onCustomOpen() {
      setOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("open-command-palette", onCustomOpen);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("open-command-palette", onCustomOpen);
    };
  }, []);

  function go(href: string, entry?: RecentEntry) {
    if (entry) pushRecent(entry);
    setOpen(false);
    setQuery("");
    router.push(href);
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
        <div className="flex w-full max-w-xl flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-lg">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Search stocks, screens, pages…"
            aria-label="Search stocks, screens, pages, and actions"
            className="border-b border-border bg-transparent px-4 py-3 text-body text-text-primary outline-none placeholder:text-text-secondary"
          />
          <Command.List className="max-h-96 overflow-y-auto p-2">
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
                  <span>{p.label}</span>
                  <span className="text-label text-text-secondary">Page</span>
                </Command.Item>
              ))}
            </Command.Group>

            {companies && companies.length > 0 ? (
              <Command.Group
                heading="Stocks"
                className="px-2 py-1.5 text-label uppercase text-text-secondary [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1"
              >
                {companies.map((c) => (
                  <Command.Item
                    key={c.symbol}
                    value={`stock ${c.symbol} ${c.name} ${c.industry || ""}`}
                    onSelect={() =>
                      go(`/stocks/${createStockSlug(c.symbol, c.name)}`, {
                        label: c.name,
                        sublabel: `${c.symbol} • ${c.industry || "Stock"}`,
                        href: `/stocks/${createStockSlug(c.symbol, c.name)}`,
                      })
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
                    <span className="ml-auto shrink-0 rounded border border-border px-1.5 py-0.5 text-xs font-semibold tabular-nums text-text-secondary">
                      {c.symbol}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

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
                    <span className="truncate">{p.name}</span>
                    <span className="shrink-0 text-label text-text-secondary">Preset</span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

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
                    <span className="truncate">{s.name}</span>
                    <span className="shrink-0 text-label text-text-secondary">Community</span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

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
            </Command.Group>
          </Command.List>
        </div>
      </Command.Dialog>
    </>
  );
}
