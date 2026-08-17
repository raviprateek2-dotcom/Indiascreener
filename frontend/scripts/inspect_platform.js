async function fetchUrl(url) {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers: { Accept: "text/html,application/json" } });
    const duration = Date.now() - start;
    const text = await res.text();
    return {
      url,
      status: res.status,
      ok: res.ok,
      durationMs: duration,
      sizeBytes: text.length,
      isHtml: (res.headers.get("content-type") || "").includes("text/html"),
      isJson: (res.headers.get("content-type") || "").includes("application/json"),
      hasError: text.includes("Application error") || text.includes("Unhandled Runtime Error") || text.includes("Internal Server Error") || text.includes("Error 500"),
    };
  } catch (err) {
    return {
      url,
      status: 0,
      ok: false,
      durationMs: Date.now() - start,
      sizeBytes: 0,
      error: err.message,
      hasError: true,
    };
  }
}

async function runAudit() {
  console.log("==================================================");
  console.log("INDISCREENER PLATFORM-WIDE AUDIT & VERIFICATION");
  console.log("==================================================\n");

  const frontendPages = [
    "http://localhost:3000/",
    "http://localhost:3000/market",
    "http://localhost:3000/stocks/RELIANCE",
    "http://localhost:3000/stocks/TCS",
    "http://localhost:3000/stocks/HDFCBANK",
    "http://localhost:3000/stocks/TATAMOTORS",
    "http://localhost:3000/stocks/NAM-INDIA",
    "http://localhost:3000/stocks/SUZLON",
    "http://localhost:3000/screener",
    "http://localhost:3000/discover",
    "http://localhost:3000/compare?symbols=RELIANCE,TCS",
    "http://localhost:3000/compare?symbols=HDFCBANK,ICICIBANK,SBIN",
    "http://localhost:3000/funds",
    "http://localhost:3000/commodities",
    "http://localhost:3000/learn",
    "http://localhost:3000/learn/understanding-the-balance-sheet",
    "http://localhost:3000/calculator",
    "http://localhost:3000/watchlist",
    "http://localhost:3000/alerts",
    "http://localhost:3000/portfolio",
    "http://localhost:3000/account",
    "http://localhost:3000/about",
    "http://localhost:3000/terms",
    "http://localhost:3000/privacy",
  ];

  const backendApis = [
    "http://localhost:8000/health",
    "http://localhost:8000/companies/RELIANCE",
    "http://localhost:8000/companies/RELIANCE/forensics",
    "http://localhost:8000/companies/RELIANCE/valuation-models",
    "http://localhost:8000/companies/RELIANCE/valuation-bands",
    "http://localhost:8000/companies/compare/rebased?symbols=RELIANCE,TCS,INFY",
    "http://localhost:8000/market/indices",
    "http://localhost:8000/market/breadth",
    "http://localhost:8000/market/heatmap",
    "http://localhost:8000/market/movers",
    "http://localhost:8000/market/sectors/matrix",
    "http://localhost:8000/market/institutional-flows",
    "http://localhost:8000/market/technical-signals",
    "http://localhost:8000/screener/presets/live",
    "http://localhost:8000/funds/categories",
    "http://localhost:8000/funds/search?q=Nifty",
    "http://localhost:8000/learn/articles",
    "http://localhost:8000/learn/glossary",
    "http://localhost:8000/commodities",
  ];

  console.log("--- 1. AUDITING FRONTEND SSR & CLIENT PAGES ---");
  const pageResults = [];
  for (const p of frontendPages) {
    const res = await fetchUrl(p);
    pageResults.push(res);
    const mark = res.ok && !res.hasError ? "✓" : "✗";
    console.log(`${mark} [${res.status}] ${res.durationMs}ms - ${p} (${(res.sizeBytes / 1024).toFixed(1)} KB)`);
  }

  console.log("\n--- 2. AUDITING BACKEND REST APIS ---");
  const apiResults = [];
  for (const a of backendApis) {
    const res = await fetchUrl(a);
    apiResults.push(res);
    const mark = res.ok && !res.hasError ? "✓" : "✗";
    console.log(`${mark} [${res.status}] ${res.durationMs}ms - ${a} (${(res.sizeBytes / 1024).toFixed(1)} KB)`);
  }

  console.log("\n==================================================");
  console.log("AUDIT SUMMARY");
  console.log("==================================================");
  const totalChecked = pageResults.length + apiResults.length;
  const passed = pageResults.filter(r => r.ok && !r.hasError).length + apiResults.filter(r => r.ok && !r.hasError).length;
  console.log(`Total Endpoints Audited: ${totalChecked}`);
  console.log(`Passed: ${passed} / ${totalChecked} (${((passed / totalChecked) * 100).toFixed(1)}%)`);
  
  const failed = [...pageResults, ...apiResults].filter(r => !r.ok || r.hasError);
  if (failed.length > 0) {
    console.log("\nFAILURES DETECTED:");
    failed.forEach(f => console.log(` - ${f.url}: status=${f.status}, error=${f.error || 'error in response'}`));
  } else {
    console.log("\nAll endpoints returned HTTP 200 OK without unhandled exceptions!");
  }
}

runAudit();
