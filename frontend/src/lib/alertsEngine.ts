/**
 * Compound Multi-Condition Alert Engine
 *
 * Evaluates multi-factor conditional triggers across technical indicators (RSI, 52W Highs),
 * smart money flows (Promoter Open Market Buying, Institutional Delivery Surge),
 * and fundamental inflections (QoQ Operating Profit Growth, ROCE).
 *
 * Formats structured alert payloads for Telegram bot and WhatsApp webhooks,
 * and provides test dispatch simulation.
 */

export interface CompoundAlertCondition {
  id: string;
  metric:
    | "pe"
    | "rsi"
    | "cmp"
    | "roce"
    | "promoter_buy_cr"
    | "delivery_pct"
    | "day_change_pct"
    | "distance_52w_high_pct"
    | "operating_profit_growth_qoq";
  label: string;
  operator: "lt" | "lte" | "gt" | "gte" | "eq" | "between";
  value: number;
  value2?: number;
  unit: string;
}

export interface CompoundAlertRule {
  id: string;
  symbol: string;
  company_name: string;
  name: string;
  conditions: CompoundAlertCondition[];
  combinator: "AND" | "OR";
  channels: {
    telegram: boolean;
    whatsapp: boolean;
    in_app: boolean;
    email: boolean;
  };
  webhook_url?: string;
  created_at: string;
  is_active: boolean;
  last_triggered_at?: string | null;
}

export interface StockAlertContext {
  symbol: string;
  company_name: string;
  cmp: number;
  pe: number;
  rsi: number;
  roce: number;
  promoter_buy_cr: number;
  delivery_pct: number;
  day_change_pct: number;
  high_52w: number;
  distance_52w_high_pct: number;
  operating_profit_growth_qoq: number;
}

export interface AlertTriggerEvent {
  rule_id: string;
  rule_name: string;
  symbol: string;
  company_name: string;
  cmp: number;
  matched_conditions: string[];
  triggered_at: string;
  target_channels: string[];
}

export interface AlertPresetTemplate {
  id: string;
  name: string;
  badge: string;
  description: string;
  conditions: Omit<CompoundAlertCondition, "id">[];
  combinator: "AND" | "OR";
}

export const ALERT_PRESET_TEMPLATES: AlertPresetTemplate[] = [
  {
    id: "value_rsi_oversold",
    name: "Value & RSI Oversold",
    badge: "Contrarian Value",
    description: "Triggers when valuation is attractive (P/E < 22) and stock is technically oversold (RSI < 35).",
    combinator: "AND",
    conditions: [
      {
        metric: "pe",
        label: "P/E Ratio",
        operator: "lte",
        value: 22,
        unit: "x",
      },
      {
        metric: "rsi",
        label: "14-Day RSI",
        operator: "lte",
        value: 35,
        unit: "",
      },
    ],
  },
  {
    id: "promoter_buying_radar",
    name: "Promoter Open Market Buying",
    badge: "Smart Money",
    description: "Triggers when promoters accumulate shares (>= ₹1 Cr) while stock is within 15% of 52W high.",
    combinator: "AND",
    conditions: [
      {
        metric: "promoter_buy_cr",
        label: "Promoter Buying (7D)",
        operator: "gte",
        value: 1.0,
        unit: "₹ Cr",
      },
      {
        metric: "distance_52w_high_pct",
        label: "Distance to 52W High",
        operator: "lte",
        value: 15,
        unit: "%",
      },
    ],
  },
  {
    id: "breakout_volume_surge",
    name: "52-Week High Breakout",
    badge: "Momentum",
    description: "Triggers when price is within 2% of 52-week high with positive daily momentum.",
    combinator: "AND",
    conditions: [
      {
        metric: "distance_52w_high_pct",
        label: "Distance to 52W High",
        operator: "lte",
        value: 2.0,
        unit: "%",
      },
      {
        metric: "day_change_pct",
        label: "Day Change",
        operator: "gte",
        value: 1.5,
        unit: "%",
      },
    ],
  },
  {
    id: "institutional_delivery_surge",
    name: "Institutional Delivery Surge",
    badge: "Accumulation",
    description: "Triggers when delivery percentage spikes above 60% alongside positive price movement.",
    combinator: "AND",
    conditions: [
      {
        metric: "delivery_pct",
        label: "Delivery %",
        operator: "gte",
        value: 60.0,
        unit: "%",
      },
      {
        metric: "day_change_pct",
        label: "Day Change",
        operator: "gte",
        value: 1.0,
        unit: "%",
      },
    ],
  },
  {
    id: "quality_earnings_inflection",
    name: "Quality Earnings Inflection",
    badge: "Fundamentals",
    description: "Triggers when QoQ operating profit expands >= 20% with strong capital efficiency (ROCE >= 20%).",
    combinator: "AND",
    conditions: [
      {
        metric: "operating_profit_growth_qoq",
        label: "QoQ Op Profit Growth",
        operator: "gte",
        value: 20.0,
        unit: "%",
      },
      {
        metric: "roce",
        label: "ROCE %",
        operator: "gte",
        value: 20.0,
        unit: "%",
      },
    ],
  },
];

