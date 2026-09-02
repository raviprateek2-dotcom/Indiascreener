import { test, expect } from "@playwright/test";

import { STABLE_ROUTES } from "./routes";

// Visual-regression gate (design-quality Phase 0.2). Captures a full-page
// screenshot of each backend-independent route; the `desktop` and `mobile`
// projects (playwright.quality.config.ts) give two breakpoints. Baselines are
// generated in CI (see the config header) — a diff beyond the configured
// tolerance fails the PR, which is the regression backstop for the whole
// design campaign.
for (const route of STABLE_ROUTES) {
  test(`visual: ${route.name} (light)`, async ({ page }, testInfo) => {
    await page.goto(route.path, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
    });
    // Let fonts settle and any mount animation finish before the shot.
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot(`${route.name}-${testInfo.project.name}-light.png`, {
      fullPage: true,
    });
  });

  test(`visual: ${route.name} (dark)`, async ({ page }, testInfo) => {
    await page.goto(route.path, { waitUntil: "networkidle" });
    await page.evaluate(() => {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    });
    await page.waitForTimeout(300);
    await expect(page).toHaveScreenshot(`${route.name}-${testInfo.project.name}-dark.png`, {
      fullPage: true,
    });
  });
}

