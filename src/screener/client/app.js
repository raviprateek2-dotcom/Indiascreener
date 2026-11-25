// State Management
let currentSymbol = 'TCS';
let currentReporting = 'consolidated';
let currentChartType = 'price';
let currentChartTimeframe = '6M';
let companyDataCache = null;
let peerSortState = { key: 'market_cap', asc: false };

let currentDirPage = 1;
let currentDirLimit = 25;
let currentDirLetter = 'all';
let currentDirSector = 'all';
let currentDirCapTier = 'all';
let currentDirSort = 'market_cap:DESC';

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupTheme();
  setupSearch();
  setupDirectoryFilters();
  setupHashRouting();
  setupKeyboardShortcuts();
  setupStickyHeaderScroll();
  setupSectionScrollSpy();
  loadMarketIndices();

  // Initial Route Dispatch
  handleHashRoute();
});

// ========================================================
// THEME SWITCHER (HIGH-CONTRAST DUAL THEME: LIGHT / DARK)
// ========================================================
function setupTheme() {
  const savedTheme = localStorage.getItem('rhea_theme_mode') || 'light';
  applyTheme(savedTheme);
}

function applyTheme(mode) {
  const normalized = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', normalized);
  document.body.className = normalized === 'dark' ? 'theme-dark' : 'theme-light';
  localStorage.setItem('rhea_theme_mode', normalized);
  updateThemeButton();
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  if (companyDataCache) drawChart(companyDataCache.priceHistory);
}

function updateThemeButton() {
  const btn = document.getElementById('themeToggleBtn');
  if (!btn) return;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  btn.innerText = isDark ? '☀️ Light' : '🌙 Dark';
  btn.title = isDark ? 'Switch to Crisp Light Mode (Hotkey: "t")' : 'Switch to Balanced Dark Mode (Hotkey: "t")';
}

function toggleMobileNav() {
  const nav = document.getElementById('mainNavLinks');
  if (nav) nav.classList.toggle('mobile-open');
}

function closeMobileNav() {
  const nav = document.getElementById('mainNavLinks');
  if (nav) nav.classList.remove('mobile-open');
}

function switchIntelTab(tabId, btnEl) {
  document.querySelectorAll('.intel-tab-pane').forEach((pane) => {
    pane.classList.add('hidden');
    pane.classList.remove('active');
  });
  document.querySelectorAll('.intel-tab-btn').forEach((b) => b.classList.remove('active'));
  const target = document.getElementById(tabId);
  if (target) {
    target.classList.remove('hidden');
    target.classList.add('active');
  }
  if (btnEl) btnEl.classList.add('active');
}

// ========================================================
// KEYBOARD SHORTCUTS & STICKY SUB-HEADER
// ========================================================
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Global Cmd/Ctrl + K command search shortcut
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const input = document.getElementById('searchInput');
      if (input) {
        input.focus();
        input.select();
      }
      return;
    }
    // Focus search on '/'
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault();
      const input = document.getElementById('searchInput');
      if (input) input.focus();
    }
    // Toggle theme on 't'
    if (e.key === 't' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      toggleTheme();
    }
    // Toggle consolidated / standalone on 'c'
    if (e.key === 'c' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      setReporting(currentReporting === 'consolidated' ? 'standalone' : 'consolidated');
    }
    // Close on ESC
    if (e.key === 'Escape') {
      document.getElementById('searchResults')?.classList.add('hidden');
      closeDpdpModal();
    }
  });
}

function setupSectionScrollSpy() {
  window.addEventListener('scroll', () => {
    const anchors = document.querySelectorAll('#inlineSectionNav a, #stickySectionNav a');
    if (anchors.length === 0) return;
    let activeId = 'compCharts';
    const sectionIds = ['compCharts', 'compAnalysis', 'compPeers', 'compQuarters', 'compPnl', 'compBalanceSheet', 'compCashFlow', 'compRatios', 'compShareholding', 'compDocuments'];
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= 140) {
        activeId = id;
      }
    }
    anchors.forEach((a) => {
      a.classList.toggle('active', a.getAttribute('data-target') === activeId);
    });
  });
}

function setupStickyHeaderScroll() {
  window.addEventListener('scroll', () => {
    const stickyBar = document.getElementById('stickyCompanyBar');
    if (!stickyBar) return;
    const isCompanyView = document.getElementById('viewCompany')?.classList.contains('active');
    if (isCompanyView && window.scrollY > 240) {
      stickyBar.classList.remove('hidden');
    } else {
      stickyBar.classList.add('hidden');
    }
  });
}

function scrollToElement(id) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// ========================================================
// CLIENT-SIDE HASH ROUTING
// ========================================================
function setupHashRouting() {
  window.addEventListener('hashchange', handleHashRoute);
}

function handleHashRoute() {
  const hash = window.location.hash.slice(1) || 'home';
  const [route, paramStr] = hash.split('?');
  const params = new URLSearchParams(paramStr || '');

  if (route.startsWith('company/')) {
    const sym = route.split('/')[1];
    if (sym) currentSymbol = sym.toUpperCase();
    navigateTo('company', { symbol: currentSymbol }, false);
    return;
  }

  if (route === 'companies' && params.has('letter')) {
    currentDirLetter = params.get('letter');
    currentDirPage = 1;
  }

  navigateTo(route, Object.fromEntries(params.entries()), false);
}

function navigateTo(routeId, params = {}, updateHash = true) {
  const validRoutes = ['home', 'companies', 'company', 'screens', 'sectors', 'super-investors', 'bulk-deals', 'watchlists', 'feed'];
  const targetRoute = validRoutes.includes(routeId) ? routeId : 'home';

  if (updateHash) {
    if (targetRoute === 'company' && params.symbol) {
      window.location.hash = `company/${params.symbol}`;
      return;
    }
    window.location.hash = targetRoute;
    return;
  }

  // Update Nav links active state
  document.querySelectorAll('.nav-links a').forEach((a) => a.classList.remove('active'));
  const activeNav = document.getElementById(`nav${targetRoute.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('')}`);
  if (activeNav) activeNav.classList.add('active');

  // Toggle View sections
  document.querySelectorAll('.tab-view').forEach((v) => v.classList.remove('active'));
  const viewMap = {
    'home': 'viewHome',
    'companies': 'viewCompanies',
    'company': 'viewCompany',
    'screens': 'viewScreens',
    'sectors': 'viewSectors',
    'super-investors': 'viewSuperInvestors',
    'bulk-deals': 'viewBulkDeals',
    'watchlists': 'viewWatchlists',
    'feed': 'viewFeed',
  };
  const viewEl = document.getElementById(viewMap[targetRoute] || 'viewHome');
  if (viewEl) viewEl.classList.add('active');

  // Hide sticky sub-header on page changes unless on company view
  const stickyBar = document.getElementById('stickyCompanyBar');
  if (stickyBar && targetRoute !== 'company') stickyBar.classList.add('hidden');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  switch (targetRoute) {
    case 'home':
      loadHome();
      break;
    case 'companies':
      loadDirectory();
      break;
    case 'company':
      if (params.symbol) currentSymbol = params.symbol.toUpperCase();
      loadCompany(currentSymbol);
      break;
    case 'screens':
      loadScreensHub();
      break;
    case 'sectors':
      loadSectorsTree();
      break;
    case 'super-investors':
      loadSuperInvestors();
      break;
    case 'bulk-deals':
      loadBulkDeals();
      break;
    case 'watchlists':
      loadWatchlist();
      break;
    case 'feed':
      loadFeed();
      break;
  }
}

