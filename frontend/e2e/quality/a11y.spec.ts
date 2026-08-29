import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { STABLE_ROUTES } from "./routes";

// Route-level accessibility gate (design-quality Phase 3 / Phase 0.3).
// Complements the component-level vitest-axe suite (src/test/axe.test.tsx) by
// auditing whole rendered pages. Fails the build on any serious/critical
// violation on a first-impression or conversion surface.
for (const route of STABLE_ROUTES) {
  test(`a11y: ${route.name} has no serious/critical violations`, async ({ page }) => {
    await page.goto(route.path, { waitUntil: "networkidle" });

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );

    // Surface the specifics in the failure message, not just a count.
    expect(
      blocking,
      blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`).join("\n"),
    ).toEqual([]);
  });
}
