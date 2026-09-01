import { describe, expect, it } from "vitest";
import {
  ALERT_PRESET_TEMPLATES,
  evaluateCompoundRule,
  evaluateSingleCondition,
  formatTelegramAlertMessage,
  formatWhatsAppAlertMessage,
  simulateAlertDispatch,
  type AlertTriggerEvent,
  type CompoundAlertRule,
  type StockAlertContext,
} from "../alertsEngine";

describe("Compound Alert Engine", () => {
  const mockStock: StockAlertContext = {
    symbol: "INFY",
    company_name: "Infosys Limited",
    cmp: 1450.5,
    pe: 21.2,
    rsi: 32.4,
    roce: 38.5,
    promoter_buy_cr: 2.5,
    delivery_pct: 64.2,
    day_change_pct: 2.1,
    high_52w: 1500.0,
    distance_52w_high_pct: 3.3,
    operating_profit_growth_qoq: 24.5,
  };

  it("evaluates single condition correctly with numeric operator", () => {
    const cond = {
      id: "c1",
      metric: "pe" as const,
      label: "P/E Ratio",
      operator: "lte" as const,
      value: 25,
      unit: "x",
    };

    const res = evaluateSingleCondition(cond, mockStock);
    expect(res.matched).toBe(true);
    expect(res.description).toContain("P/E Ratio ≤ 25x (Actual: 21.2x)");
  });

  it("evaluates compound rule with AND combinator where all conditions match", () => {
    const rule: CompoundAlertRule = {
      id: "rule_1",
      symbol: "INFY",
      company_name: "Infosys Limited",
      name: "Value & RSI Dip",
      conditions: [
        {
          id: "c1",
          metric: "pe",
          label: "P/E Ratio",
          operator: "lte",
          value: 22,
          unit: "x",
        },
        {
          id: "c2",
          metric: "rsi",
          label: "14-Day RSI",
          operator: "lte",
          value: 35,
          unit: "",
        },
      ],
      combinator: "AND",
      channels: { telegram: true, whatsapp: true, in_app: true, email: false },
      created_at: new Date().toISOString(),
      is_active: true,
    };

    const evalResult = evaluateCompoundRule(rule, mockStock);
    expect(evalResult.is_triggered).toBe(true);
    expect(evalResult.matched_conditions.length).toBe(2);
  });

  it("fails compound rule with AND combinator when one condition does not match", () => {
    const rule: CompoundAlertRule = {
      id: "rule_2",
      symbol: "INFY",
      company_name: "Infosys Limited",
      name: "Ultra Cheap & RSI Dip",
      conditions: [
        {
          id: "c1",
          metric: "pe",
          label: "P/E Ratio",
          operator: "lte",
          value: 15, // Actual is 21.2, so this fails
          unit: "x",
        },
        {
          id: "c2",
          metric: "rsi",
          label: "14-Day RSI",
          operator: "lte",
          value: 35,
          unit: "",
        },
      ],
      combinator: "AND",
      channels: { telegram: true, whatsapp: false, in_app: true, email: false },
      created_at: new Date().toISOString(),
      is_active: true,
    };

    const evalResult = evaluateCompoundRule(rule, mockStock);
    expect(evalResult.is_triggered).toBe(false);
    expect(evalResult.matched_conditions.length).toBe(0);
  });

  it("triggers compound rule with OR combinator when at least one condition matches", () => {
    const rule: CompoundAlertRule = {
      id: "rule_3",
      symbol: "INFY",
      company_name: "Infosys Limited",
      name: "Delivery or Breakout",
      conditions: [
        {
          id: "c1",
          metric: "delivery_pct",
          label: "Delivery %",
          operator: "gte",
          value: 60, // Matches (actual is 64.2)
          unit: "%",
        },
        {
          id: "c2",
          metric: "distance_52w_high_pct",
          label: "Distance 52W",
          operator: "lte",
          value: 1.0, // Fails (actual is 3.3)
          unit: "%",
        },
      ],
      combinator: "OR",
      channels: { telegram: true, whatsapp: false, in_app: true, email: false },
      created_at: new Date().toISOString(),
      is_active: true,
    };

    const evalResult = evaluateCompoundRule(rule, mockStock);
    expect(evalResult.is_triggered).toBe(true);
    expect(evalResult.matched_conditions.length).toBe(1);
  });

  it("formats Telegram and WhatsApp alert messages accurately", () => {
    const event: AlertTriggerEvent = {
      rule_id: "rule_1",
      rule_name: "Promoter Accumulation Spree",
      symbol: "TATACHEM",
      company_name: "Tata Chemicals Limited",
      cmp: 1045.2,
      matched_conditions: [
        "Promoter Buying (7D) ≥ 1.0₹ Cr (Actual: 4.8₹ Cr)",
        "Delivery Volume % ≥ 60% (Actual: 72%)",
      ],
      triggered_at: "2026-09-01T12:00:00.000Z",
      target_channels: ["telegram", "whatsapp"],
    };

    const tgMsg = formatTelegramAlertMessage(event);
    expect(tgMsg).toContain("SMART ALERT TRIGGERED");
    expect(tgMsg).toContain("TATACHEM");
    expect(tgMsg).toContain("₹1,045.20");
    expect(tgMsg).toContain("#telegram");

    const waMsg = formatWhatsAppAlertMessage(event);
    expect(waMsg).toContain("THESCREENER ALERT: TATACHEM");
    expect(waMsg).toContain("Promoter Accumulation Spree");
    expect(waMsg).toContain("https://www.thescreener.in/stocks/tatachem");
  });

  it("simulates dispatch with latency measurement", async () => {
    const event: AlertTriggerEvent = {
      rule_id: "rule_1",
      rule_name: "Test Alert",
      symbol: "RELIANCE",
      company_name: "Reliance Industries Limited",
      cmp: 2850.0,
      matched_conditions: ["P/E Ratio ≤ 25x"],
      triggered_at: new Date().toISOString(),
      target_channels: ["telegram"],
    };

    const res = await simulateAlertDispatch("telegram", event);
    expect(res.success).toBe(true);
    expect(res.latency_ms).toBeGreaterThan(0);
    expect(res.message).toContain("RELIANCE");
  });

  it("verifies preset alert templates exist and are structured properly", () => {
    expect(ALERT_PRESET_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    for (const preset of ALERT_PRESET_TEMPLATES) {
      expect(preset.name).toBeDefined();
      expect(preset.conditions.length).toBeGreaterThanOrEqual(1);
    }
  });
});
