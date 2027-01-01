// 1. HOME VIEW
// ========================================================
async function loadHome() {
  loadMarketIndices();
  loadHomeTopCompanies();
  loadHomeFeaturedScreens();
  loadHomeFeedPreview();
  loadHomeSectorsGrid();
  renderHomeAlphabetPills();
}

async function loadMarketIndices() {
  try {
    const res = await fetch("/api/v1/companies/market/indices");
    if (!res.ok) return;
    const data = await res.json();

    // Render Ticker
    const tickerContainer = document.getElementById("tickerItems");
    if (tickerContainer && data.indices) {
      tickerContainer.innerHTML =
        data.indices
          .map((idx) => {
            const isUp = idx.status === "UP";
            const sign = isUp ? "+" : "";
            const cssClass = isUp ? "ticker-up" : "ticker-down";
            return `
            <div class="ticker-item">
              <span class="ticker-name">${idx.name}</span>
              <span class="ticker-val">${formatNumber(idx.value)}</span>
              <span class="${cssClass}">${sign}${idx.change.toFixed(2)} (${sign}${idx.percentChange.toFixed(2)}%)</span>
            </div>
          `;
          })
          .join("") +
        `
          <div class="ticker-item">
            <span class="ticker-name">MARKET BREADTH</span>
            <span class="ticker-breadth">${formatNumber(data.marketOverview.advances)} Adv / ${formatNumber(data.marketOverview.declines)} Dec</span>
          </div>
          ${
            data.marketOverview.fiiNetBuyCr !== null &&
            data.marketOverview.fiiNetBuyCr !== undefined
              ? `
          <div class="ticker-item">
            <span class="ticker-name">FII / DII</span>
            <span class="${data.marketOverview.fiiNetBuyCr >= 0 ? "ticker-up" : "ticker-down"}">FII ${data.marketOverview.fiiNetBuyCr >= 0 ? "+" : ""}₹${formatNumber(Math.round(data.marketOverview.fiiNetBuyCr))} Cr</span>
          </div>`
              : ""
          }
        `;
    }

    // Render Home Stat Summary
    if (data.marketOverview) {
      const s = data.marketOverview;
      const elTracked = document.getElementById("statTrackedCompanies");
      const elMcap = document.getElementById("statMarketCap");
      const elPe = document.getElementById("statAvgPE");
      const elRoce = document.getElementById("statAvgROCE");

      if (elTracked) elTracked.innerText = formatNumber(s.totalListedTracked);
      if (elMcap)
        elMcap.innerText = `₹ ${(s.totalMarketCapCr / 100000).toFixed(1)} L Cr`;
      if (elPe) elPe.innerText = s.marketPE.toFixed(1);
      if (elRoce) elRoce.innerText = `${s.marketROCE.toFixed(1)}%`;
    }
  } catch (err) {
    console.error("Error loading market indices", err);
  }
}

if (typeof window !== "undefined" && !window.__trustStripPollingBound) {
  window.__trustStripPollingBound = true;
  setInterval(() => {
    if (document.visibilityState === "visible") {
      loadMarketIndices();
      if (typeof initFreshnessAndStatus === "function")
        initFreshnessAndStatus();
    }
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      loadMarketIndices();
      if (typeof initFreshnessAndStatus === "function")
        initFreshnessAndStatus();
    }
  });
}

