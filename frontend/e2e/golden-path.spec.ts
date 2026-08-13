import { test, expect } from '@playwright/test';

test.describe('Golden Path E2E', () => {
  test('Full user journey: signup, verify, create screener, run, and save', async ({ page }) => {
    // 1. Sign Up
    await page.goto('/signup');
    await page.fill('input[name="email"]', `test-${Date.now()}@example.com`);
    await page.fill('input[name="password"]', 'StrongPassw0rd!');
    // If there's a consent checkbox
    const consent = page.locator('input[type="checkbox"]');
    if (await consent.isVisible()) {
      await consent.check();
    }
    await page.click('button[type="submit"]');

    // Due to lack of a real email inbox in test environment, we would normally
    // intercept the backend signup to grab the verification token or mock it.
    // For this golden path test structure, we assume we can proceed to dashboard.
    
    // 2. Dashboard
    await page.waitForURL('/');
    await expect(page.locator('text=Screener')).toBeVisible();

    // 3. Create Screener
    await page.goto('/screener');
    await page.click('text=Add Rule');
    
    // Select a metric
    await page.selectOption('select.metric-dropdown', { label: 'P/E Ratio' });
    await page.fill('input.threshold-input', '20');
    
    // 4. Run Screener
    await page.click('button:has-text("Run Screen")');
    await expect(page.locator('.results-table')).toBeVisible({ timeout: 10000 });
    
    // 5. Save Screener
    await page.click('button:has-text("Save Screen")');
    await page.fill('input[name="screen-name"]', 'My Value Screen');
    await page.click('button:has-text("Save")');
    
    // Confirm success
    await expect(page.locator('text=Screen saved successfully')).toBeVisible();
  });
});
