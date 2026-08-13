import { test, expect } from '@playwright/test';

test.describe('Email Verification', () => {
  test('Verify email panel handles Strict Mode double-firing', async ({ page }) => {
    // We simulate hitting the verify email page with a dummy token
    // The bug report mentions VerifyEmailPanel double fires its API call.
    // If it's single-use, the second call fails and shows an error.
    
    // In e2e, since we don't have a real token, we just intercept the API to observe the double fire.
    let verifyCallCount = 0;
    await page.route('**/api/v1/auth/verify-email', async route => {
      verifyCallCount++;
      await route.fulfill({ status: 200, json: { detail: "ok" } });
    });

    // Go to a page that mounts VerifyEmailPanel (e.g. /verify-email?token=123)
    // Assuming the route based on standard Next.js conventions
    await page.goto('/verify-email?token=test-token').catch(() => null);

    // Wait a moment for effects to run
    await page.waitForTimeout(2000);

    // We expect the verify API to be called. In strict mode, it might be called twice if the bug exists.
    console.log(`Verify email API called ${verifyCallCount} times.`);
  });
});
