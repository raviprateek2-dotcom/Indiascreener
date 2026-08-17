import { chromium } from "@playwright/test";

async function inspectErrorsPerRoute() {
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(async () => {
    return await chromium.launch({ headless: true });
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const urlsToTest = [
    "http://localhost:3000/",
    "http://localhost:3000/market",
    "http://localhost:3000/stocks/RELIANCE",
    "http://localhost:3000/stocks/TCS",
    "http://localhost:3000/stocks/HDFCBANK",
    "http://localhost:3000/compare?symbols=RELIANCE,TCS",
    "http://localhost:3000/screener",
    "http://localhost:3000/discover",
    "http://localhost:3000/funds",
    "http://localhost:3000/commodities",
    "http://localhost:3000/calculator",
    "http://localhost:3000/learn",
  ];

  for (const u of urlsToTest) {
    const pageErrors = [];
    const httpErrors = [];

    const onResponse = (res) => {
      if (res.status() >= 400) {
        httpErrors.push(`${res.status()} ${res.url()}`);
      }
    };
    const onConsole = (msg) => {
      if (msg.type() === "error") {
        pageErrors.push(`[Console] ${msg.text()}`);
      }
    };
    const onPageError = (err) => {
      pageErrors.push(`[Uncaught PageError] ${err.message}`);
    };

    page.on("response", onResponse);
    page.on("console", onConsole);
    page.on("pageerror", onPageError);

    console.log(`\nTesting ${u}...`);
    try {
      await page.goto(u, { waitUntil: "networkidle", timeout: 10000 });
    } catch (e) {
      console.log(`  Timed out or failed: ${e.message}`);
    }
    await page.waitForTimeout(400);

    page.off("response", onResponse);
    page.off("console", onConsole);
    page.off("pageerror", onPageError);

    if (httpErrors.length > 0) {
      console.log(`  HTTP Errors (${httpErrors.length}):`);
      httpErrors.forEach(e => console.log(`    - ${e}`));
    }
    if (pageErrors.length > 0) {
      console.log(`  Page / Console Errors (${pageErrors.length}):`);
      pageErrors.forEach(e => console.log(`    - ${e}`));
    }
    if (httpErrors.length === 0 && pageErrors.length === 0) {
      console.log("  ✓ CLEAN (0 errors)");
    }
  }

  await browser.close();
}

inspectErrorsPerRoute();
