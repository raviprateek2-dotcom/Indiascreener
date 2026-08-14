---
name: e2e-testing
description: E2E testing patterns for IndiScreener — Playwright setup, Page Object Model, stock screening flows, and CI integration. Activate when writing or reviewing E2E tests.
metadata:
  origin: ECC (adapted for IndiScreener)
---

# E2E Testing Patterns — IndiScreener

## Critical User Journeys to Test

1. **Stock search** — search for a company, view detail page
2. **Screener** — create a screen, view results, save screen
3. **Watchlist** — add stock, view watchlist, remove stock
4. **Markets overview** — load markets page, view sectors
5. **Auth flow** — login, verify httpOnly cookie set, access protected pages

## Page Object Model

```typescript
export class ScreenerPage {
  readonly page: Page
  readonly filterInput: Locator
  readonly runButton: Locator
  readonly resultRows: Locator
  readonly disclaimer: Locator

  constructor(page: Page) {
    this.page = page
    this.filterInput = page.locator('[data-testid="screener-filter"]')
    this.runButton = page.locator('[data-testid="run-screen"]')
    this.resultRows = page.locator('[data-testid="result-row"]')
    this.disclaimer = page.locator('[data-testid="disclaimer"]')
  }

  async goto() {
    await this.page.goto('/screener')
    await this.page.waitForLoadState('networkidle')
  }

  async runScreen(expression: string) {
    await this.filterInput.fill(expression)
    await this.runButton.click()
    await this.page.waitForResponse(r => r.url().includes('/api/'))
  }
}
```

## Test Example

```typescript
test.describe('Stock Screener', () => {
  test('should show results for PE filter', async ({ page }) => {
    const screener = new ScreenerPage(page)
    await screener.goto()

    // Verify disclaimer is visible
    await expect(screener.disclaimer).toBeVisible()

    await screener.runScreen('pe_ratio < 30')
    const count = await screener.resultRows.count()
    expect(count).toBeGreaterThan(0)
  })

  test('should reject invalid expressions', async ({ page }) => {
    const screener = new ScreenerPage(page)
    await screener.goto()
    await screener.runScreen('forecast_price > 100')  // forbidden field
    await expect(page.locator('[data-testid="error"]')).toBeVisible()
  })
})
```

## Key Principles

- Use `data-testid` locators
- Wait for conditions, not time (`waitForResponse` > `waitForTimeout`)
- Each test is independent (no shared state)
- Verify disclaimer on screening pages
- Test per-user isolation (user A can't see user B's watchlist)

## Flaky Test Handling

```typescript
test('flaky: market data load', async ({ page }) => {
  test.fixme(true, 'Flaky - waiting for data refresh')
})
```

Run flakiness check: `npx playwright test --repeat-each=10`
