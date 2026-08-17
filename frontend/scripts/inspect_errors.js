import { chromium } from "@playwright/test";

async function inspectErrors() {
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(async () => {
    return await chromium.launch({ headless: true });
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const errors = [];

  page.on("response", (res) => {
    if (res.status() >= 400) {
      errors.push({ type: "HTTP_STATUS", status: res.status(), url: res.url() });
    }
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push({ type: "CONSOLE_ERROR", text: msg.text(), location: msg.location() });
    }
  });

  page.on("pageerror", (err) => {
    errors.push({ type: "PAGE_ERROR", text: err.message, stack: err.stack });
  });

  const urlsToTest = [
    "http://localhost:3000/",
    "http://localhost:3000/market",
    "http://localhost:3000/stocks/RELIANCE",
    "http://localhost:3000/stocks/TCS",
    "http://localhost:3000/compare?symbols=RELIANCE,TCS",
    "http://localhost:3000/screener",
    "http://localhost:3000/discover",
    "http://localhost:3000/funds",
    "http://localhost:3000/commodities",
    "http://localhost:3000/calculator",
    "http://localhost:3000/learn",
  ];

  for (const u of urlsToTest) {
    console.log(`Auditing ${u}...`);
    await page.goto(u, { waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  await browser.close();

  console.log("\n=================================");
  console.log("DETAILED ERROR BREAKDOWN:");
  console.log("=================================");
  const uniqueUrls = new Set();
  errors.forEach((e) => {
    if (e.type === "HTTP_STATUS") {
      if (!uniqueUrls.has(e.url)) {
        uniqueUrls.add(e.url);
        console.log(`[HTTP ${e.status}] ${e.url}`);
      }
    } else {
      console.log(`[${e.type}] ${e.text}`);
    }
  });
}

inspectErrors();
