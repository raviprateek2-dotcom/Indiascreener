"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAppSettings } from "@/components/Providers";
import {
  Card,
  EmptyState,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import { buildCsv, formatCurrencyCr, formatNumber } from "@/lib/format";
import {
  hasObservedPrice,
  quoteObservationLabel,
  type QuoteObservation,
} from "@/lib/quotePresentation";
import {
  readBrowserToken,
  readGuestWatchlist,
  writeGuestWatchlist,
} from "@/lib/browserSession";

function getWatchlistHealth(it: Record<string, any>): {
  label: string;
  tone: "good" | "warn" | "bad";
} {
  const roe = it.roe != null ? Number(it.roe) : null;
  const roce = it.roce != null ? Number(it.roce) : null;
  const pe = it.pe_ratio != null ? Number(it.pe_ratio) : null;
  if (roe !== null && roe < 5) return { label: "Weak ROE", tone: "bad" };
  if (pe !== null && pe > 60) return { label: "Rich P/E", tone: "warn" };
  if ((roe !== null && roe >= 15) || (roce !== null && roce >= 15))
    return { label: "Healthy", tone: "good" };
  return { label: "Review", tone: "warn" };
}

type ParsedPosition = {
  symbol: string;
  qty?: number;
  avgPrice?: number;
  currentValue?: number;
};

const SAMPLE_PORTFOLIO: ParsedPosition[] = [
  { symbol: "TCS", qty: 24, avgPrice: 3650 },
  { symbol: "HDFCBANK", qty: 65, avgPrice: 1580 },
  { symbol: "INFY", qty: 50, avgPrice: 1490 },
  { symbol: "ITC", qty: 180, avgPrice: 435 },
  { symbol: "RELIANCE", qty: 30, avgPrice: 2710 },
];

export default function WatchlistPage() {
  const { grouping } = useAppSettings();
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [localSymbols, setLocalSymbols] = useState<string[]>([]);
  const [positionsBySymbol, setPositionsBySymbol] = useState<
    Record<string, ParsedPosition>
  >({});
  const [newSymbol, setNewSymbol] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [brokerMsg, setBrokerMsg] = useState("");
  const [syncingBroker, setSyncingBroker] = useState(false);
  const [selectedBroker, setSelectedBroker] = useState("Zerodha Kite");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [portfolioQuestion, setPortfolioQuestion] = useState(
    "Summarize my portfolio weights and concentration",
  );
  const [portfolioBusy, setPortfolioBusy] = useState(false);
  const [portfolioError, setPortfolioError] = useState("");
  const [portfolioResult, setPortfolioResult] = useState<{
    question: string;
    holdingCount: number;
    valuedHoldingCount: number;
    totalMarketValueInr: number;
    top1ConcentrationPct: number | null;
    top3ConcentrationPct: number | null;
    sectorWeights: Array<{
      sector: string;
      weightPct: number;
      marketValueInr: number;
    }>;
    holdings: Array<{
      symbol: string;
      name: string;
      sector: string;
      qty: number;
      avgPrice: number | null;
      currentPrice: number | null;
      priceAsOf: string | null;
      marketValueInr: number | null;
      weightPct: number | null;
      unrealizedPnlPct: number | null;
    }>;
    answer: string;
    privateFieldsRedacted: true;
  } | null>(null);
  const [alertStatusMsg, setAlertStatusMsg] = useState("");
  const [alertBusy, setAlertBusy] = useState(false);

  const BROKERS = [
    {
      name: "Zerodha Kite",
      hint: "Console → Portfolio → Holdings → Download CSV (Symbol, Qty, Avg. cost)",
    },
    { name: "Groww", hint: "Reports → Holdings Statement → Export CSV" },
    { name: "Upstox", hint: "Portfolio → Holdings → Export CSV" },
    { name: "Angel One", hint: "Portfolio → Equity Holdings → Download CSV" },
    { name: "ICICI Direct", hint: "Portfolio → Equity → Export to CSV" },
    { name: "Dhan", hint: "Portfolio → Holdings → Export CSV" },
    { name: "5paisa", hint: "Portfolio → Holdings → Download CSV" },
    {
      name: "CDSL / NSDL CAS",
      hint: "Upload CSV with Symbol / Instrument and optional Qty / Avg Price columns",
    },
  ];

  const parseBrokerCsv = (csvText: string): ParsedPosition[] => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];
    const headerCols = lines[0]!
      .split(",")
      .map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());
    const symIdx = headerCols.findIndex((h) =>
      [
        "symbol",
        "tradingsymbol",
        "trading symbol",
        "instrument",
        "scrip",
        "ticker",
        "nse symbol",
        "company symbol",
      ].includes(h),
    );
    const qtyIdx = headerCols.findIndex((h) =>
      ["qty", "qty.", "quantity", "net qty", "balance", "units"].includes(h),
    );
    const avgIdx = headerCols.findIndex((h) =>
      [
        "avg. cost",
        "avg cost",
        "avg price",
        "average price",
        "buy price",
        "cost price",
      ].includes(h),
    );
    const valIdx = headerCols.findIndex((h) =>
      [
        "cur. val",
        "current value",
        "present value",
        "market value",
        "value",
      ].includes(h),
    );

    const map = new Map<string, ParsedPosition>();
    const startRow = symIdx >= 0 ? 1 : 0;
    const col = symIdx >= 0 ? symIdx : 0;
    const toNum = (v?: string) => {
      if (!v) return undefined;
      const n = Number(v.replace(/[₹,\s]/g, ""));
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    for (let i = startRow; i < lines.length; i++) {
      const cells = lines[i]!.split(",").map((c) =>
        c.replace(/^"|"$/g, "").trim(),
      );
      const raw = (cells[col] || "")
        .toUpperCase()
        .replace(/-EQ$|-BE$/i, "")
        .replace(/[^A-Z0-9._&-]/g, "");
      if (
        raw &&
        raw.length >= 2 &&
        raw.length <= 20 &&
        !/^(TOTAL|SYMBOL|INSTRUMENT)$/.test(raw)
      ) {
        const qty = qtyIdx >= 0 ? toNum(cells[qtyIdx]) : undefined;
        const avgPrice = avgIdx >= 0 ? toNum(cells[avgIdx]) : undefined;
        const currentValue = valIdx >= 0 ? toNum(cells[valIdx]) : undefined;
        map.set(raw, { symbol: raw, qty, avgPrice, currentValue });
      }
    }
    return Array.from(map.values()).slice(0, 50);
  };

  const applyImportedPositions = async (
    positions: ParsedPosition[],
    sourceLabel: string,
  ) => {
    if (!authReady || syncingBroker || readBrowserToken() !== token) {
      setBrokerMsg("Session changed or import is in progress. Please retry.");
      return;
    }
    if (token) {
      setSyncingBroker(true);
      try {
        const res = await fetch("/api/v1/watchlists/import-positions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            watchlistId: wlQ.data?.[0]?.id,
            positions: positions.map((p) => ({
              symbol: p.symbol,
              qty: p.qty,
              avgPrice: p.avgPrice,
              sourceBroker: sourceLabel,
            })),
          }),
        });
        if (!res.ok) throw new Error("Account import could not be confirmed.");
        const data = (await res.json()) as {
          importedCount?: number;
          skippedSymbols?: string[];
        };
        if (readBrowserToken() !== token) return;
        if (typeof data.importedCount !== "number")
          throw new Error("Account import count unavailable.");
        await wlQ.refetch();
        const skipped = data.skippedSymbols?.length ?? 0;
        setBrokerMsg(
          `Imported ${data.importedCount} holdings to your account from ${sourceLabel}.${skipped ? ` ${skipped} symbols skipped.` : ""}`,
        );
      } catch {
        if (readBrowserToken() === token) {
          await wlQ.refetch();
          setBrokerMsg(
            "Account import not confirmed. Review saved holdings before retrying. No browser backup was saved.",
          );
        }
      } finally {
        setSyncingBroker(false);
      }
      return;
    }
    const merged = Array.from(
      new Set([...localSymbols, ...positions.map((p) => p.symbol)]),
    ).slice(0, 100);
    setPositionsBySymbol((previous) =>
      Object.fromEntries(
        Object.entries({
          ...previous,
          ...Object.fromEntries(positions.map((p) => [p.symbol, p])),
        }).filter(([symbol]) => merged.includes(symbol)),
      ),
    );
    setLocalSymbols(merged);
    const saved = writeGuestWatchlist(merged);
    setBrokerMsg(
      `Imported guest holdings into this view. Quantities and costs are not saved.${saved ? " Symbols are retained only in this tab." : " Browser storage is unavailable."}`,
    );
  };

  const handleBrokerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (!authReady || readBrowserToken() !== token) return;
      const positions = parseBrokerCsv(text);
      if (positions.length === 0) {
        setBrokerMsg(
          "No valid NSE/BSE symbols found in CSV. Ensure a Symbol or Instrument column is present.",
        );
        return;
      }
      await applyImportedPositions(positions, `${selectedBroker} CSV`);
    } catch {
      setBrokerMsg("Unable to read the CSV.");
    } finally {
      e.target.value = "";
    }
  };

  useEffect(() => {
    const active = readBrowserToken();
    setToken(active);
    setLocalSymbols(active ? [] : readGuestWatchlist());
    setAuthReady(true);
  }, []);

  const localQ = useQuery({
    queryKey: ["local-watchlist", localSymbols],
    enabled: authReady && !token && localSymbols.length > 0,
    queryFn: async () => {
      const rows = await Promise.all(
        localSymbols.map(async (sym) => {
          const r = await fetch(`/api/v1/companies/${encodeURIComponent(sym)}`);
          if (!r.ok) return null;
          const d = await r.json();
          return {
            symbol: sym,
            name: d.company?.name || sym,
            current_price: d.company?.current_price,
            market_cap: d.company?.market_cap,
            low_52w: d.company?.low_52w,
            high_52w: d.company?.high_52w,
            pe_ratio: d.ttmRatios?.pe_ratio,
            roe: d.ttmRatios?.roe,
            roce: d.ttmRatios?.roce,
          };
        }),
      );
      return rows.filter(Boolean) as Array<Record<string, any>>;
    },
  });

  const wlQ = useQuery({
    queryKey: ["watchlists", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const r = await fetch("/api/v1/watchlists", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<
        Array<{ id: number; name: string; items: Array<Record<string, any>> }>
      >;
    },
  });

  const alertPrefsQ = useQuery({
    queryKey: ["watchlist-alert-prefs", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const r = await fetch("/api/v1/watchlists/alerts/preferences", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<{
        filingAlerts: boolean;
        corporateActionAlerts: boolean;
        newsAlerts: boolean;
        digestOptOut: boolean;
      }>;
    },
  });

  const alertNotifsQ = useQuery({
    queryKey: ["watchlist-alert-notifs", token],
    enabled: Boolean(token),
    queryFn: async () => {
      const r = await fetch("/api/v1/watchlists/alerts/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<{
        notifications: Array<{
          id: number;
          title: string;
          body: string;
          href: string | null;
          is_read: boolean;
          created_at: string;
        }>;
      }>;
    },
  });

  const runPortfolioResearch = async (
    e?: React.FormEvent,
    overrideQ?: string,
  ) => {
    e?.preventDefault();
    if (!token || portfolioBusy) return;
    const q =
      (overrideQ ?? portfolioQuestion).trim() ||
      "Summarize my portfolio weights and concentration";
    setPortfolioBusy(true);
    setPortfolioError("");
    try {
      const r = await fetch("/api/v1/watchlists/research", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: q }),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || `HTTP ${r.status}`);
      }
      const data = await r.json();
      setPortfolioResult(data);
    } catch (err) {
      setPortfolioError(
        err instanceof Error ? err.message : "Unable to analyze portfolio",
      );
    } finally {
      setPortfolioBusy(false);
    }
  };

  const updateAlertPref = async (
    patch: Partial<{
      filingAlerts: boolean;
      corporateActionAlerts: boolean;
      newsAlerts: boolean;
      digestOptOut: boolean;
    }>,
  ) => {
    if (!token || alertBusy) return;
    setAlertBusy(true);
    setAlertStatusMsg("");
    try {
      const r = await fetch("/api/v1/watchlists/alerts/preferences", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await alertPrefsQ.refetch();
      setAlertStatusMsg("Alert preferences updated.");
    } catch (err) {
      setAlertStatusMsg(
        err instanceof Error ? err.message : "Failed to update preferences",
      );
    } finally {
      setAlertBusy(false);
    }
  };

  const handleUnsubscribeAll = async () => {
    if (!token || alertBusy) return;
    setAlertBusy(true);
    setAlertStatusMsg("");
    try {
      const r = await fetch("/api/v1/watchlists/alerts/unsubscribe", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await alertPrefsQ.refetch();
      setAlertStatusMsg("Opted out of all watchlist and screen alert digests.");
    } catch (err) {
      setAlertStatusMsg(
        err instanceof Error ? err.message : "Failed to opt out",
      );
    } finally {
      setAlertBusy(false);
    }
  };

  const handleEvaluateAlerts = async () => {
    if (!token || alertBusy) return;
    setAlertBusy(true);
    setAlertStatusMsg("");
    try {
      const r = await fetch("/api/v1/watchlists/alerts/evaluate", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const res = (await r.json()) as {
        inserted?: number;
        skippedOptOut?: boolean;
      };
      await alertNotifsQ.refetch();
      setAlertStatusMsg(
        res.skippedOptOut
          ? "Digest opt-out is active — no alerts generated."
          : `Checked watchlist: ${res.inserted ?? 0} new alert(s) added.`,
      );
    } catch (err) {
      setAlertStatusMsg(
        err instanceof Error ? err.message : "Failed to evaluate alerts",
      );
    } finally {
      setAlertBusy(false);
    }
  };

  const activeWatchSymbols = React.useMemo(() => {
    if (token) {
      return Array.from(
        new Set(
          (wlQ.data ?? []).flatMap((wl) =>
            wl.items.map((it) => String(it.symbol).toUpperCase()),
          ),
        ),
      ).slice(0, 30);
    }
    return localSymbols.slice(0, 30);
  }, [token, wlQ.data, localSymbols]);

  const liveQuotesQ = useQuery({
    queryKey: ["watchlist-live-quotes", activeWatchSymbols.join(",")],
    enabled: activeWatchSymbols.length > 0,
    queryFn: async () => {
      const r = await fetch(
        `/api/v1/companies/live-quotes?symbols=${encodeURIComponent(activeWatchSymbols.join(","))}`,
      );
      if (!r.ok) return null;
      return r.json() as Promise<{
        marketOpen: boolean;
        quotes: Record<string, QuoteObservation>;
      }>;
    },
    refetchInterval: (q) => (q.state.data?.marketOpen ? 15_000 : 60_000),
  });

  const handleAdd = async (watchlistId: number, e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newSymbol.trim()) return;
    setStatusMsg("");
    const r = await fetch(`/api/v1/watchlists/items`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        watchlistId,
        companySymbol: newSymbol.trim().toUpperCase(),
      }),
    });
    if (r.ok) {
      setNewSymbol("");
      wlQ.refetch();
    } else {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      setStatusMsg(j.error || "Could not add symbol");
    }
  };

  const removeLocalSymbol = (sym: string) => {
    if (!authReady || token || readBrowserToken()) return;
    const next = localSymbols.filter((s) => s !== sym);
    setLocalSymbols(next);
    setPositionsBySymbol((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(([symbol]) => symbol !== sym),
      ),
    );
    writeGuestWatchlist(next);
  };

  const exportWatchlistCsv = (
    items: Array<Record<string, any>>,
    filename: string,
  ) => {
    const csv = buildCsv(
      [
        "Symbol",
        "Company",
        "Price INR",
        "Market Cap Cr",
        "P/E",
        "ROE %",
        "ROCE %",
      ],
      items.map((it) => [
        it.symbol,
        it.name,
        it.current_price ?? "",
        it.market_cap ?? "",
        it.pe_ratio ?? "",
        it.roe ?? "",
        it.roce ?? "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="My Watchlists & Step-5 Portfolio Review"
        subtitle="Connect your broker holdings CSV (Zerodha, Groww, Upstox, Angel One, Dhan, ICICI Direct, 5paisa, CDSL) to audit thesis health and course-correct."
        pills={["8+ Broker CSVs", "Thesis Health Audit"]}
        motif="pie"
      />

      {/* Broker Holdings Connection & Step-5 Review Panel */}
      <div id="broker-connect" style={{ scrollMarginTop: 80 }}>
        <Card className="section-gap">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 10,
            }}
          >
            <div>
              <strong style={{ fontSize: 15 }}>
                Connect Stock Broker Holdings (Step 5: Review &amp;
                Course-Correct)
              </strong>
              <div
                style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}
              >
                Parse a holdings CSV in your browser. Signed-in holdings are
                synced to your account; guest quantities and costs stay in this
                view only.
              </div>
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              {authReady && !token && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={syncingBroker}
                  onClick={() =>
                    applyImportedPositions(
                      SAMPLE_PORTFOLIO,
                      "Sample 5-Stock Portfolio",
                    )
                  }
                >
                  Try Sample Portfolio
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowPasteBox((v) => !v)}
              >
                {showPasteBox ? "Hide Paste Box" : "Paste Holdings / eCAS"}
              </button>
              <label
                className="btn btn-primary btn-sm"
                style={{ cursor: "pointer" }}
              >
                {syncingBroker ? "Syncing…" : `Upload ${selectedBroker} CSV`}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={!authReady || syncingBroker}
                  onChange={handleBrokerFile}
                  style={{ display: "none" }}
                />
              </label>
            </div>
          </div>
          {showPasteBox && (
            <div
              style={{
                marginBottom: 12,
                padding: 12,
                borderRadius: 8,
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                Paste holdings from CDSL MyEasi, NSDL CAS, or broker table
                (Symbol, Qty, Avg Price — comma or tab separated):
              </div>
              <textarea
                rows={3}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  "Symbol,Qty,Avg Cost\nTCS,24,3650\nHDFCBANK,65,1580"
                }
                style={{
                  width: "100%",
                  padding: 8,
                  borderRadius: 6,
                  border: "1px solid var(--border-strong)",
                  background: "var(--bg)",
                  color: "var(--text)",
                  fontFamily: "var(--font-mono)",
                  fontSize: 12,
                }}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!authReady || syncingBroker}
                  onClick={async () => {
                    const normalized = pasteText.replace(/\t/g, ",");
                    const parsed = parseBrokerCsv(normalized);
                    if (parsed.length === 0) {
                      setBrokerMsg(
                        "No valid NSE/BSE symbols detected in pasted rows.",
                      );
                      return;
                    }
                    await applyImportedPositions(
                      parsed,
                      `${selectedBroker} Paste`,
                    );
                    setPasteText("");
                    setShowPasteBox(false);
                  }}
                >
                  Import Pasted Holdings
                </button>
              </div>
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 8,
            }}
          >
            {BROKERS.map((b) => (
              <button
                key={b.name}
                type="button"
                className={`btn-chip ${selectedBroker === b.name ? "active" : ""}`}
                onClick={() => setSelectedBroker(b.name)}
              >
                {b.name}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            <strong>How to export from {selectedBroker}:</strong>{" "}
            {BROKERS.find((b) => b.name === selectedBroker)?.hint}
          </div>
          {brokerMsg && (
            <div
              style={{
                marginTop: 8,
                fontSize: 12,
                fontWeight: 600,
                color: brokerMsg.startsWith("Imported")
                  ? "var(--positive)"
                  : "var(--negative)",
              }}
            >
              {brokerMsg}
            </div>
          )}
          {(() => {
            const items = token
              ? wlQ.data?.[0]?.items || []
              : localQ.data || [];
            if (items.length === 0) return null;
            const healthy = items.filter(
              (it) => getWatchlistHealth(it).tone === "good",
            ).length;
            const review = items.filter(
              (it) => getWatchlistHealth(it).tone === "warn",
            ).length;
            const risk = items.filter(
              (it) => getWatchlistHealth(it).tone === "bad",
            ).length;
            const totalVal = items.reduce((acc, it) => {
              const pos = token
                ? undefined
                : positionsBySymbol[String(it.symbol).toUpperCase()];
              const qty = it.qty != null ? Number(it.qty) : pos?.qty;
              const val =
                pos?.currentValue ??
                (qty && it.current_price ? qty * Number(it.current_price) : 0);
              return acc + val;
            }, 0);
            const overweightCount =
              totalVal > 0
                ? items.filter((it) => {
                    const pos = token
                      ? undefined
                      : positionsBySymbol[String(it.symbol).toUpperCase()];
                    const qty = it.qty != null ? Number(it.qty) : pos?.qty;
                    const val =
                      pos?.currentValue ??
                      (qty && it.current_price
                        ? qty * Number(it.current_price)
                        : 0);
                    return (val / totalVal) * 100 > 10;
                  }).length
                : 0;
            return (
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  marginTop: 10,
                  paddingTop: 10,
                  borderTop: "1px solid var(--border)",
                  fontSize: 12,
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <Tag tone="good">Healthy: {healthy}</Tag>
                  <Tag tone="warn">Review: {review}</Tag>
                  <Tag tone="bad">Thesis Risk: {risk}</Tag>
                  {overweightCount > 0 && (
                    <Tag tone="warn">
                      Concentration &gt;10%: {overweightCount}
                    </Tag>
                  )}
                  <Tag tone="neutral">Prices: source and date per row</Tag>
                </div>
                {token && (
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={async () => {
                      const r = await fetch(
                        "/api/v1/user/notifications/evaluate-exit-rules",
                        {
                          method: "POST",
                          headers: { Authorization: `Bearer ${token}` },
                        },
                      );
                      if (r.ok) {
                        const d = (await r.json()) as {
                          evaluatedCount?: number;
                          alertsCreated?: number;
                        };
                        setBrokerMsg(
                          `Imported/audited ${d.evaluatedCount ?? 0} holdings — ${d.alertsCreated ?? 0} exit-rule alert(s) saved to your Account Inbox.`,
                        );
                      }
                    }}
                  >
                    Run Exit-Rule Audit →
                  </button>
                )}
              </div>
            );
          })()}
        </Card>
      </div>

      {!authReady ? (
        <Skeleton height={160} />
      ) : !token ? (
        localSymbols.length > 0 ? (
          <Card>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
                Guest Watchlist ({localSymbols.length})
              </h2>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                {localSymbols.length >= 2 && (
                  <Link
                    href={`/compare?symbols=${encodeURIComponent(localSymbols.slice(0, 4).join(","))}`}
                    className="btn-chip"
                    style={{ textDecoration: "none" }}
                  >
                    Compare Top {Math.min(4, localSymbols.length)} →
                  </Link>
                )}
                {(localQ.data?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() =>
                      exportWatchlistCsv(
                        localQ.data || [],
                        "indiscreener-watchlist.csv",
                      )
                    }
                  >
                    Export CSV
                  </button>
                )}
                <Link
                  href="/login?redirect=/watchlist"
                  className="btn-chip"
                  style={{ textDecoration: "none" }}
                >
                  Sign in for account watchlists →
                </Link>
              </div>
            </div>
            {localQ.isLoading ? (
              <Skeleton height={160} />
            ) : (
              (() => {
                const items = localQ.data || [];
                const totalVal = items.reduce((acc, it) => {
                  const pos =
                    positionsBySymbol[String(it.symbol).toUpperCase()];
                  const val =
                    pos?.currentValue ??
                    (pos?.qty && it.current_price
                      ? pos.qty * Number(it.current_price)
                      : 0);
                  return acc + val;
                }, 0);
                return (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Symbol</th>
                          <th>Company</th>
                          <th className="num">Price ₹</th>
                          <th className="num">Weight %</th>
                          <th className="num">Mkt Cap</th>
                          <th className="num">P/E</th>
                          <th className="num">ROE %</th>
                          <th className="num">ROCE %</th>
                          <th>Thesis Health</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((it) => {
                          const health = getWatchlistHealth(it);
                          const sym = String(it.symbol).toUpperCase();
                          const quote = liveQuotesQ.data?.quotes?.[sym];
                          const livePrice = hasObservedPrice(quote)
                            ? quote?.price
                            : null;
                          const effectivePrice =
                            livePrice && livePrice > 0
                              ? livePrice
                              : it.current_price;
                          const pos = positionsBySymbol[sym];
                          const val =
                            pos?.currentValue ??
                            (pos?.qty && effectivePrice
                              ? pos.qty * Number(effectivePrice)
                              : 0);
                          const weightPct =
                            totalVal > 0 && val > 0
                              ? (val / totalVal) * 100
                              : null;
                          return (
                            <tr key={it.symbol}>
                              <td>
                                <Link
                                  href={`/company/${it.symbol}`}
                                  className="mono"
                                  style={{
                                    fontWeight: 700,
                                    color: "var(--accent)",
                                  }}
                                >
                                  {it.symbol}
                                </Link>
                              </td>
                              <td>{it.name}</td>
                              <td className="num mono">
                                {formatNumber(
                                  Number(effectivePrice) > 0
                                    ? effectivePrice
                                    : null,
                                  grouping,
                                  2,
                                )}
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: "var(--muted)",
                                  }}
                                >
                                  {hasObservedPrice(quote)
                                    ? quoteObservationLabel(quote)
                                    : Number(effectivePrice) > 0
                                      ? "Stored EOD · date unreported"
                                      : "Quote unavailable"}
                                </div>
                              </td>
                              <td
                                className="num mono"
                                style={{
                                  color:
                                    weightPct !== null && weightPct > 10
                                      ? "var(--warning)"
                                      : undefined,
                                  fontWeight:
                                    weightPct !== null && weightPct > 10
                                      ? 700
                                      : undefined,
                                }}
                              >
                                {weightPct !== null
                                  ? `${weightPct.toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {formatCurrencyCr(
                                  Number(it.market_cap) || null,
                                  grouping,
                                )}
                              </td>
                              <td className="num mono">
                                {it.pe_ratio != null
                                  ? Number(it.pe_ratio).toFixed(1)
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {it.roe != null
                                  ? `${Number(it.roe).toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {it.roce != null
                                  ? `${Number(it.roce).toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td>
                                <Tag tone={health.tone}>{health.label}</Tag>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-chip"
                                  style={{ padding: "2px 7px", fontSize: 11 }}
                                  aria-label={`Remove ${it.symbol} from watchlist`}
                                  onClick={() => removeLocalSymbol(it.symbol)}
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()
            )}
          </Card>
        ) : (
          <EmptyState
            title="Your Watchlist is empty"
            message="Upload a broker CSV, try the sample portfolio above, or sign in to sync stocks across sessions."
            action={
              <Link
                href="/login?redirect=/watchlist"
                className="btn btn-primary"
                style={{ textDecoration: "none" }}
              >
                Sign In / Register →
              </Link>
            }
          />
        )
      ) : wlQ.isLoading ? (
        <Skeleton height={220} />
      ) : wlQ.isError ? (
        <EmptyState
          title="Account watchlists unavailable"
          message="Retry to load your saved holdings."
          action={
            <button className="btn-chip" onClick={() => wlQ.refetch()}>
              Retry
            </button>
          }
        />
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {(wlQ.data || []).length === 0 ? (
            <EmptyState
              title="No watchlists yet"
              message="Your default watchlist will be created when you add your first stock."
            />
          ) : (
            (wlQ.data || []).map((wl) => {
              const totalVal = wl.items.reduce((acc, it) => {
                const qty = Number(it.qty) || 0;
                const quote =
                  liveQuotesQ.data?.quotes?.[String(it.symbol).toUpperCase()];
                const livePrice = hasObservedPrice(quote) ? quote?.price : null;
                const price =
                  livePrice && livePrice > 0
                    ? livePrice
                    : Number(it.current_price);
                const val = qty > 0 && price > 0 ? qty * price : 0;
                return acc + val;
              }, 0);
              return (
                <Card key={wl.id}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <h2
                      className="serif-title"
                      style={{ margin: 0, fontSize: 20 }}
                    >
                      {wl.name} ({wl.items.length})
                    </h2>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      {wl.items.length >= 2 && (
                        <Link
                          href={`/compare?symbols=${encodeURIComponent(
                            wl.items
                              .slice(0, 4)
                              .map((i) => i.symbol)
                              .join(","),
                          )}`}
                          className="btn-chip"
                          style={{ textDecoration: "none" }}
                        >
                          Compare Top {Math.min(4, wl.items.length)} →
                        </Link>
                      )}
                      {wl.items.length > 0 && (
                        <button
                          type="button"
                          className="btn-chip"
                          onClick={() =>
                            exportWatchlistCsv(
                              wl.items,
                              `${wl.name.toLowerCase().replace(/\s+/g, "-")}.csv`,
                            )
                          }
                        >
                          Export CSV
                        </button>
                      )}
                      <form
                        onSubmit={(e) => handleAdd(wl.id, e)}
                        style={{ display: "flex", gap: 6 }}
                      >
                        <input
                          type="text"
                          placeholder="Add symbol (e.g. SBIN)"
                          value={newSymbol}
                          onChange={(e) => setNewSymbol(e.target.value)}
                          style={{
                            height: 34,
                            padding: "0 10px",
                            border: "1px solid var(--border-strong)",
                            borderRadius: 6,
                            background: "var(--bg)",
                            color: "var(--text)",
                          }}
                        />
                        <button type="submit" className="btn btn-primary">
                          Add
                        </button>
                      </form>
                    </div>
                  </div>
                  {statusMsg && (
                    <p style={{ color: "var(--negative)", fontSize: 12 }}>
                      {statusMsg}
                    </p>
                  )}
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Symbol</th>
                          <th>Company</th>
                          <th className="num">Price ₹</th>
                          <th className="num">Weight %</th>
                          <th className="num">P/E</th>
                          <th className="num">ROE %</th>
                          <th className="num">ROCE %</th>
                          <th>Thesis Health</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wl.items.map((it) => {
                          const health = getWatchlistHealth(it);
                          const sym = String(it.symbol).toUpperCase();
                          const quote = liveQuotesQ.data?.quotes?.[sym];
                          const livePrice = hasObservedPrice(quote)
                            ? quote?.price
                            : null;
                          const effectivePrice =
                            livePrice && livePrice > 0
                              ? livePrice
                              : it.current_price;
                          const qty = Number(it.qty) || 0;
                          const val =
                            qty > 0 && Number(effectivePrice) > 0
                              ? qty * Number(effectivePrice)
                              : 0;
                          const weightPct =
                            totalVal > 0 && val > 0
                              ? (val / totalVal) * 100
                              : null;
                          return (
                            <tr key={it.symbol}>
                              <td>
                                <Link
                                  href={`/company/${it.symbol}`}
                                  className="mono"
                                  style={{
                                    fontWeight: 700,
                                    color: "var(--accent)",
                                  }}
                                >
                                  {it.symbol}
                                </Link>
                              </td>
                              <td>{it.name}</td>
                              <td className="num mono">
                                {formatNumber(
                                  Number(effectivePrice) > 0
                                    ? effectivePrice
                                    : null,
                                  grouping,
                                  2,
                                )}
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: "var(--muted)",
                                  }}
                                >
                                  {hasObservedPrice(quote)
                                    ? quoteObservationLabel(quote)
                                    : Number(effectivePrice) > 0
                                      ? "Stored EOD · date unreported"
                                      : "Quote unavailable"}
                                </div>
                              </td>
                              <td
                                className="num mono"
                                style={{
                                  color:
                                    weightPct !== null && weightPct > 10
                                      ? "var(--warning)"
                                      : undefined,
                                  fontWeight:
                                    weightPct !== null && weightPct > 10
                                      ? 700
                                      : undefined,
                                }}
                              >
                                {weightPct !== null
                                  ? `${weightPct.toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {it.pe_ratio != null
                                  ? Number(it.pe_ratio).toFixed(1)
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {it.roe != null
                                  ? `${Number(it.roe).toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td className="num mono">
                                {it.roce != null
                                  ? `${Number(it.roce).toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td>
                                <Tag tone={health.tone}>{health.label}</Tag>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Conversational Portfolio Research (P07) & Broader Alerts (P08) */}
      <div style={{ display: "grid", gap: 16, marginTop: 20 }}>
        <Card id="portfolio-research">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
              Conversational Portfolio Research
            </h2>
            <Tag tone="info">
              Private to your account · Never sent to public MCP
            </Tag>
          </div>
          {!token ? (
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              <Link href="/login?redirect=/watchlist" className="link-accent">
                Sign in
              </Link>{" "}
              and sync holdings (qty &amp; avg price) to ask questions about
              your portfolio weights, sector exposure, and concentration.
            </p>
          ) : (
            <>
              <p
                style={{
                  margin: "0 0 10px",
                  fontSize: 13,
                  color: "var(--text-secondary)",
                }}
              >
                Analyze your synced holdings deterministically. Holdings data
                stays isolated in your account.
              </p>
              <form
                onSubmit={(e) => runPortfolioResearch(e)}
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  marginBottom: 10,
                }}
              >
                <input
                  type="text"
                  value={portfolioQuestion}
                  onChange={(e) => setPortfolioQuestion(e.target.value)}
                  placeholder="Ask about weights, sector concentration, or P&L..."
                  style={{
                    flex: 1,
                    minWidth: 220,
                    height: 36,
                    padding: "0 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={portfolioBusy}
                >
                  {portfolioBusy ? "Analyzing…" : "Analyze Portfolio"}
                </button>
              </form>
              <div
                style={{
                  display: "flex",
                  gap: 6,
                  flexWrap: "wrap",
                  marginBottom: 10,
                }}
              >
                {[
                  "Summarize my portfolio weights and concentration",
                  "Which sectors have the highest weight?",
                  "Show unrealized P&L by holding",
                ].map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    className="btn-chip"
                    onClick={() => {
                      setPortfolioQuestion(starter);
                      runPortfolioResearch(undefined, starter);
                    }}
                  >
                    {starter}
                  </button>
                ))}
              </div>
              {portfolioError && (
                <p
                  style={{
                    color: "var(--negative)",
                    fontSize: 12,
                    margin: "4px 0",
                  }}
                >
                  {portfolioError}
                </p>
              )}
              {portfolioResult && (
                <div
                  style={{
                    display: "grid",
                    gap: 10,
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                  }}
                >
                  <div style={{ fontSize: 13.5, lineHeight: 1.55 }}>
                    {portfolioResult.answer}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 12,
                      flexWrap: "wrap",
                      fontSize: 12,
                      color: "var(--muted)",
                    }}
                  >
                    <span>
                      Holdings:{" "}
                      <strong className="mono">
                        {portfolioResult.holdingCount}
                      </strong>
                    </span>
                    <span>
                      Total Value:{" "}
                      <strong className="mono">
                        ₹
                        {formatNumber(
                          portfolioResult.totalMarketValueInr,
                          grouping,
                          2,
                        )}
                      </strong>
                    </span>
                    {portfolioResult.top1ConcentrationPct != null && (
                      <span>
                        Top-1 Weight:{" "}
                        <strong className="mono">
                          {portfolioResult.top1ConcentrationPct.toFixed(1)}%
                        </strong>
                      </span>
                    )}
                    {portfolioResult.top3ConcentrationPct != null && (
                      <span>
                        Top-3 Weight:{" "}
                        <strong className="mono">
                          {portfolioResult.top3ConcentrationPct.toFixed(1)}%
                        </strong>
                      </span>
                    )}
                  </div>
                  {portfolioResult.sectorWeights.length > 0 && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {portfolioResult.sectorWeights.map((sw) => (
                        <Tag key={sw.sector} tone="neutral">
                          {sw.sector}: {sw.weightPct.toFixed(1)}%
                        </Tag>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </Card>

        <Card id="alerts-controls">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 8,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 20 }}>
              Broader Alerts &amp; Digest Controls
            </h2>
            <Tag tone={alertPrefsQ.data?.digestOptOut ? "warn" : "pos"}>
              {alertPrefsQ.data?.digestOptOut ? "Opted out" : "Active"}
            </Tag>
          </div>
          {!token ? (
            <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
              <Link href="/login?redirect=/watchlist" className="link-accent">
                Sign in
              </Link>{" "}
              to configure filing, corporate-action, and news alerts for your
              watchlist.
            </p>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {alertPrefsQ.data && (
                <div
                  style={{
                    display: "flex",
                    gap: 16,
                    flexWrap: "wrap",
                    alignItems: "center",
                    fontSize: 13,
                  }}
                >
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <input
                      type="checkbox"
                      checked={alertPrefsQ.data.filingAlerts}
                      disabled={alertBusy}
                      onChange={(e) =>
                        updateAlertPref({
                          filingAlerts: e.target.checked,
                          digestOptOut: false,
                        })
                      }
                    />
                    Filing alerts
                  </label>
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <input
                      type="checkbox"
                      checked={alertPrefsQ.data.corporateActionAlerts}
                      disabled={alertBusy}
                      onChange={(e) =>
                        updateAlertPref({
                          corporateActionAlerts: e.target.checked,
                          digestOptOut: false,
                        })
                      }
                    />
                    Corporate action alerts
                  </label>
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <input
                      type="checkbox"
                      checked={alertPrefsQ.data.newsAlerts}
                      disabled={alertBusy}
                      onChange={(e) =>
                        updateAlertPref({
                          newsAlerts: e.target.checked,
                          digestOptOut: false,
                        })
                      }
                    />
                    News alerts
                  </label>
                  <button
                    type="button"
                    className="btn-chip"
                    disabled={alertBusy}
                    onClick={handleEvaluateAlerts}
                  >
                    Check for alerts now
                  </button>
                  <button
                    type="button"
                    className="btn-chip"
                    disabled={alertBusy}
                    onClick={handleUnsubscribeAll}
                  >
                    Opt out of all
                  </button>
                </div>
              )}
              {alertStatusMsg && (
                <p style={{ margin: 0, fontSize: 12, color: "var(--accent)" }}>
                  {alertStatusMsg}
                </p>
              )}
              {alertNotifsQ.data &&
                (alertNotifsQ.data.notifications.length === 0 ? (
                  <p
                    style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}
                  >
                    No watchlist alerts yet. Add stocks to your watchlist and
                    click &ldquo;Check for alerts now&rdquo; or wait for the
                    scheduled digest.
                  </p>
                ) : (
                  <div style={{ display: "grid", gap: 6 }}>
                    {alertNotifsQ.data.notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        style={{
                          padding: 8,
                          borderRadius: 6,
                          border: "1px solid var(--border)",
                          fontSize: 12.5,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                          }}
                        >
                          <strong>{n.title}</strong>
                          <span style={{ color: "var(--muted)", fontSize: 11 }}>
                            {String(n.created_at).slice(0, 10)}
                          </span>
                        </div>
                        <div
                          style={{
                            color: "var(--text-secondary)",
                            marginTop: 2,
                          }}
                        >
                          {n.body}
                        </div>
                        {n.href && (
                          <Link
                            href={n.href}
                            style={{ fontSize: 11.5, color: "var(--accent)" }}
                          >
                            View company →
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
