/**
 * Centralized User-Facing Copy Dictionary — TheScreener Terminal.
 *
 * Approachable-professional voice: calm, precise, educational, and respectful.
 * Avoids sensationalist trading hype and cold cryptic error strings.
 */

export const COPY = {
  brand: {
    name: "TheScreener",
    tagline: "Financial Intelligence for Indian Equities",
    terminalSubtitle: "Institutional-Grade Fundamentals & Forensics",
  },
  empty: {
    screener: {
      heading: "No companies match your filters",
      body: "We couldn't find any stocks meeting all of your selected criteria. Try adjusting threshold ranges or removing some constraints.",
      action: "Reset Filters",
    },
    watchlist: {
      heading: "Your watchlist is empty",
      body: "Track companies you are researching by adding them here. You can monitor live prices, valuation multiples, and forensic health.",
      action: "Explore Market Pulse",
    },
    portfolio: {
      heading: "No portfolio holdings yet",
      body: "Add your equity investments to track your cost basis, unrealized P&L, portfolio health scores, and sector diversification.",
      action: "Record First Transaction",
    },
    search: {
      heading: "No matching stocks or screens found",
      body: "Try searching by NSE/BSE symbol (e.g. INFY, RELIANCE), company name, sector, or a screening concept.",
    },
    alerts: {
      heading: "No active price or indicator alerts",
      body: "Set custom triggers for price breakouts, valuation extremes, or technical signals to stay ahead.",
      action: "Create New Alert",
    },
  },
  errors: {
    network: "Unable to connect to financial data servers. Please verify your connection and retry.",
    generic: "Something unexpected happened while loading this data. Our systems have been notified.",
    notFound: "The requested company or page could not be located in our equity universe.",
    unauthorized: "Please sign in or upgrade your subscription to access this advanced feature.",
    rateLimited: "You have reached the temporary request limit. Please wait a moment before trying again.",
  },
  actions: {
    retry: "Try Again",
    refresh: "Refresh Data",
    goBack: "Go Back",
    learnMore: "Learn More",
    saveScreen: "Save Screen",
    exportCsv: "Export to CSV",
    exportPdf: "Export Factsheet",
    shareScreen: "Share Screen",
    upgradePro: "Upgrade to Pro",
    addToWatchlist: "Add to Watchlist",
    removeFromWatchlist: "Remove from Watchlist",
    comparePeers: "Compare Peers",
    runPreset: "Run Screen",
  },
  feedback: {
    copiedToClipboard: "Link copied to clipboard.",
    watchlistAdded: "Stock added to your watchlist.",
    watchlistRemoved: "Stock removed from your watchlist.",
    screenSaved: "Screen successfully saved to your workspace.",
    alertCreated: "Alert successfully activated.",
  },
  disclaimer: {
    informational: "Data and quantitative models are strictly for educational and research purposes. TheScreener is not a SEBI-registered advisor.",
    analyst: "Analyst targets and consensus estimates represent aggregated third-party research and do not constitute buy/sell recommendations.",
  },
};
