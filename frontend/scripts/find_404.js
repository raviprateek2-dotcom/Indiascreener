import { chromium } from "@playwright/test";

async function find404() {
  const browser = await chromium.launch({ headless: true, channel: "chrome" }).catch(async () => {
    return await chromium.launch({ headless: true });
  });

  const page = await browser.newPage();
  const notFoundUrls = [];

  page.on("response", (res) => {
    if (res.status() === 404) {
      notFoundUrls.push(res.url());
    }
  });

  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  console.log("404 URLs on homepage:", notFoundUrls);
  await browser.close();
}

find404();