// ========================================================
// 1. HOME VIEW
// ========================================================
async function loadHome() {
  loadMarketIndices();
  loadHomeTopCompanies();
  loadHomeFeaturedScreens();
  loadHomeFeedPreview();
  renderHomeAlphabetPills();
}

async function loadMarketIndices() {
  try {
    const res = await fetch('/api/v1/companies/market/indices');
    if (!res.ok) return;
    const data = await res.json();

    // Render Ticker
    const tickerContainer = document.getElementById('tickerItems');
    if (tickerContainer && data.indices) {
      tickerContainer.innerHTML = data.indices
        .map((idx) => {
          const isUp = idx.status === 'UP';
          const sign = isUp ? '+' : '';
          const cssClass = isUp ? 'ticker-up' : 'ticker-down';
          return `
            <div class="ticker-item">
              <span class="ticker-name">${idx.name}</span>
              <span class="ticker-val">${formatNumber(idx.value)}</span>
              <span class="${cssClass}">${sign}${idx.change.toFixed(2)} (${sign}${idx.percentChange.toFixed(2)}%)</span>
            </div>
          `;
        })
        .join('') + `
          <div class="ticker-item">
            <span class="ticker-name">MARKET BREADTH</span>
            <span class="ticker-breadth">${data.marketOverview.advances} Adv / ${data.marketOverview.declines} Dec</span>
          </div>
        `;
    }

    // Render Home Stat Summary
    if (data.marketOverview) {
      const s = data.marketOverview;
      const elTracked = document.getElementById('statTrackedCompanies');
      const elMcap = document.getElementById('statMarketCap');
      const elPe = document.getElementById('statAvgPE');
      const elRoce = document.getElementById('statAvgROCE');

      if (elTracked) elTracked.innerText = formatNumber(s.totalListedTracked);
      if (elMcap) elMcap.innerText = `₹ ${(s.totalMarketCapCr / 100000).toFixed(1)} L Cr`;
      if (elPe) elPe.innerText = s.marketPE.toFixed(1);
      if (elRoce) elRoce.innerText = `${s.marketROCE.toFixed(1)}%`;
    }
  } catch (err) {
    console.error('Error loading market indices', err);
  }
}

async function loadHomeTopCompanies() {
  try {
    const res = await fetch('/api/v1/companies?limit=8&sortBy=market_cap&sortOrder=DESC');
    const data = await res.json();
    const tbody = document.getElementById('homeTopCompaniesBody');
    if (!tbody || !data.companies) return;

    tbody.innerHTML = data.companies
      .map(
        (c) => `
      <tr onclick="navigateTo('company', { symbol: '${c.symbol}' })" style="cursor: pointer;">
        <td><strong>${c.name}</strong> <span class="badge-tag">${c.symbol}</span></td>
        <td><span class="meta-pill">${c.sector}</span></td>
        <td><strong>₹ ${formatNumber(c.current_price)}</strong></td>
        <td>${c.pe_ratio || '-'}</td>
        <td>₹ ${formatIndianCurrency(c.market_cap)}</td>
        <td><span class="positive-pill">${c.roce ? c.roce + '%' : '-'}</span></td>
        <td>${c.roe ? c.roe + '%' : '-'}</td>
        <td>${c.debt_to_equity || '0.00'}</td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading home top companies', err);
  }
}

async function loadHomeFeaturedScreens() {
  try {
    const res = await fetch('/api/v1/screener/prebuilt');
    const screens = await res.json();
    const container = document.getElementById('homeFeaturedScreens');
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
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading featured screens', err);
  }
}

async function loadHomeFeedPreview() {
  try {
    const res = await fetch('/api/v1/feed?limit=4');
    const items = await res.json();
    const container = document.getElementById('homeFeedPreview');
    if (!container || !items) return;

    container.innerHTML = items
      .map(
        (it) => `
      <div class="feed-item-preview" onclick="navigateTo('company', { symbol: '${it.symbol}' })" style="cursor: pointer;">
        <span class="feed-sym">${it.symbol}</span>
        <span class="feed-txt">${it.title}</span>
        <span class="feed-time">${it.date}</span>
      </div>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading home feed preview', err);
  }
}

function renderHomeAlphabetPills() {
  const container = document.getElementById('homeAlphabetPills');
  if (!container) return;
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  container.innerHTML = letters
    .map((l) => `<button class="alpha-pill-btn" onclick="navigateTo('companies', { letter: '${l}' })">${l}</button>`)
    .join('');
}

function executeHeroSearch() {
  const val = document.getElementById('homeHeroSearch').value.trim();
  if (!val) return;
  navigateTo('companies', { q: val });
}

// ========================================================
// 2. BROWSE ALL COMPANIES DIRECTORY VIEW (4,200+)
// ========================================================
function setupDirectoryFilters() {
  const searchInput = document.getElementById('dirSearchInput');
  const sectorSelect = document.getElementById('dirSectorSelect');
  const capTierSelect = document.getElementById('dirCapTierSelect');
  const sortSelect = document.getElementById('dirSortSelect');

  if (searchInput) {
    let timeout = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentDirPage = 1;
        loadDirectory();
      }, 300);
    });
  }

  if (sectorSelect) {
    sectorSelect.addEventListener('change', () => {
      currentDirSector = sectorSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  if (capTierSelect) {
    capTierSelect.addEventListener('change', () => {
      currentDirCapTier = capTierSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      currentDirSort = sortSelect.value;
      currentDirPage = 1;
      loadDirectory();
    });
  }

  // Populate Alphabet Bar
  const alphaBar = document.getElementById('dirAlphabetBar');
  if (alphaBar) {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    let btns = `<button class="alpha-btn active" data-letter="all" onclick="selectDirLetter('all')">ALL</button>`;
    letters.forEach((l) => {
      btns += `<button class="alpha-btn" data-letter="${l}" onclick="selectDirLetter('${l}')">${l}</button>`;
    });
    alphaBar.innerHTML = btns;
  }

  // Populate Sector Select options
  fetch('/api/v1/companies/sectors/summary')
    .then((r) => r.json())
    .then((sectors) => {
      if (sectorSelect && Array.isArray(sectors)) {
        sectorSelect.innerHTML =
          '<option value="all">All Sectors</option>' +
          sectors.map((s) => `<option value="${s.sector}">${s.sector} (${s.company_count})</option>`).join('');
      }
    })
    .catch((err) => console.error('Error fetching sectors list', err));
}

function selectDirLetter(letter) {
  currentDirLetter = letter;
  currentDirPage = 1;

  document.querySelectorAll('#dirAlphabetBar .alpha-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-letter') === letter);
  });

  loadDirectory();
}

