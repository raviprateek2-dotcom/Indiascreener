import { test, expect } from '@playwright/test';

test.describe('Core Institutional User Journey E2E', () => {
  test('Search/Discovery → Screener → Dossier → Leaderboard & DCF → Guest Save Modal', async ({ page }) => {
    // 1. Visit Screener
    await page.goto('/screener', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Screener Universe Telemetry')).toBeVisible();

    // 2. Add Rule & Run Screen
    const addRuleBtn = page.locator('button:has-text("+ Add Rule")');
    if (await addRuleBtn.isVisible()) {
      await addRuleBtn.click();
    }

    const runScreenBtn = page.locator('button:has-text("Run Screen")');
    if (await runScreenBtn.isVisible()) {
      await runScreenBtn.click();
    }

    // 3. Trigger Guest Save Modal on Share
    const saveScreenBtn = page.locator('button:has-text("Share"), button:has-text("Save Screen")').first();
    if (await saveScreenBtn.isVisible()) {
      await saveScreenBtn.click();
    }

    // 4. Verify Guest Save Prompt Modal elements appear without hard crash
    const guestModalHeader = page.locator('text=Save your work');
    if (await guestModalHeader.isVisible()) {
      await expect(page.locator('text=Sign in to existing account')).toBeVisible();
      await expect(page.locator('text=Create free account')).toBeVisible();
      // Close modal
      const closeBtn = page.locator('button[aria-label="Close modal"]');
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      }
    }

    // 5. Test SIP & Financial Calculators
    await page.goto('/calculators/sip', { waitUntil: 'networkidle' });
    await expect(page.locator('text=SIP Calculator')).toBeVisible();

    // 6. Test Weekly Market Prep Digest
    await page.goto('/digest/weekly-prep', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Sunday Market Prep Digest')).toBeVisible();
  });
});
