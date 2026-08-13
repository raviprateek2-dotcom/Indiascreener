# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> Authentication Flows >> AuthForm weak password rejection
- Location: e2e\auth.spec.ts:28:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('text=Password must be at least').first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('text=Password must be at least').first()

```

```yaml
- banner:
  - link "IndiScreener":
    - /url: /
  - navigation "Main":
    - link "Home":
      - /url: /
    - link "Screener":
      - /url: /screener
    - link "Discover":
      - /url: /discover
    - link "Compare":
      - /url: /compare
    - link "Funds":
      - /url: /funds
    - link "Commodities":
      - /url: /commodities
    - link "Learn":
      - /url: /learn
    - link "Calculator":
      - /url: /calculator
  - button "Open command palette (Ctrl+K or Cmd+K)": Search
  - group "Colour theme":
    - text: Colour theme
    - radio "System" [checked]
    - text: System
    - radio "Light"
    - text: Light
    - radio "Dark"
    - text: Dark
  - link "Sign in":
    - /url: /login
  - link "Create account":
    - /url: /signup
- main:
  - heading "Create an account" [level=1]
  - paragraph: An account adds a watchlist and price and corporate-action alerts. Screening, company pages and fund data work without one.
  - alert: Request failed (422)
  - text: Email
  - textbox "Email": test@example.com
  - text: Password
  - textbox "Password": "123"
  - text: At least 10 characters. A passphrase of a few unrelated words is easier to remember and harder to guess than a short one with symbols in it.
  - checkbox "I understand IndiScreener is an informational tool, not investment advice, and I agree to my account data being stored so the service can work."
  - text: I understand IndiScreener is an informational tool, not investment advice, and I agree to my account data being stored so the service can work.
  - button "Create account"
  - paragraph:
    - text: Already have an account?
    - link "Sign in":
      - /url: /login
    - text: .
  - note:
    - paragraph: For informational and educational purposes only. Not investment advice. Data may be delayed or incomplete. Consult a SEBI-registered investment adviser before making investment decisions.
- alert
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | test.describe('Authentication Flows', () => {
  4  |   test('AuthForm validation blocking empty fields', async ({ page }) => {
  5  |     await page.goto('/signup');
  6  | 
  7  |     // Click submit without entering any credentials
  8  |     await page.click('button[type="submit"]');
  9  | 
  10 |     // Due to the reported bug, native validation is disabled (noValidate)
  11 |     // and manual validation might be missing. We expect a visual error or network error.
  12 |     // If it makes a network request with empty fields, the backend should return 422.
  13 |     // Let's assert that the backend returns a 422 or the UI shows an error.
  14 | 
  15 |     const response = await page.waitForResponse(resp => resp.url().includes('/api/v1/auth/login') && resp.status() === 422, { timeout: 3000 }).catch(() => null);
  16 |     
  17 |     // If we catch a 422, it means the network request went through (bug confirmed).
  18 |     if (response) {
  19 |       expect(response.status()).toBe(422);
  20 |     } else {
  21 |       // If no network request, it means client validation blocked it (bug fixed).
  22 |       // Verify validation message is shown
  23 |       const errorMsg = page.locator('text=Email is required').first();
  24 |       await expect(errorMsg).toBeVisible();
  25 |     }
  26 |   });
  27 | 
  28 |   test('AuthForm weak password rejection', async ({ page }) => {
  29 |     await page.goto('/signup');
  30 |     await page.fill('input[name="email"]', 'test@example.com');
  31 |     await page.fill('input[name="password"]', '123'); // weak password
  32 |     
  33 |     await page.click('button[type="submit"]');
  34 | 
  35 |     const response = await page.waitForResponse(resp => resp.url().includes('/api/v1/auth/login'), { timeout: 3000 }).catch(() => null);
  36 |     
  37 |     if (response) {
  38 |       expect(response.status()).toBe(422); // Backend validation should reject it
  39 |     } else {
  40 |       const errorMsg = page.locator('text=Password must be at least').first();
> 41 |       await expect(errorMsg).toBeVisible();
     |                              ^ Error: expect(locator).toBeVisible() failed
  42 |     }
  43 |   });
  44 | });
  45 | 
```