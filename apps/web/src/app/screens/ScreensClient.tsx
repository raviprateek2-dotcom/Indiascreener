"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api, defaultScreenSort } from "@/lib/api";
import { useAppSettings } from "@/components/Providers";
import { buildCsv, formatNumber } from "@/lib/format";
import {
  relaxFormulaThreshold,
  screenerSelection,
  validateFormulaSyntax,
} from "@/lib/screenerHelpers";
import {
  Card,
  CardMotif,
  DataTable,
  EmptyState,
  ErrorState,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import { ConnectAi } from "@/components/ConnectAi";
import { ResearchModelPicker } from "@/components/ResearchModelPicker";
import { ScreenerReviewDrawer } from "@/components/ScreenerReviewDrawer";
import { DeeperScreenPanel } from "@/components/DeeperScreenPanel";
import { getScreenVisualTheme } from "@/lib/visualThemes";
import {
  HNI_COUNTER_GUIDANCE,
  QUESTION_LABELS,
  PRIMARY_SCREEN_FILTERS,
  SCREENER_4Q_PROFILES,
  calculatePositionSizing,
  evaluateScreenerRowSafety,
  type AudienceModeId,
  type ScreenerQuestionId,
} from "@/lib/screener4q";

const FORMULA_FIELDS = [
  "Market Capitalization",
  "Return on capital employed",
  "Price to Earning",
  "Debt to equity",
  "Return on equity",
  "Sales growth 5yr",
  "Profit growth 5yr",
  "Operating Margin",
  "Dividend Yield",
  "Price to Book",
];

const EXPERTISE_META: Record<
  AudienceModeId,
  {
    level: string;
    audience: string;
    keyFilters: string;
    guardrail: string;
    avoidNote: string;
  }
> = {
  first_time: {
    level: "Beginner · Guarded",
    audience: "New market participants learning safely without noise",
    keyFilters: "Mega-cap > ₹50,000 Cr · D/E < 0.3 · ROE > 15% · 0 < P/E < 40",
    guardrail:
      "Strict 3% max per stock · Keep >= 70% in diversified index/MF funds",
    avoidNote:
      "Blocks micro-caps, high-leverage firms, and loss-making companies",
  },
  mf_migrator: {
    level: "Intermediate · Transition",
    audience: "Mutual fund investors building a direct equity core",
    keyFilters: "MCap > ₹25,000 Cr · ROE > 14% · D/E < 0.5 · Div Yield > 0.5%",
    guardrail:
      "Max 5% per stock (20% sector cap) · Deploy in 3 staggered tranches",
    avoidNote:
      "Trims automatically if a single winner grows past 8% portfolio weight",
  },
  mature_investor: {
    level: "Advanced · Fundamental",
    audience: "Long-term compounder & valuation analysts",
    keyFilters: "ROCE > 15% · D/E < 0.8 · MCap > ₹5,000 Cr · 0 < P/E < 35",
    guardrail: "Exit on M-Score > -1.78, CFO < 70% PAT, or >200 bps OPM drop",
    avoidNote:
      "Not for intraday trading; banks/NBFCs use ROE & P/B instead of ROCE",
  },
  mature_trader: {
    level: "Advanced · Tactical",
    audience: "Active swing & positional EOD participants",
    keyFilters: "MCap > ₹2,000 Cr · Price > ₹50 · ROCE > 10% · Delivery >= 45%",
    guardrail: "1.0% portfolio risk/trade · -8% hard stop or 50-DMA breakdown",
    avoidNote:
      "Uses EOD Bhavcopy & Delivery %; not an intraday tick/scalping terminal",
  },
};

const STEP_BACKGROUNDS: Record<string, string> = {
  role: "linear-gradient(135deg, rgba(11, 18, 32, 0.88) 0%, rgba(15, 118, 110, 0.78) 100%), url('/assets/hero-market-bg.jpg') center / cover no-repeat",
  IDENTIFY:
    "linear-gradient(135deg, rgba(11, 18, 32, 0.90) 0%, rgba(15, 118, 110, 0.80) 100%), url('/assets/sector-watermark.jpg') center / cover no-repeat",
  WHEN_TO_BUY:
    "linear-gradient(135deg, rgba(11, 18, 32, 0.90) 0%, rgba(0, 114, 178, 0.78) 100%), url('/assets/promise-band-bg.jpg') center / cover no-repeat",
  HOW_MUCH:
    "linear-gradient(135deg, rgba(8, 51, 46, 0.92) 0%, rgba(11, 18, 32, 0.86) 100%), url('/assets/promise-band-bg.jpg') center / cover no-repeat",
  WHEN_TO_SELL:
    "linear-gradient(135deg, rgba(17, 24, 39, 0.92) 0%, rgba(127, 29, 29, 0.74) 100%), url('/assets/filings-watermark.jpg') center / cover no-repeat",
  REVIEW:
    "linear-gradient(135deg, rgba(11, 18, 32, 0.90) 0%, rgba(15, 118, 110, 0.82) 100%), url('/assets/filings-watermark.jpg') center / cover no-repeat",
};

type StepPlaybook = {
  headline: string;
  checkpoints: string[];
  avoid: string;
};

const PERSONA_STEP_PLAYBOOKS: Record<
  AudienceModeId,
  Partial<Record<ScreenerQuestionId | "REVIEW", StepPlaybook>>
> = {
  first_time: {
    IDENTIFY: {
      headline: "Stick to resilient mega-cap leaders with clean balance sheets",
      checkpoints: [
        "Market Cap > ₹50,000 Cr ensures institutional coverage & high liquidity.",
        "Debt/Equity < 0.3 keeps interest-rate & insolvency risk near zero.",
        "ROE > 15% confirms proven capital efficiency over business cycles.",
      ],
      avoid:
        "Avoid micro-caps, tip-driven turnaround stories, and loss-making firms.",
    },
    HOW_MUCH: {
      headline: "Protect beginner capital with strict 3% single-stock caps",
      checkpoints: [
        "Keep >= 70% of your equity allocation in diversified Nifty/Index mutual funds.",
        "Cap any single direct stock at 3% of total portfolio (₹15,000 on ₹5L).",
        "Build positions gradually rather than deploying lump sums on day one.",
      ],
      avoid:
        "Never average down blindly into a falling stock exceeding 5% weight.",
    },
    WHEN_TO_SELL: {
      headline: "Simple, non-emotional safety exits",
      checkpoints: [
        "Exit if ROE drops below 10% for two consecutive annual filings.",
        "Review immediately if Debt/Equity climbs above 0.8 or promoter pledge spikes.",
        "Trim back to 3%–5% if one winner balloons past 8% of your portfolio.",
      ],
      avoid:
        "Do not panic-sell on 5% market-wide dips if fundamentals remain intact.",
    },
    REVIEW: {
      headline: "Review quarterly against index benchmarks—ignore daily noise",
      checkpoints: [
        "Compare top 2–4 candidates side by side before buying your first share.",
        "Import your broker CSV in Step 5 once a quarter to check portfolio weight.",
        "Export the shortlist to track thesis health over the next 4 quarters.",
      ],
      avoid:
        "Checking prices every hour leads to over-trading and higher STT/slippage.",
    },
  },
  mf_migrator: {
    IDENTIFY: {
      headline:
        "Bridge from mutual funds to 10–15 high-conviction direct compounders",
      checkpoints: [
        "Focus on ₹25,000 Cr+ cash-generative franchises with ROE > 14%.",
        "Dividend Yield > 0.5% + D/E < 0.5 filters out cash-burning growth traps.",
        "Verify 5Y sales & profit consistency on each candidate’s teardown page.",
      ],
      avoid:
        "Do not replicate a 60-stock mutual fund—over-diversification dilutes alpha.",
    },
    HOW_MUCH: {
      headline: "Core-vs-Satellite sizing with 3 staggered tranches",
      checkpoints: [
        "Cap each stock at 5% (₹25,000 on ₹5L) and any single sector at 20%.",
        "Deploy in 3 equal tranches (1/3 on shortlist, 1/3 post-earnings, 1/3 on dip).",
        "Keep satellite bets under 15% of total direct equity capital.",
      ],
      avoid:
        "Deploying 100% of a stock’s allocation in a single order before earnings.",
    },
    WHEN_TO_SELL: {
      headline: "Rebalance winners & exit thesis deterioration early",
      checkpoints: [
        "Trim back toward 5% if a single winner grows past 8% portfolio weight.",
        "Exit if Beneish M-Score > -1.78 or CFO falls below 70% of Net Profit.",
        "Replace laggards whose 3Y ROCE slips below your MF benchmark.",
      ],
      avoid: 'Holding broken stories just to "break even" on your buy price.',
    },
    REVIEW: {
      headline: "Audit overlap with your existing mutual fund holdings",
      checkpoints: [
        "Use Compare to verify you aren’t holding two identical sector peers.",
        "Upload Zerodha/Groww/CDSL holdings in Step 5 to flag >10% concentration.",
        "Run the Exit-Rule Audit after every quarterly results season.",
      ],
      avoid:
        "Letting direct stocks silently overlap 30%+ with your flexi-cap MF.",
    },
  },
  mature_investor: {
    IDENTIFY: {
      headline:
        "Screen for high-ROCE capital allocators with clean cash conversion",
      checkpoints: [
        "ROCE > 15% + D/E < 0.8 isolates moat businesses compounding without leverage.",
        "MCap > ₹5,000 Cr gives mid-cap growth runway with institutional liquidity.",
        "For Banks/NBFCs, switch lens to ROE & Price/Book rather than ROCE.",
      ],
      avoid:
        "Ignoring working-capital bloat or negative free cash flow behind PAT growth.",
    },
    WHEN_TO_BUY: {
      headline: "Demand valuation comfort & Reverse DCF margin of safety",
      checkpoints: [
        "0 < P/E < 35 avoids paying extreme multiples for mature growth.",
        "Check Reverse DCF on each company page: implied 10Y growth <= 5Y historical CAGR.",
        "Look for P/E at or below peer median during temporary sector drawdowns.",
      ],
      avoid:
        "Chasing 60x+ P/E momentum without verifying earnings acceleration.",
    },
    WHEN_TO_SELL: {
      headline: "Pre-committed forensic & valuation-stretch exit rules",
      checkpoints: [
        "Exit if Beneish M-Score > -1.78 or CFO/PAT drops below 0.7x.",
        "Flag if Operating Margin contracts >200 bps YoY without capacity expansion.",
        "Trim when Reverse DCF implied growth exceeds realistic sector TAM.",
      ],
      avoid:
        'Shifting goalposts from "value buy" to "long-term hold" after a thesis break.',
    },
    REVIEW: {
      headline: "Deep fundamental teardown, peer benchmarking & MCP synthesis",
      checkpoints: [
        "Inspect 10-Year Financials & Forensic Scorecard on top 3 matches.",
        "Copy the Remote MCP prompt to cross-check filings & concalls in Claude.",
        "Run Step 5 Broker Audit to ensure top-5 holdings stay aligned with ROCE quality.",
      ],
      avoid:
        "Skipping peer median comparison before sizing a new core position.",
    },
  },
  mature_trader: {
    IDENTIFY: {
      headline:
        "Filter liquid, institutionally backed stocks for tactical setups",
      checkpoints: [
        "MCap > ₹2,000 Cr & Price > ₹50 filters out illiquid penny-stock noise.",
        "ROCE > 10% provides a fundamental floor against sudden blow-ups.",
        "Delivery % >= 45% confirms genuine accumulation over intraday churn.",
      ],
      avoid: "Trading low-float illiquid scrips with wide bid-ask spreads.",
    },
    WHEN_TO_BUY: {
      headline: "Align EOD trend structure & volume confirmation",
      checkpoints: [
        "Prefer price trading above 50-DMA & 200-DMA with RSI(14) in 50–70 zone.",
        "Check 1D Live & 6M charts for clean higher-low base breakouts.",
        "Avoid entering right ahead of binary quarterly earnings surprises.",
      ],
      avoid:
        "Catching falling knives below declining 200-DMA without base formation.",
    },
    HOW_MUCH: {
      headline: "Risk-normalized sizing: 1.0% max portfolio risk per trade",
      checkpoints: [
        "Position Size = (Portfolio × 1.0% Risk) ÷ Stop Distance %.",
        "With an 8% stop-loss, max allocation caps near 10%–12.5% (bounded at 10%).",
        "Split entries into 2 tranches: initial breakout + follow-through confirmation.",
      ],
      avoid:
        "Sizing up on lower-conviction setups or widening stops after entry.",
    },
    WHEN_TO_SELL: {
      headline: "Non-negotiable hard stops & trend invalidation",
      checkpoints: [
        "Respect -8% hard stop-loss or decisive daily close below 50-DMA.",
        "Scale out 50% at 2R–3R reward-to-risk and trail the rest.",
        "Exit immediately if delivery % collapses on heavy distribution volume.",
      ],
      avoid:
        'Turning a failed short-term swing trade into an unintended "long-term investment".',
    },
    REVIEW: {
      headline: "Audit win-rate, risk caps, and active exposure",
      checkpoints: [
        "Download the CSV with Suggested Cap % to log entry & stop levels.",
        "Use Compare to pick the strongest relative-strength leader in a sector.",
        "Audit open positions in /watchlist to ensure total portfolio heat stays bounded.",
      ],
      avoid:
        "Running 5 correlated stocks in the same sector as separate 1% bets.",
    },
  },
};

type SortKey = "market_cap" | "pe_ratio" | "roce" | "current_price";

function navigateScreen(
  formula: string,
  position?: { mode: AudienceModeId; step: number },
) {
  const query = new URLSearchParams({ formula });
  if (position) {
    query.set("mode", position.mode);
    query.set("step", String(position.step));
  }
  window.history.pushState(null, "", `/screens?${query}`);
}

type InitialResults = {
  formula: string;
  data: Awaited<ReturnType<typeof api.runScreenQuery>>;
  fetchedAt: number;
};

export default function ScreensClient({
  initialResults,
}: {
  initialResults?: InitialResults;
}) {
  const sp = useSearchParams();
  const { grouping } = useAppSettings();
  const {
    profile: initialProfile,
    formula: urlFormula,
    hasSelection,
  } = screenerSelection(sp.get("mode"), sp.get("formula"));
  const urlStepParam = Number(sp.get("step"));

  // Stage: null = Step 0 ("Who are you?"), 0..2 = answering active 3 questions one by one, 3 = Action & Review
  const [roleSelected, setRoleSelected] = useState(hasSelection);
  const [stepIdx, setStepIdx] = useState<number>(
    Number.isFinite(urlStepParam) && urlStepParam >= 0 && urlStepParam <= 3
      ? urlStepParam
      : 0,
  );
  const [audienceMode, setAudienceMode] = useState<AudienceModeId>(
    initialProfile.id,
  );
  const [lastRole, setLastRole] = useState<AudienceModeId | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const reviewDialog = React.useRef<HTMLDialogElement>(null);
  const [reviewRow, setReviewRow] =
    useState<React.ComponentProps<typeof ScreenerReviewDrawer>["row"]>(null);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(
        "indiscreener_4q_role",
      ) as AudienceModeId | null;
      if (saved) setLastRole(saved);
      const tok = readBrowserToken();
      setSessionToken(tok);
      if (tok) {
        fetch("/api/v1/user/preferences", {
          headers: { Authorization: `Bearer ${tok}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((pref) => {
            if (!pref) return;
            if (pref.audienceMode)
              setLastRole(pref.audienceMode as AudienceModeId);
            if (Number(pref.defaultCapitalInr) > 0)
              setPortfolioInr(Number(pref.defaultCapitalInr));
          })
          .catch(() => {});
      }
    } catch {}
  }, []);
  const [draft, setDraft] = useState(urlFormula);
  const [cohortFilter, setCohortFilter] = useState("");
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([]);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showAllMetrics, setShowAllMetrics] = useState(false);
  const [metricQuery, setMetricQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>(defaultScreenSort);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("indiscreener_screens_restore");
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        formula?: string;
        sortBy?: SortKey;
        cohortFilter?: string;
        scrollY?: number;
      };
      if (saved.formula === urlFormula) {
        if (saved.sortBy) setSortBy(saved.sortBy);
        if (typeof saved.cohortFilter === "string")
          setCohortFilter(saved.cohortFilter);
        if (typeof saved.scrollY === "number" && saved.scrollY > 0) {
          requestAnimationFrame(() => window.scrollTo(0, saved.scrollY!));
        }
      }
    } catch {}
  }, [urlFormula]);

  useEffect(() => {
    const saveState = () => {
      try {
        sessionStorage.setItem(
          "indiscreener_screens_restore",
          JSON.stringify({
            formula: urlFormula,
            sortBy,
            cohortFilter,
            scrollY: window.scrollY,
          }),
        );
      } catch {}
    };
    window.addEventListener("pagehide", saveState);
    return () => {
      saveState();
      window.removeEventListener("pagehide", saveState);
    };
  }, [urlFormula, sortBy, cohortFilter]);
  const [portfolioInr, setPortfolioInr] = useState(500_000);
  const [riskPct, setRiskPct] = useState(
    initialProfile.sizingDefaults.riskPerTradePct,
  );
  const [stopPct, setStopPct] = useState(
    initialProfile.sizingDefaults.defaultStopPct,
  );
  const [maxCapPct, setMaxCapPct] = useState(
    initialProfile.sizingDefaults.maxPositionPct,
  );
  const [allocationSleeve, setAllocationSleeve] = useState<
    "core" | "satellite"
  >("core");
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [showHniNote, setShowHniNote] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveAlert, setSaveAlert] = useState(true);
  const [saveStatus, setSaveStatus] = useState<{
    tone: "ok" | "err";
    msg: string;
    id?: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const syntaxWarning = validateFormulaSyntax(draft);
  const activeProfile =
    SCREENER_4Q_PROFILES.find((p) => p.id === audienceMode) ??
    SCREENER_4Q_PROFILES[0]!;
  const activeQuestions = activeProfile.questionsAnswered; // 3 questions
  const currentQuestion: ScreenerQuestionId | "REVIEW" =
    stepIdx < activeQuestions.length ? activeQuestions[stepIdx]! : "REVIEW";

  const sleeveCaps = activeProfile.sizingDefaults.allocationCaps;
  const limitPct = sleeveCaps
    ? sleeveCaps[allocationSleeve]
    : activeProfile.sizingDefaults.maxPositionPct;
  const sizingPreview = calculatePositionSizing({
    portfolioValueInr: portfolioInr,
    riskPct,
    stopLossPct: stopPct,
    maxPositionPct: Math.min(maxCapPct, limitPct),
    tranches: activeProfile.sizingDefaults.tranches,
  });

  const selectAudienceMode = (id: AudienceModeId) => {
    const prof = SCREENER_4Q_PROFILES.find((p) => p.id === id);
    if (!prof) return;
    setAudienceMode(id);
    setAllocationSleeve("core");
    setLastRole(id);
    try {
      localStorage.setItem("indiscreener_4q_role", id);
      const tok = readBrowserToken();
      if (tok) {
        fetch("/api/v1/user/preferences", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tok}`,
          },
          body: JSON.stringify({
            audienceMode: id,
            defaultCapitalInr: portfolioInr,
            riskPerTradePct: prof.sizingDefaults.riskPerTradePct,
            maxPositionPct: prof.sizingDefaults.maxPositionPct,
          }),
        }).catch(() => {});
      }
    } catch {}
    setRiskPct(prof.sizingDefaults.riskPerTradePct);
    setStopPct(prof.sizingDefaults.defaultStopPct);
    setMaxCapPct(prof.sizingDefaults.maxPositionPct);
    setDraft(prof.defaultFormula);
    setRoleSelected(true);
    setStepIdx(0);
    navigateScreen(prof.defaultFormula);
  };

  const mcpPromptText = `Use Indiscreener MCP (/mcp) with tool run_stock_screener for ${activeProfile.label} mode (${activeQuestions.map((q) => QUESTION_LABELS[q]).join(", ")}).\nFormula: ${urlFormula}\nSizing cap: ${sizingPreview.allocationPctOfPortfolio}% (₹${sizingPreview.recommendedAllocationInr.toLocaleString("en-IN")}).\nApply exit checks: ${activeProfile.exitRules.join(" | ")}`;

  const handleCopyMcpPrompt = async () => {
    try {
      await navigator.clipboard.writeText(mcpPromptText);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1800);
    } catch {}
  };

  const handleSaveScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = readBrowserToken();
    if (!token) {
      setSaveStatus({
        tone: "err",
        msg: "Sign in first to save screens and enable 20:00 IST alerts.",
      });
      return;
    }
    const name = (saveName || `${activeProfile.label} Screen`).trim();
    setSaving(true);
    setSaveStatus(null);
    try {
      const r = await fetch("/api/v1/screener/saved", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name,
          description: activeProfile.summary,
          formula: draft.trim(),
          alertsEnabled: saveAlert,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        id?: number;
        error?: string;
      };
      if (!r.ok) {
        setSaveStatus({
          tone: "err",
          msg: j.error || `Failed to save (HTTP ${r.status})`,
        });
      } else {
        setSaveStatus({
          tone: "ok",
          msg: `Saved "${name}"${saveAlert ? " with 20:00 IST daily alerts enabled" : ""}.`,
          id: j.id,
        });
        setSaveName("");
      }
    } catch {
      setSaveStatus({ tone: "err", msg: "Network error while saving screen." });
    } finally {
      setSaving(false);
    }
  };

  const metricsCatalogQ = useQuery({
    queryKey: ["screener-metrics-catalog"],
    enabled: showAllMetrics,
    queryFn: async () => {
      const r = await fetch("/api/v1/screener/metrics");
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<
        Array<{
          alias: string;
          displayName: string;
          description: string;
          unit: string;
          dataType: string;
        }>
      >;
    },
  });

  const savedQ = useQuery({
    queryKey: ["saved-screens"],
    queryFn: api.getSavedScreens,
  });
  const seed =
    initialResults?.formula === urlFormula && sortBy === defaultScreenSort
      ? initialResults
      : undefined;
  const runQ = useQuery({
    queryKey: ["screen-run", urlFormula, sortBy],
    queryFn: ({ signal }) => api.runScreenQuery(urlFormula, sortBy, { signal }),
    enabled: roleSelected,
    initialData: seed?.data,
    initialDataUpdatedAt: seed?.fetchedAt,
    retry: false,
  });

  const sortedResults = useMemo(() => {
    const base = cohortFilter.trim()
      ? (runQ.data?.results || []).filter(
          (r) =>
            r.symbol
              .toLowerCase()
              .includes(cohortFilter.trim().toLowerCase()) ||
            r.name.toLowerCase().includes(cohortFilter.trim().toLowerCase()),
        )
      : [...(runQ.data?.results || [])];
    return base;
  }, [runQ.data, cohortFilter]);

  const toggleCompareSymbol = (sym: string) => {
    setSelectedSymbols((prev) =>
      prev.includes(sym)
        ? prev.filter((s) => s !== sym)
        : prev.length < 4
          ? [...prev, sym]
          : prev,
    );
  };

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    const f = draft.trim();
    if (!f || validateFormulaSyntax(f)) return;
    navigateScreen(f);
  };

  const relaxFormula = () => {
    const next = relaxFormulaThreshold(urlFormula);
    if (next === urlFormula) return;
    setDraft(next);
    navigateScreen(next);
  };

  const exportCsv = () => {
    if (!sortedResults.length) return;
    const csv = buildCsv(
      [
        "Symbol",
        "Company",
        "Price",
        "Market Cap Cr",
        "P/E",
        "ROCE %",
        "Suggested Cap %",
      ],
      sortedResults.map((r) => [
        r.symbol,
        r.name,
        r.current_price,
        r.market_cap,
        r.pe_ratio,
        r.roce,
        `${sizingPreview.allocationPctOfPortfolio}%`,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "indiscreener-screen.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const primaryExitRule =
    activeProfile.exitRules[0] || "Monitor quarterly filings";

  // ============================================================
  // STAGE 0: "WHO ARE YOU?" AUDIENCE SELECTION HERO WITH BG IMAGE
  // ============================================================
  if (!roleSelected) {
    return (
      <div className="screener-flow">
        <section
          style={{
            background: STEP_BACKGROUNDS.role,
            color: "#FFFFFF",
            padding: "52px 0 44px",
            borderBottom: "3px solid var(--accent)",
          }}
        >
          <div className="container">
            <div style={{ maxWidth: 760, marginBottom: 24 }}>
              <span
                className="mono"
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#2DD4BF",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Step 0 · Choose Who You Are
              </span>
              <h1
                className="serif-title"
                style={{
                  margin: "8px 0 10px",
                  fontSize: "clamp(28px, 4vw, 42px)",
                  color: "#FFFFFF",
                  lineHeight: 1.15,
                }}
              >
                First, tell us how you invest. We&apos;ll guide you one question
                at a time.
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: 15,
                  color: "#E2E8F0",
                  lineHeight: 1.55,
                }}
              >
                Pick the profile closest to your experience level. Each workflow
                guides you through three decisions for screening NSE/BSE
                companies.
              </p>
            </div>

            <div className="role-journey-grid">
              {SCREENER_4Q_PROFILES.map((p, idx) => {
                const meta = EXPERTISE_META[p.id];
                const roleBgMap = [
                  "url('/assets/sector-watermark.jpg')",
                  "url('/assets/promise-band-bg.jpg')",
                  "url('/assets/filings-watermark.jpg')",
                  "url('/assets/hero-market-bg.jpg')",
                ];
                const motifMap = ["shield", "layers", "trend", "bolt"];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectAudienceMode(p.id)}
                    className="role-journey-card"
                    style={
                      {
                        "--role-bg": roleBgMap[idx % roleBgMap.length],
                      } as React.CSSProperties
                    }
                  >
                    <div style={{ display: "grid", gap: 10 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <span
                            className="role-journey-node"
                            aria-hidden="true"
                          >
                            0{idx + 1}
                          </span>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              color: "#2DD4BF",
                            }}
                          >
                            <CardMotif
                              kind={motifMap[idx % motifMap.length]!}
                            />
                            <span
                              className="mono"
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {meta.level}
                            </span>
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background:
                              lastRole === p.id
                                ? "rgba(45, 212, 191, 0.20)"
                                : "rgba(255, 255, 255, 0.08)",
                            border:
                              lastRole === p.id
                                ? "1px solid rgba(45, 212, 191, 0.55)"
                                : "1px solid rgba(255, 255, 255, 0.14)",
                            color: lastRole === p.id ? "#5EEAD4" : "#CBD5E1",
                          }}
                        >
                          {lastRole === p.id ? "★ Last Used" : p.fitTier}
                        </span>
                      </div>

                      <div>
                        <div
                          style={{
                            fontSize: 21,
                            fontWeight: 700,
                            lineHeight: 1.2,
                          }}
                        >
                          {p.label}
                        </div>
                        <div
                          style={{
                            fontSize: 13.5,
                            color: "#E2E8F0",
                            marginTop: 4,
                            lineHeight: 1.5,
                          }}
                        >
                          {meta.audience}
                        </div>
                      </div>

                      <div
                        className="role-journey-path"
                        aria-label="3-step question path"
                      >
                        {p.questionsAnswered.map((q, qIdx) => (
                          <React.Fragment key={q}>
                            <span className="role-journey-step-pill">
                              {QUESTION_LABELS[q]}
                            </span>
                            {qIdx < p.questionsAnswered.length - 1 && (
                              <span
                                className="role-journey-arrow"
                                aria-hidden="true"
                              >
                                →
                              </span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        paddingTop: 12,
                        borderTop: "1px dashed rgba(255, 255, 255, 0.16)",
                      }}
                    >
                      <span style={{ fontSize: 12, color: "#CBD5E1" }}>
                        <strong style={{ color: "#FFFFFF" }}>Guardrail:</strong>{" "}
                        {meta.guardrail}
                      </span>
                      <span
                        className="role-journey-cta"
                        style={{ flexShrink: 0 }}
                      >
                        Start as {p.label} →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 20,
              }}
            >
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  color: "#FFFFFF",
                  borderColor: "rgba(255,255,255,0.28)",
                }}
                onClick={() => setShowHniNote((v) => !v)}
              >
                {showHniNote ? "Hide HNI Note" : "Time-Poor HNI? Read Boundary"}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  color: "#FFFFFF",
                  borderColor: "rgba(255,255,255,0.28)",
                }}
                onClick={() => {
                  setRoleSelected(true);
                  setStepIdx(0);
                }}
              >
                Skip to Full Formula Screener →
              </button>
            </div>

            {showHniNote && (
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 14px",
                  borderRadius: 8,
                  background: "rgba(11, 18, 32, 0.86)",
                  border: "1px solid rgba(255,255,255,0.2)",
                  fontSize: 12,
                  color: "#E2E8F0",
                }}
              >
                <strong>
                  {HNI_COUNTER_GUIDANCE.segment} ({HNI_COUNTER_GUIDANCE.stance}
                  ):
                </strong>{" "}
                {HNI_COUNTER_GUIDANCE.message}
              </div>
            )}
          </div>
        </section>

        {savedQ.data && savedQ.data.length > 0 && (
          <div
            className="container"
            style={{ paddingTop: 28, paddingBottom: 48 }}
          >
            <h2
              className="serif-title"
              style={{ fontSize: 20, marginBottom: 12 }}
            >
              Or Jump Straight to a Prebuilt Screen
            </h2>
            <div className="grid-3">
              {savedQ.data.slice(0, 6).map((s) => {
                const { theme, motif } = getScreenVisualTheme(s.name);
                return (
                  <Link
                    key={s.id}
                    href={`/screens/${s.id}`}
                    className={`card card-surface feature-card ${theme}`}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <CardMotif kind={motif} />
                    <div>
                      <Tag>Saved Screen</Tag>
                      <h3 style={{ margin: "10px 0 6px", fontSize: 16 }}>
                        {s.name}
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 12,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {s.description || s.formula}
                      </p>
                    </div>
                    <span className="link-accent" style={{ fontSize: 12 }}>
                      Run screen →
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================
  // STAGES 1..4: GUIDED ONE-BY-ONE QUESTION FLOW WITH BACKGROUNDS
  // ============================================================
  const activeRuleText =
    currentQuestion === "REVIEW"
      ? "Review your screened candidates, sizing cap, exit rules, and export or audit your broker holdings."
      : activeProfile.questionRules.find((r) => r.question === currentQuestion)
          ?.rule || activeProfile.summary;

  const stepHeading =
    currentQuestion === "REVIEW"
      ? "Step 4 · Action Plan & Portfolio Review"
      : `Step ${stepIdx + 1} of ${activeQuestions.length} · ${QUESTION_LABELS[currentQuestion]}`;

  return (
    <div className="screener-flow">
      {/* Contextual Visual Banner for the Current Question */}
      <section
        className="screener-question-banner"
        style={{
          background:
            STEP_BACKGROUNDS[currentQuestion] || STEP_BACKGROUNDS.role,
          color: "#FFFFFF",
          padding: "28px 0 24px",
          borderBottom: "3px solid var(--accent)",
        }}
      >
        <div className="container">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginBottom: 14,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span
                className="mono"
                style={{ fontSize: 12, fontWeight: 700, color: "#2DD4BF" }}
              >
                {EXPERTISE_META[audienceMode].level} · {activeProfile.label}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  color: "#FFFFFF",
                  borderColor: "rgba(255,255,255,0.28)",
                  fontSize: 11,
                }}
                onClick={() => setRoleSelected(false)}
              >
                Change Role
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setReviewRow(null);
                  reviewDialog.current?.showModal();
                }}
              >
                Rules &amp; Sizing
              </button>
              <ConnectAi sessionToken={sessionToken} />
              <ResearchModelPicker
                target={
                  runQ.data?.total
                    ? { kind: "screen", formula: urlFormula }
                    : null
                }
              />
            </div>

            {/* Stepper Progress Pills */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {activeQuestions.map((q, idx) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: stepIdx === idx ? 700 : 500,
                    cursor: "pointer",
                    border:
                      stepIdx === idx
                        ? "1px solid #2DD4BF"
                        : "1px solid rgba(255,255,255,0.25)",
                    background:
                      stepIdx === idx ? "#0F766E" : "rgba(11,18,32,0.5)",
                    color: "#FFFFFF",
                  }}
                >
                  {idx + 1}. {QUESTION_LABELS[q].replace(/^\d+\.\s*/, "")}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setStepIdx(activeQuestions.length)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: stepIdx === activeQuestions.length ? 700 : 500,
                  cursor: "pointer",
                  border:
                    stepIdx === activeQuestions.length
                      ? "1px solid #2DD4BF"
                      : "1px solid rgba(255,255,255,0.25)",
                  background:
                    stepIdx === activeQuestions.length
                      ? "#0F766E"
                      : "rgba(11,18,32,0.5)",
                  color: "#FFFFFF",
                }}
              >
                4. Action &amp; Review
              </button>
            </div>
          </div>

          <h1
            className="serif-title"
            style={{
              margin: "0 0 6px",
              fontSize: "clamp(22px, 3vw, 32px)",
              color: "#FFFFFF",
            }}
          >
            {stepHeading}
          </h1>
          <p
            style={{
              margin: "0 0 14px",
              fontSize: 14,
              color: "#E2E8F0",
              maxWidth: 760,
            }}
          >
            {activeRuleText}
          </p>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            {stepIdx > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                style={{
                  background: "rgba(255,255,255,0.12)",
                  color: "#FFFFFF",
                  borderColor: "rgba(255,255,255,0.3)",
                }}
                onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
              >
                ← Previous Question
              </button>
            )}
            {stepIdx < activeQuestions.length && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  setStepIdx((s) => Math.min(activeQuestions.length, s + 1))
                }
              >
                {stepIdx + 1 < activeQuestions.length
                  ? `Next: ${QUESTION_LABELS[activeQuestions[stepIdx + 1]!]} →`
                  : "Next: Action & Review →"}
              </button>
            )}
            <span className="mono screener-match-count" role="status">
              {runQ.data
                ? runQ.data.universeTotal !== undefined &&
                  runQ.data.total !== undefined
                  ? `${formatNumber(runQ.data.total, grouping, 0)} of ${formatNumber(runQ.data.universeTotal, grouping, 0)} stocks matched`
                  : `${formatNumber(runQ.data.total ?? sortedResults.length, grouping, 0)} stocks matched`
                : runQ.isError
                  ? "Match count unavailable."
                  : "Loading matches…"}
            </span>
          </div>
        </div>
      </section>

      <div
        className="container"
        style={{ paddingTop: 24, paddingBottom: 48, display: "grid", gap: 18 }}
      >
        {/* PERSONA-TAILORED STEP PLAYBOOK */}
        {(() => {
          const playbook =
            PERSONA_STEP_PLAYBOOKS[audienceMode]?.[currentQuestion];
          if (!playbook) return null;
          return (
            <Card surface>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <div>
                  <span
                    className="mono"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "var(--accent)",
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                    }}
                  >
                    {activeProfile.label} Playbook
                  </span>
                  <h2
                    style={{ margin: "2px 0 0", fontSize: 16, fontWeight: 700 }}
                  >
                    {playbook.headline}
                  </h2>
                </div>
                <Tag tone="neutral">{EXPERTISE_META[audienceMode].level}</Tag>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: 10,
                }}
              >
                {playbook.checkpoints.map((cp, i) => (
                  <div
                    key={i}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      background: "var(--bg)",
                      border: "1px solid var(--border)",
                      fontSize: 12.5,
                      lineHeight: 1.5,
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: "var(--positive)",
                        marginRight: 6,
                      }}
                    >
                      ✓
                    </span>
                    {cp}
                  </div>
                ))}
              </div>
              <div
                style={{
                  marginTop: 10,
                  padding: "8px 12px",
                  borderRadius: 8,
                  background: "rgba(180, 83, 9, 0.08)",
                  border: "1px solid rgba(180, 83, 9, 0.25)",
                  fontSize: 12,
                  color: "var(--text-secondary)",
                }}
              >
                <strong style={{ color: "var(--warning)" }}>
                  Trap to avoid:
                </strong>{" "}
                {playbook.avoid}
              </div>
            </Card>
          );
        })()}

        {/* QUESTION-SPECIFIC INTERACTIVE WORKSPACE */}
        {(currentQuestion === "IDENTIFY" ||
          currentQuestion === "WHEN_TO_BUY") && (
          <Card>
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
                  {currentQuestion === "IDENTIFY"
                    ? "Universe Selection & Quality Filters"
                    : "Valuation Comfort & Entry Timing"}
                </strong>
                <div
                  style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}
                >
                  {activeProfile.edgeCaseNote}
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <select
                  aria-label="Sort results by"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  style={{
                    height: 32,
                    padding: "0 8px",
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                >
                  <option value="market_cap">Sort: Market Cap</option>
                  <option value="pe_ratio">Sort: Lowest P/E</option>
                  <option value="roce">Sort: Highest ROCE</option>
                  <option value="current_price">Sort: Price</option>
                </select>
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => setShowMoreFilters((v) => !v)}
                >
                  {showMoreFilters ? "Hide more filters" : "+ More Filters"}
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                alignItems: "center",
                marginTop: 6,
              }}
            >
              <span
                style={{
                  fontSize: 11.5,
                  color: "var(--muted)",
                  fontWeight: 600,
                }}
              >
                Quick focus:
              </span>
              {PRIMARY_SCREEN_FILTERS[audienceMode].map((tweak) => (
                <button
                  key={tweak.label}
                  type="button"
                  className="btn-chip"
                  onClick={() => {
                    const clause = `(${tweak.clause})`;
                    const next = draft.includes(clause)
                      ? draft
                      : draft.trim()
                        ? `(${draft.trim()}) AND ${clause}`
                        : clause;
                    setDraft(next);
                    navigateScreen(next, { mode: audienceMode, step: stepIdx });
                  }}
                >
                  + {tweak.label}
                </button>
              ))}
            </div>

            {showMoreFilters && (
              <form
                onSubmit={handleRun}
                style={{
                  display: "grid",
                  gap: 10,
                  paddingTop: 10,
                  borderTop: "1px solid var(--border)",
                }}
              >
                <textarea
                  id="formulaInput"
                  aria-label="Screening Formula"
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 12,
                    fontFamily: "var(--font-mono)",
                    fontSize: 13,
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>
                    Insert field:
                  </span>
                  {FORMULA_FIELDS.map((field) => (
                    <button
                      key={field}
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        setDraft((prev) =>
                          prev.trim()
                            ? `${prev.trim()} AND ${field} > 10`
                            : `${field} > 10`,
                        )
                      }
                    >
                      + {field}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn-chip"
                    onClick={() => setShowAllMetrics((v) => !v)}
                  >
                    {showAllMetrics
                      ? "Hide Metric Catalog"
                      : "Browse All Metrics ▾"}
                  </button>
                </div>
                {showAllMetrics && (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    <input
                      type="text"
                      placeholder="Filter supported formula metrics (e.g. ROCE, Debt, Sales)..."
                      value={metricQuery}
                      onChange={(e) => setMetricQuery(e.target.value)}
                      style={{
                        width: "100%",
                        maxWidth: 360,
                        height: 32,
                        padding: "0 10px",
                        marginBottom: 8,
                        borderRadius: 6,
                        border: "1px solid var(--border-strong)",
                        background: "var(--bg)",
                        color: "var(--text)",
                        fontSize: 12,
                      }}
                    />
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                        maxHeight: 150,
                        overflowY: "auto",
                      }}
                    >
                      {Array.from(
                        new Map(
                          (metricsCatalogQ.data || []).map((m) => [
                            m.displayName,
                            m,
                          ]),
                        ).values(),
                      )
                        .filter((m) => {
                          const q = metricQuery.trim().toLowerCase();
                          return (
                            !q ||
                            m.displayName.toLowerCase().includes(q) ||
                            m.alias.toLowerCase().includes(q)
                          );
                        })
                        .map((m) => (
                          <button
                            key={m.alias}
                            type="button"
                            className="btn-chip"
                            onClick={() =>
                              setDraft((prev) =>
                                prev.trim()
                                  ? `${prev.trim()} AND ${m.displayName} > 0`
                                  : `${m.displayName} > 0`,
                              )
                            }
                          >
                            + {m.displayName}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
                {syntaxWarning && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--warning)",
                      fontWeight: 600,
                    }}
                  >
                    Syntax hint: {syntaxWarning}
                  </div>
                )}
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={Boolean(syntaxWarning)}
                  >
                    Apply Formula
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setDraft(activeProfile.defaultFormula);
                      navigateScreen(activeProfile.defaultFormula);
                    }}
                  >
                    Reset Role Default
                  </button>
                </div>
              </form>
            )}
          </Card>
        )}

        {currentQuestion === "HOW_MUCH" && (
          <Card>
            <strong style={{ fontSize: 16 }}>
              3. How Much to Buy · Bounded Position Sizing
            </strong>
            <p
              style={{
                margin: "4px 0 12px",
                fontSize: 13,
                color: "var(--muted)",
              }}
            >
              {activeProfile.sizingDefaults.guidance}
            </p>
            {sleeveCaps && (
              <label>
                Allocation{" "}
                <select
                  value={allocationSleeve}
                  onChange={(e) => {
                    const sleeve =
                      e.target.value === "satellite" ? "satellite" : "core";
                    setAllocationSleeve(sleeve);
                    setMaxCapPct(sleeveCaps[sleeve]);
                  }}
                >
                  <option value="core">Core (max {sleeveCaps.core}%)</option>
                  <option value="satellite">
                    Satellite (max {sleeveCaps.satellite}%)
                  </option>
                </select>
              </label>
            )}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 12,
              }}
            >
              <label style={{ fontSize: 12 }}>
                Portfolio Value (₹)
                <input
                  type="number"
                  min={1000}
                  step={10000}
                  value={portfolioInr}
                  onChange={(e) => setPortfolioInr(Number(e.target.value) || 0)}
                  style={{
                    width: "100%",
                    height: 36,
                    padding: "0 10px",
                    marginTop: 4,
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Max Position Cap (%)
                <input
                  type="number"
                  min={1}
                  max={limitPct}
                  step={0.5}
                  value={maxCapPct}
                  onChange={(e) => setMaxCapPct(Number(e.target.value) || 1)}
                  style={{
                    width: "100%",
                    height: 36,
                    padding: "0 10px",
                    marginTop: 4,
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Risk Budget (%)
                <input
                  type="number"
                  min={0.1}
                  max={5}
                  step={0.1}
                  value={riskPct}
                  onChange={(e) => setRiskPct(Number(e.target.value) || 0.5)}
                  style={{
                    width: "100%",
                    height: 36,
                    padding: "0 10px",
                    marginTop: 4,
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
              <label style={{ fontSize: 12 }}>
                Stop Distance (%)
                <input
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={stopPct}
                  onChange={(e) => setStopPct(Number(e.target.value) || 5)}
                  style={{
                    width: "100%",
                    height: 36,
                    padding: "0 10px",
                    marginTop: 4,
                    borderRadius: 6,
                    border: "1px solid var(--border-strong)",
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
            </div>
            <div
              className="mono"
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 8,
                background: "var(--surface)",
                border: "1px solid var(--border)",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              Recommended Cap: ₹
              {formatNumber(
                sizingPreview.recommendedAllocationInr,
                grouping,
                0,
              )}{" "}
              ({sizingPreview.allocationPctOfPortfolio}% of portfolio)
              {activeProfile.sizingDefaults.tranches > 1
                ? ` · ₹${formatNumber(sizingPreview.perTrancheInr, grouping, 0)} per tranche (${activeProfile.sizingDefaults.tranches}x)`
                : ""}
            </div>
          </Card>
        )}

        {currentQuestion === "WHEN_TO_SELL" && (
          <Card>
            <strong style={{ fontSize: 16 }}>
              4. When to Sell · Pre-Committed Exit &amp; Thesis-Break Rules
            </strong>
            <p
              style={{
                margin: "4px 0 12px",
                fontSize: 13,
                color: "var(--muted)",
              }}
            >
              Commit to objective exit rules before entering a stock, and save
              this screen for 20:00 IST daily monitoring.
            </p>
            <ul
              style={{
                margin: "0 0 14px",
                paddingLeft: 20,
                fontSize: 13,
                display: "grid",
                gap: 6,
                color: "var(--text-secondary)",
              }}
            >
              {activeProfile.exitRules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSaveOpen((v) => !v)}
              >
                {saveOpen
                  ? "Close Save & Alert"
                  : "Save Screen & Enable 20:00 IST Alert"}
              </button>
            </div>
            {saveOpen && (
              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <input
                    type="text"
                    placeholder={`${activeProfile.label} Screen`}
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    style={{
                      height: 34,
                      padding: "0 10px",
                      borderRadius: 6,
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg)",
                      color: "var(--text)",
                      minWidth: 220,
                      flex: "1 1 220px",
                    }}
                  />
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={saveAlert}
                      onChange={(e) => setSaveAlert(e.target.checked)}
                    />
                    Enable 20:00 IST daily alert
                  </label>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving || Boolean(syntaxWarning)}
                    onClick={handleSaveScreen}
                  >
                    {saving ? "Saving..." : "Save Screen"}
                  </button>
                </div>
                {saveStatus && (
                  <div
                    style={{
                      fontSize: 12,
                      color:
                        saveStatus.tone === "ok"
                          ? "var(--positive)"
                          : "var(--negative)",
                    }}
                  >
                    {saveStatus.msg}{" "}
                    {saveStatus.tone === "err" &&
                      saveStatus.msg.includes("Sign in") && (
                        <Link
                          href="/login?redirect=/screens"
                          className="link-accent"
                        >
                          Sign in →
                        </Link>
                      )}
                    {saveStatus.id && (
                      <Link
                        href={`/screens/${saveStatus.id}`}
                        className="link-accent"
                      >
                        Open screen →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

        {currentQuestion === "REVIEW" && (
          <Card>
            <strong style={{ fontSize: 16 }}>
              Step 4 · Action Plan, Broker Audit &amp; Remote MCP
            </strong>
            <p
              style={{
                margin: "4px 0 14px",
                fontSize: 13,
                color: "var(--muted)",
              }}
            >
              You have completed all 3 questions for{" "}
              <strong>{activeProfile.label}</strong>. Use these tools to
              execute, compare, or audit your holdings:
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 10,
              }}
            >
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <strong style={{ fontSize: 13 }}>Compare Top Picks</strong>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    margin: "4px 0 8px",
                  }}
                >
                  Tick 2–4 stocks below to compare ratios &amp; 1Y relative
                  price.
                </div>
                {selectedSymbols.length >= 2 ? (
                  <Link
                    href={`/compare?symbols=${encodeURIComponent(selectedSymbols.join(","))}`}
                    className="btn btn-primary btn-sm"
                    style={{ textDecoration: "none" }}
                  >
                    Compare ({selectedSymbols.length}) →
                  </Link>
                ) : (
                  <Link
                    href="/compare"
                    className="link-accent"
                    style={{ fontSize: 12 }}
                  >
                    Open Compare →
                  </Link>
                )}
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <strong style={{ fontSize: 13 }}>
                  Step 5 · Broker Holdings Audit
                </strong>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    margin: "4px 0 8px",
                  }}
                >
                  Import Zerodha, Groww, Upstox, Dhan, or CDSL CSV to check
                  thesis health.
                </div>
                <Link
                  href="/watchlist"
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: "none" }}
                >
                  Audit Holdings →
                </Link>
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <strong style={{ fontSize: 13 }}>
                  BYO-LLM · Remote MCP (/mcp)
                </strong>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    margin: "4px 0 8px",
                  }}
                >
                  Copy this prompt into Claude or any MCP client connected to
                  /mcp.
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleCopyMcpPrompt}
                >
                  {copiedMcp ? "✓ Copied MCP Prompt" : "Copy MCP Prompt"}
                </button>
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <strong style={{ fontSize: 13 }}>Export Screened List</strong>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    margin: "4px 0 8px",
                  }}
                >
                  Download all {sortedResults.length} matches with Suggested Cap
                  %.
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={exportCsv}
                  disabled={sortedResults.length === 0}
                >
                  Download CSV
                </button>
              </div>
            </div>
          </Card>
        )}

        {/* LIVE MATCHING EQUITIES TABLE (ALWAYS ACCESSIBLE BELOW THE CURRENT QUESTION) */}
        <section>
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
            <h2 className="serif-title" style={{ fontSize: 20, margin: 0 }}>
              Matching Equities ({sortedResults.length} shown)
            </h2>
            {selectedSymbols.length >= 2 && (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Link
                  href={`/compare?symbols=${encodeURIComponent(selectedSymbols.join(","))}`}
                  className="btn btn-primary btn-sm"
                  style={{ textDecoration: "none" }}
                >
                  Compare Selected ({selectedSymbols.length}) →
                </Link>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setSelectedSymbols([])}
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {runQ.isLoading ? (
            <Skeleton height={240} />
          ) : runQ.isError ? (
            <ErrorState
              title="Query Error"
              message={runQ.error.message}
              onRetry={() => runQ.refetch()}
            />
          ) : !runQ.data || sortedResults.length === 0 ? (
            <EmptyState
              title={
                cohortFilter.trim() && runQ.data?.results.length
                  ? "No displayed equities match this search"
                  : "No equities matched"
              }
              message={
                cohortFilter.trim() && runQ.data?.results.length
                  ? "Clear the search to see the formula results."
                  : "Your formula returned zero matches. Relax a numeric threshold or switch audience mode."
              }
              action={
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={
                    cohortFilter.trim() && runQ.data?.results.length
                      ? () => setCohortFilter("")
                      : relaxFormula
                  }
                >
                  {cohortFilter.trim() && runQ.data?.results.length
                    ? "Clear search"
                    : "Relax threshold automatically"}
                </button>
              }
            />
          ) : (
            <>
              <DeeperScreenPanel
                formula={urlFormula}
                results={sortedResults}
                totalMatches={runQ.data.total}
                onApplyFormula={(next) => {
                  setDraft(next);
                  navigateScreen(next);
                }}
                cohortFilter={cohortFilter}
                onCohortFilterChange={setCohortFilter}
              />
              <DataTable
                data={sortedResults}
                columns={[
                  {
                    header: "Company",
                    accessorKey: "symbol",
                    cell: (i) => {
                      const symbol = String(i.getValue());
                      const selected = selectedSymbols.includes(symbol);
                      return (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            disabled={!selected && selectedSymbols.length >= 4}
                            aria-label={`Select ${symbol} for comparison`}
                            onChange={() => toggleCompareSymbol(symbol)}
                          />
                          <div>
                            <Link
                              href={`/company/${encodeURIComponent(symbol)}`}
                              className="mono"
                            >
                              {symbol}
                            </Link>
                            <div
                              style={{ fontSize: 11, color: "var(--muted)" }}
                            >
                              {i.row.original.name}
                            </div>
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    header: "Price / 1D",
                    accessorKey: "current_price",
                    cell: (i) => {
                      const row = i.row.original;
                      const move = row.daily_change_pct;
                      const change =
                        typeof move === "number" && Number.isFinite(move)
                          ? `${move > 0 ? "+" : ""}${formatNumber(move, grouping)}%`
                          : "—";
                      return (
                        <div
                          className="mono num"
                          title={row.price_date ?? undefined}
                        >
                          {formatNumber(
                            i.getValue() as number | string | null,
                            grouping,
                          )}{" "}
                          <span aria-label={`1-day change ${change}`}>
                            {change}
                          </span>
                        </div>
                      );
                    },
                  },
                  {
                    header:
                      audienceMode === "mature_trader"
                        ? "Market cap ₹Cr"
                        : "P/E",
                    accessorKey: "pe_ratio",
                    cell: (i) => (
                      <span className="mono num">
                        {audienceMode === "mature_trader"
                          ? formatNumber(i.row.original.market_cap, grouping, 0)
                          : evaluateScreenerRowSafety(i.row.original)
                                .isNegativeOrNullPe
                            ? "—"
                            : formatNumber(i.row.original.pe_ratio, grouping)}
                      </span>
                    ),
                  },
                  {
                    header:
                      audienceMode === "mature_trader"
                        ? "Profit growth 3Y (%)"
                        : "ROCE / ROE (%)",
                    accessorKey: "roce",
                    cell: (i) => {
                      const row = i.row.original;
                      const safety = evaluateScreenerRowSafety(row);
                      return (
                        <span className="mono num">
                          {audienceMode === "mature_trader"
                            ? formatNumber(row.profit_growth_3yr, grouping)
                            : safety.isLender
                              ? `ROE ${formatNumber(row.roe, grouping)}${row.roe_profit_basis ? ` (${row.roe_profit_basis})` : ""}`
                              : formatNumber(row.roce, grouping)}
                        </span>
                      );
                    },
                  },
                  {
                    header: "Illustrative Cap",
                    accessorKey: "market_cap",
                    cell: () => (
                      <span className="mono num">
                        {activeQuestions.includes("HOW_MUCH")
                          ? `≤ ${sizingPreview.allocationPctOfPortfolio}%`
                          : "—"}
                      </span>
                    ),
                  },
                  {
                    header: "Exit / Watch Rule",
                    accessorKey: "sector",
                    cell: () => (
                      <span title={primaryExitRule}>
                        {primaryExitRule.length > 48
                          ? primaryExitRule.slice(0, 48) + "…"
                          : primaryExitRule}
                      </span>
                    ),
                  },
                  {
                    header: "Inspect",
                    accessorKey: "name",
                    cell: (i) => (
                      <button
                        type="button"
                        className="btn btn-sm"
                        aria-label={`Inspect ${i.row.original.symbol}`}
                        onClick={() => {
                          setReviewRow(
                            i.row.original as React.ComponentProps<
                              typeof ScreenerReviewDrawer
                            >["row"],
                          );
                          reviewDialog.current?.showModal();
                        }}
                      >
                        Inspect
                      </button>
                    ),
                  },
                ]}
              />
            </>
          )}
        </section>

        <ScreenerReviewDrawer
          dialog={reviewDialog}
          row={reviewRow}
          profile={activeProfile}
          sizing={sizingPreview}
          grouping={grouping}
          prompt={mcpPromptText}
          onClose={() => setReviewRow(null)}
        />

        <div
          style={{
            fontSize: 11,
            color: "var(--muted)",
            paddingTop: 8,
            borderTop: "1px solid var(--border)",
          }}
        >
          <strong>{HNI_COUNTER_GUIDANCE.segment}:</strong>{" "}
          {HNI_COUNTER_GUIDANCE.message} Analytical &amp; educational rules only
          — not personalized investment advice under SEBI (RA) Regulations,
          2014.
        </div>
      </div>
    </div>
  );
}
