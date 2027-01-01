"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppSettings } from "@/components/Providers";
import { formatNumber } from "@/lib/format";
import {
  Card,
  CardMotif,
  ErrorState,
  SearchBox,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import {
  RESEARCH_PATH,
  RESEARCH_STARTERS,
  writeResearchDraft,
} from "@/lib/research-entry";
import {
  ToolPickerModal,
  type ToolPickerTarget,
} from "@/components/ToolPickerModal";
import { getSectorVisualTheme } from "@/lib/visualThemes";
import { LandingMatrix } from "@/components/LandingMatrix";
import matrixStyles from "@/components/LandingMatrix.module.css";

type ResearchTool = {
  title: string;
  desc: string;
  href?: string;
  toolHash?: string;
  cta: string;
  theme: string;
  motif: string;
};

const TOOLS: ResearchTool[] = [
  {
    title: "4-Question Screener",
    desc: "Audience-tuned 2–3 question presets with sizing caps and exit rules.",
    href: "/screens",
    cta: "Run a screen →",
    theme: "card-theme-emerald",
    motif: "filter",
  },
  {
    title: "Forensic Scores",
    desc: "Beneish 8-component M-Score, Altman Z, and Piotroski F-Score.",
    toolHash: "score",
    cta: "Inspect scores →",
    theme: "card-theme-crimson",
    motif: "shield",
  },
  {
    title: "Reverse DCF",
    desc: "See what 10-year growth rate the current share price implies.",
    toolHash: "forensics",
    cta: "Open valuation →",
    theme: "card-theme-sapphire",
    motif: "trend",
  },
  {
    title: "Peer Comparison",
    desc: "Compare sector peers against pinned industry median rows.",
    href: "/compare",
    cta: "Compare peers →",
    theme: "card-theme-violet",
    motif: "layers",
  },
  {
    title: "Broker Holdings Audit",
    desc: "Import Zerodha, Groww, Upstox, Dhan, or CDSL CSVs to audit thesis health.",
    href: "/watchlist",
    cta: "Connect holdings →",
    theme: "card-theme-amber",
    motif: "pie",
  },
  {
    title: "10-Year Financials",
    desc: "Quarterly and annual P&L, Balance Sheet, and Cash Flow tables.",
    toolHash: "financials",
    cta: "Read statements →",
    theme: "card-theme-cyan",
    motif: "table",
  },
  {
    title: "Remote MCP (/mcp)",
    desc: "Connect Claude or BYO-LLM directly to 11 read-only Indian equity tools.",
    href: "/screens",
    cta: "Copy MCP prompt →",
    theme: "card-theme-magenta",
    motif: "bolt",
  },
  {
    title: "Excel & CSV Export",
    desc: "Download 5-tab financial models and underlying chart data.",
    href: "/companies",
    cta: "Browse equities →",
    theme: "card-theme-gold",
    motif: "grid",
  },
];

function sectorToSlug(sector: string): string {
  return sector
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function HomePage() {
  const router = useRouter();
  const { grouping } = useAppSettings();
  const [digestEmail, setDigestEmail] = useState("");
  const [digestMsg, setDigestMsg] = useState("");
  const [feedFilter, setFeedFilter] = useState<
    "All" | "Result" | "Filing" | "Bulk deal"
  >("All");
  const [toolPicker, setToolPicker] = useState<ToolPickerTarget | null>(null);

  const statusQ = useQuery({
    queryKey: ["global-status"],
    queryFn: api.getStatus,
    refetchInterval: 60_000,
  });
  const overviewQ = useQuery({
    queryKey: ["market-overview"],
    queryFn: api.getMarketOverview,
    refetchInterval: 60_000,
  });
  const sectorsQ = useQuery({
    queryKey: ["sectors-all"],
    queryFn: api.getSectors,
  });
  const feedQ = useQuery({
    queryKey: ["home-feed"],
    queryFn: () => api.getFeed(6),
  });
  const dealsQ = useQuery({
    queryKey: ["home-deals"],
    queryFn: api.getBulkDeals,
  });
  const articlesQ = useQuery({
    queryKey: ["home-articles"],
    queryFn: async () => {
      const r = await fetch("/api/v1/feed/articles?limit=8");
      if (!r.ok) return [];
      return r.json() as Promise<
        Array<{
          slug: string;
          title: string;
          category: string;
          mood?: string;
          read_time?: string;
          summary?: string;
          is_daily_mood?: boolean;
        }>
      >;
    },
  });
  const forumQ = useQuery({
    queryKey: ["home-forum"],
    queryFn: async () => {
      const r = await fetch("/api/v1/forum/threads?sort=top&limit=6");
      if (!r.ok) return [];
      const d = (await r.json()) as
        | Array<{
            id: number;
            title: string;
            category: string;
            symbol?: string;
            reply_count: number;
            upvotes: number;
          }>
        | {
            threads?: Array<{
              id: number;
              title: string;
              category: string;
              symbol?: string;
              reply_count: number;
              upvotes: number;
            }>;
          };
      return Array.isArray(d) ? d : d.threads || [];
    },
  });

  const asOf = statusQ.data?.datasets?.prices?.as_of || "EOD";
  const istTime = statusQ.data?.generated_at
    ? `${new Date(statusQ.data.generated_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST`
    : asOf;
  const syncedTime = overviewQ.dataUpdatedAt
    ? new Date(overviewQ.dataUpdatedAt).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "EOD";

  const allFeedRows = [
    ...(feedQ.data || []).slice(0, 4).map((f) => ({
      type: (f.category === "ANNUAL_REPORT" ? "Result" : "Filing") as
        | "Result"
        | "Filing",
      date: f.date.slice(0, 10),
      symbol: f.symbol,
      text: f.title,
    })),
    ...(dealsQ.data || []).slice(0, 4).map((d) => ({
      type: "Bulk deal" as const,
      date: d.deal_date.slice(0, 10),
      symbol: d.symbol,
      text: `${d.client_name
        .replace(/\s+\.\s*/g, ". ")
        .replace(/\s+/g, " ")
        .trim()} · ${d.deal_type} ₹${formatNumber(d.value_cr, grouping)} Cr`,
    })),
  ];
  const feedRows = (
    feedFilter === "All"
      ? allFeedRows
      : allFeedRows.filter((r) => r.type === feedFilter)
  ).slice(0, 6);

  return (
    <div className={matrixStyles.page}>
      <LandingMatrix />
      {/* Hero */}
      <section className="band-full research-home">
        <div className="container research-home-inner">
          <h1>Research Indian stocks</h1>
          <p>
            Look up a company or compare NSE and BSE stocks with cited financial
            data and filings.
          </p>
          <SearchBox
            researchEntry
            placeholder="Search a stock or ask a question"
          />
          <div
            className="research-home-examples"
            aria-label="Example research questions"
          >
            {RESEARCH_STARTERS.map(({ label, question }) => (
              <Link
                key={label}
                href={RESEARCH_PATH}
                onClick={() => writeResearchDraft(question)}
              >
                {label} <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
          <nav className="research-home-links" aria-label="Research tools">
            <Link href="/screens">4-Question Screener</Link>
            <Link href="/markets">Market dashboard</Link>
            <Link href="/watchlist">Portfolio</Link>
          </nav>
          <small>Data as of {istTime} · End-of-day NSE &amp; BSE filings</small>
        </div>
      </section>

      <div className="container">
        {/* 5-Column Data Trust Strip */}
        <section className="section-gap">
          {overviewQ.isError ? (
            <ErrorState
              message={overviewQ.error.message}
              onRetry={() => overviewQ.refetch()}
            />
          ) : (
            <div className="card card-surface trust-strip-5">
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Exchange Sources
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  NSE Bhavcopy · BSE · XBRL
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Listed Coverage
                </div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data ? (
                    formatNumber(
                      overviewQ.data.marketOverview.totalListedTracked,
                      grouping,
                    )
                  ) : (
                    <Skeleton height={18} />
                  )}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Total Market Cap
                </div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data ? (
                    `₹ ${(overviewQ.data.marketOverview.totalMarketCapCr / 100000).toFixed(1)} L Cr`
                  ) : (
                    <Skeleton height={18} />
                  )}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Median P/E · Median ROCE
                </div>
                <div className="mono" style={{ fontWeight: 700, marginTop: 4 }}>
                  {overviewQ.data ? (
                    `${overviewQ.data.marketOverview.marketPE.toFixed(1)} · ${overviewQ.data.marketOverview.marketROCE.toFixed(1)}%`
                  ) : (
                    <Skeleton height={18} />
                  )}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "var(--muted)",
                    textTransform: "uppercase",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span>Last Synced</span>
                  <span style={{ color: "var(--positive)", fontWeight: 700 }}>
                    ● EOD {syncedTime} IST
                  </span>
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {asOf} ·{" "}
                  <Link href="/methodology" className="link-accent">
                    How we calculate
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 5-Step Closed-Loop Decision System */}
        <section
          className="section-gap journey-shell"
          aria-labelledby="journey-heading"
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: 14,
            }}
          >
            <div style={{ maxWidth: 680 }}>
              <div className="journey-kicker">
                <span className="journey-kicker-dot" aria-hidden="true" />
                <span>Closed-Loop Decision System</span>
              </div>
              <h2
                id="journey-heading"
                className="serif-title"
                style={{ margin: 0, fontSize: 25, lineHeight: 1.2 }}
              >
                From Screener Paralysis to a 5-Step Repeatable System
              </h2>
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: 13.5,
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                }}
              >
                A screener alone creates either inaction or over-trading. Follow
                one quiet sequence from discovery to portfolio review:
              </p>
            </div>
            <Link
              href="/screens"
              className="btn btn-primary btn-sm"
              style={{ textDecoration: "none", flexShrink: 0 }}
            >
              Start Step 01 in 4Q Screener →
            </Link>
          </div>

          <div className="journey-grid">
            {[
              {
                num: "01",
                phase: "Discover",
                title: "What to Screen",
                outcome: "Filter 4,972 stocks in 1 click",
                desc: "Choose your investor profile first so 4,972 NSE/BSE stocks narrow to an audience-matched shortlist.",
                proof: "4 Profiles · 4,972 Stocks",
                href: "/screens",
                cta: "Pick a preset →",
                bg: "url('/assets/sector-watermark.jpg')",
                motif: "filter",
              },
              {
                num: "02",
                phase: "Verify",
                title: "Risk to Mitigate",
                outcome: "Catch traps before buying",
                desc: "Flag accounting & leverage traps before conviction builds using Beneish M-Score, CFO/PAT lag, and D/E caps.",
                proof: "M-Score · CFO/PAT · D/E",
                href: "/company/TCS#forensics",
                cta: "Inspect forensics →",
                bg: "url('/assets/filings-watermark.jpg')",
                motif: "shield",
              },
              {
                num: "03",
                phase: "Size",
                title: "How to Action",
                outcome: "Cap risk at 3%–10% per stock",
                desc: "Translate conviction into bounded 3%–10% portfolio caps and staggered 3-tranche deployment rules.",
                proof: "3%–10% Caps · 3 Tranches",
                href: "/screens?mode=mf_migrator&step=1",
                cta: "Open sizing calculator →",
                bg: "url('/assets/promise-band-bg.jpg')",
                motif: "pie",
              },
              {
                num: "04",
                phase: "Protect",
                title: "When to Exit",
                outcome: "Pre-commit objective exits",
                desc: "Set non-emotional thesis-break triggers—margin erosion, promoter pledge spikes, or valuation stretch.",
                proof: "Rule-Based Exit Watch",
                href: "/screens?mode=mature_investor&step=2",
                cta: "Open exit triggers →",
                bg: "url('/assets/hero-market-bg.jpg')",
                motif: "bolt",
              },
              {
                num: "05",
                phase: "Audit",
                title: "Review & Correct",
                outcome: "Audit holdings & drift",
                desc: "Upload or paste Zerodha, Groww, Upstox, Dhan, or CDSL holdings to audit concentration and feed back to Step 01.",
                proof: "CSV & eCAS · Closed Loop",
                href: "/watchlist#broker-connect",
                cta: "Audit holdings →",
                bg: "url('/assets/sector-watermark.jpg')",
                motif: "layers",
              },
            ].map((item) => (
              <Link
                key={item.num}
                href={item.href}
                className="journey-step-card"
                style={{ "--journey-bg": item.bg } as React.CSSProperties}
              >
                <div>
                  <div className="journey-step-head">
                    <span className="journey-node" aria-hidden="true">
                      {item.num}
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        color: "var(--accent)",
                      }}
                    >
                      <CardMotif kind={item.motif} />
                      <span className="journey-phase">{item.phase}</span>
                    </span>
                  </div>
                  <h3 className="journey-step-title">{item.title}</h3>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: "var(--accent)",
                      marginTop: 3,
                    }}
                  >
                    {item.outcome}
                  </div>
                  <p className="journey-step-desc">{item.desc}</p>
                </div>
                <div className="journey-step-foot">
                  <span className="journey-proof">{item.proof}</span>
                  <span className="journey-cta">{item.cta}</span>
                </div>
              </Link>
            ))}
          </div>

          <div className="journey-loop-bar">
            <span>
              <strong style={{ color: "var(--text)" }}>
                Repeatable cadence:
              </strong>{" "}
              Screen once → Verify forensics → Size in tranches → Pre-commit
              exits → Audit quarterly ↺
            </span>
            <Link
              href="/methodology"
              className="link-accent"
              style={{ fontWeight: 600 }}
            >
              Read scoring methodology →
            </Link>
          </div>
        </section>

        {/* Browse by Alphabet */}
        <section className="section-gap card">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "var(--muted)",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              Browse by alphabet:
            </span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => (
                <Link
                  key={letter}
                  href={`/companies?q=${letter}`}
                  className="btn btn-sm"
                  style={{ minWidth: 32, padding: "4px 8px", fontSize: 12 }}
                >
                  {letter}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Today's Market Feed */}
        <section className="section-gap card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>
              Today&apos;s Market Feed
            </h2>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {(["All", "Result", "Filing", "Bulk deal"] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`btn btn-sm ${feedFilter === cat ? "btn-primary" : ""}`}
                    onClick={() => setFeedFilter(cat)}
                  >
                    {cat}
                  </button>
                ),
              )}
              <Link
                href="/markets#disclosures"
                className="link-accent"
                style={{ marginLeft: 4, fontSize: 13 }}
              >
                View all disclosures →
              </Link>
            </div>
          </div>
          {feedQ.isLoading ? (
            <Skeleton height={120} />
          ) : feedRows.length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              <p
                style={{
                  margin: "0 0 10px",
                  fontSize: 13,
                  color: "var(--muted)",
                }}
              >
                No {feedFilter.toLowerCase()} items in the latest snapshot.
              </p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setFeedFilter("All")}
              >
                Show all disclosures
              </button>
            </div>
          ) : (
            <div>
              {feedRows.map((row, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 0",
                    borderBottom:
                      idx < feedRows.length - 1
                        ? "1px solid var(--border)"
                        : "none",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <Tag>
                      {row.type} | {row.date}
                    </Tag>
                    <Link
                      href={`/company/${encodeURIComponent(row.symbol)}`}
                      className="mono link-accent"
                    >
                      {row.symbol}
                    </Link>
                    <span>{row.text}</span>
                  </div>
                  <Link
                    href={`/company/${encodeURIComponent(row.symbol)}`}
                    className="link-accent"
                    style={{ fontSize: 12, whiteSpace: "nowrap" }}
                  >
                    Open →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Promise Band */}
      <section className="band-full band-promise">
        <div className="container">
          <h2>Audit-grade fundamentals, traced to every filing.</h2>
          <p style={{ maxWidth: 640, margin: "0 auto 20px", color: "#E2E8F0" }}>
            Every ratio, forensic flag, and valuation band traces back to dated
            NSE and BSE filings with zero floating-point drift.
          </p>
          <div
            style={{
              display: "flex",
              gap: 12,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Link href="/company/TCS" className="btn btn-primary">
              Inspect sample teardown (TCS)
            </Link>
            <Link
              href="/methodology"
              className="btn"
              style={{
                background: "rgba(11,18,32,0.45)",
                color: "#FFFFFF",
                borderColor: "rgba(255,255,255,0.6)",
              }}
            >
              Our methodology
            </Link>
          </div>
        </div>
      </section>

      <div className="container">
        {/* 8-Tile Research Tools Grid (4x2 balanced) */}
        <section className="section-gap card">
          <h2
            className="serif-title"
            style={{ margin: "0 0 16px", fontSize: 24 }}
          >
            Research Tools
          </h2>
          <div className="grid-4">
            {TOOLS.map((t) => (
              <div
                key={t.title}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (t.href) router.push(t.href);
                  else
                    setToolPicker({
                      title: t.title,
                      desc: t.desc,
                      hash: t.toolHash!,
                    });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (t.href) router.push(t.href);
                    else
                      setToolPicker({
                        title: t.title,
                        desc: t.desc,
                        hash: t.toolHash!,
                      });
                  }
                }}
                className={`card card-surface feature-card ${t.theme}`}
                style={{ cursor: "pointer" }}
              >
                <CardMotif kind={t.motif} />
                <div>
                  <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>{t.title}</h3>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      lineHeight: 1.55,
                    }}
                  >
                    {t.desc}
                  </p>
                </div>
                <span
                  className="link-accent"
                  style={{ fontSize: 13, fontWeight: 600 }}
                >
                  {t.cta}
                </span>
              </div>
            ))}
          </div>
          <ToolPickerModal
            target={toolPicker}
            onClose={() => setToolPicker(null)}
          />
        </section>

        {/* Sectors & Medians */}
        <section className="section-gap card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 24 }}>
              Sectors &amp; Medians
            </h2>
            <div
              style={{
                display: "flex",
                gap: 14,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <Link
                href="/sectors"
                className="link-accent"
                style={{ fontSize: 13 }}
              >
                Interactive Sector Heatmap →
              </Link>
              <Link
                href="/companies"
                className="link-accent"
                style={{ fontSize: 13 }}
              >
                Browse directory →
              </Link>
            </div>
          </div>
          {sectorsQ.isLoading ? (
            <Skeleton height={160} />
          ) : sectorsQ.isError ? (
            <ErrorState
              message={sectorsQ.error.message}
              onRetry={() => sectorsQ.refetch()}
            />
          ) : (
            <div className="grid-4">
              {(sectorsQ.data || []).slice(0, 12).map((s) => {
                const { theme, motif } = getSectorVisualTheme(s.sector);
                return (
                  <Link
                    key={s.sector}
                    href={`/sectors/${s.slug || sectorToSlug(s.sector)}`}
                    className={`card card-surface feature-card ${theme}`}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <CardMotif kind={motif} />
                    <div>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 16,
                          lineHeight: 1.35,
                          marginBottom: 8,
                        }}
                      >
                        {s.sector}
                      </div>
                      <div
                        className="mono"
                        style={{ fontSize: 12, color: "var(--muted)" }}
                      >
                        {formatNumber(s.company_count, grouping)} listed
                        companies
                      </div>
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 12,
                        color: "var(--text-secondary)",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        borderTop: "1px solid var(--border)",
                        paddingTop: 10,
                      }}
                    >
                      <span>
                        P/E {s.avg_pe ? Number(s.avg_pe).toFixed(1) : "—"}
                      </span>
                      <span>
                        ROCE{" "}
                        {s.avg_roce ? `${Number(s.avg_roce).toFixed(1)}%` : "—"}
                      </span>
                      <span style={{ color: "var(--accent)", fontWeight: 700 }}>
                        Study →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Research Blog & Market Mood (Expanded Full-Width Showcase) */}
        <section className="section-gap card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <h2
                className="serif-title"
                style={{ margin: "0 0 4px", fontSize: 26 }}
              >
                Research Blog &amp; Daily Market Mood
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                50+ pictorial equity playbooks and daily market breadth
                intelligence from NSE &amp; BSE filings.
              </p>
            </div>
            <Link
              href="/blog"
              className="btn btn-primary btn-sm"
              style={{ textDecoration: "none" }}
            >
              Explore all 50+ articles →
            </Link>
          </div>

          {(() => {
            const liveArts =
              articlesQ.data && articlesQ.data.length > 0 ? articlesQ.data : [];
            const moodArticle =
              liveArts.find((a) => a.is_daily_mood) || liveArts[0];
            const playbooks = liveArts
              .filter((a) => a.slug !== moodArticle?.slug)
              .slice(0, 6);
            if (articlesQ.isLoading && liveArts.length === 0)
              return <Skeleton height={220} />;
            return (
              <div style={{ display: "grid", gap: 16 }}>
                {moodArticle && (
                  <Card
                    surface
                    style={{ borderLeft: "3px solid var(--accent)" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 14,
                      }}
                    >
                      <div style={{ flex: "1 1 520px" }}>
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                            marginBottom: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <Tag tone="good">Daily Market Mood</Tag>
                          {moodArticle.mood && <Tag>{moodArticle.mood}</Tag>}
                          {moodArticle.read_time && (
                            <span
                              className="mono"
                              style={{ fontSize: 11, color: "var(--muted)" }}
                            >
                              {moodArticle.read_time}
                            </span>
                          )}
                        </div>
                        <h3
                          className="serif-title"
                          style={{ margin: "0 0 6px", fontSize: 21 }}
                        >
                          <Link
                            href={`/blog/${moodArticle.slug}`}
                            style={{ color: "inherit", textDecoration: "none" }}
                          >
                            {moodArticle.title}
                          </Link>
                        </h3>
                        {moodArticle.summary && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              color: "var(--text-secondary)",
                              lineHeight: 1.55,
                            }}
                          >
                            {moodArticle.summary}
                          </p>
                        )}
                      </div>
                      <Link
                        href={`/blog/${moodArticle.slug}`}
                        className="btn btn-primary"
                        style={{ textDecoration: "none" }}
                      >
                        Read Today&apos;s Pulse →
                      </Link>
                    </div>
                  </Card>
                )}

                <div className="grid-3">
                  {playbooks.map((a) => (
                    <Link
                      key={a.slug}
                      href={`/blog/${a.slug}`}
                      className="card card-surface feature-card"
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <div>
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            alignItems: "center",
                            marginBottom: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <Tag>{a.category}</Tag>
                          <span
                            className="mono"
                            style={{
                              fontSize: 10,
                              color: "var(--accent)",
                              fontWeight: 700,
                            }}
                          >
                            OABC
                          </span>
                          {a.read_time && (
                            <span
                              className="mono"
                              style={{ fontSize: 11, color: "var(--muted)" }}
                            >
                              {a.read_time}
                            </span>
                          )}
                        </div>
                        <h3
                          className="serif-title"
                          style={{
                            margin: "0 0 6px",
                            fontSize: 16,
                            lineHeight: 1.35,
                          }}
                        >
                          {a.title}
                        </h3>
                        {a.summary && (
                          <p
                            style={{
                              margin: 0,
                              fontSize: 12,
                              color: "var(--text-secondary)",
                              lineHeight: 1.5,
                            }}
                          >
                            {a.summary}
                          </p>
                        )}
                      </div>
                      <span className="link-accent" style={{ fontSize: 12 }}>
                        Read OABC Playbook →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}
        </section>

        {/* Community Research Discussions (Directly Under Blog & Mood) */}
        <section className="section-gap card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <h2
                className="serif-title"
                style={{ margin: "0 0 4px", fontSize: 24 }}
              >
                Community Research Discussions
              </h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                Ticker-tagged fundamental theses, earnings reviews, and
                valuation debates.
              </p>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <Link
                href="/community"
                className="btn btn-sm btn-primary"
                style={{ textDecoration: "none" }}
              >
                Join Forum (
                {(forumQ.data || []).length > 0 ? "30+ threads" : "Open"}) →
              </Link>
            </div>
          </div>
          {forumQ.isLoading ? (
            <Skeleton height={160} />
          ) : (forumQ.data || []).length === 0 ? (
            <div className="empty-state" style={{ padding: 20 }}>
              <p
                style={{
                  margin: "0 0 10px",
                  fontSize: 13,
                  color: "var(--muted)",
                }}
              >
                Start a fundamental thesis, earnings breakdown, or valuation
                Q&amp;A.
              </p>
              <Link
                href="/community"
                className="btn btn-sm btn-primary"
                style={{ textDecoration: "none" }}
              >
                Open Community Forum →
              </Link>
            </div>
          ) : (
            <div className="grid-3">
              {(forumQ.data || []).slice(0, 6).map((t) => (
                <Link
                  key={t.id}
                  href={`/community/${t.id}`}
                  className="card card-surface feature-card"
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        alignItems: "center",
                        marginBottom: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <Tag>{t.category}</Tag>
                      {t.symbol && (
                        <span
                          className="mono"
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: "var(--accent)",
                          }}
                        >
                          ${t.symbol}
                        </span>
                      )}
                    </div>
                    <h3
                      className="serif-title"
                      style={{
                        margin: "0 0 6px",
                        fontSize: 16,
                        lineHeight: 1.35,
                      }}
                    >
                      {t.title}
                    </h3>
                    {(t as { body?: string }).body && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          lineHeight: 1.5,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {(t as { body?: string }).body}
                      </p>
                    )}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 12,
                      color: "var(--muted)",
                      display: "flex",
                      justifyContent: "space-between",
                      borderTop: "1px solid var(--border)",
                      paddingTop: 10,
                    }}
                  >
                    <span>▲ {t.upvotes} upvotes</span>
                    <span>{t.reply_count} replies →</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Case Files */}
      <section id="case-files" className="band-full band-casefiles">
        <div className="container">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <h2 className="serif-title" style={{ margin: 0, fontSize: 28 }}>
              Case Files: Public Filing Red Flags
            </h2>
            <span style={{ fontSize: 12, color: "#CBD5E1" }}>
              Outcome-led historical studies
            </span>
          </div>
          <div className="grid-3">
            <div
              className="card tool-card"
              style={{
                background: "#111A2E",
                borderColor: "#1E293B",
                color: "#E5E7EB",
              }}
            >
              <div>
                <Tag>Case File | Ownership</Tag>
                <h3
                  style={{
                    margin: "10px 0 8px",
                    fontSize: 16,
                    color: "#FFFFFF",
                  }}
                >
                  Promoter pledge rose from 8% to 41% in six quarters before the
                  price fell 60%
                </h3>
                <p style={{ fontSize: 13, color: "#CBD5E1", margin: 0 }}>
                  Tracking quarterly NSE shareholding pledge disclosures
                  alongside interest coverage.
                </p>
              </div>
              <Link
                href="/company/TCS?study=pledge#shareholding"
                style={{
                  color: "#2DD4BF",
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-block",
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                }}
              >
                Try ownership tracker on TCS →
              </Link>
            </div>
            <div
              className="card tool-card"
              style={{
                background: "#111A2E",
                borderColor: "#1E293B",
                color: "#E5E7EB",
              }}
            >
              <div>
                <Tag>Case File | Cash Flow</Tag>
                <h3
                  style={{
                    margin: "10px 0 8px",
                    fontSize: 16,
                    color: "#FFFFFF",
                  }}
                >
                  Cash flow lagged profit for four straight years before the
                  restatement
                </h3>
                <p style={{ fontSize: 13, color: "#CBD5E1", margin: 0 }}>
                  Comparing cumulative CFO against PAT and Beneish Accruals
                  across annual filings.
                </p>
              </div>
              <Link
                href="/company/INFY?study=beneish#forensics"
                style={{
                  color: "#2DD4BF",
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-block",
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                }}
              >
                Try Beneish M-Score on INFY →
              </Link>
            </div>
            <div
              className="card tool-card"
              style={{
                background: "#111A2E",
                borderColor: "#1E293B",
                color: "#E5E7EB",
              }}
            >
              <div>
                <Tag>Case File | Valuation</Tag>
                <h3
                  style={{
                    margin: "10px 0 8px",
                    fontSize: 16,
                    color: "#FFFFFF",
                  }}
                >
                  Implied 28% 10-year FCF CAGR left zero margin of safety when
                  growth slowed to 11%
                </h3>
                <p style={{ fontSize: 13, color: "#CBD5E1", margin: 0 }}>
                  Using Reverse DCF sensitivity tables to separate expectations
                  from pricing.
                </p>
              </div>
              <Link
                href="/company/ABB?study=rdcf#forensics"
                style={{
                  color: "#2DD4BF",
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-block",
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                }}
              >
                Try Reverse DCF on ABB →
              </Link>
            </div>
          </div>
          <p style={{ marginTop: 14, fontSize: 12, color: "#CBD5E1" }}>
            Educational analysis of public filings, not an investment
            recommendation.
          </p>
        </div>
      </section>

      {/* Digest CTA Band */}
      <section className="band-full band-digest">
        <div className="container">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2
                className="serif-title"
                style={{ margin: "0 0 6px", fontSize: 28, color: "#FFFFFF" }}
              >
                Daily End-of-Day Digest
              </h2>
              <p style={{ margin: 0, color: "#E2E8F0" }}>
                Receive NSE/BSE results, bulk deals, and forensic flags after
                market close.
              </p>
            </div>
            <form
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                flex: "0 1 auto",
              }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (!digestEmail.trim()) return;
                try {
                  const r = await fetch("/api/v1/feed/digest-subscribe", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: digestEmail.trim() }),
                  });
                  if (r.ok) {
                    setDigestMsg(
                      `Subscribed ${digestEmail.trim()} for the daily EOD digest.`,
                    );
                    setDigestEmail("");
                  } else {
                    setDigestMsg("Please enter a valid email address.");
                  }
                } catch {
                  setDigestMsg("Could not subscribe right now.");
                }
              }}
            >
              <input
                type="email"
                required
                aria-label="Email for daily digest"
                placeholder="you@example.com"
                value={digestEmail}
                onChange={(e) => setDigestEmail(e.target.value)}
                style={{
                  height: 44,
                  padding: "0 14px",
                  borderRadius: 6,
                  border: "none",
                  minWidth: 220,
                  flex: "1 1 220px",
                }}
              />
              <button
                type="submit"
                className="btn"
                style={{
                  background: "#0B1220",
                  color: "#FFFFFF",
                  borderColor: "#0B1220",
                  height: 44,
                }}
              >
                Subscribe
              </button>
            </form>
          </div>
          {digestMsg && (
            <p style={{ margin: "10px 0 0", fontSize: 13, color: "#FFFFFF" }}>
              {digestMsg}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