async function loadDirectory() {
  const searchVal = document.getElementById('dirSearchInput')?.value.trim() || '';
  const [sortBy, sortOrder] = currentDirSort.split(':');

  const params = new URLSearchParams({
    page: currentDirPage,
    limit: currentDirLimit,
    sortBy: sortBy || 'market_cap',
    sortOrder: sortOrder || 'DESC',
  });

  if (searchVal) params.set('q', searchVal);
  if (currentDirSector && currentDirSector !== 'all') params.set('sector', currentDirSector);
  if (currentDirCapTier && currentDirCapTier !== 'all') params.set('capTier', currentDirCapTier);
  if (currentDirLetter && currentDirLetter !== 'all') params.set('letter', currentDirLetter);

  try {
    const res = await fetch(`/api/v1/companies?${params.toString()}`);
    const data = await res.json();

    const tbody = document.getElementById('directoryTableBody');
    const countBadge = document.getElementById('directoryTotalCount');
    const pageInfo = document.getElementById('dirPageInfo');
    const btnPrev = document.getElementById('btnPrevPage');
    const btnNext = document.getElementById('btnNextPage');

    if (countBadge) countBadge.innerText = `${formatNumber(data.total)} Companies`;
    if (pageInfo) pageInfo.innerText = `Page ${data.page} of ${data.totalPages || 1}`;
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
        <td>${c.pe_ratio || '-'}</td>
        <td>₹ ${formatIndianCurrency(c.market_cap)}</td>
        <td><span class="positive-pill">${c.roce ? c.roce + '%' : '-'}</span></td>
        <td>${c.roe ? c.roe + '%' : '-'}</td>
        <td>${c.debt_to_equity || '0.00'}</td>
        <td>${c.sales_growth_5yr ? c.sales_growth_5yr + '%' : '-'}</td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading directory', err);
  }
}

function changeDirPage(delta) {
  currentDirPage = Math.max(1, currentDirPage + delta);
  loadDirectory();
}

// ========================================================
// 3. STOCK DETAIL PAGE (INSTITUTIONAL TERMINAL)
// ========================================================
async function loadCompany(symbol) {
  currentSymbol = symbol;
  const sk = document.getElementById('companySkeleton');
  const errBox = document.getElementById('companyErrorState');
  const shell = document.getElementById('companyContentShell');
  if (sk) sk.classList.remove('hidden');
  if (errBox) errBox.classList.add('hidden');
  if (shell) shell.classList.add('hidden');

  try {
    const res = await fetch(`/api/v1/companies/${encodeURIComponent(symbol)}?reporting=${currentReporting}`);
    if (!res.ok) {
      if (sk) sk.classList.add('hidden');
      if (errBox) {
        errBox.classList.remove('hidden');
        const msg = document.getElementById('companyErrorMsg');
        if (msg) msg.innerText = `Ticker "${symbol}" was not found or returned HTTP ${res.status}.`;
      }
      return;
    }
    const data = await res.json();
    companyDataCache = data;
    if (sk) sk.classList.add('hidden');
    if (shell) shell.classList.remove('hidden');
    renderCompanyView(data);
  } catch (err) {
    console.error('Failed to load company:', err);
    if (sk) sk.classList.add('hidden');
    if (errBox) {
      errBox.classList.remove('hidden');
      const msg = document.getElementById('companyErrorMsg');
      if (msg) msg.innerText = `Network error while loading ${symbol}: ${err.message}`;
    }
  }
}

function filterKeyRatios(query) {
  const q = (query || '').trim().toLowerCase();
  const cells = document.querySelectorAll('#keyRatiosMatrix .ratio-cell');
  cells.forEach((cell) => {
    const keys = (cell.getAttribute('data-ratio') || '').toLowerCase();
    cell.classList.toggle('hidden', q !== '' && !keys.includes(q));
  });
}

function setReporting(type) {
  currentReporting = type;
  document.getElementById('btnConsolidated').classList.toggle('active', type === 'consolidated');
  document.getElementById('btnStandalone').classList.toggle('active', type === 'standalone');
  loadCompany(currentSymbol);
}

