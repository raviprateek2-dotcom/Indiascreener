import { defineConfig, devices } from "@playwright/test";

// Separate from playwright.config.ts on purpose: the design-quality gate
// (visual regression + axe) runs against a PRODUCTION build served by
// `next start` on port 3100, over a curated set of backend-independent routes
// (e2e/quality/routes.ts). The main e2e config drives data-dependent flows
// against a full dev stack and must not be entangled with this one.
//
// Visual baselines are environment-specific (font rendering differs by OS), so
// they are generated and committed from CI — run the "quality-visual-update"
// workflow (or `npm run test:quality:update` inside the pinned Playwright
// container) rather than committing baselines from a dev machine.
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e/quality",
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  expect: {
    // A small tolerance absorbs sub-pixel anti-aliasing noise without hiding
    // real regressions.
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 375, height: 812 } } },
    { name: "tablet", use: { ...devices["iPad Pro 11"], viewport: { width: 768, height: 1024 } } },
    { name: "ultrawide", use: { ...devices["Desktop Chrome"], viewport: { width: 1920, height: 1080 } } },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