export const METRIC_OPTIONS: {
  metric: CompoundAlertCondition["metric"];
  label: string;
  unit: string;
  defaultVal: number;
}[] = [
  { metric: "cmp", label: "Current Market Price", unit: "₹", defaultVal: 1000 },
  { metric: "pe", label: "P/E Ratio", unit: "x", defaultVal: 25 },
  { metric: "rsi", label: "14-Day RSI", unit: "", defaultVal: 35 },
  { metric: "roce", label: "ROCE", unit: "%", defaultVal: 20 },
  { metric: "promoter_buy_cr", label: "Promoter Buying (7D)", unit: "₹ Cr", defaultVal: 1.0 },
  { metric: "delivery_pct", label: "Delivery Volume %", unit: "%", defaultVal: 60 },
  { metric: "day_change_pct", label: "Day Change %", unit: "%", defaultVal: 2.0 },
  { metric: "distance_52w_high_pct", label: "Distance to 52W High", unit: "%", defaultVal: 3.0 },
  { metric: "operating_profit_growth_qoq", label: "QoQ Operating Profit Growth", unit: "%", defaultVal: 15.0 },
];

/**
 * Evaluates a single condition against current stock context.
 */
export function evaluateSingleCondition(
  condition: CompoundAlertCondition,
  ctx: StockAlertContext,
): { matched: boolean; description: string } {
  const actualValue = ctx[condition.metric];
  let matched = false;

  switch (condition.operator) {
    case "lt":
      matched = actualValue < condition.value;
      break;
    case "lte":
      matched = actualValue <= condition.value;
      break;
    case "gt":
      matched = actualValue > condition.value;
      break;
    case "gte":
      matched = actualValue >= condition.value;
      break;
    case "eq":
      matched = actualValue === condition.value;
      break;
    case "between":
      if (condition.value2 !== undefined) {
        matched = actualValue >= condition.value && actualValue <= condition.value2;
      }
      break;
    default:
      matched = false;
  }

  const opSymbols: Record<string, string> = {
    lt: "<",
    lte: "≤",
    gt: ">",
    gte: "≥",
    eq: "=",
    between: "between",
  };

  const desc = `${condition.label} ${opSymbols[condition.operator]} ${condition.value}${condition.unit} (Actual: ${actualValue}${condition.unit})`;

  return { matched, description: desc };
}

/**
 * Evaluates a full compound alert rule against current stock data.
 */
export function evaluateCompoundRule(
  rule: CompoundAlertRule,
  ctx: StockAlertContext,
): { is_triggered: boolean; matched_conditions: string[] } {
  if (!rule.is_active || rule.conditions.length === 0) {
    return { is_triggered: false, matched_conditions: [] };
  }

  const results = rule.conditions.map((cond) => evaluateSingleCondition(cond, ctx));
  const matchedDescriptions = results.filter((r) => r.matched).map((r) => r.description);

  let is_triggered = false;
  if (rule.combinator === "AND") {
    is_triggered = results.every((r) => r.matched);
  } else {
    is_triggered = results.some((r) => r.matched);
  }

  return {
    is_triggered,
    matched_conditions: is_triggered ? matchedDescriptions : [],
  };
}