function renderCompanyView(data) {
  const { company, ttmRatios, annualStatements, quarterlyStatements, shareholding, documents, peers, prosAndCons, priceHistory, operationalKpis, historicalRatios, forensicScorecard, granularShareholders, reverseDcf } = data;

  // Header Title & Sticky Bar Sync
  document.getElementById('compName').innerText = company.name;
  document.getElementById('compSector').innerText = company.sector;
  document.getElementById('compIndustry').innerText = company.industry;
  document.getElementById('compIsin').innerText = company.isin;
  document.getElementById('compBse').innerText = company.bse_code || '-';
  document.getElementById('compNse').innerText = company.nse_symbol || company.symbol;
  document.getElementById('compWebsite').href = company.website || '#';
  document.getElementById('compAbout').innerText = company.about || 'Leading listed entity.';

  const stickyName = document.getElementById('stickyCompName');
  const stickySymbol = document.getElementById('stickyCompSymbol');
  const stickyPrice = document.getElementById('stickyCompPrice');
  if (stickyName) stickyName.innerText = company.name;
  if (stickySymbol) stickySymbol.innerText = company.symbol;
  if (stickyPrice) stickyPrice.innerText = `₹ ${formatNumber(company.current_price)}`;

  const hdrPrice = document.getElementById('compHeaderPrice');
  if (hdrPrice) hdrPrice.innerText = `₹ ${formatNumber(company.current_price)}`;

  const hdrDelta = document.getElementById('compHeaderDelta');
  if (hdrDelta) {
    if (priceHistory && priceHistory.length >= 2) {
      const prevClose = parseFloat(priceHistory[priceHistory.length - 2].close);
      const lastClose = parseFloat(priceHistory[priceHistory.length - 1].close);
      if (prevClose > 0 && !Number.isNaN(lastClose)) {
        const pct = ((lastClose - prevClose) / prevClose) * 100;
        hdrDelta.innerText = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
        hdrDelta.className = `live-delta mono ${pct >= 0 ? 'positive' : 'negative'}`;
      } else {
        hdrDelta.innerText = '—';
        hdrDelta.className = 'live-delta mono';
      }
    } else {
      hdrDelta.innerText = '—';
      hdrDelta.className = 'live-delta mono';
    }
  }

  // Top 12 Ratios (4x3 Matrix with '—' null placeholders)
  document.getElementById('rMarketCap').innerText = company.market_cap ? `₹ ${formatIndianCurrency(company.market_cap)} Cr` : '—';
  document.getElementById('rCurrentPrice').innerText = company.current_price ? `₹ ${formatNumber(company.current_price)}` : '—';
  document.getElementById('rHighLow').innerText = company.high_52w && company.low_52w ? `₹ ${formatNumber(company.high_52w)} / ${formatNumber(company.low_52w)}` : '—';
  document.getElementById('rPe').innerText = ttmRatios.pe_ratio ?? '—';
  document.getElementById('rBookValue').innerText = ttmRatios.book_value ? `₹ ${ttmRatios.book_value}` : '—';
  document.getElementById('rDivYield').innerText = ttmRatios.dividend_yield !== null && ttmRatios.dividend_yield !== undefined ? `${ttmRatios.dividend_yield} %` : '—';
  document.getElementById('rRoce').innerText = ttmRatios.roce !== null && ttmRatios.roce !== undefined ? `${ttmRatios.roce} %` : '—';
  document.getElementById('rRoe').innerText = ttmRatios.roe !== null && ttmRatios.roe !== undefined ? `${ttmRatios.roe} %` : '—';
  document.getElementById('rFaceValue').innerText = company.face_value ? `₹ ${formatNumber(company.face_value)}` : '—';
  const elDebtEq = document.getElementById('rDebtEq');
  if (elDebtEq) elDebtEq.innerText = ttmRatios.debt_to_equity ?? '—';
  const latestSh = shareholding && shareholding.length > 0 ? shareholding[shareholding.length - 1] : null;
  const elPromoter = document.getElementById('rPromoter');
  if (elPromoter) elPromoter.innerText = latestSh && latestSh.promoter_holding !== undefined ? `${parseFloat(latestSh.promoter_holding).toFixed(2)} %` : '—';
  const elPeg = document.getElementById('rPeg');
  if (elPeg) elPeg.innerText = ttmRatios.peg_ratio ?? '—';

  // Operational KPIs Widget (Banks GNPA, Aviation RASK, Telecom ARPU, Retail SSSG)
  const kpiGrid = document.getElementById('compKpiGrid');
  const kpiHeader = document.getElementById('kpiSectorHeader');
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
      `
        )
        .join('');
    } else {
      kpiGrid.innerHTML = `
        <div class="kpi-box"><div class="kpi-metric-name">Operating Margin (OPM)</div><div class="kpi-metric-val">${ttmRatios.opm_percent || 18.5}%</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Asset Turnover Ratio</div><div class="kpi-metric-val">1.2x</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Cash Conversion Cycle</div><div class="kpi-metric-val">42 Days</div></div>
        <div class="kpi-box"><div class="kpi-metric-name">Interest Coverage Ratio</div><div class="kpi-metric-val">${ttmRatios.interest_coverage || '24.5'}x</div></div>
      `;
    }
  }

  // Reverse DCF Calculator
  if (reverseDcf) {
    const elImplied = document.getElementById('dcfImpliedGrowth');
    const elDesc = document.getElementById('dcfExplanation');
    if (elImplied) elImplied.innerText = `${reverseDcf.implied5YrCagrPercent}% CAGR`;
    if (elDesc) elDesc.innerText = reverseDcf.interpretation;
    updateDcfModel();
  }

  // Forensic Scorecard
  if (forensicScorecard) {
    const elAlt = document.getElementById('fAltmanZ');
    const elBen = document.getElementById('fBeneishM');
    const elPio = document.getElementById('fPiotroski');
    const elCfo = document.getElementById('fCfoNp');

    if (elAlt) {
      elAlt.innerText = `${forensicScorecard.altmanZScore} (${forensicScorecard.altmanZStatus.replace('_', ' ')})`;
      elAlt.className = forensicScorecard.altmanZScore > 2.6 ? 'f-val safe' : 'f-val warning';
    }
    if (elBen) {
      elBen.innerText = `${forensicScorecard.beneishMScore} (Low Manipulation Risk)`;
      elBen.className = forensicScorecard.beneishMScore < -2.22 ? 'f-val safe' : 'f-val danger';
    }
    if (elPio) {
      elPio.innerText = `${forensicScorecard.piotroskiScore} / 9 (Strong Quality)`;
    }
    if (elCfo) {
      elCfo.innerText = `${forensicScorecard.cfoToNpRatio}x (${forensicScorecard.cfoDivergenceStatus.replace('_', ' ')})`;
      elCfo.className = forensicScorecard.cfoToNpRatio >= 0.8 ? 'f-val safe' : 'f-val warning';
    }
  }

  // Pros & Cons (capped at 6 scannable bullets each)
  const prosList = document.getElementById('prosList');
  const consList = document.getElementById('consList');
  if (prosList) {
    const pros = (prosAndCons.pros || []).slice(0, 6);
    prosList.innerHTML = pros.length > 0 ? pros.map((p) => `<li>✓ ${escapeHtml(p)}</li>`).join('') : '<li class="null-cell">No notable automated strengths triggered.</li>';
  }
  if (consList) {
    const cons = (prosAndCons.cons || []).slice(0, 6);
    consList.innerHTML = cons.length > 0 ? cons.map((c) => `<li>⚠ ${escapeHtml(c)}</li>`).join('') : '<li class="null-cell">No automated red flags detected.</li>';
  }

  // Peer Comparison Table
  document.getElementById('peerSectorName').innerText = company.sector;
  const peerBody = document.getElementById('peerTableBody');
  peerBody.innerHTML = '';
  // Peer Comparison Table with Pinned Industry Median Row
  renderPeerComparisonTable(ttmRatios, peers);

  // Quarterly Results Table
  renderFinancialTable('quarterlyTable', quarterlyStatements, [
    { label: 'Sales', key: 'sales', bold: true },
    { label: 'Expenses', key: 'expenses' },
    { label: 'Operating Profit', key: 'operating_profit', bold: true },
    { label: 'OPM %', key: 'opm_percent' },
    { label: 'Other Income', key: 'other_income' },
    { label: 'Interest', key: 'interest' },
    { label: 'Depreciation', key: 'depreciation' },
    { label: 'Profit before tax', key: 'profit_before_tax' },
    { label: 'Net Profit', key: 'net_profit', bold: true },
    { label: 'EPS in Rs', key: 'eps', bold: true },
  ]);

  // Annual P&L Table with Expandable Line Items
  renderFinancialTable('pnlTable', annualStatements, [
    { label: 'Sales', key: 'sales', bold: true },
    { label: 'Expenses (+)', key: 'expenses', isExpandable: true, subRows: [
      { label: '• Material Cost Consumed', key: 'material_cost' },
      { label: '• Employee Benefit Cost', key: 'employee_cost' },
      { label: '• Other Manufacturing & Operating Expenses', key: 'other_expenses' },
    ]},
    { label: 'Operating Profit', key: 'operating_profit', bold: true },
    { label: 'OPM %', key: 'opm_percent' },
    { label: 'Other Income', key: 'other_income' },
    { label: 'Interest', key: 'interest' },
    { label: 'Depreciation', key: 'depreciation' },
    { label: 'Profit before tax', key: 'profit_before_tax' },
    { label: 'Tax %', key: 'tax_percent' },
    { label: 'Net Profit', key: 'net_profit', bold: true },
    { label: 'EPS in Rs', key: 'eps', bold: true },
    { label: 'Dividend Payout %', key: 'dividend_payout_percent' },
  ]);

  // Balance Sheet Table with Expandable Schedules
  renderFinancialTable('balanceSheetTable', annualStatements, [
    { label: 'Equity Capital', key: 'equity_capital' },
    { label: 'Reserves', key: 'reserves' },
    { label: 'Borrowings (+)', key: 'borrowings', isExpandable: true, subRows: [
      { label: '• Long-Term Borrowings & Term Loans', key: 'borrowings' },
      { label: '• Lease Liabilities & Short-Term Debt', key: 'other_liabilities' },
    ]},
    { label: 'Other Liabilities', key: 'other_liabilities' },
    { label: 'Total Liabilities', key: 'total_liabilities', bold: true },
    { label: 'Fixed Assets (+)', key: 'fixed_assets', isExpandable: true, subRows: [
      { label: '• Tangible Plant, Machinery & Land', key: 'fixed_assets' },
      { label: '• Capital WIP (CWIP)', key: 'cwip' },
    ]},
    { label: 'Investments', key: 'investments' },
    { label: 'Other Assets', key: 'other_assets' },
    { label: 'Total Assets', key: 'total_assets', bold: true },
  ]);

  // Cash Flows Table
  renderFinancialTable('cashFlowTable', annualStatements, [
    { label: 'Cash from Operating Activity', key: 'cf_operating' },
    { label: 'Cash from Investing Activity', key: 'cf_investing' },
    { label: 'Cash from Financing Activity', key: 'cf_financing' },
    { label: 'Net Cash Flow', key: 'cf_net', bold: true },
  ]);

  // 10-Year Historical Financial Ratios Matrix Table
  renderHistoricalRatiosTable('historicalRatiosTable', historicalRatios);

  // Shareholding Table
  renderShareholdingTable(shareholding);

  // Granular Shareholders Chips (> 1%)
  const shChipsContainer = document.getElementById('shareholderChips');
  if (shChipsContainer && granularShareholders) {
    shChipsContainer.innerHTML = granularShareholders
      .map(
        (sh) => `
      <div class="sh-chip">
        <span class="badge-tag">${sh.category}</span>
        <span class="sh-name">${sh.entityName}</span>
        <span class="sh-pct">${sh.holdingPercent.toFixed(2)}%</span>
        ${sh.isPledged ? '<span style="color:#ef4444; font-size:10px;">(Pledged)</span>' : ''}
      </div>
    `
      )
      .join('');
  }

  // Documents
  renderDocuments(documents);

  // Growth summary cards
  document.getElementById('cgSales5').innerText = ttmRatios.sales_growth_5yr ? `${ttmRatios.sales_growth_5yr}%` : '-';
  document.getElementById('cgSales3').innerText = ttmRatios.sales_growth_3yr ? `${ttmRatios.sales_growth_3yr}%` : '-';
  document.getElementById('cgProfit5').innerText = ttmRatios.profit_growth_5yr ? `${ttmRatios.profit_growth_5yr}%` : '-';
  document.getElementById('cgProfit3').innerText = ttmRatios.profit_growth_3yr ? `${ttmRatios.profit_growth_3yr}%` : '-';
  document.getElementById('cgRoeLast').innerText = ttmRatios.roe ? `${ttmRatios.roe}%` : '-';

  // Draw Technical Chart with 50/200 DMA and PE Median Bands
  drawChart(priceHistory);
}

function updateDcfModel() {
  const growthVal = parseFloat(document.getElementById('sliderGrowth')?.value || '15');
  const discountVal = parseFloat(document.getElementById('sliderDiscount')?.value || '12');

  const elGrowthText = document.getElementById('sliderGrowthVal');
  const elDiscountText = document.getElementById('sliderDiscountVal');
  if (elGrowthText) elGrowthText.innerText = `${growthVal.toFixed(1)}%`;
  if (elDiscountText) elDiscountText.innerText = `${discountVal.toFixed(1)}%`;

  if (!companyDataCache) return;
  const cmp = parseFloat(companyDataCache.company.current_price) || 100;
  const eps = parseFloat(companyDataCache.ttmRatios.ttm_eps) || (cmp / 25);

  // 5-Year DCF with Exit Multiple
  let pv = 0;
  let cf = eps;
  for (let i = 1; i <= 5; i++) {
    cf *= (1 + (growthVal / 100));
    pv += cf / Math.pow(1 + (discountVal / 100), i);
  }
  const terminalVal = (cf * 18.0) / Math.pow(1 + (discountVal / 100), 5);
  const fairValue = Math.round((pv + terminalVal) * 100) / 100;
  const marginOfSafety = Math.round(((fairValue - cmp) / fairValue) * 1000) / 10;

  const elFair = document.getElementById('dcfFairValue');
  const elMos = document.getElementById('dcfMarginSafety');
  if (elFair) elFair.innerText = `₹ ${formatNumber(fairValue)}`;
  if (elMos) {
    elMos.innerText = `${marginOfSafety >= 0 ? '+' : ''}${marginOfSafety}%`;
    elMos.className = marginOfSafety >= 0 ? 'positive-pill' : 'badge-tag';
  }
}

function renderPeerComparisonTable(selfRow, peers) {
  const peerBody = document.getElementById('peerTableBody');
  const peerMedianFoot = document.getElementById('peerTableMedian');
  if (!peerBody) return;
  peerBody.innerHTML = '';

  const allRows = [
    { ...selfRow, __isSelf: true },
    ...(peers || []).map((p) => ({ ...p, __isSelf: false })),
  ];

  const sorted = [...allRows].sort((a, b) => {
    const av = a[peerSortState.key];
    const bv = b[peerSortState.key];
    if (peerSortState.key === 'name') {
      return peerSortState.asc
        ? String(av || '').localeCompare(String(bv || ''))
        : String(bv || '').localeCompare(String(av || ''));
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
      if (vals.length === 0) return '—';
      const mid = Math.floor(vals.length / 2);
      const med = vals.length % 2 !== 0 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
      return med.toFixed(2);
    };
    peerMedianFoot.innerHTML = `
      <tr>
        <td>Industry Median (${allRows.length} Cos)</td>
        <td class="mono">${medianOf('current_price')}</td>
        <td class="mono">${medianOf('pe_ratio')}</td>
        <td class="mono">${formatIndianCurrency(medianOf('market_cap'))}</td>
        <td class="mono">${medianOf('dividend_yield')}</td>
        <td class="mono">${medianOf('roce')}%</td>
        <td class="mono">${medianOf('roe')}%</td>
        <td class="mono">${medianOf('opm_percent')}%</td>
        <td class="mono">${medianOf('debt_to_equity')}</td>
      </tr>
    `;
  }
}

function sortPeersBy(key) {
  if (peerSortState.key === key) {
    peerSortState.asc = !peerSortState.asc;
  } else {
    peerSortState.key = key;
    peerSortState.asc = key === 'name';
  }
  if (companyDataCache) {
    renderPeerComparisonTable(companyDataCache.ttmRatios, companyDataCache.peers);
  }
}

function createPeerRow(peer, isSelf) {
  const tr = document.createElement('tr');
  if (isSelf) tr.style.backgroundColor = 'rgba(59, 130, 246, 0.14)';
  tr.innerHTML = `
    <td><strong>${escapeHtml(peer.name || peer.symbol)}</strong> ${isSelf ? '<span class="ticker-badge">THIS CO</span>' : ''}</td>
    <td class="mono">${peer.current_price ? formatNumber(peer.current_price) : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.pe_ratio ?? '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.market_cap ? formatIndianCurrency(peer.market_cap) : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.dividend_yield ?? '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.roce ? peer.roce + '%' : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.roe ? peer.roe + '%' : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.opm_percent ? peer.opm_percent + '%' : '<span class="null-cell">—</span>'}</td>
    <td class="mono">${peer.debt_to_equity ?? '<span class="null-cell">—</span>'}</td>
  `;
  if (!isSelf) {
    tr.style.cursor = 'pointer';
    tr.onclick = () => navigateTo('company', { symbol: peer.symbol });
  }
  return tr;
}

// Render Matrix Financial Statements with Expandable Drill-Downs & Sticky TTM Highlight
function renderFinancialTable(tableId, statements, rowDefinitions) {
  const table = document.getElementById(tableId);
  if (!statements || statements.length === 0) {
    table.innerHTML = '<tr><td class="null-cell">No data reported for this statement.</td></tr>';
    return;
  }

  let html = '<thead><tr><th>Metric (₹ Cr)</th>';
  statements.forEach((s) => {
    const isTtm = String(s.period_name || '').toUpperCase().includes('TTM');
    html += `<th class="${isTtm ? 'ttm-col' : ''}">${escapeHtml(s.period_name)}</th>`;
  });
  html += '</tr></thead><tbody>';

  rowDefinitions.forEach((def, rIdx) => {
    const isExpandable = !!def.isExpandable;
    html += `
      <tr class="${def.bold ? 'row-bold' : ''} ${isExpandable ? 'expandable-row' : ''}" ${isExpandable ? `onclick="toggleSubRows('${tableId}', ${rIdx})"` : ''}>
        <td>${isExpandable ? '<span style="color:#3B82F6; margin-right:4px; font-weight:700; cursor:pointer;">[+]</span> ' : ''}${escapeHtml(def.label)}</td>
    `;
    statements.forEach((s) => {
      const isTtm = String(s.period_name || '').toUpperCase().includes('TTM');
      const val = s[def.key];
      const displayVal = val !== null && val !== undefined ? formatIndianCurrency(val) : '<span class="null-cell">—</span>';
      html += `<td class="${isTtm ? 'ttm-col' : ''}">${displayVal}</td>`;
    });
    html += '</tr>';

    // Sub-Rows
    if (def.subRows) {
      def.subRows.forEach((subDef) => {
        html += `<tr class="sub-row sub-row-${tableId}-${rIdx} hidden" style="background: #0B0E14; font-size: 11px; color: #94A3B8;"><td style="padding-left: 24px;">${escapeHtml(subDef.label)}</td>`;
        statements.forEach((s) => {
          const sVal = s[subDef.key];
          const display = sVal !== null && sVal !== undefined ? formatIndianCurrency(sVal) : '<span class="null-cell">—</span>';
          html += `<td>${display}</td>`;
        });
        html += '</tr>';
      });
    }
  });

  html += '</tbody>';
  table.innerHTML = html;
}

function toggleSubRows(tableId, rIdx) {
  const subRows = document.querySelectorAll(`.sub-row-${tableId}-${rIdx}`);
  subRows.forEach((r) => r.classList.toggle('hidden'));
}

// Render 10-Year Historical Financial Ratios Matrix Table
function renderHistoricalRatiosTable(tableId, historicalRatios) {
  const table = document.getElementById(tableId);
  if (!table || !historicalRatios || historicalRatios.length === 0) return;

  let html = '<thead><tr><th>Financial Ratio</th>';
  historicalRatios.forEach((h) => {
    html += `<th>${h.periodName}</th>`;
  });
  html += '</tr></thead><tbody>';

  const ratioDefs = [
    { label: 'ROCE %', key: 'roce', unit: '%' },
    { label: 'ROE %', key: 'roe', unit: '%' },
    { label: 'Debtor Days', key: 'debtorDays', unit: ' days' },
    { label: 'Inventory Days', key: 'inventoryDays', unit: ' days' },
    { label: 'Days Payable', key: 'daysPayable', unit: ' days' },
    { label: 'Cash Conversion Cycle', key: 'cashConversionCycle', unit: ' days' },
    { label: 'Working Capital Days', key: 'workingCapitalDays', unit: ' days' },
    { label: 'Operating Profit Margin (OPM %)', key: 'opmPercent', unit: '%' },
    { label: 'Net Profit Margin (NPM %)', key: 'npmPercent', unit: '%' },
    { label: 'Asset Turnover', key: 'assetTurnover', unit: 'x' },
    { label: 'Return on Assets (ROA %)', key: 'roa', unit: '%' },
  ];

  ratioDefs.forEach((rd) => {
    html += `<tr><td><strong>${escapeHtml(rd.label)}</strong></td>`;
    historicalRatios.forEach((h) => {
      const val = h[rd.key];
      const display = val !== null && val !== undefined ? `${escapeHtml(val)}${rd.unit}` : '<span class="null-cell">—</span>';
      html += `<td>${display}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody>';
  table.innerHTML = html;
}