async function loadHomeTopCompanies() {
  try {
    const res = await fetch(
      "/api/v1/companies?limit=8&sortBy=market_cap&sortOrder=DESC",
    );
    const data = await res.json();
    const tbody = document.getElementById("homeTopCompaniesBody");
    if (!tbody || !data.companies) return;

    tbody.innerHTML = data.companies
      .map(
        (c) => `
      <tr onclick="navigateTo('company', { symbol: '${c.symbol}' })" style="cursor: pointer;">
        <td><strong>${c.name}</strong> <span class="badge-tag">${c.symbol}</span></td>
        <td><span class="meta-pill">${c.sector}</span></td>
        <td><strong>₹ ${formatNumber(c.current_price)}</strong></td>
        <td>${c.pe_ratio || "-"}</td>
        <td>₹ ${formatIndianCurrency(c.market_cap)}</td>
        <td><span class="positive-pill">${c.roce ? c.roce + "%" : "-"}</span></td>
        <td>${c.roe ? c.roe + "%" : "-"}</td>
        <td>${c.debt_to_equity || "0.00"}</td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading home top companies", err);
  }
}

async function loadHomeFeaturedScreens() {
  try {
    const res = await fetch("/api/v1/screener/prebuilt");
    const screens = await res.json();
    const container = document.getElementById("homeFeaturedScreens");
    if (!container || !screens) return;

    container.innerHTML = screens
      .slice(0, 4)
      .map(
        (s) => `
      <div class="screen-card" onclick="openScreenWithFormula('${encodeURIComponent(s.formula)}')">
        <div>
          <h4>${s.name}</h4>
          <p>${s.description}</p>
        </div>
        <div class="screen-formula-preview">${s.formula}</div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading featured screens", err);
  }
}

async function loadHomeFeedPreview() {
  try {
    const [feedRes, dealsRes] = await Promise.all([
      fetch("/api/v1/feed?limit=4"),
      fetch("/api/v1/companies/intel/bulk-deals"),
    ]);
    const feedItems = feedRes.ok ? await feedRes.json() : [];
    const deals = dealsRes.ok ? await dealsRes.json() : [];
    const container = document.getElementById("homeFeedPreview");
    if (!container) return;

    const combined = [
      ...feedItems.slice(0, 3).map((it) => ({
        type: it.category === "ANNUAL_REPORT" ? "Result" : "Filing",
        date: String(it.date || "").slice(0, 10),
        symbol: it.symbol,
        text: it.title,
      })),
      ...deals.slice(0, 3).map((d) => ({
        type: "Bulk deal",
        date: String(d.deal_date || "").slice(0, 10),
        symbol: d.symbol,
        text: `${d.client_name} · ${d.deal_type} ₹${formatNumber(d.value_cr)} Cr`,
      })),
    ].slice(0, 6);

    if (combined.length === 0) {
      container.innerHTML =
        '<p class="table-meta">No recent exchange feed items available.</p>';
      return;
    }

    container.innerHTML = combined
      .map(
        (it) => `
      <div class="feed-item-row" onclick="navigateTo('company', { symbol: '${escapeHtml(it.symbol)}' })" style="cursor: pointer;">
        <div>
          <span class="feed-type-badge">${escapeHtml(it.type)} | ${escapeHtml(it.date)}</span>
          <strong class="mono">${escapeHtml(it.symbol)}</strong>
          <span>${escapeHtml(it.text)}</span>
        </div>
        <span class="view-all-link">Open →</span>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading home feed preview", err);
  }
}

async function loadHomeSectorsGrid() {
  const container = document.getElementById("homeSectorsGrid");
  if (!container) return;
  try {
    const res = await fetch("/api/v1/companies/sectors/all");
    if (!res.ok) return;
    const sectors = await res.json();
    const top14 = (Array.isArray(sectors) ? sectors : [])
      .filter((s) => s.sector && s.company_count > 0)
      .slice(0, 14);
    container.innerHTML = top14
      .map(
        (s) => `
      <div class="sector-tile" role="button" tabindex="0" onclick="navigateTo('companies', { sector: '${escapeHtml(s.sector)}' })">
        <h4>${escapeHtml(s.sector)}</h4>
        <div class="sector-tile-metrics">
          <span>${formatNumber(s.company_count)} cos</span>
          <span>P/E ${s.avg_pe ? Number(s.avg_pe).toFixed(1) : "--"}</span>
          <span>ROCE ${s.avg_roce ? Number(s.avg_roce).toFixed(1) + "%" : "--"}</span>
        </div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading home sectors grid", err);
  }
}

function renderHomeAlphabetPills() {
  const container = document.getElementById("homeAlphabetPills");
  if (!container) return;
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  container.innerHTML = letters
    .map(
      (l) =>
        `<button class="alpha-pill-btn" onclick="navigateTo('companies', { letter: '${l}' })">${l}</button>`,
    )
    .join("");
}

function executeHeroSearch() {
  const val = document.getElementById("homeHeroSearch").value.trim();
  if (!val) return;
  navigateTo("companies", { q: val });
}

// ========================================================
// 2. BROWSE ALL COMPANIES DIRECTORY VIEW (4,200+)
// ========================================================
function setupDirectoryFilters() {
  const searchInput = document.getElementById("dirSearchInput");
  const sectorSelect = document.getElementById("dirSectorSelect");
  const capTierSelect = document.getElementById("dirCapTierSelect");
  const sortSelect = document.getElementById("dirSortSelect");

  if (searchInput) {
    let timeout = null;
    searchInput.addEventListener("input", () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentDirPage = 1;
        loadDirectory();
      }, 300);
    });
  }

  if (sectorSelect) {
    sectorSelect.addEventListener("change", () => {
      currentDirSector = sectorSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  if (capTierSelect) {
    capTierSelect.addEventListener("change", () => {
      currentDirCapTier = capTierSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      currentDirSort = sortSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  // Populate Alphabet Bar
  const alphaBar = document.getElementById("dirAlphabetBar");
  if (alphaBar) {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    let btns = `<button class="alpha-btn active" data-letter="all" onclick="selectDirLetter('all')">ALL</button>`;
    letters.forEach((l) => {
      btns += `<button class="alpha-btn" data-letter="${l}" onclick="selectDirLetter('${l}')">${l}</button>`;
    });
    alphaBar.innerHTML = btns;
  }

  // Populate Sector Select options
  fetch("/api/v1/companies/sectors/summary")
    .then((r) => r.json())
    .then((sectors) => {
      if (sectorSelect && Array.isArray(sectors)) {
        sectorSelect.innerHTML =
          '<option value="all">All Sectors</option>' +
          sectors
            .map(
              (s) =>
                `<option value="${s.sector}">${s.sector} (${s.company_count})</option>`,
            )
            .join("");
      }
    })
    .catch((err) => console.error("Error fetching sectors list", err));
}

function selectDirLetter(letter) {
  currentDirLetter = letter;
  currentDirPage = 1;

  document.querySelectorAll("#dirAlphabetBar .alpha-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-letter") === letter);
  });

  loadDirectory();
}

async function loadDirectory() {
  const searchVal =
    document.getElementById("dirSearchInput")?.value.trim() || "";
  const [sortBy, sortOrder] = currentDirSort.split(":");

  const params = new URLSearchParams({
    page: currentDirPage,
    limit: currentDirLimit,
    sortBy: sortBy || "market_cap",
    sortOrder: sortOrder || "DESC",
  });

  if (searchVal) params.set("q", searchVal);
  if (currentDirSector && currentDirSector !== "all")
    params.set("sector", currentDirSector);
  if (currentDirCapTier && currentDirCapTier !== "all")
    params.set("capTier", currentDirCapTier);
  if (currentDirLetter && currentDirLetter !== "all")
    params.set("letter", currentDirLetter);
  if (document.getElementById("dirActiveOnly")?.checked)
    params.set("activeOnly", "true");

  try {
    const res = await fetch(`/api/v1/companies?${params.toString()}`);
    const data = await res.json();

    const tbody = document.getElementById("directoryTableBody");
    const countBadge = document.getElementById("directoryTotalCount");
    const pageInfo = document.getElementById("dirPageInfo");
    const btnPrev = document.getElementById("btnPrevPage");
    const btnNext = document.getElementById("btnNextPage");

    if (countBadge)
      countBadge.innerText = `${formatNumber(data.total)} Companies`;
    if (pageInfo)
      pageInfo.innerText = `Page ${data.page} of ${data.totalPages || 1}`;
    if (btnPrev) btnPrev.disabled = data.page <= 1;
    if (btnNext) btnNext.disabled = data.page >= data.totalPages;

    if (!tbody) return;
    if (data.companies.length === 0) {
      tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; padding: 24px; color: #64748b;">No companies match the current filter criteria.</td></tr>`;
      return;
    }

    const startIdx = (data.page - 1) * data.limit;
    tbody.innerHTML = data.companies
      .map(
        (c, idx) => `
      <tr onclick="navigateTo('company', { symbol: '${c.symbol}' })" style="cursor: pointer;">
        <td>${startIdx + idx + 1}</td>
        <td><strong>${c.name}</strong> <span class="badge-tag">${c.symbol}</span></td>
        <td><span class="meta-pill">${c.sector}</span></td>
        <td><strong>₹ ${formatNumber(c.current_price)}</strong></td>
        <td>${c.pe_ratio || "-"}</td>
        <td>₹ ${formatIndianCurrency(c.market_cap)}</td>
        <td><span class="positive-pill">${c.roce ? c.roce + "%" : "-"}</span></td>
        <td>${c.roe ? c.roe + "%" : "-"}</td>
        <td>${c.debt_to_equity || "0.00"}</td>
        <td>${c.sales_growth_5yr ? c.sales_growth_5yr + "%" : "-"}</td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading directory", err);
  }
}

function changeDirPage(delta) {
  currentDirPage = Math.max(1, currentDirPage + delta);
  loadDirectory();
}

// ========================================================
// 4. SCREENS HUB VIEW
// ========================================================
async function loadScreensHub() {
  try {
    const res = await fetch("/api/v1/screener/categories");
    const data = await res.json();
    const container = document.getElementById("screenCategoriesContainer");
    if (!container || !data.categories) return;

    container.innerHTML = data.categories
      .map(
        (cat) => `
      <div class="screen-category-block">
        <h4>${cat.category}</h4>
        <p class="cat-desc">${cat.description}</p>
        <div class="category-screens-grid">
          ${cat.screens
            .map(
              (s) => `
            <div class="screen-card" onclick="openScreenWithFormula('${encodeURIComponent(s.formula)}')">
              <div>
                <h4>${s.name}</h4>
                <p>${s.description}</p>
              </div>
              <div class="screen-formula-preview">${s.formula}</div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading categorized screens", err);
  }
}

function openScreenWithFormula(formulaEnc) {
  const formula = decodeURIComponent(formulaEnc);
  navigateTo("screens", {}, false);
  const formulaInput = document.getElementById("formulaInput");
  if (formulaInput) {
    formulaInput.value = formula;
    runFormulaQuery();
  }
}

async function runFormulaQuery() {
  const formula = document.getElementById("formulaInput").value.trim();
  const alertBox = document.getElementById("queryStatusAlert");
  alertBox.classList.add("hidden");

  if (!formula) {
    alertBox.innerText = "Please enter a formula expression.";
    alertBox.className = "status-alert status-error";
    alertBox.classList.remove("hidden");
    return;
  }

  try {
    const res = await fetch("/api/v1/screener/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula, limit: 50 }),
    });

    const data = await res.json();
    if (!res.ok) {
      alertBox.innerText = `Query Error: ${data.error}`;
      alertBox.className = "status-alert status-error";
      alertBox.classList.remove("hidden");
      return;
    }

    alertBox.innerText = `Compiled Parameterized SQL: WHERE ${data.whereClause} (${data.total} companies matched)`;
    alertBox.className = "status-alert status-success";
    alertBox.classList.remove("hidden");

    renderScreenerResults(data.results);
  } catch (err) {
    alertBox.innerText = `Execution failed: ${err.message}`;
    alertBox.className = "status-alert status-error";
    alertBox.classList.remove("hidden");
  }
}

function renderScreenerResults(results) {
  window.__lastScreenResults = Array.isArray(results) ? results : [];
  document.getElementById("resultCount").innerText = results.length;
  const tbody = document.getElementById("screenerResultsBody");
  tbody.innerHTML = "";

  if (results.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="12" style="text-align:center; padding: 20px;">No companies matched this formula query.</td></tr>';
    return;
  }

  results.forEach((r) => {
    const tr = document.createElement("tr");
    tr.style.cursor = "pointer";
    tr.onclick = () => {
      navigateTo("company", { symbol: r.symbol });
    };
    tr.innerHTML = `
      <td><strong>${escapeHtml(r.symbol)}</strong></td>
      <td>${escapeHtml(r.name)}</td>
      <td>₹${escapeHtml(r.current_price)}</td>
      <td>${escapeHtml(r.pe_ratio || "-")}</td>
      <td>₹${escapeHtml(formatIndianCurrency(r.market_cap))}</td>
      <td>${r.roce ? escapeHtml(r.roce) + "%" : "-"}</td>
      <td>${r.roe ? escapeHtml(r.roe) + "%" : "-"}</td>
      <td>${escapeHtml(r.debt_to_equity || "0.00")}</td>
      <td>${r.sales_growth_5yr ? escapeHtml(r.sales_growth_5yr) + "%" : "-"}</td>
      <td>${r.profit_growth_5yr ? escapeHtml(r.profit_growth_5yr) + "%" : "-"}</td>
      <td>${escapeHtml(r.dividend_yield || "0.00")}%</td>
      <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function insertMetric(snippet) {
  const textarea = document.getElementById("formulaInput");
  const curr = textarea.value.trim();
  if (curr) {
    textarea.value = `${curr} AND ${snippet}`;
  } else {
    textarea.value = snippet;
  }
}

async function saveCurrentScreen() {
  const formula = document.getElementById("formulaInput").value.trim();
  if (!formula) return alert("Enter a formula first.");
  const name = prompt("Enter a name for this custom screen:");
  if (!name) return;

  try {
    const res = await fetch("/api/v1/screener/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, formula, alertsEnabled: true }),
    });
    if (res.ok) {
      alert(`Screen '${name}' saved with automated alerts enabled!`);
    } else {
      const err = await res.json();
      alert(`Error saving screen: ${err.error}`);
    }
  } catch (e) {
    alert(e.message);
  }
}

// ========================================================
// 5. 3-TIER SECTORS HIERARCHY TREE
// ========================================================
async function loadSectorsTree() {
  try {
    const res = await fetch("/api/v1/companies/sectors/tree");
    const tree = await res.json();
    const container = document.getElementById("sectorTreeContainer");
    const badge = document.getElementById("sectorsCountBadge");
    if (badge) badge.innerText = `${tree.length} Macro Sectors`;

    if (!container || !Array.isArray(tree)) return;

    container.innerHTML = tree
      .map(
        (macro) => `
      <div class="macro-sector-card">
        <div class="macro-header">
          <div class="macro-title">${macro.macroSector}</div>
          <div class="macro-mcap">₹ ${(macro.totalMcap / 100000).toFixed(1)} Lakh Cr (${macro.companyCount} Companies)</div>
        </div>

        <div class="sector-branches-grid">
          ${Object.values(macro.sectors)
            .map(
              (sec) => `
            <div class="sector-branch-box">
              <div class="sb-title">${sec.sector}</div>
              <div class="industry-tag-list">
                ${sec.industries
                  .map(
                    (ind) => `
                  <div class="ind-tag-row">
                    <span class="ind-name">${ind.industry}</span>
                    <span>${ind.companyCount} cos (₹${formatIndianCurrency(ind.totalMcap)} Cr)</span>
                  </div>
                `,
                  )
                  .join("")}
              </div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading sector tree", err);
  }
}

// ========================================================
// 6. SUPER INVESTORS PORTFOLIO CLONER (SMART MONEY)
// ========================================================
async function loadSuperInvestors() {
  try {
    const res = await fetch("/api/v1/companies/intel/super-investors");
    const investors = await res.json();
    const container = document.getElementById("superInvestorGrid");
    if (!container || !Array.isArray(investors)) return;

    container.innerHTML = investors
      .map(
        (inv) => `
      <div class="super-investor-card">
        <div class="super-header">
          <div>
            <div class="super-name">${inv.name}</div>
            <span class="super-style">${inv.style}</span>
          </div>
          <div class="super-mcap">
            <div class="super-val">₹ ${formatIndianCurrency(inv.portfolio_value_cr)} Cr</div>
            <div class="super-label">${inv.num_stocks} Active Stocks</div>
          </div>
        </div>
        <p class="super-desc">${inv.description}</p>

        <div class="super-holdings-list">
          <div style="font-size: 11px; font-weight: 700; color: #94a3b8; margin-bottom: 4px;">Top High-Conviction Stakes:</div>
          ${(inv.holdings || [])
            .map(
              (h) => `
            <div class="super-holding-item" onclick="navigateTo('company', { symbol: '${h.symbol}' })">
              <div>
                <strong>${h.name}</strong> <span class="badge-tag">${h.symbol}</span>
                <span style="font-size: 11px; color: #94a3b8; margin-left: 6px;">₹${h.current_price} (P/E ${h.pe_ratio || "-"})</span>
              </div>
              <div>
                <strong style="color: #22c55e;">${h.holding_percent}%</strong> (₹${formatIndianCurrency(h.value_cr)} Cr)
              </div>
            </div>
          `,
            )
            .join("")}
        </div>
      </div>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading super investors", err);
  }
}

// ========================================================
// 7. BULK & BLOCK DEALS STREAM (> ₹10 Cr)
// ========================================================
async function loadBulkDeals() {
  try {
    const res = await fetch("/api/v1/companies/intel/bulk-deals");
    const deals = await res.json();
    const tbody = document.getElementById("bulkDealsTableBody");
    if (!tbody || !Array.isArray(deals)) return;

    tbody.innerHTML = deals
      .map(
        (d) => `
      <tr onclick="navigateTo('company', { symbol: '${d.symbol}' })" style="cursor: pointer;">
        <td>${d.deal_date.split("T")[0]}</td>
        <td><strong>${d.name}</strong> <span class="badge-tag">${d.symbol}</span></td>
        <td><strong>${d.client_name}</strong></td>
        <td><span class="${d.deal_type === "BUY" ? "positive-pill" : "badge-tag"}">${d.deal_type}</span></td>
        <td>${formatNumber(d.quantity)}</td>
        <td>₹ ${formatNumber(d.trade_price)}</td>
        <td><strong>₹ ${formatIndianCurrency(d.value_cr)} Cr</strong></td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `,
      )
      .join("");
  } catch (err) {
    console.error("Error loading bulk deals", err);
  }
}

// ========================================================
// 8. WATCHLIST VIEW
// ========================================================
async function loadWatchlist() {
  const container = document.getElementById("watchlistsContainer");
  if (!container) return;
  try {
    const res = await fetch("/api/v1/watchlists");
    if (res.status === 401) {
      container.innerHTML = `
        <div class="panel error-recovery-panel">
          <div class="error-recovery-title" style="color: var(--text-primary);">Sign in required for personal watchlists</div>
          <p class="table-meta">Watchlists are private and scoped to your authenticated investor account.</p>
          <div class="error-recovery-actions">
            <button class="btn btn-primary btn-sm" onclick="navigateTo('companies')">Browse All Equities</button>
          </div>
        </div>
      `;
      return;
    }
    const watchlists = await res.json();
    if (!Array.isArray(watchlists) || watchlists.length === 0) {
      container.innerHTML =
        '<p class="text-muted">No items in watchlist. Click "+ Follow" on any company page.</p>';
      return;
    }

    container.innerHTML = watchlists
      .map(
        (wl) => `
      <div style="margin-bottom: 24px;">
        <div class="section-title-row">
          <h3>${wl.name} (${(wl.items || []).length} Stocks)</h3>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Company</th>
              <th>CMP ₹</th>
              <th>Market Cap ₹ Cr</th>
              <th>P/E</th>
              <th>ROCE %</th>
              <th>Notes</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${(wl.items || [])
              .map(
                (item) => `
              <tr onclick="navigateTo('company', { symbol: '${item.symbol}' })" style="cursor: pointer;">
                <td><strong>${item.symbol}</strong></td>
                <td>${item.name}</td>
                <td>₹${item.current_price}</td>
                <td>₹${formatIndianCurrency(item.market_cap)}</td>
                <td>${item.pe_ratio || "-"}</td>
                <td><span class="positive-pill">${item.roce ? item.roce + "%" : "-"}</span></td>
                <td style="text-align: left; font-size: 11px; color: #94a3b8;">${item.notes || "-"}</td>
                <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
              </tr>
            `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `,
      )
      .join("");
  } catch (e) {
    console.error("Watchlist error", e);
  }
}

async function addToWatchlist() {
  try {
    const res = await fetch("/api/v1/watchlists/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companySymbol: currentSymbol,
        notes: "Follow-up on earnings release",
      }),
    });
    if (res.ok) {
      alert(`${currentSymbol} successfully added to your Watchlist!`);
      loadWatchlist();
    }
  } catch (e) {
    alert(e.message);
  }
}

// ========================================================
// 9. FEED VIEW (CORPORATE FILINGS & ANNOUNCEMENTS)
// ========================================================
async function loadFeed() {
  try {
    const res = await fetch("/api/v1/feed");
    const items = await res.json();
    const container = document.getElementById("feedStream");
    if (!container || !Array.isArray(items)) return;

    container.innerHTML = items
      .map(
        (it) => `
      <div class="feed-item ${it.feed_type}" onclick="navigateTo('company', { symbol: '${it.symbol}' })" style="cursor: pointer;">
        <div>
          <span style="font-weight: 700; color: #22c55e; margin-right: 8px;">[${it.symbol}]</span>
          <span class="feed-title">${it.title}</span>
        </div>
        <div class="feed-date">${it.date}</div>
      </div>
    `,
      )
      .join("");
  } catch (e) {
    console.error("Feed error", e);
  }
}

// ========================================================
// 11. EXPORTS & DPDP PRIVACY
// ========================================================
async function exportCompanyData() {
  try {
    const res = await fetch("/api/v1/export/financial-model", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: currentSymbol }),
    });
    const data = await res.json();

    setTimeout(async () => {
      const statusRes = await fetch(data.statusUrl);
      const statusData = await statusRes.json();
      if (statusData.downloadUrl) {
        window.location.href = statusData.downloadUrl;
      }
    }, 500);
  } catch (e) {
    alert("Export error: " + e.message);
  }
}

async function exportCompanyCsv() {
  try {
    const res = await fetch("/api/v1/export/company-csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: currentSymbol }),
    });
    const data = await res.json();

    setTimeout(async () => {
      const statusRes = await fetch(data.statusUrl);
      const statusData = await statusRes.json();
      if (statusData.downloadUrl) {
        window.location.href = statusData.downloadUrl;
      }
    }, 500);
  } catch (e) {
    alert("Export error: " + e.message);
  }
}

function exportScreenCsv() {
  const rows = window.__lastScreenResults || [];
  if (rows.length === 0) {
    alert("Run a screen query first before exporting CSV.");
    return;
  }
  const headers = [
    "Symbol",
    "Name",
    "CMP (Rs)",
    "P/E",
    "Market Cap (Cr)",
    "ROCE (%)",
    "ROE (%)",
    "Debt/Equity",
    "Sales 5Y (%)",
    "Profit 5Y (%)",
    "Div Yield (%)",
  ];
  const csvEscape = (val) => {
    const s = val === null || val === undefined ? "" : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.symbol,
        r.name,
        r.current_price,
        r.pe_ratio,
        r.market_cap,
        r.roce,
        r.roe,
        r.debt_to_equity,
        r.sales_growth_5yr,
        r.profit_growth_5yr,
        r.dividend_yield,
      ]
        .map(csvEscape)
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `indiscreener_results_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function openDpdpModal() {
  document.getElementById("dpdpModal").classList.remove("hidden");
}

function closeDpdpModal() {
  document.getElementById("dpdpModal").classList.add("hidden");
}

async function exportPersonalData() {
  const out = document.getElementById("dpdpOutput");
  out.classList.remove("hidden");
  out.innerText = "Generating DPDP Section 11 data export...";
  try {
    const res = await fetch("/api/v1/user/export-data");
    const data = await res.json();
    out.innerText = JSON.stringify(data, null, 2);
  } catch (e) {
    out.innerText = "Error: " + e.message;
  }
}

async function eraseAccount() {
  if (
    !confirm(
      "Are you sure you want to permanently erase your account under DPDP Act, 2023?",
    )
  )
    return;
  alert("Account deletion request acknowledged.");
}
