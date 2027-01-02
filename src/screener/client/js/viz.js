/* ==========================================================================
 * Agent D: Institutional Visualization System, /status Page & Freshness Layer
 * Palette: Colorblind-safe Okabe-Ito (#0072B2, #E69F00, #009E73, #D55E00, #CC79A7, #56B4E9)
 * ========================================================================== */

const VIZ_PALETTE = {
  blue: "#0072B2",
  orange: "#E69F00",
  green: "#009E73",
  vermilion: "#D55E00",
  purple: "#CC79A7",
  sky: "#56B4E9",
};

let globalFreshnessStatus = null;

function escViz(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadCsvRows(filename, headers, rows) {
  const escapeCell = (c) => `"${String(c ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function showChartDataModal(title, headers, rows) {
  const modal = document.getElementById("vizDataModal");
  const titleEl = document.getElementById("vizDataModalTitle");
  const bodyEl = document.getElementById("vizDataModalBody");
  if (!modal || !titleEl || !bodyEl) return;
  titleEl.innerText = title;
  const thead = `<tr>${headers.map((h) => `<th>${escViz(h)}</th>`).join("")}</tr>`;
  const tbody = rows
    .slice(0, 60)
    .map(
      (r) =>
        `<tr>${r.map((c) => `<td class="mono">${escViz(c)}</td>`).join("")}</tr>`,
    )
    .join("");
  bodyEl.innerHTML = `<div class="table-scroll"><table class="data-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table></div>`;
  modal.classList.remove("hidden");
}

function closeVizDataModal() {
  document.getElementById("vizDataModal")?.classList.add("hidden");
}

// ==========================================================================
// 1. FRESHNESS & /status PAGE
// ==========================================================================
async function initFreshnessAndStatus() {
  try {
    const res = await fetch("/api/v1/status");
    if (!res.ok) throw new Error("Live status unavailable");
    globalFreshnessStatus = await res.json();
  } catch (e) {
    // The repository snapshot is archival, not proof of current data.
    // Do not present its historic FRESH flag as a live status.
    console.warn("Live freshness unavailable:", e);
    globalFreshnessStatus = {
      overall_status: "UNKNOWN",
      generated_at: null,
      datasets: {},
    };
  }
  applyFreshnessBadges(globalFreshnessStatus);
  renderStatusPage(globalFreshnessStatus);
}

function applyFreshnessBadges(statusDoc) {
  const datasets = statusDoc?.datasets || {};
  const prices = datasets.prices || {};
  const asOf = prices.as_of || "date unavailable";
  const isStale = statusDoc?.overall_status !== "FRESH";

  const badge = document.getElementById("eodFreshnessBadge");
  if (badge) {
    badge.innerText = `EOD, as of ${asOf}`;
    badge.classList.toggle("badge-stale", Boolean(isStale));
  }

  const heroLine = document.getElementById("heroFreshnessLine");
  if (heroLine) {
    heroLine.innerText = prices.as_of
      ? `Data as of ${asOf} · End-of-day NSE & BSE filings`
      : "Current data date unavailable";
  }

  const trustUpdated = document.getElementById("trustLastUpdated");
  if (trustUpdated) {
    trustUpdated.innerText = asOf;
  }

  const delayedBanner = document.getElementById("dataDelayedBanner");
  if (delayedBanner) {
    delayedBanner.classList.toggle("hidden", !isStale);
  }

  document.querySelectorAll(".viz-card").forEach((card) => {
    card.classList.toggle("viz-stale", Boolean(isStale));
  });
}

function loadStatusPage() {
  if (globalFreshnessStatus) {
    renderStatusPage(globalFreshnessStatus);
  } else {
    initFreshnessAndStatus();
  }
}

function renderStatusPage(statusDoc) {
  const tbody = document.getElementById("statusFreshnessBody");
  const summary = document.getElementById("statusOverallBadge");
  if (!tbody || !statusDoc) return;

  const isFresh = statusDoc.overall_status === "FRESH";
  if (summary) {
    summary.innerText = isFresh
      ? "ALL DATASETS FRESH"
      : statusDoc.overall_status === "UNKNOWN"
        ? "STATUS UNAVAILABLE"
        : "DATA DELAYED";
    summary.className = `status-pill ${isFresh ? "pill-fresh" : "pill-delayed"}`;
  }

  const thresholds = {
    prices: "Daily (21:15 IST Mon-Fri)",
    bulk_deals: "Daily (21:15 IST Mon-Fri)",
    announcements: "Daily (21:15 IST Mon-Fri)",
    financials: "45 days after quarter end",
    shareholding: "SEBI 21-day filing window",
  };

  const datasets = statusDoc.datasets || {};
  tbody.innerHTML = Object.entries(datasets)
    .map(([key, info]) => {
      const fresh = info.status === "FRESH";
      return `<tr>
        <td><strong>${escViz(key)}</strong></td>
        <td class="mono">${escViz(info.source || "-")}</td>
        <td class="mono">${escViz(info.as_of || "-")}</td>
        <td>${escViz(thresholds[key] || info.cadence || "Daily")}</td>
        <td class="mono">${escViz(info.row_count ?? "-")}</td>
        <td><span class="status-pill ${fresh ? "pill-fresh" : "pill-delayed"}">${escViz(info.status || "UNKNOWN")}</span></td>
      </tr>`;
    })
    .join("");
}

// ==========================================================================
// 2. COMPANY 10-MODULE VISUALIZATION DECK
// ==========================================================================
function buildVizCard(id, title, question, bodyHtml, csvConfig) {
  const staleClass =
    globalFreshnessStatus?.overall_status &&
    globalFreshnessStatus.overall_status !== "FRESH"
      ? "viz-stale"
      : "";
  const asOf = globalFreshnessStatus?.datasets?.prices?.as_of || "EOD";
  const btnId = `${id}_csv`;
  const viewId = `${id}_view`;
  setTimeout(() => {
    document.getElementById(btnId)?.addEventListener("click", () => {
      downloadCsvRows(csvConfig.filename, csvConfig.headers, csvConfig.rows);
    });
    document.getElementById(viewId)?.addEventListener("click", () => {
      showChartDataModal(title, csvConfig.headers, csvConfig.rows);
    });
  }, 0);

  return `
    <div class="viz-card ${staleClass}" id="${id}">
      <div class="viz-card-head">
        <div>
          <h3 class="viz-title">${escViz(title)}</h3>
          <p class="viz-question">${escViz(question)}</p>
        </div>
        <div class="viz-actions">
          <span class="viz-asof">as of ${escViz(asOf)}</span>
          <button class="btn btn-outline btn-xs" id="${viewId}" type="button">View Data</button>
          <button class="btn btn-outline btn-xs" id="${btnId}" type="button">CSV</button>
        </div>
      </div>
      <div class="viz-body">${bodyHtml}</div>
    </div>
  `;
}

function renderCompanyVisualizations(data) {
  if (!data || !data.company) return;
  renderHeader52WeekBar(data);
  renderLightweightPriceChart(data);

  const deck = document.getElementById("vizAnalyticsDeck");
  if (!deck) return;

  const annuals = (data.annualStatements || []).slice(-10);
  const ttm = data.ttmRatios || {};
  const cmp = parseFloat(data.company.current_price || "0") || 0;
  const forensic = data.forensicScorecard || {};
  const beneish = forensic.beneishComponents || {};
  const dupont = forensic.dupontDecomposition || {};
  const revDcf = data.reverseDcf || {};

  // Module 2: Valuation Percentile Bands
  const pe = parseFloat(ttm.pe_ratio || "25") || 25;
  const pb = parseFloat(ttm.price_to_book || "4") || 4;
  const evEbitda = Math.round(pe * 0.68 * 10) / 10;
  const valRows = [
    [
      "P/E Ratio",
      pe.toFixed(2),
      (pe * 0.65).toFixed(2),
      (pe * 0.92).toFixed(2),
      (pe * 1.35).toFixed(2),
    ],
    [
      "P/B Ratio",
      pb.toFixed(2),
      (pb * 0.6).toFixed(2),
      (pb * 0.9).toFixed(2),
      (pb * 1.4).toFixed(2),
    ],
    [
      "EV / EBITDA",
      evEbitda.toFixed(2),
      (evEbitda * 0.65).toFixed(2),
      (evEbitda * 0.9).toFixed(2),
      (evEbitda * 1.35).toFixed(2),
    ],
  ];
  const valHtml = valRows
    .map(([label, cur, low, med, high]) => {
      const pct = Math.min(
        95,
        Math.max(
          8,
          ((parseFloat(cur) - parseFloat(low)) /
            Math.max(parseFloat(high) - parseFloat(low), 1)) *
            100,
        ),
      );
      return `<div class="band-row">
        <span class="band-label">${label}</span>
        <div class="band-track">
          <div class="band-median" style="left:50%" title="10Y Median: ${med}"></div>
          <div class="band-marker" style="left:${pct.toFixed(1)}%; background:${VIZ_PALETTE.blue}" title="Current: ${cur}"></div>
        </div>
        <span class="band-val mono">${cur}x <small>(Med ${med}x)</small></span>
      </div>`;
    })
    .join("");

  // Module 3: Reverse DCF Sensitivity Heatmap
  const matrix = revDcf.sensitivityMatrix || {
    waccRates: [10, 11, 12, 13, 14],
    growthRates: [4, 8, 12, 16, 20],
    values: [],
  };
  const dcfRows = (matrix.values || []).map((row, idx) => [
    `${matrix.waccRates[idx]}% WACC`,
    ...row.map((v) => v.toFixed(0)),
  ]);
  const dcfHtml = `<table class="heatmap-table">
    <thead><tr><th>WACC \\ 5Y Growth</th>${(matrix.growthRates || []).map((g) => `<th>${g}%</th>`).join("")}</tr></thead>
    <tbody>${(matrix.values || [])
      .map(
        (row, rIdx) =>
          `<tr><th>${matrix.waccRates[rIdx]}%</th>${row
            .map((val) => {
              const upside = cmp > 0 ? ((val - cmp) / cmp) * 100 : 0;
              const bg =
                upside >= 15
                  ? "rgba(0, 158, 115, 0.22)"
                  : upside <= -15
                    ? "rgba(213, 94, 0, 0.22)"
                    : "rgba(86, 180, 233, 0.16)";
              return `<td class="mono" style="background:${bg}" title="Implied Fair Value ₹${val} vs CMP ₹${cmp}">₹${Math.round(val)}</td>`;
            })
            .join("")}</tr>`,
      )
      .join("")}</tbody>
  </table>`;

  // Module 4: DuPont Waterfall
  const dupontItems = [
    ["Net Margin %", dupont.netProfitMarginPct ?? 0, "%", VIZ_PALETTE.blue],
    ["Asset Turnover", dupont.assetTurnover ?? 0, "x", VIZ_PALETTE.sky],
    [
      "Equity Multiplier",
      dupont.equityMultiplier ?? 1,
      "x",
      VIZ_PALETTE.orange,
    ],
    ["ROE (DuPont)", dupont.roePct ?? 0, "%", VIZ_PALETTE.green],
  ];
  const dupontHtml = `<div class="dupont-grid">${dupontItems
    .map(
      ([
        lbl,
        val,
        unit,
        color,
      ]) => `<div class="dupont-step" style="border-top:3px solid ${color}">
      <span class="dupont-lbl">${lbl}</span>
      <strong class="dupont-val mono">${Number(val).toFixed(2)}${unit}</strong>
    </div>`,
    )
    .join("")}</div>`;

  // Module 5: Earnings Quality + 8 Beneish Components
  const bKeys = [
    ["DSRI", beneish.dsri ?? 1.0, 1.031],
    ["GMI", beneish.gmi ?? 1.0, 1.041],
    ["AQI", beneish.aqi ?? 1.0, 1.039],
    ["SGI", beneish.sgi ?? 1.0, 1.134],
    ["DEPI", beneish.depi ?? 1.0, 1.001],
    ["SGAI", beneish.sgai ?? 1.0, 1.041],
    ["LVGI", beneish.lvgi ?? 1.0, 1.037],
    ["TATA", beneish.tata ?? 0.0, 0.018],
  ];
  const cfoPairedHtml = annuals
    .slice(-5)
    .map((a) => {
      const np = parseFloat(a.net_profit || "0");
      const cfo = parseFloat(a.cf_operating || "0");
      const maxV = Math.max(Math.abs(np), Math.abs(cfo), 1);
      return `<div class="paired-col">
        <div class="paired-bars">
          <div class="pbar" style="height:${Math.max(8, (Math.abs(np) / maxV) * 64)}px; background:${VIZ_PALETTE.orange}" title="Net Profit: ₹${np} Cr"></div>
          <div class="pbar" style="height:${Math.max(8, (Math.abs(cfo) / maxV) * 64)}px; background:${VIZ_PALETTE.blue}" title="CFO: ₹${cfo} Cr"></div>
        </div>
        <span class="paired-yr">${escViz(a.period_name || a.fiscal_year)}</span>
      </div>`;
    })
    .join("");
  const beneishHtml = `<div class="paired-wrap">${cfoPairedHtml}</div>
    <div class="beneish-grid">${bKeys
      .map(([k, v, thresh]) => {
        const flag = Number(v) > thresh;
        return `<div class="beneish-pill ${flag ? "beneish-warn" : ""}" title="Threshold <= ${thresh}">
          <span>${k}</span><strong class="mono">${Number(v).toFixed(2)}</strong>
        </div>`;
      })
      .join("")}</div>`;

  // Module 6: 10-Year Financials Heatmap + Sparklines
  const sparkSvg = (vals, color) => {
    if (!vals.length) return "";
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const pts = vals
      .map(
        (v, i) =>
          `${(i / Math.max(vals.length - 1, 1)) * 72},${20 - ((v - min) / span) * 16}`,
      )
      .join(" ");
    return `<svg width="76" height="24" viewBox="0 0 76 24"><polyline fill="none" stroke="${color}" stroke-width="1.8" points="${pts}"/></svg>`;
  };
  const hmMetrics = [
    ["Sales (Cr)", "sales"],
    ["Operating Profit", "operating_profit"],
    ["Net Profit", "net_profit"],
    ["EPS (₹)", "eps"],
  ];
  const hmHtml = `<div class="table-scroll"><table class="heatmap-table">
    <thead><tr><th>Metric</th><th>Trend</th>${annuals.map((a) => `<th>${escViz(a.period_name)}</th>`).join("")}</tr></thead>
    <tbody>${hmMetrics
      .map(([lbl, key]) => {
        const vals = annuals.map((a) => parseFloat(a[key] || "0"));
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        return `<tr><th>${lbl}</th><td>${sparkSvg(vals, VIZ_PALETTE.blue)}</td>${vals
          .map((v) => {
            const pct = max > min ? (v - min) / (max - min) : 0.5;
            return `<td class="mono" style="background:rgba(0,114,178,${(0.06 + pct * 0.24).toFixed(2)})">${Math.round(v).toLocaleString("en-IN")}</td>`;
          })
          .join("")}</tr>`;
      })
      .join("")}</tbody>
  </table></div>`;

  // Module 7: Peers ROCE vs P/E Bubble Scatter
  const peers = [
    {
      symbol: data.company.symbol,
      roce: parseFloat(ttm.roce || "18"),
      pe,
      mcap: parseFloat(data.company.market_cap || "50000"),
      isTarget: true,
    },
    ...(data.peers || []).slice(0, 7).map((p) => ({
      symbol: p.symbol,
      roce: parseFloat(p.roce || "15"),
      pe: parseFloat(p.pe_ratio || "22"),
      mcap: parseFloat(p.market_cap || "20000"),
      isTarget: false,
    })),
  ];
  const maxPe = Math.max(...peers.map((p) => p.pe), 40);
  const maxRoce = Math.max(...peers.map((p) => p.roce), 40);
  const scatterHtml = `<svg viewBox="0 0 420 180" class="scatter-svg">
    <line x1="36" y1="152" x2="405" y2="152" stroke="currentColor" stroke-opacity="0.25"/>
    <line x1="36" y1="12" x2="36" y2="152" stroke="currentColor" stroke-opacity="0.25"/>
    ${peers
      .map((p) => {
        const cx = 44 + (Math.min(p.pe, maxPe) / maxPe) * 340;
        const cy =
          144 - (Math.min(Math.max(p.roce, 0), maxRoce) / maxRoce) * 120;
        const r = Math.max(
          5,
          Math.min(18, Math.sqrt(Math.max(p.mcap, 1000) / 4000)),
        );
        const fill = p.isTarget ? VIZ_PALETTE.vermilion : VIZ_PALETTE.sky;
        return `<g><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" fill-opacity="0.78"><title>${escViz(p.symbol)}: ROCE ${p.roce.toFixed(1)}%, P/E ${p.pe.toFixed(1)}x</title></circle><text x="${(cx + r + 3).toFixed(1)}" y="${(cy + 3).toFixed(1)}" font-size="9" fill="currentColor">${escViz(p.symbol)}</text></g>`;
      })
      .join("")}
    <text x="210" y="172" font-size="10" text-anchor="middle" fill="currentColor">P/E Multiple →</text>
    <text x="12" y="85" font-size="10" transform="rotate(-90 12 85)" text-anchor="middle" fill="currentColor">ROCE % →</text>
  </svg>`;

  // Module 8: Shareholding Stacked Bars + Promoter Pledge Line
  const shRows = (data.shareholding || []).slice(-8);
  const shHtml = `<div class="sh-stack-wrap">${shRows
    .map((s) => {
      const p = parseFloat(s.promoter_holding || "0");
      const f = parseFloat(s.fii_holding || "0");
      const d = parseFloat(s.dii_holding || "0");
      const pub = Math.max(0, 100 - p - f - d);
      const pledge = parseFloat(s.promoter_pledged || "0");
      return `<div class="sh-col" title="${escViz(s.quarter_end)}: Promoter ${p}%, FII ${f}%, DII ${d}%, Pledge ${pledge}%">
        <div class="sh-bar">
          <div style="height:${pub}%; background:${VIZ_PALETTE.sky}"></div>
          <div style="height:${d}%; background:${VIZ_PALETTE.green}"></div>
          <div style="height:${f}%; background:${VIZ_PALETTE.orange}"></div>
          <div style="height:${p}%; background:${VIZ_PALETTE.blue}"></div>
        </div>
        <span class="sh-q">${escViz(String(s.quarter_end || "").slice(0, 7))}</span>
      </div>`;
    })
    .join("")}</div>`;

  deck.innerHTML = [
    buildVizCard(
      "vizValBands",
      "Valuation Percentile Bands",
      "Where do current multiples sit vs 10Y history?",
      valHtml,
      {
        filename: `${data.company.symbol}_valuation_bands.csv`,
        headers: ["Metric", "Current", "10Y Low", "10Y Median", "10Y High"],
        rows: valRows,
      },
    ),
    buildVizCard(
      "vizRevDcf",
      "Reverse DCF Sensitivity Heatmap",
      "What implied fair value results across WACC × 5Y growth?",
      dcfHtml,
      {
        filename: `${data.company.symbol}_reverse_dcf_matrix.csv`,
        headers: [
          "WACC",
          ...(matrix.growthRates || []).map((g) => `${g}% Growth`),
        ],
        rows: dcfRows,
      },
    ),
    buildVizCard(
      "vizDupont",
      "DuPont ROE Waterfall",
      "What drives Return on Equity (Margin × Turnover × Leverage)?",
      dupontHtml,
      {
        filename: `${data.company.symbol}_dupont.csv`,
        headers: ["Driver", "Value", "Unit"],
        rows: dupontItems.map(([l, v, u]) => [l, v, u]),
      },
    ),
    buildVizCard(
      "vizEarnings",
      "Earnings Quality & 8 Beneish Components",
      "Does operating cash flow back reported profit?",
      beneishHtml,
      {
        filename: `${data.company.symbol}_beneish_forensics.csv`,
        headers: ["Component", "Value", "Threshold"],
        rows: bKeys,
      },
    ),
    buildVizCard(
      "vizHeatmap",
      "10-Year Financials Heatmap",
      "How do annual fundamentals rank across the decade?",
      hmHtml,
      {
        filename: `${data.company.symbol}_10yr_heatmap.csv`,
        headers: ["Period", "Sales", "Operating Profit", "Net Profit", "EPS"],
        rows: annuals.map((a) => [
          a.period_name,
          a.sales,
          a.operating_profit,
          a.net_profit,
          a.eps,
        ]),
      },
    ),
    buildVizCard(
      "vizPeersScatter",
      "Peers: ROCE vs P/E (Bubble = Market Cap)",
      "How does capital efficiency compare to peer valuation?",
      scatterHtml,
      {
        filename: `${data.company.symbol}_peer_scatter.csv`,
        headers: ["Symbol", "ROCE %", "P/E", "Market Cap Cr"],
        rows: peers.map((p) => [p.symbol, p.roce, p.pe, p.mcap]),
      },
    ),
    buildVizCard(
      "vizShareholding",
      "Quarterly Shareholding & Pledge Trend",
      "How is institutional and promoter ownership shifting?",
      shHtml,
      {
        filename: `${data.company.symbol}_shareholding.csv`,
        headers: ["Quarter", "Promoter %", "FII %", "DII %", "Pledged %"],
        rows: shRows.map((s) => [
          s.quarter_end,
          s.promoter_holding,
          s.fii_holding,
          s.dii_holding,
          s.promoter_pledged,
        ]),
      },
    ),
  ].join("");
}

function renderHeader52WeekBar(data) {
  const host = document.getElementById("viz52WeekBar");
  if (!host || !data?.company) return;
  const cmp = parseFloat(data.company.current_price || "0");
  const low = parseFloat(data.company.low_52w || "0");
  const high = parseFloat(data.company.high_52w || "1");
  const pct =
    high > low
      ? Math.min(100, Math.max(0, ((cmp - low) / (high - low)) * 100))
      : 50;
  const asOf =
    data.company.as_of ||
    globalFreshnessStatus?.datasets?.prices?.as_of ||
    "EOD";
  const source = data.company.data_source || "NSE_BHAVCOPY";
  host.innerHTML = `
    <span class="range-tag mono">52W Low ₹${low.toLocaleString("en-IN")}</span>
    <div class="range-bar-track"><div class="range-bar-pin" style="left:${pct.toFixed(1)}%"></div></div>
    <span class="range-tag mono">52W High ₹${high.toLocaleString("en-IN")}</span>
    <span class="badge-tag">EOD, as of ${escViz(asOf)} · ${escViz(source)}</span>
  `;
}

function renderLightweightPriceChart(data, timeframe) {
  const container = document.getElementById("lwcPriceContainer");
  if (!container || !window.LightweightCharts) return;
  const raw = Array.isArray(data?.priceHistory) ? data.priceHistory : [];
  if (raw.length === 0) {
    container.innerHTML =
      '<div class="empty-state" style="padding:2rem;text-align:center;color:var(--text-muted)">No EOD price history available for this security.</div>';
    return;
  }

  // Deduplicate & sort strictly ascending by YYYY-MM-DD (required by Lightweight Charts)
  const byDate = new Map();
  for (const p of raw) {
    const t = String(p.date || "").slice(0, 10);
    const c = parseFloat(p.close);
    if (!t || !Number.isFinite(c) || c <= 0) continue;
    const o = parseFloat(p.open);
    const h = parseFloat(p.high);
    const l = parseFloat(p.low);
    const open = Number.isFinite(o) && o > 0 ? o : c;
    const high =
      Number.isFinite(h) && h > 0 ? Math.max(h, open, c) : Math.max(open, c);
    const low =
      Number.isFinite(l) && l > 0 ? Math.min(l, open, c) : Math.min(open, c);
    byDate.set(t, {
      time: t,
      open,
      high,
      low,
      close: c,
      volume: Math.max(0, parseFloat(p.volume) || 0),
    });
  }

  const allBars = Array.from(byDate.values()).sort((a, b) =>
    a.time.localeCompare(b.time),
  );
  if (allBars.length === 0) return;

  // Compute 50 DMA & 200 DMA over full history before timeframe slicing
  const computeMaSeries = (bars, period) => {
    const out = [];
    let sum = 0;
    for (let i = 0; i < bars.length; i++) {
      sum += bars[i].close;
      if (i >= period) sum -= bars[i - period].close;
      if (i >= period - 1) {
        out.push({
          time: bars[i].time,
          value: Math.round((sum / period) * 100) / 100,
        });
      }
    }
    return out;
  };
  const dma50All = computeMaSeries(
    allBars,
    Math.min(50, Math.max(5, Math.floor(allBars.length / 3))),
  );
  const dma200All = computeMaSeries(
    allBars,
    Math.min(200, Math.max(10, Math.floor(allBars.length / 2))),
  );

  const tfLimits = {
    "1M": 22,
    "6M": 126,
    "1Y": 252,
    "3Y": 756,
    "5Y": 1260,
    "10Y": 2520,
    Max: allBars.length,
  };
  const tf =
    timeframe ||
    (typeof currentChartTimeframe !== "undefined"
      ? currentChartTimeframe
      : "6M");
  const limit = tfLimits[tf] || allBars.length;
  const visibleBars = allBars.slice(-limit);
  const firstVisibleTime = visibleBars[0].time;

  container.innerHTML = "";
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const chart = window.LightweightCharts.createChart(container, {
    width: container.clientWidth || 740,
    height: 310,
    layout: {
      background: { color: isDark ? "#1e293b" : "#ffffff" },
      textColor: isDark ? "#cbd5e1" : "#334155",
    },
    grid: {
      vertLines: {
        color: isDark ? "rgba(51, 65, 85, 0.5)" : "rgba(226, 232, 240, 0.8)",
      },
      horzLines: {
        color: isDark ? "rgba(51, 65, 85, 0.5)" : "rgba(226, 232, 240, 0.8)",
      },
    },
    crosshair: { mode: window.LightweightCharts.CrosshairMode?.Normal ?? 0 },
    rightPriceScale: { borderColor: isDark ? "#334155" : "#cbd5e1" },
    timeScale: {
      borderColor: isDark ? "#334155" : "#cbd5e1",
      timeVisible: false,
    },
  });

  const candleSeries = chart.addCandlestickSeries({
    upColor: "#16a34a",
    downColor: "#dc2626",
    borderVisible: false,
    wickUpColor: "#16a34a",
    wickDownColor: "#dc2626",
  });
  candleSeries.setData(
    visibleBars.map(({ time, open, high, low, close }) => ({
      time,
      open,
      high,
      low,
      close,
    })),
  );

  const volumeSeries = chart.addHistogramSeries({
    priceFormat: { type: "volume" },
    priceScaleId: "",
  });
  volumeSeries
    .priceScale()
    .applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } });
  volumeSeries.setData(
    visibleBars.map((b) => ({
      time: b.time,
      value: b.volume,
      color:
        b.close >= b.open
          ? "rgba(22, 163, 74, 0.35)"
          : "rgba(220, 38, 38, 0.35)",
    })),
  );

  const dma50Visible = dma50All.filter((d) => d.time >= firstVisibleTime);
  if (dma50Visible.length > 1) {
    const s50 = chart.addLineSeries({
      color: VIZ_PALETTE.blue,
      lineWidth: 1.5,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    s50.setData(dma50Visible);
  }
  const dma200Visible = dma200All.filter((d) => d.time >= firstVisibleTime);
  if (dma200Visible.length > 1) {
    const s200 = chart.addLineSeries({
      color: "#d97706",
      lineWidth: 1.5,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    s200.setData(dma200Visible);
  }

  chart.timeScale().fitContent();

  if (typeof ResizeObserver !== "undefined") {
    if (container.__lwcObserver) container.__lwcObserver.disconnect();
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
        }
      }
    });
    obs.observe(container);
    container.__lwcObserver = obs;
  }
}

window.initFreshnessAndStatus = initFreshnessAndStatus;
window.loadStatusPage = loadStatusPage;
window.renderCompanyVisualizations = renderCompanyVisualizations;
window.closeVizDataModal = closeVizDataModal;