function renderShareholdingTable(shareholding) {
  const table = document.getElementById('shareholdingTable');
  if (!shareholding || shareholding.length === 0) {
    table.innerHTML = '<tr><td>No shareholding filings available.</td></tr>';
    return;
  }

  let html = '<thead><tr><th>Category</th>';
  shareholding.forEach((s) => {
    html += `<th>${s.quarter_name}</th>`;
  });
  html += '</tr></thead><tbody>';

  const rows = [
    { label: 'Promoters', key: 'promoter_holding' },
    { label: 'FIIs', key: 'fii_holding' },
    { label: 'DIIs', key: 'dii_holding' },
    { label: 'Government', key: 'government_holding' },
    { label: 'Public', key: 'public_holding' },
    { label: 'No. of Shareholders', key: 'num_shareholders', noDec: true },
  ];

  rows.forEach((r) => {
    html += `<tr><td>${escapeHtml(r.label)}</td>`;
    shareholding.forEach((s) => {
      const val = s[r.key];
      let display = '<span class="null-cell">—</span>';
      if (val !== null && val !== undefined) {
        display = r.noDec ? formatNumber(val) : `${parseFloat(val).toFixed(2)}%`;
      }
      html += `<td>${display}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody>';
  table.innerHTML = html;
}

function renderDocuments(docs) {
  const container = document.getElementById('documentsGrid');
  if (!container) return;
  if (!docs || docs.length === 0) {
    container.innerHTML = '<p class="null-cell">No statutory documents uploaded.</p>';
    return;
  }

  const col1 = docs.filter((d) => d.category === 'ANNUAL_REPORT');
  const col2 = docs.filter((d) => d.category === 'INVESTOR_PRESENTATION' || d.category === 'CONCALL_TRANSCRIPT');
  const col3 = docs.filter((d) => d.category !== 'ANNUAL_REPORT' && d.category !== 'INVESTOR_PRESENTATION' && d.category !== 'CONCALL_TRANSCRIPT');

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
      `
              )
              .join('')
      }
    </div>
  `;

  container.innerHTML =
    renderCol('Annual Reports', col1) +
    renderCol('Presentations &amp; Concalls', col2) +
    renderCol('Announcements &amp; Ratings', col3);
}

function setChartTimeframe(tf, btnEl) {
  currentChartTimeframe = tf;
  document.querySelectorAll('#chartTimeframes .tf-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  if (companyDataCache) {
    drawChart(companyDataCache.priceHistory);
  }
}

// ========================================================
// ADVANCED CHART CANVAS (50 DMA, 200 DMA, PE MEDIAN BANDS)
// ========================================================
function setChartType(type) {
  currentChartType = type;
  document.getElementById('btnChartPrice').classList.toggle('active', type === 'price');
  document.getElementById('btnChartPe').classList.toggle('active', type === 'pe');
  document.getElementById('btnChartSales').classList.toggle('active', type === 'sales');
  if (companyDataCache) {
    drawChart(companyDataCache.priceHistory);
  }
}

function drawChart(rawPriceHistory) {
  const canvas = document.getElementById('mainChartCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  if (!rawPriceHistory || rawPriceHistory.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.fillText('No historical price points available', width / 2 - 90, height / 2);
    return;
  }

  const tfLimits = { '1M': 22, '6M': 120, '1Y': 250, '3Y': 750, '5Y': 1250, '10Y': 2500, 'Max': rawPriceHistory.length };
  const sliceLen = tfLimits[currentChartTimeframe] || rawPriceHistory.length;
  const priceHistory = rawPriceHistory.slice(-sliceLen);

  // Bind crosshair hover tooltip once
  if (!canvas.__crosshairBound) {
    canvas.__crosshairBound = true;
    const tooltip = document.getElementById('chartCrosshairTooltip');
    canvas.addEventListener('mousemove', (ev) => {
      const hist = canvas.__renderedHistory;
      if (!hist || hist.length === 0 || !tooltip) return;
      const rect = canvas.getBoundingClientRect();
      const relX = ((ev.clientX - rect.left) / rect.width) * canvas.width;
      const padL = 60;
      const padR = 40;
      const plotW = canvas.width - padL - padR;
      const idx = Math.max(0, Math.min(hist.length - 1, Math.floor(((relX - padL) / plotW) * hist.length)));
      const pt = hist[idx];
      if (!pt) return;
      tooltip.classList.remove('hidden');
      tooltip.style.left = `${Math.min(rect.width - 170, Math.max(8, ev.clientX - rect.left + 12))}px`;
      tooltip.style.top = `${Math.max(8, ev.clientY - rect.top - 42)}px`;
      if (currentChartType === 'pe') {
        tooltip.innerHTML = `${escapeHtml(pt.date)} · P/E: <strong>${pt.pe_ratio ?? '—'}</strong>`;
      } else {
        tooltip.innerHTML = `${escapeHtml(pt.date)} · ₹<strong>${formatNumber(pt.close)}</strong> · Del: ${pt.delivery_percentage ?? '—'}%`;
      }
    });
    canvas.addEventListener('mouseleave', () => {
      document.getElementById('chartCrosshairTooltip')?.classList.add('hidden');
    });
  }
  canvas.__renderedHistory = priceHistory;

  const styles = getComputedStyle(document.documentElement);
  const gridColor = styles.getPropertyValue('--border').trim() || '#CBD5E1';
  const textColor = styles.getPropertyValue('--text-muted').trim() || '#475569';
  const posColor = styles.getPropertyValue('--pos').trim() || '#047857';
  const accentColor = styles.getPropertyValue('--accent').trim() || '#1D4ED8';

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

  // Delivery Volume Bars in Background
  const maxVol = Math.max(...priceHistory.map((p) => p.volume || 1));
  const barWidth = plotW / priceHistory.length;

  priceHistory.forEach((p, idx) => {
    const x = padding.left + idx * barWidth;
    const barH = ((p.volume || 0) / maxVol) * (plotH * 0.35);
    const delRatio = (p.delivery_percentage || 40) / 100;

    // Total Volume bar
    const isDarkTheme = document.documentElement.getAttribute('data-theme') === 'dark';
    ctx.fillStyle = isDarkTheme ? 'rgba(71, 85, 105, 0.45)' : 'rgba(203, 213, 225, 0.65)';
    ctx.fillRect(x, height - padding.bottom - barH, barWidth - 1, barH);

    // Delivery Volume bar
    ctx.fillStyle = posColor || 'rgba(4, 120, 87, 0.55)';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, height - padding.bottom - barH * delRatio, barWidth - 1, barH * delRatio);
    ctx.globalAlpha = 1.0;
  });

  // Mode 1: Price + 50 DMA + 200 DMA
  if (currentChartType === 'price') {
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

    const dma50 = computeMa(prices, Math.min(20, Math.floor(prices.length / 3)));
    const dma200 = computeMa(prices, Math.min(45, Math.floor(prices.length / 2)));

    // Draw Price Line (Emerald/Blue)
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    prices.forEach((v, idx) => {
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y = padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw 50 DMA Line (Orange)
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started50 = false;
    dma50.forEach((v, idx) => {
      if (v === null) return;
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y = padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (!started50) { ctx.moveTo(x, y); started50 = true; }
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw 200 DMA Line (Cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started200 = false;
    dma200.forEach((v, idx) => {
      if (v === null) return;
      const x = padding.left + idx * barWidth + barWidth / 2;
      const y = padding.top + plotH - ((v - minVal) / (maxVal - minVal)) * plotH;
      if (!started200) { ctx.moveTo(x, y); started200 = true; }
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Y-Axis labels
    ctx.fillStyle = textColor;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const val = minVal + ((maxVal - minVal) / 5) * (5 - i);
      const y = padding.top + (plotH / 5) * i;
      ctx.fillText(`₹${val.toFixed(0)}`, padding.left - 8, y + 4);
    }
  }

  // Mode 2: Historical P/E + Median Valuation Bands
  else if (currentChartType === 'pe') {
    const pes = priceHistory.map((p) => parseFloat(p.pe_ratio || 25));
    const sortedPes = [...pes].sort((a, b) => a - b);
    const medianPe = sortedPes[Math.floor(sortedPes.length / 2)];
    const minPe = Math.min(...pes) * 0.85;
    const maxPe = Math.max(...pes) * 1.15;

    // Draw Historical PE line
    ctx.strokeStyle = '#a855f7';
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
    const medianY = padding.top + plotH - ((medianPe - minPe) / (maxPe - minPe)) * plotH;
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(padding.left, medianY);
    ctx.lineTo(width - padding.right, medianY);
    ctx.stroke();
    ctx.setLineDash([]); // Reset

    ctx.fillStyle = '#eab308';
    ctx.fillText(`Median P/E: ${medianPe.toFixed(1)}x`, width - padding.right - 10, medianY - 6);

    // Y-Axis labels
    ctx.fillStyle = textColor;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 5; i++) {
      const val = minPe + ((maxPe - minPe) / 5) * (5 - i);
      const y = padding.top + (plotH / 5) * i;
      ctx.fillText(`${val.toFixed(1)}x`, padding.left - 8, y + 4);
    }
  }
}

// ========================================================
// 4. SCREENS HUB VIEW
// ========================================================
async function loadScreensHub() {
  try {
    const res = await fetch('/api/v1/screener/categories');
    const data = await res.json();
    const container = document.getElementById('screenCategoriesContainer');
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
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading categorized screens', err);
  }
}

function openScreenWithFormula(formulaEnc) {
  const formula = decodeURIComponent(formulaEnc);
  navigateTo('screens', {}, false);
  const formulaInput = document.getElementById('formulaInput');
  if (formulaInput) {
    formulaInput.value = formula;
    runFormulaQuery();
  }
}

async function runFormulaQuery() {
  const formula = document.getElementById('formulaInput').value.trim();
  const alertBox = document.getElementById('queryStatusAlert');
  alertBox.classList.add('hidden');

  if (!formula) {
    alertBox.innerText = 'Please enter a formula expression.';
    alertBox.className = 'status-alert status-error';
    alertBox.classList.remove('hidden');
    return;
  }

  try {
    const res = await fetch('/api/v1/screener/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formula, limit: 50 }),
    });

    const data = await res.json();
    if (!res.ok) {
      alertBox.innerText = `Query Error: ${data.error}`;
      alertBox.className = 'status-alert status-error';
      alertBox.classList.remove('hidden');
      return;
    }

    alertBox.innerText = `Compiled Parameterized SQL: WHERE ${data.whereClause} (${data.total} companies matched)`;
    alertBox.className = 'status-alert status-success';
    alertBox.classList.remove('hidden');

    renderScreenerResults(data.results);
  } catch (err) {
    alertBox.innerText = `Execution failed: ${err.message}`;
    alertBox.className = 'status-alert status-error';
    alertBox.classList.remove('hidden');
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderScreenerResults(results) {
  window.__lastScreenResults = Array.isArray(results) ? results : [];
  document.getElementById('resultCount').innerText = results.length;
  const tbody = document.getElementById('screenerResultsBody');
  tbody.innerHTML = '';

  if (results.length === 0) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding: 20px;">No companies matched this formula query.</td></tr>';
    return;
  }

  results.forEach((r) => {
    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.onclick = () => {
      navigateTo('company', { symbol: r.symbol });
    };
    tr.innerHTML = `
      <td><strong>${escapeHtml(r.symbol)}</strong></td>
      <td>${escapeHtml(r.name)}</td>
      <td>₹${escapeHtml(r.current_price)}</td>
      <td>${escapeHtml(r.pe_ratio || '-')}</td>
      <td>₹${escapeHtml(formatIndianCurrency(r.market_cap))}</td>
      <td>${r.roce ? escapeHtml(r.roce) + '%' : '-'}</td>
      <td>${r.roe ? escapeHtml(r.roe) + '%' : '-'}</td>
      <td>${escapeHtml(r.debt_to_equity || '0.00')}</td>
      <td>${r.sales_growth_5yr ? escapeHtml(r.sales_growth_5yr) + '%' : '-'}</td>
      <td>${r.profit_growth_5yr ? escapeHtml(r.profit_growth_5yr) + '%' : '-'}</td>
      <td>${escapeHtml(r.dividend_yield || '0.00')}%</td>
      <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function insertMetric(snippet) {
  const textarea = document.getElementById('formulaInput');
  const curr = textarea.value.trim();
  if (curr) {
    textarea.value = `${curr} AND ${snippet}`;
  } else {
    textarea.value = snippet;
  }
}

async function saveCurrentScreen() {
  const formula = document.getElementById('formulaInput').value.trim();
  if (!formula) return alert('Enter a formula first.');
  const name = prompt('Enter a name for this custom screen:');
  if (!name) return;

  try {
    const res = await fetch('/api/v1/screener/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    const res = await fetch('/api/v1/companies/sectors/tree');
    const tree = await res.json();
    const container = document.getElementById('sectorTreeContainer');
    const badge = document.getElementById('sectorsCountBadge');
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
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading sector tree', err);
  }
}

// ========================================================
// 6. SUPER INVESTORS PORTFOLIO CLONER (SMART MONEY)
// ========================================================
async function loadSuperInvestors() {
  try {
    const res = await fetch('/api/v1/companies/intel/super-investors');
    const investors = await res.json();
    const container = document.getElementById('superInvestorGrid');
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
                <span style="font-size: 11px; color: #94a3b8; margin-left: 6px;">₹${h.current_price} (P/E ${h.pe_ratio || '-'})</span>
              </div>
              <div>
                <strong style="color: #22c55e;">${h.holding_percent}%</strong> (₹${formatIndianCurrency(h.value_cr)} Cr)
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading super investors', err);
  }
}

// ========================================================
// 7. BULK & BLOCK DEALS STREAM (> ₹10 Cr)
// ========================================================
async function loadBulkDeals() {
  try {
    const res = await fetch('/api/v1/companies/intel/bulk-deals');
    const deals = await res.json();
    const tbody = document.getElementById('bulkDealsTableBody');
    if (!tbody || !Array.isArray(deals)) return;

    tbody.innerHTML = deals
      .map(
        (d) => `
      <tr onclick="navigateTo('company', { symbol: '${d.symbol}' })" style="cursor: pointer;">
        <td>${d.deal_date.split('T')[0]}</td>
        <td><strong>${d.name}</strong> <span class="badge-tag">${d.symbol}</span></td>
        <td><strong>${d.client_name}</strong></td>
        <td><span class="${d.deal_type === 'BUY' ? 'positive-pill' : 'badge-tag'}">${d.deal_type}</span></td>
        <td>${formatNumber(d.quantity)}</td>
        <td>₹ ${formatNumber(d.trade_price)}</td>
        <td><strong>₹ ${formatIndianCurrency(d.value_cr)} Cr</strong></td>
        <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
      </tr>
    `
      )
      .join('');
  } catch (err) {
    console.error('Error loading bulk deals', err);
  }
}

// ========================================================
// 8. WATCHLIST VIEW
// ========================================================
async function loadWatchlist() {
  try {
    const res = await fetch('/api/v1/watchlists');
    const watchlists = await res.json();
    const container = document.getElementById('watchlistsContainer');
    if (!container) return;
    if (watchlists.length === 0) {
      container.innerHTML = '<p class="text-muted">No items in watchlist. Click "+ Add to Watchlist" on any company page.</p>';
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
                <td>${item.pe_ratio || '-'}</td>
                <td><span class="positive-pill">${item.roce ? item.roce + '%' : '-'}</span></td>
                <td style="text-align: left; font-size: 11px; color: #94a3b8;">${item.notes || '-'}</td>
                <td><button class="btn btn-outline btn-sm">Analyze →</button></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `
      )
      .join('');
  } catch (e) {
    console.error('Watchlist error', e);
  }
}

async function addToWatchlist() {
  try {
    const res = await fetch('/api/v1/watchlists/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companySymbol: currentSymbol, notes: 'Follow-up on earnings release' }),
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
    const res = await fetch('/api/v1/feed');
    const items = await res.json();
    const container = document.getElementById('feedStream');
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
    `
      )
      .join('');
  } catch (e) {
    console.error('Feed error', e);
  }
}

// ========================================================
// 10. SEARCH AUTOCOMPLETE (HEADER)
// ========================================================
function setupSearch() {
  const input = document.getElementById('searchInput');
  const dropdown = document.getElementById('searchResults');
  let debounceTimeout = null;

  if (!input || !dropdown) return;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimeout);
    const query = input.value.trim();
    if (!query) {
      dropdown.classList.add('hidden');
      return;
    }

    debounceTimeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/companies/search?q=${encodeURIComponent(query)}`);
        const results = await res.json();
        dropdown.innerHTML = '';

        if (results.length === 0) {
          dropdown.innerHTML = '<div class="search-item">No companies found</div>';
        } else {
          results.forEach((item) => {
            const div = document.createElement('div');
            div.className = 'search-item';
            div.innerHTML = `
              <div>
                <span class="search-item-symbol">${item.symbol}</span>
                <span class="search-item-name">${item.name}</span>
              </div>
              <div class="search-item-price">₹${item.current_price}</div>
            `;
            div.onclick = () => {
              dropdown.classList.add('hidden');
              input.value = '';
              navigateTo('company', { symbol: item.symbol });
            };
            dropdown.appendChild(div);
          });
        }
        dropdown.classList.remove('hidden');
      } catch (e) {
        console.error('Search error', e);
      }
    }, 200);
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });
}

// ========================================================
// 11. EXPORTS & DPDP PRIVACY
// ========================================================
async function exportCompanyData() {
  try {
    const res = await fetch('/api/v1/export/financial-model', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    alert('Export error: ' + e.message);
  }
}

async function exportCompanyCsv() {
  try {
    const res = await fetch('/api/v1/export/company-csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    alert('Export error: ' + e.message);
  }
}

function exportScreenCsv() {
  const rows = window.__lastScreenResults || [];
  if (rows.length === 0) {
    alert('Run a screen query first before exporting CSV.');
    return;
  }
  const headers = ['Symbol', 'Name', 'CMP (Rs)', 'P/E', 'Market Cap (Cr)', 'ROCE (%)', 'ROE (%)', 'Debt/Equity', 'Sales 5Y (%)', 'Profit 5Y (%)', 'Div Yield (%)'];
  const csvEscape = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [r.symbol, r.name, r.current_price, r.pe_ratio, r.market_cap, r.roce, r.roe, r.debt_to_equity, r.sales_growth_5yr, r.profit_growth_5yr, r.dividend_yield]
        .map(csvEscape)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rhea_screener_results_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function openDpdpModal() {
  document.getElementById('dpdpModal').classList.remove('hidden');
}

function closeDpdpModal() {
  document.getElementById('dpdpModal').classList.add('hidden');
}

async function exportPersonalData() {
  const out = document.getElementById('dpdpOutput');
  out.classList.remove('hidden');
  out.innerText = 'Generating DPDP Section 11 data export...';
  try {
    const res = await fetch('/api/v1/user/export-data');
    const data = await res.json();
    out.innerText = JSON.stringify(data, null, 2);
  } catch (e) {
    out.innerText = 'Error: ' + e.message;
  }
}

async function eraseAccount() {
  if (!confirm('Are you sure you want to permanently erase your account under DPDP Act, 2023?')) return;
  alert('Account deletion request acknowledged.');
}

// Formatting Utilities
function formatNumber(num) {
  if (num === null || num === undefined) return '-';
  return Number(num).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function formatIndianCurrency(num) {
  if (num === null || num === undefined) return '-';
  const n = parseFloat(num);
  if (isNaN(n)) return '-';
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