/**
 * Formats a clean Telegram Bot alert message with markdown styling.
 */
export function formatTelegramAlertMessage(event: AlertTriggerEvent): string {
  const matchedList = event.matched_conditions.map((c) => `• ${c}`).join("\n");
  const channelTags = event.target_channels.map((ch) => `#${ch}`).join(" ");

  return `🔔 *SMART ALERT TRIGGERED* | *${event.symbol}*
━━━━━━━━━━━━━━━━━━━━
*Company:* ${event.company_name}
*Rule:* ${event.rule_name}
*CMP:* ₹${event.cmp.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
*Time:* ${new Date(event.triggered_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST

*Triggered Conditions:*
${matchedList}

🔗 [View Stock Dossier](https://www.thescreener.in/stocks/${event.symbol.toLowerCase()})
${channelTags}`;
}

/**
 * Formats a clean WhatsApp webhook alert message.
 */
export function formatWhatsAppAlertMessage(event: AlertTriggerEvent): string {
  const matchedList = event.matched_conditions.map((c) => `* ${c}`).join("\n");

  return `🚨 *THESCREENER ALERT: ${event.symbol}*
*${event.company_name}*

*Rule Triggered:* ${event.rule_name}
*Current Price:* ₹${event.cmp.toLocaleString("en-IN", { minimumFractionDigits: 2 })}

*Matched Conditions:*
${matchedList}

👉 Check full teardown: https://www.thescreener.in/stocks/${event.symbol.toLowerCase()}`;
}

/**
 * Simulates alert dispatch across target delivery channels with latency measurement.
 */
export async function simulateAlertDispatch(
  channel: "telegram" | "whatsapp" | "in_app" | "email",
  payload: AlertTriggerEvent,
): Promise<{ success: boolean; latency_ms: number; message: string }> {
  const start = performance.now();
  // Simulate network flight time (60ms - 150ms)
  await new Promise((resolve) => setTimeout(resolve, 80));
  const latency = Math.round(performance.now() - start);

  if (channel === "telegram") {
    return {
      success: true,
      latency_ms: latency,
      message: `Telegram alert successfully dispatched to bot channel for ${payload.symbol}.`,
    };
  }

  if (channel === "whatsapp") {
    return {
      success: true,
      latency_ms: latency,
      message: `WhatsApp alert payload validated and queued for ${payload.symbol}.`,
    };
  }

  if (channel === "email") {
    return {
      success: true,
      latency_ms: latency,
      message: `Email alert added to daily digest queue for ${payload.symbol}.`,
    };
  }

  return {
    success: true,
    latency_ms: latency,
    message: `In-app push notification generated for ${payload.symbol}.`,
  };
}

const STORAGE_KEY = "thescreener_compound_alerts_v1";

/**
 * Loads user saved compound alerts from localStorage.
 */
export function loadCompoundAlerts(): CompoundAlertRule[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/**
 * Saves a new or updated compound alert rule.
 */
export function saveCompoundAlert(rule: CompoundAlertRule): CompoundAlertRule[] {
  if (typeof window === "undefined") return [rule];
  const existing = loadCompoundAlerts();
  const index = existing.findIndex((r) => r.id === rule.id);
  let updated: CompoundAlertRule[];
  if (index >= 0) {
    updated = [...existing];
    updated[index] = rule;
  } else {
    updated = [rule, ...existing];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota error
  }
  return updated;
}

/**
 * Deletes a compound alert by ID.
 */
export function deleteCompoundAlert(id: string): CompoundAlertRule[] {
  if (typeof window === "undefined") return [];
  const existing = loadCompoundAlerts();
  const filtered = existing.filter((r) => r.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
  return filtered;
}

/**
 * Toggles an alert rule's active state.
 */
export function toggleCompoundAlert(id: string): CompoundAlertRule[] {
  if (typeof window === "undefined") return [];
  const existing = loadCompoundAlerts();
  const updated = existing.map((r) => (r.id === id ? { ...r, is_active: !r.is_active } : r));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}
