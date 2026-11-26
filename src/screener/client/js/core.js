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
  if (typeof initFreshnessAndStatus === 'function') initFreshnessAndStatus();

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
  if (companyDataCache) {
    if (typeof applyCompanyBrandTheme === 'function') {
      applyCompanyBrandTheme(companyDataCache.company);
    }
    if (currentChartType === 'price' && typeof renderLightweightPriceChart === 'function') {
      renderLightweightPriceChart(companyDataCache, currentChartTimeframe);
    } else if (currentChartType === 'tv' && typeof renderTradingViewWidget === 'function') {
      renderTradingViewWidget(companyDataCache.company);
    } else {
      drawChart(companyDataCache.priceHistory);
    }
  }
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
  document.querySelectorAll('.nav-mega-item.open').forEach((el) => {
    el.classList.remove('open');
    el.querySelector('.nav-mega-trigger')?.setAttribute('aria-expanded', 'false');
  });
}

function toggleMegaItem(btnEl) {
  const item = btnEl?.closest('.nav-mega-item');
  if (!item) return;
  const wasOpen = item.classList.contains('open');
  document.querySelectorAll('.nav-mega-item.open').forEach((el) => {
    el.classList.remove('open');
    el.querySelector('.nav-mega-trigger')?.setAttribute('aria-expanded', 'false');
  });
  if (!wasOpen) {
    item.classList.add('open');
    btnEl.setAttribute('aria-expanded', 'true');
  }
}

function openMethodologyModal() {
  document.getElementById('methodologyModal')?.classList.remove('hidden');
}

function closeMethodologyModal() {
  document.getElementById('methodologyModal')?.classList.add('hidden');
}

function submitDigestSignup(ev) {
  ev.preventDefault();
  const input = document.getElementById('digestEmailInput');
  const msg = document.getElementById('digestStatusMsg');
  if (!input || !msg) return;
  const email = input.value.trim();
  if (!email) return;
  msg.classList.remove('hidden');
  msg.innerText = `Subscribed ${email} for the daily end-of-day NSE & BSE summary.`;
  input.value = '';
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

  if (route === 'companies') {
    currentDirLetter = params.get('letter') || 'all';
    const dirInput = document.getElementById('dirSearchInput');
    if (dirInput) dirInput.value = params.get('q') || '';
    document.querySelectorAll('.dir-alpha-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-letter') === currentDirLetter);
    });
    currentDirPage = 1;
  }

  navigateTo(route, Object.fromEntries(params.entries()), false);
}

function navigateTo(routeId, params = {}, updateHash = true) {
  const validRoutes = ['home', 'companies', 'company', 'screens', 'sectors', 'super-investors', 'bulk-deals', 'watchlists', 'feed', 'status'];
  const targetRoute = validRoutes.includes(routeId) ? routeId : 'home';

  if (updateHash) {
    if (targetRoute === 'company' && params.symbol) {
      window.location.hash = `company/${params.symbol}`;
      return;
    }
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v).trim());
      }
    });
    const suffix = qs.toString();
    window.location.hash = suffix ? `${targetRoute}?${suffix}` : targetRoute;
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
    'status': 'viewStatus',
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
    case 'status':
      if (typeof loadStatusPage === 'function') loadStatusPage();
      break;
  }
}

// ========================================================
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 10. SEARCH AUTOCOMPLETE (HEADER)
// ========================================================
function setupSearch() {
  const input = document.getElementById('searchInput');
  const dropdown = document.getElementById('searchResults');
  const heroInput = document.getElementById('homeHeroSearch');
  let debounceTimeout = null;

  if (heroInput) {
    heroInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (typeof executeHeroSearch === 'function') executeHeroSearch();
      }
    });
  }

  if (!input || !dropdown) return;

  async function submitHeaderSearch(query) {
    if (!query) return;
    dropdown.classList.add('hidden');
    try {
      const res = await fetch(`/api/v1/companies/search?q=${encodeURIComponent(query)}`);
      const results = await res.json();
      if (Array.isArray(results) && results.length > 0) {
        const upper = query.toUpperCase();
        const exact = results.find((r) => String(r.symbol).toUpperCase() === upper);
        if (exact || results.length === 1) {
          const target = exact || results[0];
          input.value = '';
          navigateTo('company', { symbol: target.symbol });
          return;
        }
      }
    } catch (e) {
      console.error('Search submit error', e);
    }
    navigateTo('companies', { q: query });
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(debounceTimeout);
      submitHeaderSearch(input.value.trim());
    }
  });

  input.addEventListener('focus', () => {
    if (input.value.trim() && dropdown.children.length > 0) {
      dropdown.classList.remove('hidden');
    }
  });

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

        if (!Array.isArray(results) || results.length === 0) {
          dropdown.innerHTML = '<div class="search-item">No companies found</div>';
        } else {
          results.forEach((item) => {
            const div = document.createElement('div');
            div.className = 'search-item';
            div.innerHTML = `
              <div>
                <span class="search-item-symbol">${escapeHtml(item.symbol)}</span>
                <span class="search-item-name">${escapeHtml(item.name)}</span>
              </div>
              <div class="search-item-price">₹${escapeHtml(item.current_price)}</div>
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
// Formatting Utilities (Indian default with IN/INTL toggle)
let numberGroupingLocale = localStorage.getItem('indiscreener_num_grouping') === 'en-US' ? 'en-US' : 'en-IN';

function toggleNumberGrouping() {
  numberGroupingLocale = numberGroupingLocale === 'en-IN' ? 'en-US' : 'en-IN';
  localStorage.setItem('indiscreener_num_grouping', numberGroupingLocale);
  const btn = document.getElementById('numGroupingBtn');
  if (btn) btn.innerText = numberGroupingLocale === 'en-IN' ? 'Grouping: IN' : 'Grouping: INTL';
  if (typeof handleRouteChange === 'function') handleRouteChange();
}

function formatNumber(num) {
  if (num === null || num === undefined) return '-';
  return Number(num).toLocaleString(numberGroupingLocale, { maximumFractionDigits: 2 });
}

function formatIndianCurrency(num) {
  if (num === null || num === undefined) return '-';
  const n = parseFloat(num);
  if (isNaN(n)) return '-';
  return n.toLocaleString(numberGroupingLocale, { maximumFractionDigits: 2 });
}
