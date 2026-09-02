"use client";

/**
 * Interactive Company Selector for Compare Page — V2 Platform Upgrade.
 *
 * Allows users to search, add, and remove 2 to 4 companies side-by-side
 * without manually typing URL query parameters.
 */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CompanyLogo } from "./CompanyLogo";
import { fetchCompanyList } from "@/lib/session";
import type { CompanyRosterItem } from "@/lib/types";

const PRESET_COMPARISONS = [
  { label: "IT Leaders", symbols: ["TCS", "INFY", "WIPRO"] },
  { label: "Top Private Banks", symbols: ["HDFCBANK", "ICICIBANK", "KOTAKBANK"] },
  { label: "Auto Majors", symbols: ["TATAMOTORS", "MARUTI", "M&M"] },
  { label: "FMCG Titans", symbols: ["HINDUNILVR", "ITC", "NESTLEIND"] },
];

export function CompareCompanyPicker({
  currentSymbols,
  minSymbols = 2,
  maxSymbols = 4,
}: {
  currentSymbols: string[];
  minSymbols?: number;
  maxSymbols?: number;
}) {
  const router = useRouter();
  const [companies, setCompanies] = useState<CompanyRosterItem[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchCompanyList()
      .then((res) => {
        if (!cancelled && res?.companies) {
          setCompanies(res.companies);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const updateSymbols = (newSymbols: string[]) => {
    if (newSymbols.length > 0) {
      router.push(`/compare?symbols=${encodeURIComponent(newSymbols.join(","))}`);
    } else {
      router.push("/compare");
    }
  };

  const addSymbol = (symbol: string) => {
    const sym = symbol.toUpperCase();
    if (!currentSymbols.includes(sym) && currentSymbols.length < maxSymbols) {
      updateSymbols([...currentSymbols, sym]);
      setSearch("");
      setOpen(false);
    }
  };

  const removeSymbol = (symbol: string) => {
    updateSymbols(currentSymbols.filter((s) => s !== symbol));
  };

  const filteredCompanies =
    search.trim().length === 0
      ? []
      : companies
          .filter(
            (c) =>
              !currentSymbols.includes(c.symbol) &&
              (c.symbol.toLowerCase().includes(search.toLowerCase()) ||
                c.name.toLowerCase().includes(search.toLowerCase()) ||
                (c.industry && c.industry.toLowerCase().includes(search.toLowerCase()))),
          )
          .slice(0, 8);

  return (
    <section aria-labelledby="picker-heading" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="picker-heading" className="font-display text-card-heading text-text-primary">
            Selected Companies ({currentSymbols.length}/{maxSymbols})
          </h2>
          <p className="text-label text-text-secondary">
            Select between {minSymbols} and {maxSymbols} companies to compare fundamentals side by side.
          </p>
        </div>

        {/* Selected Symbol Badges */}
        <div className="flex flex-wrap items-center gap-2">
          {currentSymbols.map((symbol) => (
            <span
              key={symbol}
              className="inline-flex items-center gap-2 rounded-lg bg-elevated border border-border px-2.5 py-1 text-body font-medium text-text-primary shadow-xs"
            >
              <CompanyLogo symbol={symbol} size={20} />
              <span>{symbol}</span>
              <button
                type="button"
                onClick={() => removeSymbol(symbol)}
                aria-label={`Remove ${symbol} from comparison`}
                className="text-text-secondary hover:text-loss transition-colors rounded p-0.5 ml-0.5"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Autocomplete Input */}
      {currentSymbols.length < maxSymbols ? (
        <div ref={dropdownRef} className="relative w-full max-w-md">
          <label htmlFor="company-search-input" className="sr-only">
            Search company to add
          </label>
          <input
            id="company-search-input"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Type symbol or company name (e.g. INFY, TCS)..."
            className="w-full rounded-md border border-border bg-base px-3.5 py-2 text-body text-text-primary placeholder:text-text-secondary focus:border-accent focus:outline-none"
          />

          {open && filteredCompanies.length > 0 ? (
            <ul
              role="listbox"
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-md border border-border bg-surface shadow-xl py-1"
            >
              {filteredCompanies.map((c) => (
                <li
                  key={c.symbol}
                  role="option"
                  aria-selected={false}
                  onClick={() => addSymbol(c.symbol)}
                  className="flex items-center justify-between px-3.5 py-2 text-body hover:bg-elevated cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CompanyLogo symbol={c.symbol} name={c.name} size={22} />
                    <div className="flex flex-col">
                      <span className="font-medium text-text-primary">{c.symbol}</span>
                      <span className="text-label text-text-secondary truncate max-w-[200px] sm:max-w-xs">{c.name}</span>
                    </div>
                  </div>
                  {c.industry ? (
                    <span className="text-label text-text-secondary hidden sm:inline">
                      {c.industry}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="text-label text-text-secondary italic">
          Maximum of {maxSymbols} companies selected. Remove one to add another.
        </p>
      )}

      {/* Quick Comparison Presets */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
        <span className="text-label uppercase text-text-secondary">Popular pairs:</span>
        {PRESET_COMPARISONS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => updateSymbols(preset.symbols)}
            className="rounded border border-border px-2.5 py-1 text-label text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </section>
  );
}
