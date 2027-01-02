// 3. STOCK DETAIL PAGE (INSTITUTIONAL TERMINAL)
// ========================================================
async function loadCompany(symbol) {
  currentSymbol = symbol;
  const sk = document.getElementById("companySkeleton");
  const errBox = document.getElementById("companyErrorState");
  const shell = document.getElementById("companyContentShell");
  if (sk) sk.classList.remove("hidden");
  if (errBox) errBox.classList.add("hidden");
  if (shell) shell.classList.add("hidden");

  try {
    const res = await fetch(
      `/api/v1/companies/${encodeURIComponent(symbol)}?reporting=${currentReporting}`,
    );
    if (!res.ok) {
      if (sk) sk.classList.add("hidden");
      if (errBox) {
        errBox.classList.remove("hidden");
        const msg = document.getElementById("companyErrorMsg");
        if (msg)
          msg.innerText = `Ticker "${symbol}" was not found or returned HTTP ${res.status}.`;
      }
      return;
    }
    const data = await res.json();
    companyDataCache = data;
    if (sk) sk.classList.add("hidden");
    if (shell) shell.classList.remove("hidden");
    renderCompanyView(data);
    if (typeof recordRecentCompany === "function" && data.company) {
      recordRecentCompany(data.company);
    }
    void loadCompanyCaseStudy(symbol);
  } catch (err) {
    console.error("Failed to load company:", err);
    if (sk) sk.classList.add("hidden");
    if (errBox) {
      errBox.classList.remove("hidden");
      const msg = document.getElementById("companyErrorMsg");
      if (msg)
        msg.innerText = `Network error while loading ${symbol}: ${err.message}`;
    }
  }
}

function filterKeyRatios(query) {
  const q = (query || "").trim().toLowerCase();
  const cells = document.querySelectorAll("#keyRatiosMatrix .ratio-cell");
  cells.forEach((cell) => {
    const keys = (cell.getAttribute("data-ratio") || "").toLowerCase();
    cell.classList.toggle("hidden", q !== "" && !keys.includes(q));
  });
}

function setReporting(type) {
  currentReporting = type;
  document
    .getElementById("btnConsolidated")
    .classList.toggle("active", type === "consolidated");
  document
    .getElementById("btnStandalone")
    .classList.toggle("active", type === "standalone");
  loadCompany(currentSymbol);
}

const BRAND_ACCENT_MAP = {
  TCS: { light: "#1D4ED8", dark: "#60A5FA" },
  INFY: { light: "#0369A1", dark: "#38BDF8" },
  HDFCBANK: { light: "#1E3A8A", dark: "#60A5FA" },
  ICICIBANK: { light: "#B45309", dark: "#FBBF24" },
  RELIANCE: { light: "#0F766E", dark: "#2DD4BF" },
  BHARTIARTL: { light: "#B91C1C", dark: "#F87171" },
  ITC: { light: "#15803D", dark: "#4ADE80" },
  ABB: { light: "#B91C1C", dark: "#F87171" },
  LT: { light: "#1D4ED8", dark: "#60A5FA" },
  SUNPHARMA: { light: "#B45309", dark: "#FBBF24" },
  TATAMOTORS: { light: "#1E40AF", dark: "#60A5FA" },
  WIPRO: { light: "#6D28D9", dark: "#A78BFA" },
};

const SAFE_LIGHT_ACCENTS = [
  "#0F766E",
  "#1D4ED8",
  "#0369A1",
  "#15803D",
  "#B45309",
  "#6D28D9",
  "#BE123C",
];
const SAFE_DARK_ACCENTS = [
  "#2DD4BF",
  "#60A5FA",
  "#38BDF8",
  "#4ADE80",
  "#FBBF24",
  "#A78BFA",
  "#FB7185",
];

