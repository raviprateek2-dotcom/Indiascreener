"""
The whitelisted metric registry — the entire attack surface of the
screener query evaluator is bounded by what's listed here. CLAUDE.md
rule 3: "No eval/exec on any user-influenced input, ever — the screener
query evaluator is a whitelisted structured interpreter only."

Every metric maps to a field name in the flat per-company snapshot dict
built by app/services/screener/snapshot.py. A metric NOT listed here can
never be referenced by a query — see evaluator.py, which looks up
`METRICS[name]` and raises UnknownMetricError (not a KeyError, not a
silent None) for anything absent.

Only real, populated fields are registered. `ev_ebitda` exists as a
column on market_data.valuation_history but is never populated (no
verified IndianAPI source — see docs/PROMPT3_DATA_DICTIONARY.md), so
it's deliberately NOT registered here: a screener metric that can never
match anything would be a broken feature, not a real one.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class MetricCategory(str, Enum):
    FUNDAMENTAL = "fundamental"
    TECHNICAL = "technical"
    VALUATION = "valuation"
    SHAREHOLDING = "shareholding"


@dataclass(frozen=True)
class MetricDef:
    snapshot_field: str
    category: MetricCategory
    display_name: str
    unit: str = ""


METRICS: dict[str, MetricDef] = {
    # Fundamentals (latest annual figures)
    "revenue": MetricDef("revenue", MetricCategory.FUNDAMENTAL, "Revenue", "₹ cr"),
    "net_profit": MetricDef("net_profit", MetricCategory.FUNDAMENTAL, "Net Profit", "₹ cr"),
    "eps": MetricDef("eps", MetricCategory.FUNDAMENTAL, "EPS", "₹"),
    "roe": MetricDef("roe", MetricCategory.FUNDAMENTAL, "ROE", "%"),
    "roce": MetricDef("roce", MetricCategory.FUNDAMENTAL, "ROCE", "%"),
    "debt_to_equity": MetricDef(
        "debt_to_equity", MetricCategory.FUNDAMENTAL, "Debt to Equity", "x"
    ),
    "net_margin": MetricDef("net_margin", MetricCategory.FUNDAMENTAL, "Net Margin", "%"),
    "asset_turnover": MetricDef(
        "asset_turnover", MetricCategory.FUNDAMENTAL, "Asset Turnover", "x"
    ),
    "equity_multiplier": MetricDef(
        "equity_multiplier", MetricCategory.FUNDAMENTAL, "Equity Multiplier", "x"
    ),
    # Valuation
    "pe": MetricDef("pe", MetricCategory.VALUATION, "P/E", "x"),
    "ptb": MetricDef("ptb", MetricCategory.VALUATION, "P/B", "x"),
    "market_cap": MetricDef("market_cap", MetricCategory.VALUATION, "Market Cap", "₹ cr"),
    # Technical
    "close": MetricDef("close", MetricCategory.TECHNICAL, "Price", "₹"),
    "volume": MetricDef("volume", MetricCategory.TECHNICAL, "Volume", "shares"),
    "sma_50": MetricDef("sma_50", MetricCategory.TECHNICAL, "50 DMA", "₹"),
    "sma_200": MetricDef("sma_200", MetricCategory.TECHNICAL, "200 DMA", "₹"),
    "rsi_14": MetricDef("rsi_14", MetricCategory.TECHNICAL, "RSI (14)", ""),
    "macd": MetricDef("macd", MetricCategory.TECHNICAL, "MACD", ""),
    "macd_signal": MetricDef("macd_signal", MetricCategory.TECHNICAL, "MACD Signal", ""),
    # Shareholding
    "promoter_pct": MetricDef("promoter_pct", MetricCategory.SHAREHOLDING, "Promoter Holding", "%"),
    "promoter_pledge_pct": MetricDef(
        "promoter_pledge_pct", MetricCategory.SHAREHOLDING, "Promoter Pledge", "%"
    ),
    "fii_pct": MetricDef("fii_pct", MetricCategory.SHAREHOLDING, "FII Holding", "%"),
    "dii_pct": MetricDef("dii_pct", MetricCategory.SHAREHOLDING, "DII Holding", "%"),
    "public_pct": MetricDef("public_pct", MetricCategory.SHAREHOLDING, "Public Holding", "%"),
}
