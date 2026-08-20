"""
The built-in fundamental/technical screener presets. The original 8
(BUILD_PLAN.md Prompt 4) were deliberately limited to metrics populated
in the snapshot at the time -- no growth-rate presets, since
build_snapshot only carried each company's latest fiscal year, not a
prior year to diff against. That limitation is gone: Prompt 17 Slice A
added real growth CAGR, quarterly QoQ/YoY growth, and the academic
composites; this file's own 7 new presets below (8 -> 15, per
BUILD_PLAN_V2's Prompt 17 Slice D) are what that unlocked.

Each PRESET_QUERY here is plain dict JSON, run through the same
parse_query() every user-submitted query goes through (see
seed_presets.py and test_screener_presets.py) — presets get no special
trust or a different code path, just a fixed, reviewed query.

market_cap is in ₹ crore (see docs/PROMPT3_DATA_DICTIONARY.md — IndianAPI's
keyMetrics.priceandVolume.marketCap field, cross-checked against a real
large-cap figure), so "Large Cap Leaders" >= 100000 means >= ₹1,00,000 Cr.

Slice D's plan text named 11 candidate presets across 5 categories
(value/quality/momentum/income/safety) for 7 new slots. The two
"safety" ones (debt-free, promoter >60% unpledged) are near-duplicates
of the existing Low Debt and High Promoter Confidence presets at a
stricter threshold -- rather than pad the count with two presets that
differ from existing ones only in a number, the 7 slots went to
genuinely new territory Slice A's metric expansion just made possible:
net-net value, a composite-score preset, and technical/momentum
presets (the first ones in this file at all).
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class PresetDef:
    slug: str
    name: str
    description: str
    query: dict


PRESETS: list[PresetDef] = [
    PresetDef(
        slug="quality-compounders",
        name="Quality Compounders",
        description="High, capital-efficient returns with conservative leverage: ROE >= 15%, ROCE >= 15%, Debt/Equity < 0.5.",  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
                {"type": "condition", "metric": "roce", "operator": "gte", "value": 15},
                {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.5},
            ],
        },
    ),
    PresetDef(
        slug="value-picks",
        name="Value Picks",
        description="Cheap relative to earnings and book value: PE < 15, Price/Book < 3.",
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "pe", "operator": "lt", "value": 15},
                {"type": "condition", "metric": "ptb", "operator": "lt", "value": 3},
            ],
        },
    ),
    PresetDef(
        slug="low-debt",
        name="Low Debt",
        description="Conservative balance sheets: Debt/Equity < 0.3.",
        query={"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.3},
    ),
    PresetDef(
        slug="high-promoter-confidence",
        name="High Promoter Confidence",
        description="Promoters hold a majority stake: Promoter holding >= 50%.",
        # No pledge condition -- IndianAPI has no promoter-pledge field
        # anywhere in /stock (confirmed via a real live call), so this
        # preset always returned zero matches when it filtered on it.
        # See app/services/screener/metrics.py's comment.
        query={"type": "condition", "metric": "promoter_pct", "operator": "gte", "value": 50},
    ),
    PresetDef(
        slug="strong-margins",
        name="Strong Margins",
        description="Healthy profitability: Net margin >= 15%.",
        query={"type": "condition", "metric": "net_margin", "operator": "gte", "value": 15},
    ),
    PresetDef(
        slug="large-cap-leaders",
        name="Large Cap Leaders",
        description="Established, large-cap companies: Market cap >= Rs 1,00,000 Cr.",
        query={"type": "condition", "metric": "market_cap", "operator": "gte", "value": 100000},
    ),
    PresetDef(
        slug="high-fii-interest",
        name="High FII Interest",
        description="Meaningful foreign institutional ownership: FII holding >= 20%.",
        query={"type": "condition", "metric": "fii_pct", "operator": "gte", "value": 20},
    ),
    PresetDef(
        slug="efficient-operators",
        name="Efficient Operators",
        description="Assets put to productive use without excess leverage: Asset turnover >= 1.0, Equity multiplier < 3.",  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "asset_turnover", "operator": "gte", "value": 1.0},
                {"type": "condition", "metric": "equity_multiplier", "operator": "lt", "value": 3},
            ],
        },
    ),
    # --- Prompt 17 Slice D: 8 -> 15 -----------------------------------
    PresetDef(
        slug="deep-value-net-net",
        name="Deep Value (Net-Net)",
        description="Benjamin Graham's strict net-net test: current assets minus total liabilities exceeds the entire market cap.",  # noqa: E501
        query={"type": "condition", "metric": "net_net_ratio", "operator": "gt", "value": 0},
    ),
    PresetDef(
        slug="undervalued-growth",
        name="Undervalued Growth",
        description="Real earnings growth priced cheaply relative to it: PEG < 1, revenue growth (YoY) >= 10%.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "peg_ratio", "operator": "lt", "value": 1},
                {
                    "type": "condition",
                    "metric": "revenue_growth_yoy",
                    "operator": "gte",
                    "value": 10,
                },
            ],
        },
    ),
    PresetDef(
        slug="strong-piotroski-score",
        name="Strong Piotroski Score",
        description="Piotroski F-Score of 7 or higher out of 9 -- broad-based fundamental strength across profitability, leverage, and efficiency.",  # noqa: E501
        query={"type": "condition", "metric": "piotroski_f_score", "operator": "gte", "value": 7},
    ),
    PresetDef(
        slug="golden-crossover",
        name="Golden Crossover",
        description="The 50-day moving average has just crossed above the 200-day -- a fresh crossover, not merely already being above it.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                # sma_ratio = sma_50/sma_200 -- see snapshot.py's own
                # comment on why this is a ratio rather than directly
                # comparing the two moving averages to each other.
                # >1 today, <=1 yesterday: a real, fresh crossover, not
                # merely "currently above."
                {"type": "condition", "metric": "sma_ratio", "operator": "gt", "value": 1},
                {"type": "condition", "metric": "prev_sma_ratio", "operator": "lte", "value": 1},
            ],
        },
    ),
    PresetDef(
        slug="rsi-reversal",
        name="RSI Reversal",
        description="RSI (14) has moved back above 30 after being oversold -- a bounce from oversold territory, not merely a low RSI reading.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "rsi_14", "operator": "gt", "value": 30},
                {"type": "condition", "metric": "prev_rsi_14", "operator": "lte", "value": 30},
            ],
        },
    ),
    PresetDef(
        slug="52w-breakout-with-volume",
        name="52W Breakout with Volume",
        description="Trading at or within 1% of its 52-week high, on above-average volume: Distance from 52W High >= -1%, Volume Ratio >= 1.5.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {
                    "type": "condition",
                    "metric": "high_52wk_distance",
                    "operator": "gte",
                    "value": -1,
                },
                {"type": "condition", "metric": "volume_ratio", "operator": "gte", "value": 1.5},
            ],
        },
    ),
    PresetDef(
        slug="dividend-champions",
        name="Dividend Champions",
        description="Meaningful, sustainable income: Dividend yield >= 2.5%, Payout ratio under 60% (not overpaying out of earnings).",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "dividend_yield", "operator": "gte", "value": 2.5},
                {"type": "condition", "metric": "payout_ratio", "operator": "lt", "value": 60},
            ],
        },
    ),
    PresetDef(
        slug="smallcap-multibaggers",
        name="Smallcap Multibaggers",
        description="High-growth smallcaps with capital efficiency: Market Cap < ₹25,000 Cr, ROE >= 15%, ROCE >= 15%, Debt/Equity < 0.8.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "market_cap", "operator": "lt", "value": 25000},
                {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
                {"type": "condition", "metric": "roce", "operator": "gte", "value": 15},
                {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.8},
            ],
        },
    ),
    PresetDef(
        slug="deep-value-graham",
        name="Deep Value Graham Bargains",
        description="Classic Graham value criteria with fundamental safety: P/B < 3.0, PE < 20, Piotroski F-Score >= 4.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "ptb", "operator": "lt", "value": 3.0},
                {"type": "condition", "metric": "pe", "operator": "lt", "value": 20},
                {"type": "condition", "metric": "piotroski_f_score", "operator": "gte", "value": 4},
            ],
        },
    ),
    PresetDef(
        slug="deleveraging-turnarounds",
        name="Deleveraging Turnarounds",
        description="Healthy balance sheet turnarounds: Debt/Equity < 0.6, ROCE >= 12%, Net Profit Margin >= 6%.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.6},
                {"type": "condition", "metric": "roce", "operator": "gte", "value": 12},
                {"type": "condition", "metric": "net_margin", "operator": "gte", "value": 6},
            ],
        },
    ),
    PresetDef(
        slug="smallcap-cash-cows",
        name="Smallcap Cash Cows",
        description="High cash generation in smallcaps: Market Cap < ₹25,000 Cr, Dividend Yield >= 2.0%, FCF Yield >= 1.5%.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "market_cap", "operator": "lt", "value": 25000},
                {"type": "condition", "metric": "dividend_yield", "operator": "gte", "value": 2.0},
                {"type": "condition", "metric": "fcf_yield", "operator": "gte", "value": 1.5},
            ],
        },
    ),
    PresetDef(
        slug="analyst-strong-buys",
        name="Analyst Strong Buys",
        description="High institutional conviction: Buy/Strong Buy recommendations >= 70% with at least 5 contributing analysts.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "analyst_buy_pct", "operator": "gte", "value": 70},
                {"type": "condition", "metric": "analyst_count", "operator": "gte", "value": 5},
            ],
        },
    ),
    PresetDef(
        slug="high-target-upside",
        name="High Target Upside",
        description="Substantial upside potential: Target Price Upside >= 20% with coverage from at least 3 analysts.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {
                    "type": "condition",
                    "metric": "target_upside_pct",
                    "operator": "gte",
                    "value": 20,
                },
                {"type": "condition", "metric": "analyst_count", "operator": "gte", "value": 3},
            ],
        },
    ),
    PresetDef(
        slug="low-risk-compounders",
        name="Low Risk Compounders",
        description="Low volatility quality growth: Annualised Volatility < 25%, ROE >= 15%, Debt/Equity < 0.5.",  # noqa: E501
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {
                    "type": "condition",
                    "metric": "risk_volatility_std_dev",
                    "operator": "lt",
                    "value": 25,
                },
                {"type": "condition", "metric": "roe", "operator": "gte", "value": 15},
                {"type": "condition", "metric": "debt_to_equity", "operator": "lt", "value": 0.5},
            ],
        },
    ),
]

PRESETS_BY_SLUG: dict[str, PresetDef] = {p.slug: p for p in PRESETS}