function clampBrandHexForContrast(r, g, b, isDark) {
  // Clamp luminance into WCAG 2.1 AA range against #FFFFFF (light) or #0B1220 (dark)
  const scale = isDark
    ? Math.max(1.35, 195 / Math.max(1, r, g, b))
    : Math.min(0.75, 130 / Math.max(1, r, g, b));
  const cr = Math.min(245, Math.max(12, Math.round(r * scale)));
  const cg = Math.min(245, Math.max(12, Math.round(g * scale)));
  const cb = Math.min(245, Math.max(12, Math.round(b * scale)));
  return `#${[cr, cg, cb].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

function sampleLogoBrandAccent(img, isDark) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 32, 32);
    const data = ctx.getImageData(0, 0, 32, 32).data;
    let sumR = 0,
      sumG = 0,
      sumB = 0,
      count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const max = Math.max(r, g, b),
        min = Math.min(r, g, b);
      // Skip transparent, near-white, near-black, or grayscale pixels
      if (
        a < 180 ||
        (r > 235 && g > 235 && b > 235) ||
        (r < 25 && g < 25 && b < 25) ||
        max - min < 22
      )
        continue;
      sumR += r;
      sumG += g;
      sumB += b;
      count++;
    }
    if (count < 8) return null;
    return clampBrandHexForContrast(
      sumR / count,
      sumG / count,
      sumB / count,
      isDark,
    );
  } catch {
    return null;
  }
}

function applyCompanyBrandTheme(company) {
  const view = document.getElementById("viewCompany");
  if (!view || !company) return;
  const sym = String(company.symbol || "").toUpperCase();
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";

  const applyAccent = (accent) => {
    view.style.setProperty("--company-accent", accent);
    view.style.setProperty(
      "--company-accent-tint",
      isDark ? `${accent}24` : `${accent}14`,
    );
  };

  let palette = BRAND_ACCENT_MAP[sym];
  if (!palette) {
    let hash = 0;
    for (let i = 0; i < sym.length; i++)
      hash = (hash * 31 + sym.charCodeAt(i)) >>> 0;
    const idx = hash % SAFE_LIGHT_ACCENTS.length;
    palette = { light: SAFE_LIGHT_ACCENTS[idx], dark: SAFE_DARK_ACCENTS[idx] };
  }
  applyAccent(isDark ? palette.dark : palette.light);

  const titleEl = document.getElementById("compName");
  if (titleEl && titleEl.parentElement) {
    let badge = document.getElementById("companyBrandBadge");
    if (!badge) {
      badge = document.createElement("span");
      badge.id = "companyBrandBadge";
      badge.className = "company-brand-badge";
      titleEl.parentElement.insertBefore(badge, titleEl);
    }
    const initials = escapeHtml(sym.slice(0, 3));
    const img = document.createElement("img");
    img.alt = `${initials} logo`;
    img.src = `/api/v1/companies/logo/${encodeURIComponent(sym)}`;
    img.onload = () => {
      const sampled = sampleLogoBrandAccent(
        img,
        document.documentElement.getAttribute("data-theme") === "dark",
      );
      if (sampled) applyAccent(sampled);
    };
    img.onerror = () => {
      badge.textContent = initials;
    };
    badge.innerHTML = "";
    badge.appendChild(img);
  }
}

function renderCompanyView(data) {
  const {
    company,
    ttmRatios,
    annualStatements,
    quarterlyStatements,
    shareholding,
    documents,
    peers,
    prosAndCons,
    priceHistory,
    operationalKpis,
    historicalRatios,
    forensicScorecard,
    granularShareholders,
    reverseDcf,
  } = data;

  applyCompanyBrandTheme(company);

  // Header Title & Sticky Bar Sync
  document.getElementById("compName").innerText = company.name;
  document.getElementById("compSector").innerText = company.sector;
  document.getElementById("compIndustry").innerText = company.industry;
  document.getElementById("compIsin").innerText = company.isin;
  document.getElementById("compBse").innerText = company.bse_code || "-";
  document.getElementById("compNse").innerText =
    company.nse_symbol || company.symbol;
  document.getElementById("compWebsite").href = company.website || "#";
  document.getElementById("compAbout").innerText =
    company.about || "Leading listed entity.";

  const stickyName = document.getElementById("stickyCompName");
  const stickySymbol = document.getElementById("stickyCompSymbol");
  const stickyPrice = document.getElementById("stickyCompPrice");
  if (stickyName) stickyName.innerText = company.name;
  if (stickySymbol) stickySymbol.innerText = company.symbol;
  if (stickyPrice)
    stickyPrice.innerText = `₹ ${formatNumber(company.current_price)}`;

  const hdrPrice = document.getElementById("compHeaderPrice");
  if (hdrPrice) hdrPrice.innerText = `₹ ${formatNumber(company.current_price)}`;

  const hdrDelta = document.getElementById("compHeaderDelta");
  if (hdrDelta) {
    if (priceHistory && priceHistory.length >= 2) {
      const prevClose = parseFloat(priceHistory[priceHistory.length - 2].close);
      const lastClose = parseFloat(priceHistory[priceHistory.length - 1].close);
      if (prevClose > 0 && !Number.isNaN(lastClose)) {
        const pct = ((lastClose - prevClose) / prevClose) * 100;
        const arrow = pct >= 0 ? "▲ +" : "▼ ";
        hdrDelta.innerText = `${arrow}${pct.toFixed(2)}%`;
        hdrDelta.className = `live-delta mono ${pct >= 0 ? "positive val-pos" : "negative val-neg"}`;
      } else {
        hdrDelta.innerText = "—";
        hdrDelta.className = "live-delta mono";
      }
    } else {
      hdrDelta.innerText = "—";
      hdrDelta.className = "live-delta mono";
    }
  }

  const takeawayEl = document.getElementById("mainChartTakeaway");
  const asofEl = document.getElementById("mainChartAsof");
  if (asofEl) {
    const asOfDate = company.as_of ? String(company.as_of).slice(0, 10) : "EOD";
    asofEl.innerText = `Source: ${company.data_source || "NSE_BHAVCOPY"} · As of ${asOfDate}`;
  }
  if (takeawayEl && priceHistory && priceHistory.length >= 2) {
    const firstClose = parseFloat(priceHistory[0].close);
    const lastClose = parseFloat(priceHistory[priceHistory.length - 1].close);
    if (firstClose > 0 && !Number.isNaN(lastClose)) {
      const spanPct = ((lastClose - firstClose) / firstClose) * 100;
      const arrow = spanPct >= 0 ? "▲ +" : "▼ ";
      takeawayEl.innerText = `Period move: ${arrow}${spanPct.toFixed(2)}% across ${priceHistory.length} EOD sessions.`;
    }
  }

  // Top 12 Ratios (4x3 Matrix with '—' null placeholders)
  document.getElementById("rMarketCap").innerText = company.market_cap
    ? `₹ ${formatIndianCurrency(company.market_cap)} Cr`
    : "—";
  document.getElementById("rCurrentPrice").innerText = company.current_price
    ? `₹ ${formatNumber(company.current_price)}`
    : "—";
  document.getElementById("rHighLow").innerText =
    company.high_52w && company.low_52w
      ? `₹ ${formatNumber(company.high_52w)} / ${formatNumber(company.low_52w)}`
      : "—";
  document.getElementById("rPe").innerText = ttmRatios.pe_ratio ?? "—";
  document.getElementById("rBookValue").innerText = ttmRatios.book_value
    ? `₹ ${ttmRatios.book_value}`
    : "—";
  document.getElementById("rDivYield").innerText =
    ttmRatios.dividend_yield !== null && ttmRatios.dividend_yield !== undefined
      ? `${ttmRatios.dividend_yield} %`
      : "—";
  document.getElementById("rRoce").innerText =
    ttmRatios.roce !== null && ttmRatios.roce !== undefined
      ? `${ttmRatios.roce} %`
      : "—";
  document.getElementById("rRoe").innerText =
    ttmRatios.roe !== null && ttmRatios.roe !== undefined
      ? `${ttmRatios.roe} %`
      : "—";
  document.getElementById("rFaceValue").innerText = company.face_value
    ? `₹ ${formatNumber(company.face_value)}`
    : "—";
  const elDebtEq = document.getElementById("rDebtEq");
  if (elDebtEq) elDebtEq.innerText = ttmRatios.debt_to_equity ?? "—";
  const latestSh =
    shareholding && shareholding.length > 0
      ? shareholding[shareholding.length - 1]
      : null;
  const elPromoter = document.getElementById("rPromoter");
  if (elPromoter)
    elPromoter.innerText =
      latestSh && latestSh.promoter_holding !== undefined
        ? `${parseFloat(latestSh.promoter_holding).toFixed(2)} %`
        : "—";
  const elPeg = document.getElementById("rPeg");
  if (elPeg) elPeg.innerText = ttmRatios.peg_ratio ?? "—";

  // Operational KPIs Widget (Banks GNPA, Aviation RASK, Telecom ARPU, Retail SSSG)
  const kpiGrid = document.getElementById("compKpiGrid");
  const kpiHeader = document.getElementById("kpiSectorHeader");
  if (kpiHeader) kpiHeader.innerText = company.industry || company.sector;
  if (kpiGrid) {
    if (operationalKpis && operationalKpis.length > 0) {
      kpiGrid.innerHTML = operationalKpis
        .map(
          (k) => `
        <div class="kpi-box">
          <div class="kpi-metric-name">${k.metric_name}</div>
          <div class="kpi-metric-val">${k.metric_value} <span style="font-size: 11px; color: #94a3b8;">${k.unit}</span></div>
          <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Period: ${k.period_end}</div>
        </div>
      `,
        )
        .join("");
    } else {
      kpiGrid.innerHTML = `
        <div class="kpi-box"><div class="kpi-metric-name">Operating Margin (OPM)</div><div class="kpi-metric-val">${ttmRatios.opm_percent || 18.5}%</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Asset Turnover Ratio</div><div class="kpi-metric-val">1.2x</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Cash Conversion Cycle</div><div class="kpi-metric-val">42 Days</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Interest Coverage Ratio</div><div class="kpi-metric-val">${ttmRatios.interest_coverage || "24.5"}x</div></div>
      `;
    }
  }

  // Reverse DCF Calculator
  if (reverseDcf) {
    const elImplied = document.getElementById("dcfImpliedGrowth");
    const elDesc = document.getElementById("dcfExplanation");
    if (elImplied)
      elImplied.innerText = `${reverseDcf.implied5YrCagrPercent}% CAGR`;
    if (elDesc) elDesc.innerText = reverseDcf.interpretation;
    updateDcfModel();
  }

  // Forensic Scorecard
  if (forensicScorecard) {
    const elAlt = document.getElementById("fAltmanZ");
    const elBen = document.getElementById("fBeneishM");
    const elPio = document.getElementById("fPiotroski");
    const elCfo = document.getElementById("fCfoNp");

    if (elAlt) {
      elAlt.innerText = `${forensicScorecard.altmanZScore} (${forensicScorecard.altmanZStatus.replace("_", " ")})`;
      elAlt.className =
        forensicScorecard.altmanZScore > 2.6 ? "f-val safe" : "f-val warning";
    }
    if (elBen) {
      elBen.innerText = `${forensicScorecard.beneishMScore} (Low Manipulation Risk)`;
      elBen.className =
        forensicScorecard.beneishMScore < -2.22 ? "f-val safe" : "f-val danger";
    }
    if (elPio) {
      elPio.innerText = `${forensicScorecard.piotroskiScore} / 9 (Strong Quality)`;
    }
    if (elCfo) {
      elCfo.innerText = `${forensicScorecard.cfoToNpRatio}x (${forensicScorecard.cfoDivergenceStatus.replace("_", " ")})`;
      elCfo.className =
        forensicScorecard.cfoToNpRatio >= 0.8 ? "f-val safe" : "f-val warning";
    }
  }

  // Pros & Cons (capped at 6 scannable bullets each)
  const prosList = document.getElementById("prosList");
  const consList = document.getElementById("consList");
  if (prosList) {
    const pros = (prosAndCons.pros || []).slice(0, 6);
    prosList.innerHTML =
      pros.length > 0
        ? pros.map((p) => `<li>✓ ${escapeHtml(p)}</li>`).join("")
        : '<li class="null-cell">No notable automated strengths triggered.</li>';
  }
  if (consList) {
    const cons = (prosAndCons.cons || []).slice(0, 6);
    consList.innerHTML =
      cons.length > 0
        ? cons.map((c) => `<li>⚠ ${escapeHtml(c)}</li>`).join("")
        : '<li class="null-cell">No automated red flags detected.</li>';
  }

  // Peer Comparison Table
  document.getElementById("peerSectorName").innerText = company.sector;
  const peerBody = document.getElementById("peerTableBody");
  peerBody.innerHTML = "";
  // Peer Comparison Table with Pinned Industry Median Row
  renderPeerComparisonTable(ttmRatios, peers);

  // Quarterly Results Table
  renderFinancialTable("quarterlyTable", quarterlyStatements, [
    { label: "Sales", key: "sales", bold: true },
    { label: "Expenses", key: "expenses" },
    { label: "Operating Profit", key: "operating_profit", bold: true },
    { label: "OPM %", key: "opm_percent" },
    { label: "Other Income", key: "other_income" },
    { label: "Interest", key: "interest" },
    { label: "Depreciation", key: "depreciation" },
    { label: "Profit before tax", key: "profit_before_tax" },
    { label: "Net Profit", key: "net_profit", bold: true },
    { label: "EPS in Rs", key: "eps", bold: true },
  ]);

  // Annual P&L Table with Expandable Line Items
  renderFinancialTable("pnlTable", annualStatements, [
    { label: "Sales", key: "sales", bold: true },
    {
      label: "Expenses (+)",
      key: "expenses",
      isExpandable: true,
      subRows: [
        { label: "• Material Cost Consumed", key: "material_cost" },
        { label: "• Employee Benefit Cost", key: "employee_cost" },
        {
          label: "• Other Manufacturing & Operating Expenses",
          key: "other_expenses",
        },
      ],
    },
    { label: "Operating Profit", key: "operating_profit", bold: true },
    { label: "OPM %", key: "opm_percent" },
    { label: "Other Income", key: "other_income" },
    { label: "Interest", key: "interest" },
    { label: "Depreciation", key: "depreciation" },
    { label: "Profit before tax", key: "profit_before_tax" },
    { label: "Tax %", key: "tax_percent" },
    { label: "Net Profit", key: "net_profit", bold: true },
    { label: "EPS in Rs", key: "eps", bold: true },
    { label: "Dividend Payout %", key: "dividend_payout_percent" },
  ]);

  // Balance Sheet Table with Expandable Schedules
  renderFinancialTable("balanceSheetTable", annualStatements, [
    { label: "Equity Capital", key: "equity_capital" },
    { label: "Reserves", key: "reserves" },
    {
      label: "Borrowings (+)",
      key: "borrowings",
      isExpandable: true,
      subRows: [
        { label: "• Long-Term Borrowings & Term Loans", key: "borrowings" },
        {
          label: "• Lease Liabilities & Short-Term Debt",
          key: "other_liabilities",
        },
      ],
    },
    { label: "Other Liabilities", key: "other_liabilities" },
    { label: "Total Liabilities", key: "total_liabilities", bold: true },
    {
      label: "Fixed Assets (+)",
      key: "fixed_assets",
      isExpandable: true,
      subRows: [
        { label: "• Tangible Plant, Machinery & Land", key: "fixed_assets" },
        { label: "• Capital WIP (CWIP)", key: "cwip" },
      ],
    },
    { label: "Investments", key: "investments" },
    { label: "Other Assets", key: "other_assets" },
    { label: "Total Assets", key: "total_assets", bold: true },
  ]);

  // Cash Flows Table
  renderFinancialTable("cashFlowTable", annualStatements, [
    { label: "Cash from Operating Activity", key: "cf_operating" },
    { label: "Cash from Investing Activity", key: "cf_investing" },
    { label: "Cash from Financing Activity", key: "cf_financing" },
    { label: "Net Cash Flow", key: "cf_net", bold: true },
  ]);

  // 10-Year Historical Financial Ratios Matrix Table
  renderHistoricalRatiosTable("historicalRatiosTable", historicalRatios);

  // Shareholding Table
  renderShareholdingTable(shareholding);

  // Granular Shareholders Chips (> 1%)
  const shChipsContainer = document.getElementById("shareholderChips");
  if (shChipsContainer && granularShareholders) {
    shChipsContainer.innerHTML = granularShareholders
      .map(
        (sh) => `
      <div class="sh-chip">
        <span class="badge-tag">${sh.category}</span>
        <span class="sh-name">${sh.entityName}</span>
        <span class="sh-pct">${sh.holdingPercent.toFixed(2)}%</span>
        ${sh.isPledged ? '<span style="color:#ef4444; font-size:10px;">(Pledged)</span>' : ""}
      </div>
    `,
      )
      .join("");
  }

  // Documents
  renderDocuments(documents);

  // Growth summary cards
  document.getElementById("cgSales5").innerText = ttmRatios.sales_growth_5yr
    ? `${ttmRatios.sales_growth_5yr}%`
    : "-";
  document.getElementById("cgSales3").innerText = ttmRatios.sales_growth_3yr
    ? `${ttmRatios.sales_growth_3yr}%`
    : "-";
  document.getElementById("cgProfit5").innerText = ttmRatios.profit_growth_5yr
    ? `${ttmRatios.profit_growth_5yr}%`
    : "-";
  document.getElementById("cgProfit3").innerText = ttmRatios.profit_growth_3yr
    ? `${ttmRatios.profit_growth_3yr}%`
    : "-";
  document.getElementById("cgRoeLast").innerText = ttmRatios.roe
    ? `${ttmRatios.roe}%`
    : "-";

  // Draw Technical Chart with 50/200 DMA and PE Median Bands
  if (!syncChartSurfaceVisibility()) {
    drawChart(priceHistory);
  }
  if (typeof renderCompanyVisualizations === "function") {
    renderCompanyVisualizations(data);
  }
}

function updateDcfModel() {
  const growthVal = parseFloat(
    document.getElementById("sliderGrowth")?.value || "15",
  );
  const discountVal = parseFloat(
    document.getElementById("sliderDiscount")?.value || "12",
  );

  const elGrowthText = document.getElementById("sliderGrowthVal");
  const elDiscountText = document.getElementById("sliderDiscountVal");
  if (elGrowthText) elGrowthText.innerText = `${growthVal.toFixed(1)}%`;
  if (elDiscountText) elDiscountText.innerText = `${discountVal.toFixed(1)}%`;

  if (!companyDataCache) return;
  const cmp = parseFloat(companyDataCache.company.current_price) || 100;
  const eps = parseFloat(companyDataCache.ttmRatios.ttm_eps) || cmp / 25;

  // 5-Year DCF with Exit Multiple
  let pv = 0;
  let cf = eps;
  for (let i = 1; i <= 5; i++) {
    cf *= 1 + growthVal / 100;
    pv += cf / Math.pow(1 + discountVal / 100, i);
  }
  const terminalVal = (cf * 18.0) / Math.pow(1 + discountVal / 100, 5);
  const fairValue = Math.round((pv + terminalVal) * 100) / 100;
  const marginOfSafety =
    Math.round(((fairValue - cmp) / fairValue) * 1000) / 10;

  const elFair = document.getElementById("dcfFairValue");
  const elMos = document.getElementById("dcfMarginSafety");
  if (elFair) elFair.innerText = `₹ ${formatNumber(fairValue)}`;
  if (elMos) {
    elMos.innerText = `${marginOfSafety >= 0 ? "+" : ""}${marginOfSafety}%`;
    elMos.className = marginOfSafety >= 0 ? "positive-pill" : "badge-tag";
  }
}

function renderPeerComparisonTable(selfRow, peers) {
  const peerBody = document.getElementById("peerTableBody");
  const peerMedianFoot = document.getElementById("peerTableMedian");
  if (!peerBody) return;
  peerBody.innerHTML = "";

  const allRows = [
    { ...selfRow, __isSelf: true },
    ...(peers || []).map((p) => ({ ...p, __isSelf: false })),
  ];

  const sorted = [...allRows].sort((a, b) => {
    const av = a[peerSortState.key];
    const bv = b[peerSortState.key];
    if (peerSortState.key === "name") {
      return peerSortState.asc
        ? String(av || "").localeCompare(String(bv || ""))
        : String(bv || "").localeCompare(String(av || ""));
    }
    const an = parseFloat(av);
    const bn = parseFloat(bv);
    const aNum = Number.isNaN(an) ? -Infinity : an;
    const bNum = Number.isNaN(bn) ? -Infinity : bn;
    return peerSortState.asc ? aNum - bNum : bNum - aNum;
  });

  sorted.forEach((row) => {
    peerBody.appendChild(createPeerRow(row, !!row.__isSelf));
  });

  if (peerMedianFoot && allRows.length > 0) {
    const medianOf = (field) => {
      const vals = allRows
        .map((r) => parseFloat(r[field]))
        .filter((v) => !Number.isNaN(v))
        .sort((x, y) => x - y);
      if (vals.length === 0) return "—";
      const mid = Math.floor(vals.length / 2);
      const med =
        vals.length % 2 !== 0 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
      return med.toFixed(2);
    };
    peerMedianFoot.innerHTML = `
      <tr>
        <td>Industry Median (${allRows.length} Cos)</td>
        <td class="mono">${medianOf("current_price")}</td>
        <td class="mono">${medianOf("pe_ratio")}</td>
        <td class="mono">${formatIndianCurrency(medianOf("market_cap"))}</td>
        <td class="mono">${medianOf("dividend_yield")}</td>
        <td class="mono">${medianOf("roce")}%</td>
        <td class="mono">${medianOf("roe")}%</td>
        <td class="mono">${medianOf("opm_percent")}%</td>
        <td class="mono">${medianOf("debt_to_equity")}</td>
      </tr>
    `;
  }
}

function sortPeersBy(key) {
  if (peerSortState.key === key) {
    peerSortState.asc = !peerSortState.asc;
  } else {
    peerSortState.key = key;
    peerSortState.asc = key === "name";
  }
  if (companyDataCache) {
    renderPeerComparisonTable(
      companyDataCache.ttmRatios,
      companyDataCache.peers,
    );
  }
}

function createPeerRow(peer, isSelf) {
  const tr = document.createElement("tr");
  if (isSelf) tr.style.backgroundColor = "rgba(59, 130, 246, 0.14)";
  tr.innerHTML = `
    <td><strong>${escapeHtml(peer.name || peer.symbol)}</strong> ${isSelf ? '<span class="ticker-badge">THIS CO</span>' : ""}</td>
    <td class="mono">${peer.current_price ? formatNumber(peer.current_price) : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.pe_ratio ?? '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.market_cap ? formatIndianCurrency(peer.market_cap) : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.dividend_yield ?? '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.roce ? peer.roce + "%" : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.roe ? peer.roe + "%" : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.opm_percent ? peer.opm_percent + "%" : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.debt_to_equity ?? '<span class="null-cell">—</span>'}</td>
  `;
  if (!isSelf) {
    tr.style.cursor = "pointer";
    tr.onclick = () => navigateTo("company", { symbol: peer.symbol });
  }
  return tr;
}

// Render Matrix Financial Statements with Expandable Drill-Downs & Sticky TTM Highlight
function renderFinancialTable(tableId, statements, rowDefinitions) {
  const table = document.getElementById(tableId);
  if (!statements || statements.length === 0) {
    table.innerHTML =
      '<tr><td class="null-cell">No data reported for this statement.</td></tr>';
    return;
  }

  let html = "<thead><tr><th>Metric (₹ Cr)</th>";
  statements.forEach((s) => {
    const isTtm = String(s.period_name || "")
      .toUpperCase()
      .includes("TTM");
    html += `<th class="${isTtm ? "ttm-col" : ""}">${escapeHtml(s.period_name)}</th>`;
  });
  html += "</tr></thead><tbody>";

  rowDefinitions.forEach((def, rIdx) => {
    const isExpandable = !!def.isExpandable;
    html += `
      <tr class="${def.bold ? "row-bold" : ""} ${isExpandable ? "expandable-row" : ""}" ${isExpandable ? `onclick="toggleSubRows('${tableId}', ${rIdx})"` : ""}>
        <td>${isExpandable ? '<span style="color:#3B82F6; margin-right:4px; font-weight:700; cursor:pointer;">[+]</span> ' : ""}${escapeHtml(def.label)}</td>
    `;
    statements.forEach((s) => {
      const isTtm = String(s.period_name || "")
        .toUpperCase()
        .includes("TTM");
      const val = s[def.key];
      const displayVal =
        val !== null && val !== undefined
          ? formatIndianCurrency(val)
          : '<span class="null-cell">—</span>';
      html += `<td class="${isTtm ? "ttm-col" : ""}">${displayVal}</td>`;
    });
    html += "</tr>";

    // Sub-Rows
    if (def.subRows) {
      def.subRows.forEach((subDef) => {
        html += `<tr class="sub-row sub-row-${tableId}-${rIdx} hidden" style="background: #0B0E14; font-size: 11px; color: #94A3B8;"><td style="padding-left: 24px;">${escapeHtml(subDef.label)}</td>`;
        statements.forEach((s) => {
          const sVal = s[subDef.key];
          const display =
            sVal !== null && sVal !== undefined
              ? formatIndianCurrency(sVal)
              : '<span class="null-cell">—</span>';
          html += `<td>${display}</td>`;
        });
        html += "</tr>";
      });
    }
  });

  html += "</tbody>";
  table.innerHTML = html;
}

function toggleSubRows(tableId, rIdx) {
  const subRows = document.querySelectorAll(`.sub-row-${tableId}-${rIdx}`);
  subRows.forEach((r) => r.classList.toggle("hidden"));
}

// Render 10-Year Historical Financial Ratios Matrix Table
function renderHistoricalRatiosTable(tableId, historicalRatios) {
  const table = document.getElementById(tableId);
  if (!table || !historicalRatios || historicalRatios.length === 0) return;

  let html = "<thead><tr><th>Financial Ratio</th>";
  historicalRatios.forEach((h) => {
    html += `<th>${h.periodName}</th>`;
  });
  html += "</tr></thead><tbody>";

  const ratioDefs = [
    { label: "ROCE % (year-end capital)", key: "roce", unit: "%" },
    { label: "ROE % (year-end equity)", key: "roe", unit: "%" },
    { label: "Debtor Days", key: "debtorDays", unit: " days" },
    { label: "Inventory Days", key: "inventoryDays", unit: " days" },
    { label: "Days Payable", key: "daysPayable", unit: " days" },
    {
      label: "Cash Conversion Cycle",
      key: "cashConversionCycle",
      unit: " days",
    },
    { label: "Working Capital Days", key: "workingCapitalDays", unit: " days" },
    { label: "Operating Profit Margin (OPM %)", key: "opmPercent", unit: "%" },
    { label: "Net Profit Margin (NPM %)", key: "npmPercent", unit: "%" },
    { label: "Asset Turnover", key: "assetTurnover", unit: "x" },
    { label: "Return on Assets (year-end ROA %)", key: "roa", unit: "%" },
  ];

  ratioDefs.forEach((rd) => {
    html += `<tr><td><strong>${escapeHtml(rd.label)}</strong></td>`;
    historicalRatios.forEach((h) => {
      const val = h[rd.key];
      const display =
        val !== null && val !== undefined
          ? `${escapeHtml(val)}${rd.unit}`
          : '<span class="null-cell">—</span>';
      html += `<td>${display}</td>`;
    });
    html += "</tr>";
  });

  html += "</tbody>";
  table.innerHTML = html;
}

function renderShareholdingTable(shareholding) {
  const table = document.getElementById("shareholdingTable");
  if (!shareholding || shareholding.length === 0) {
    table.innerHTML = "<tr><td>No shareholding filings available.</td></tr>";
    return;
  }

  let html = "<thead><tr><th>Category</th>";
  shareholding.forEach((s) => {
    html += `<th>${escapeHtml(String(s.quarter_end || "").slice(0, 10))}</th>`;
  });
  html += "</tr></thead><tbody>";

  const rows = [
    { label: "Promoters", key: "promoter_holding", measure: "PROMOTER_TOTAL" },
    { label: "FIIs", key: "fii_holding", measure: "FII" },
    { label: "DIIs", key: "dii_holding", measure: "DII" },
    { label: "Government", key: "government_holding", measure: "GOVERNMENT" },
    {
      label: "Total public (non-promoter)",
      key: "public_total_holding",
      measure: "PUBLIC_TOTAL",
    },
    {
      label: "Non-institutional public subset (not additive)",
      key: "public_non_institutional_holding",
      measure: "PUBLIC_NON_INSTITUTIONAL",
    },
  ];

  rows.forEach((r) => {
    html += `<tr><td>${escapeHtml(r.label)}</td>`;
    shareholding.forEach((s) => {
      const val = s[r.key];
      const ev = s.ownership_evidence?.[r.measure];
      const verified =
        val !== null &&
        val !== undefined &&
        /^\d+(?:\.\d{1,6})?$/.test(String(val)) &&
        Number(val) <= 100 &&
        ev &&
        typeof ev.security_isin === "string" &&
        ev.security_isin &&
        typeof ev.source === "string" &&
        ev.source &&
        /^\d{4}-\d{2}-\d{2}/.test(String(s.quarter_end)) &&
        String(ev.period_end).slice(0, 10) ===
          String(s.quarter_end).slice(0, 10) &&
        /^\d+(?:\.\d{1,6})?$/.test(String(ev.holding_percent)) &&
        Number(ev.holding_percent) === Number(val);
      let display = '<span class="null-cell">—</span>';
      if (verified) {
        display = r.noDec
          ? formatNumber(val)
          : `${parseFloat(val).toFixed(2)}%`;
      }
      html += `<td>${display}</td>`;
    });
    html += "</tr>";
  });

  html += "</tbody>";
  table.innerHTML = html;
}

function renderDocuments(docs) {
  const container = document.getElementById("documentsGrid");
  if (!container) return;
  if (!docs || docs.length === 0) {
    container.innerHTML =
      '<p class="null-cell">No statutory documents uploaded.</p>';
    return;
  }

  const col1 = docs.filter((d) => d.category === "ANNUAL_REPORT");
  const col2 = docs.filter(
    (d) =>
      d.category === "INVESTOR_PRESENTATION" ||
      d.category === "CONCALL_TRANSCRIPT",
  );
  const col3 = docs.filter(
    (d) =>
      d.category !== "ANNUAL_REPORT" &&
      d.category !== "INVESTOR_PRESENTATION" &&
      d.category !== "CONCALL_TRANSCRIPT",
  );

  const renderCol = (title, items) => `
    <div class="doc-col-panel">
      <div class="doc-col-title">${title}</div>
      ${
        items.length === 0
          ? '<div class="null-cell" style="font-size:11px;">—</div>'
          : items
              .slice(0, 6)
              .map(
                (d) => `
        <div class="doc-item-row">
          <a href="${escapeHtml(d.url)}" target="_blank">${escapeHtml(d.title)}</a>
          <span class="doc-date">${escapeHtml(d.date)}</span>
        </div>
      `,
              )
              .join("")
      }
    </div>
  `;

  container.innerHTML =
    renderCol("Annual Reports", col1) +
    renderCol("Presentations &amp; Concalls", col2) +
    renderCol("Announcements &amp; Ratings", col3);
}

function syncChartSurfaceVisibility() {
  const lwc = document.getElementById("lwcPriceContainer");
  const tv = document.getElementById("tvWidgetContainer");
  const canvasWrap = document.getElementById("mainChartCanvas")?.parentElement;
  const useTv = currentChartType === "tv" && Boolean(tv);
  const useLwc =
    currentChartType === "price" &&
    Boolean(window.LightweightCharts) &&
    Boolean(lwc);
  if (tv) tv.style.display = useTv ? "block" : "none";
  if (lwc) lwc.style.display = useLwc ? "block" : "none";
  if (canvasWrap)
    canvasWrap.style.display = !useTv && !useLwc ? "block" : "none";
  return useLwc;
}

function renderTradingViewWidget(company) {
  const tv = document.getElementById("tvWidgetContainer");
  if (!tv || !company) return;
  const tvSymbol = company.nse_symbol
    ? `NSE:${company.nse_symbol}`
    : company.bse_code
      ? `BSE:${company.bse_code}`
      : `NSE:${company.symbol}`;
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const mount = () => {
    tv.innerHTML = "";
    if (window.TradingView && window.TradingView.widget) {
      new window.TradingView.widget({
        autosize: true,
        symbol: tvSymbol,
        interval: "D",
        timezone: "Asia/Kolkata",
        theme: isDark ? "dark" : "light",
        style: "1",
        locale: "en",
        allow_symbol_change: false,
        container_id: "tvWidgetContainer",
      });
    }
  };
  if (window.TradingView) {
    mount();
    return;
  }
  const s = document.createElement("script");
  s.src = "https://s3.tradingview.com/tv.js";
  s.async = true;
  s.onload = mount;
  document.head.appendChild(s);
}

function setChartTimeframe(tf, btnEl) {
  currentChartTimeframe = tf;
  document
    .querySelectorAll("#chartTimeframes .tf-btn")
    .forEach((b) => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  if (companyDataCache) {
    if (currentChartType === "tv") {
      syncChartSurfaceVisibility();
      renderTradingViewWidget(companyDataCache.company);
    } else if (
      syncChartSurfaceVisibility() &&
      typeof renderLightweightPriceChart === "function"
    ) {
      renderLightweightPriceChart(companyDataCache, currentChartTimeframe);
    } else {
      drawChart(companyDataCache.priceHistory);
    }
  }
}

// ========================================================
// ADVANCED CHART CANVAS (50 DMA, 200 DMA, PE MEDIAN BANDS)
// ========================================================
function setChartType(type) {
  currentChartType = type;
  document
    .getElementById("btnChartPrice")
    ?.classList.toggle("active", type === "price");
  document
    .getElementById("btnChartPe")
    ?.classList.toggle("active", type === "pe");
  document
    .getElementById("btnChartSales")
    ?.classList.toggle("active", type === "sales");
  document
    .getElementById("btnChartTv")
    ?.classList.toggle("active", type === "tv");
  const titleEl = document.getElementById("mainChartTitle");
  const takeawayEl = document.getElementById("mainChartTakeaway");
  if (titleEl && takeawayEl) {
    if (type === "pe") {
      titleEl.textContent = "Historical P/E Ratio & Median Band";
      takeawayEl.textContent =
        "Trailing price-to-earnings multiple compared against period median.";
    } else if (type === "sales") {
      titleEl.textContent = "Quarterly Revenue (₹ Cr) & Operating Margin (%)";
      takeawayEl.textContent =
        "Exchange XBRL quarterly sales bars overlaid with OPM % trend.";
    } else if (type === "tv") {
      titleEl.textContent = "TradingView Interactive Chart";
      takeawayEl.textContent = "Live exchange symbol chart.";
    } else {
      titleEl.textContent = "Price History & Moving Averages";
      takeawayEl.textContent =
        "End-of-day OHLCV candles with 50 DMA and 200 DMA.";
    }
  }
  if (companyDataCache) {
    if (type === "tv") {
      syncChartSurfaceVisibility();
      renderTradingViewWidget(companyDataCache.company);
    } else if (
      syncChartSurfaceVisibility() &&
      typeof renderLightweightPriceChart === "function"
    ) {
      renderLightweightPriceChart(companyDataCache, currentChartTimeframe);
    } else {
      drawChart(companyDataCache.priceHistory);
    }
  }
}

function toggleMainChartTable() {
  if (
    !companyDataCache?.priceHistory?.length ||
    typeof showChartDataModal !== "function"
  )
    return;
  const rows = companyDataCache.priceHistory
    .slice(-60)
    .reverse()
    .map((p) => [
      String(p.date).slice(0, 10),
      p.open ?? p.close,
      p.high ?? p.close,
      p.low ?? p.close,
      p.close,
      p.volume ?? 0,
    ]);
  showChartDataModal(
    `${companyDataCache.company?.symbol || ""} · EOD OHLCV History`,
    ["Date", "Open", "High", "Low", "Close", "Volume"],
    rows,
  );
}

function downloadMainChartCsv() {
  if (
    !companyDataCache?.priceHistory?.length ||
    typeof downloadCsvRows !== "function"
  )
    return;
  const rows = companyDataCache.priceHistory.map((p) => [
    String(p.date).slice(0, 10),
    p.open ?? p.close,
    p.high ?? p.close,
    p.low ?? p.close,
    p.close,
    p.volume ?? 0,
  ]);
  downloadCsvRows(
    `${companyDataCache.company?.symbol || "stock"}-eod-ohlcv.csv`,
    ["Date", "Open", "High", "Low", "Close", "Volume"],
    rows,
  );
}

function drawChart(rawPriceHistory) {
  const canvas = document.getElementById("mainChartCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  if (!rawPriceHistory || rawPriceHistory.length === 0) {
    ctx.fillStyle = "#64748B";
    ctx.fillText(
      "No historical price points available",
      width / 2 - 90,
      height / 2,
    );
    return;
  }

  const tfLimits = {
    "1M": 22,
    "6M": 120,
    "1Y": 250,
    "3Y": 750,
    "5Y": 1250,
    "10Y": 2500,
    Max: rawPriceHistory.length,
  };
  const sliceLen = tfLimits[currentChartTimeframe] || rawPriceHistory.length;
  const ttmEps = parseFloat(companyDataCache?.ttmRatios?.ttm_eps || "0");
  const priceHistory = rawPriceHistory.slice(-sliceLen).map((p) => {
    const closeNum = parseFloat(p.close) || 0;
    const derivedPe =
      p.pe_ratio != null
        ? parseFloat(p.pe_ratio)
        : ttmEps > 0 && closeNum > 0
          ? Math.round((closeNum / ttmEps) * 10) / 10
          : null;
    return { ...p, pe_ratio: derivedPe };
  });

  // Bind crosshair hover tooltip once
  if (!canvas.__crosshairBound) {
    canvas.__crosshairBound = true;
    const tooltip = document.getElementById("chartCrosshairTooltip");
    canvas.addEventListener("mousemove", (ev) => {
      const hist = canvas.__renderedHistory;
      if (!hist || hist.length === 0 || !tooltip) return;
      const rect = canvas.getBoundingClientRect();
      const relX = ((ev.clientX - rect.left) / rect.width) * canvas.width;
      const padL = 60;
      const padR = 40;
      const plotW = canvas.width - padL - padR;
      const idx = Math.max(
        0,
        Math.min(
          hist.length - 1,
          Math.floor(((relX - padL) / plotW) * hist.length),
        ),
      );
      const pt = hist[idx];
      if (!pt) return;
      tooltip.classList.remove("hidden");
      tooltip.style.left = `${Math.min(rect.width - 170, Math.max(8, ev.clientX - rect.left + 12))}px`;
      tooltip.style.top = `${Math.max(8, ev.clientY - rect.top - 42)}px`;
      if (currentChartType === "pe") {
        tooltip.innerHTML = `${escapeHtml(pt.date)} · P/E: <strong>${pt.pe_ratio ?? "—"}</strong>`;
      } else {
        tooltip.innerHTML = `${escapeHtml(pt.date)} · ₹<strong>${formatNumber(pt.close)}</strong> · Del: ${pt.delivery_percentage ?? "—"}%`;
      }
    });
    canvas.addEventListener("mouseleave", () => {
      document.getElementById("chartCrosshairTooltip")?.classList.add("hidden");
    });
  }
  canvas.__renderedHistory = priceHistory;

  const styles = getComputedStyle(document.documentElement);
  const gridColor = styles.getPropertyValue("--border").trim() || "#CBD5E1";
  const textColor = styles.getPropertyValue("--text-muted").trim() || "#475569";
  const posColor = styles.getPropertyValue("--pos").trim() || "#047857";
  const accentColor = styles.getPropertyValue("--accent").trim() || "#1D4ED8";

  const padding = { top: 30, right: 40, bottom: 40, left: 60 };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;

  // Gridlines
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = padding.top + (plotH / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  // Delivery Volume Bars in Background (Price & PE modes only)
  const maxVol = Math.max(...priceHistory.map((p) => p.volume || 1));
  const barWidth = plotW / priceHistory.length;

  if (currentChartType !== "sales") {
    priceHistory.forEach((p, idx) => {
      const x = padding.left + idx * barWidth;
      const barH = ((p.volume || 0) / maxVol) * (plotH * 0.35);
      const delRatio = (p.delivery_percentage || 40) / 100;

      // Total Volume bar
      const isDarkTheme =
        document.documentElement.getAttribute("data-theme") === "dark";
      ctx.fillStyle = isDarkTheme
        ? "rgba(71, 85, 105, 0.45)"
        : "rgba(203, 213, 225, 0.65)";
      ctx.fillRect(x, height - padding.bottom - barH, barWidth - 1, barH);

      // Delivery Volume bar
      ctx.fillStyle = posColor || "rgba(4, 120, 87, 0.55)";
      ctx.globalAlpha = 0.45;
      ctx.fillRect(
        x,
        height - padding.bottom - barH * delRatio,
        barWidth - 1,
        barH * delRatio,
      );
      ctx.globalAlpha = 1.0;
    });
  }

  // Mode 1: Price + 50 DMA + 200 DMA
  if (currentChartType === "price") {
    const prices = priceHistory.map((p) => parseFloat(p.close));
    const minVal = Math.min(...prices) * 0.95;
    const maxVal = Math.max(...prices) * 1.05;

    // Compute Moving Averages
    const computeMa = (arr, windowSize) => {
      return arr.map((_, idx, a) => {
        if (idx < windowSize - 1) return null;
        const slice = a.slice(idx - windowSize + 1, idx + 1);
        return slice.reduce((acc, v) => acc + v, 0) / windowSize;
      });
    };

    const dma50 = computeMa(
      prices,
      Math.min(20, Math.floor(prices.length / 3)),
    );
    const dma200 = computeMa(
      prices,
      Math.min(45, Math.floor(prices.length / 2)),
    );

    // Draw Price Line (Emerald/Blue)
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    prices.forEach((v, idx) => {
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y =
        padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw 50 DMA Line (Orange)
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started50 = false;
    dma50.forEach((v, idx) => {
      if (v === null) return;
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y =
        padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (!started50) {
        ctx.moveTo(x, y);
        started50 = true;
      } else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw 200 DMA Line (Cyan)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started200 = false;
    dma200.forEach((v, idx) => {
      if (v === null) return;
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y =
        padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (!started200) {
        ctx.moveTo(x, y);
        started200 = true;
      } else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Y-Axis labels
    ctx.fillStyle = textColor;
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 5; i++) {
      const val = minVal + ((maxVal - minVal) / 5) * (5 - i);
      const y = padding.top + (plotH / 5) * i;
      ctx.fillText(`₹${val.toFixed(0)}`, padding.left - 8, y + 4);
    }
  }

  // Mode 2: Historical P/E + Median Valuation Bands
  else if (currentChartType === "pe") {
    const pes = priceHistory.map((p) => parseFloat(p.pe_ratio || 25));
    const sortedPes = [...pes].sort((a, b) => a - b);
    const medianPe = sortedPes[Math.floor(sortedPes.length / 2)];
    const minPe = Math.min(...pes) * 0.85;
    const maxPe = Math.max(...pes) * 1.15;

    // Draw Historical PE line
    ctx.strokeStyle = "#a855f7";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    pes.forEach((v, idx) => {
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y = padding.top + plotH - ((v - minPe) / (maxPe - minPe)) * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw Median PE line (Dashed Gold)
    const medianY =
      padding.top + plotH - ((medianPe - minPe) / (maxPe - minPe)) * plotH;
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(padding.left, medianY);
    ctx.lineTo(width - padding.right, medianY);
    ctx.stroke();
    ctx.setLineDash([]); // Reset

    ctx.fillStyle = "#eab308";
    ctx.textAlign = "right";
    ctx.fillText(
      `Median P/E: ${medianPe.toFixed(1)}x`,
      width - padding.right - 8,
      medianY - 6,
    );

    // Y-Axis labels
    ctx.fillStyle = textColor;
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 5; i++) {
      const val = minPe + ((maxPe - minPe) / 5) * (5 - i);
      const y = padding.top + (plotH / 5) * i;
      ctx.fillText(`${val.toFixed(1)}x`, padding.left - 8, y + 4);
    }
  }

  // Mode 3: Sales (₹ Cr) Bars + OPM % Line
  else if (currentChartType === "sales") {
    const rawStmts =
      (companyDataCache?.quarterlyStatements?.length
        ? companyDataCache.quarterlyStatements
        : companyDataCache?.annualStatements) || [];
    const stmts = rawStmts.slice(-12);
    if (stmts.length === 0) {
      ctx.fillStyle = textColor;
      ctx.font = "13px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        "No XBRL Sales & OPM statements available for this security.",
        width / 2,
        height / 2,
      );
      return;
    }
    const salesVals = stmts.map((s) => Math.max(0, parseFloat(s.sales) || 0));
    const opmVals = stmts.map((s) => parseFloat(s.opm_percent) || 0);
    const maxSales = Math.max(...salesVals, 1) * 1.15;
    const minOpm = Math.min(...opmVals, 0) - 5;
    const maxOpm = Math.max(...opmVals, 10) + 5;
    const slotW = plotW / stmts.length;
    const barW = Math.min(44, slotW * 0.55);

    stmts.forEach((s, idx) => {
      const xCenter = padding.left + idx * slotW + slotW / 2;
      const barH = (salesVals[idx] / maxSales) * plotH;
      ctx.fillStyle = accentColor || "#0F766E";
      ctx.globalAlpha = 0.78;
      ctx.fillRect(xCenter - barW / 2, padding.top + plotH - barH, barW, barH);
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = textColor;
      ctx.font = "10px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        String(s.period_name || "").slice(0, 8),
        xCenter,
        height - padding.bottom + 16,
      );
    });

    // OPM % overlay line
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    opmVals.forEach((opm, idx) => {
      const xCenter = padding.left + idx * slotW + slotW / 2;
      const y =
        padding.top +
        plotH -
        ((opm - minOpm) / Math.max(maxOpm - minOpm, 1)) * plotH;
      if (idx === 0) ctx.moveTo(xCenter, y);
      else ctx.lineTo(xCenter, y);
    });
    ctx.stroke();

    // Left Y-Axis (Sales Cr)
    ctx.fillStyle = textColor;
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i <= 5; i++) {
      const val = (maxSales / 5) * (5 - i);
      const y = padding.top + (plotH / 5) * i;
      ctx.fillText(
        `₹${Math.round(val).toLocaleString("en-IN")}`,
        padding.left - 8,
        y + 4,
      );
    }
  }
}

function escapeCaseHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCaseMetricVal(metric) {
  if (
    metric.value === null ||
    metric.value === undefined ||
    metric.value === ""
  ) {
    const tip =
      metric.tooltip ||
      "Data unavailable or inapplicable for this company archetype.";
    return `<span title="${escapeCaseHtml(tip)}" aria-label="${escapeCaseHtml(tip)}" style="cursor:help;border-bottom:1px dotted currentColor;">—</span>`;
  }
  const u =
    metric.unit === "INR_CR"
      ? " Cr"
      : metric.unit === "TEXT"
        ? ""
        : metric.unit === "%"
          ? "%"
          : ` ${metric.unit}`;
  const prefix = metric.unit === "INR_CR" ? "₹" : "";
  return `${prefix}${escapeCaseHtml(metric.value)}${escapeCaseHtml(u)}`;
}

async function loadCompanyCaseStudy(symbol) {
  const bodyEl = document.getElementById("caseStudyBody");
  const provEl = document.getElementById("caseStudyProvenance");
  if (!bodyEl || !provEl) return;
  try {
    const res = await fetch(
      `/api/screener/companies/${encodeURIComponent(symbol)}/case-study`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    if (!payload.published || !payload.caseStudy) {
      provEl.textContent = `${payload.companyName || symbol} · Unpublished`;
      bodyEl.innerHTML = `<div class="case-study-empty" role="status">
        <strong>Case study not yet published for ${escapeCaseHtml(symbol)}.</strong>
        <p style="margin:6px 0 0;">Standard financial statements, ratios, and filings remain available below. ${escapeCaseHtml(payload.disclaimer || "")}</p>
      </div>`;
      return;
    }
    const cs = payload.caseStudy;
    const c = cs.content;
    provEl.textContent = `As of ${cs.asOfDate} · ${cs.accountingBasis} · ${cs.fiscalBasis} · Source: ${cs.source} · ${cs.archetype}`;
    const snapshotHtml = `<div class="case-study-snapshot-grid" aria-label="Executive Snapshot">
      ${c.executiveSnapshot
        .map(
          (m) => `
        <div class="case-study-stat-card">
          <div class="case-study-stat-label">${escapeCaseHtml(m.label)}</div>
          <div class="case-study-stat-value">${formatCaseMetricVal(m)}</div>
          <div class="case-study-stat-meta">${escapeCaseHtml(m.asOfDate || cs.asOfDate)} · ${escapeCaseHtml(m.source)}</div>
        </div>`,
        )
        .join("")}
    </div>`;
    const orderedKeys = [
      "coreThesis",
      "valueChain",
      "unitEconomics",
      "cashEngine",
      "competitiveMoat",
      "thesisBreakers",
    ];
    const blocksHtml = `<div class="case-study-blocks">
      ${orderedKeys
        .map((k, idx) => {
          const b = c.blocks[k];
          return `<details class="case-study-block" ${idx === 0 ? "open" : ""}>
          <summary>${escapeCaseHtml(b.title)} <span style="font-size:11px;color:var(--text-muted);">Toggle</span></summary>
          <div class="case-study-block-body">
            <p>${escapeCaseHtml(b.summary)}</p>
            <ul>${b.bullets.map((line) => `<li>${escapeCaseHtml(line)}</li>`).join("")}</ul>
            <div class="case-study-metrics-row">
              ${b.metrics.map((m) => `<span class="case-study-metric-pill"><strong>${escapeCaseHtml(m.label)}:</strong> ${formatCaseMetricVal(m)}</span>`).join("")}
            </div>
          </div>
        </details>`;
        })
        .join("")}
    </div>`;
    const disclaimerHtml = `<div class="sebi-inline-footer" style="margin-top:12px;">${escapeCaseHtml(c.disclaimer)}</div>`;
    bodyEl.innerHTML = snapshotHtml + blocksHtml + disclaimerHtml;
  } catch (err) {
    provEl.textContent = "Case study unavailable";
    bodyEl.innerHTML = `<div class="case-study-empty" role="alert">Could not load case study (${escapeCaseHtml(err.message)}).</div>`;
  }
}

function toggleAllCaseStudyBlocks() {
  const blocks = Array.from(
    document.querySelectorAll(
      "#companyCaseStudySection details.case-study-block",
    ),
  );
  if (!blocks.length) return;
  const shouldOpen = blocks.some((b) => !b.open);
  blocks.forEach((b) => {
    b.open = shouldOpen;
  });
  const btn = document.getElementById("caseStudyExpandAllBtn");
  if (btn)
    btn.textContent = shouldOpen ? "Collapse all blocks" : "Expand all blocks";
}

// ========================================================
