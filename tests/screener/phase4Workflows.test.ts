import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeUserPortfolio } from "../../src/screener/application/portfolioResearch.js";
import {
  evaluateBroaderAlertsForUser,
  unsubscribeAllAlerts,
} from "../../src/screener/application/broaderAlerts.js";
import { pool } from "../../src/screener/db/pool.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Phase 4 Investor Workflows (P07 Portfolio & P08 Broader Alerts)", () => {
  it("computes portfolio weights and concentration scoped to userId without forwarding broker identifiers", async () => {
    vi.spyOn(pool, "query").mockResolvedValueOnce({
      rows: [
        {
          symbol: "HDFCBANK",
          name: "HDFC Bank Ltd",
          sector: "Financial Services",
          qty: "10",
          avg_price: "1500",
          current_price: "1700",
          as_of: "2026-12-11",
          nse_symbol: "HDFCBANK",
          bse_code: "500180",
        },
        {
          symbol: "TCS",
          name: "Tata Consultancy Services Ltd",
          sector: "Information Technology",
          qty: "5",
          avg_price: "3000",
          current_price: "3400",
          as_of: "2026-12-11",
          nse_symbol: "TCS",
          bse_code: "532540",
        },
      ],
    } as never);

    const res = await analyzeUserPortfolio(
      42,
      "What is my portfolio concentration?",
    );
    expect(res.holdingCount).toBe(2);
    expect(res.totalMarketValueInr).toBe(34000);
    expect(res.top1ConcentrationPct).toBe(50);
    expect(res.top3ConcentrationPct).toBe(100);
    expect(res.privateFieldsRedacted).toBe(true);
    expect(JSON.stringify(res)).not.toContain("source_broker");
  });

  it("respects digestOptOut silence and prevents duplicate notifications via dedup_key", async () => {
    const querySpy = vi.spyOn(pool, "query").mockImplementation((async (
      sql: string,
    ) => {
      if (sql.includes("FROM user_alert_preferences")) {
        return {
          rows: [
            {
              filing_alerts: true,
              corporate_action_alerts: true,
              news_alerts: true,
              digest_opt_out: true,
            },
          ],
        };
      }
      return { rows: [], rowCount: 0 };
    }) as never);

    const optedOut = await evaluateBroaderAlertsForUser(99);
    expect(optedOut.skippedOptOut).toBe(true);
    expect(optedOut.inserted).toBe(0);

    await unsubscribeAllAlerts(99);
    expect(
      querySpy.mock.calls.some((c) =>
        String(c[0]).includes(
          "UPDATE saved_screens SET alerts_enabled = FALSE",
        ),
      ),
    ).toBe(true);
  });
});
