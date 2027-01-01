"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import {
  getRecentCompanies,
  recordRecentCompany,
  type RecentCompanyEntry,
} from "@/components/Primitives";

export type ToolPickerTarget = {
  title: string;
  desc: string;
  hash: string;
};

const POPULAR_STOCKS: Array<{ symbol: string; name: string }> = [
  { symbol: "SBIN", name: "State Bank of India" },
  { symbol: "TCS", name: "Tata Consultancy Services Ltd" },
  { symbol: "HDFCBANK", name: "HDFC Bank Ltd" },
  { symbol: "RELIANCE", name: "Reliance Industries Ltd" },
  { symbol: "INFY", name: "Infosys Ltd" },
  { symbol: "ABB", name: "ABB India Ltd" },
];

export function ToolPickerModal({
  target,
  onClose,
}: {
  target: ToolPickerTarget | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    Array<{
      symbol: string;
      name: string;
      current_price?: number | string | null;
    }>
  >([]);
  const [recent, setRecent] = useState<RecentCompanyEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) return;
    setQuery("");
    setResults([]);
    setRecent(getRecentCompanies());
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [target, onClose]);

  useEffect(() => {
    if (!target) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const items = await api.searchCompanies(trimmed);
        setResults(items);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query, target]);

  if (!target) return null;

  const openStock = (
    symbol: string,
    name: string,
    price?: number | string | null,
  ) => {
    const clean = symbol.trim().toUpperCase();
    recordRecentCompany({ symbol: clean, name, current_price: price ?? null });
    onClose();
    router.push(`/company/${encodeURIComponent(clean)}#${target.hash}`);
  };

  const quickList =
    recent.length > 0
      ? [
          ...recent,
          ...POPULAR_STOCKS.filter(
            (p) => !recent.some((r) => r.symbol === p.symbol),
          ),
        ].slice(0, 6)
      : POPULAR_STOCKS;

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Select company for ${target.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cmd-modal card" style={{ maxWidth: 560, padding: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            marginBottom: 8,
          }}
        >
          <div>
            <div
              className="mono"
              style={{
                fontSize: 11,
                color: "var(--accent)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: 4,
              }}
            >
              Select Company · #{target.hash}
            </div>
            <h3 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
              {target.title}
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            aria-label="Close company picker"
          >
            Esc
          </button>
        </div>
        <p
          style={{
            margin: "0 0 14px",
            fontSize: 13,
            color: "var(--text-secondary)",
            lineHeight: 1.5,
          }}
        >
          {target.desc} Search any NSE/BSE company below to jump straight to its{" "}
          <strong>#{target.hash}</strong> section.
        </p>

        <input
          ref={inputRef}
          type="search"
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results.length > 0) {
              e.preventDefault();
              openStock(
                results[0].symbol,
                results[0].name,
                results[0].current_price,
              );
            }
          }}
          placeholder="Search ticker or company name (e.g. RELIANCE, HDFCBANK, SBIN)..."
          aria-label="Search ticker or company name"
          style={{ width: "100%", marginBottom: 12 }}
        />

        {query.trim() ? (
          <div
            style={{
              display: "grid",
              gap: 6,
              maxHeight: 280,
              overflowY: "auto",
            }}
          >
            {loading ? (
              <div
                style={{
                  fontSize: 13,
                  color: "var(--muted)",
                  padding: "10px 4px",
                }}
              >
                Searching 4,900+ equities…
              </div>
            ) : results.length === 0 ? (
              <div
                style={{
                  fontSize: 13,
                  color: "var(--muted)",
                  padding: "10px 4px",
                }}
              >
                No matching companies for &ldquo;{query.trim()}&rdquo;.
              </div>
            ) : (
              results.slice(0, 8).map((r) => (
                <button
                  key={r.symbol}
                  type="button"
                  className="btn"
                  onClick={() => openStock(r.symbol, r.name, r.current_price)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 12px",
                  }}
                >
                  <span>
                    <strong className="mono" style={{ marginRight: 10 }}>
                      {r.symbol}
                    </strong>
                    <span
                      style={{ color: "var(--text-secondary)", fontSize: 13 }}
                    >
                      {r.name}
                    </span>
                  </span>
                  <span className="link-accent mono" style={{ fontSize: 12 }}>
                    Open #{target.hash} →
                  </span>
                </button>
              ))
            )}
          </div>
        ) : (
          <div>
            <div
              className="mono"
              style={{
                fontSize: 11,
                color: "var(--muted)",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              {recent.length > 0
                ? "Recent & Popular Companies"
                : "Popular Companies"}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 8,
              }}
            >
              {quickList.map((c) => (
                <button
                  key={c.symbol}
                  type="button"
                  className="btn"
                  onClick={() => openStock(c.symbol, c.name)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    textAlign: "left",
                    padding: "9px 12px",
                  }}
                >
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <strong className="mono" style={{ marginRight: 8 }}>
                      {c.symbol}
                    </strong>
                    <span style={{ fontSize: 12, color: "var(--muted)" }}>
                      {c.name}
                    </span>
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: "var(--accent)",
                      marginLeft: 8,
                    }}
                  >
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
