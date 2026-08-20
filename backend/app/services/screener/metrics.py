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
column on market_data.valuation_history but is never populated —
originally because EBITDA itself had no verified source (see
docs/PROMPT3_DATA_DICTIONARY.md at the time). Prompt 17 Slice A found
EBITDA is in fact derivable (OperatingIncome + Depreciation/
Amortization, both present in /stock's stockFinancialMap for
non-financial companies — see fundamentals.Annual.ebitda) and computing
it in the earlier Prompt 3/5 sessions would have required work outside
this file's original scope. `ev_ebitda` itself is still not registered
here: Enterprise Value needs a diluted share count for buybacks/
treasury adjustments that isn't verified against a real captured
response, so EV = market_cap + total_debt - cash would be an
approximation dressed up as a precise figure. Flagging as a real
follow-up rather than shipping an EV/EBITDA metric on an unverified EV
formula.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum


class MetricCategory(StrEnum):
    FUNDAMENTAL = "fundamental"
    TECHNICAL = "technical"
    VALUATION = "valuation"
    SHAREHOLDING = "shareholding"
    GROWTH = "growth"
    MARGIN = "margin"
    EFFICIENCY = "efficiency"
    LEVERAGE = "leverage"
    RETURNS = "returns"
    CASH_FLOW = "cash_flow"
    COMPOSITE = "composite"
    ANALYST = "analyst"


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
    # promoter_pledge_pct/_change deliberately absent: IndianAPI's
    # /stock response has no pledge field anywhere (confirmed via a
    # real live call, searched the entire raw response tree) -- there
    # is no fix, and CLAUDE.md's IndianAPI-only sourcing rule means no
    # other permitted source exists either. Kept off the screenable
    # registry rather than left always-null (see the "High Promoter
    # Confidence" preset, which used to filter on it and always
    # returned zero matches for exactly this reason).
    "fii_pct": MetricDef("fii_pct", MetricCategory.SHAREHOLDING, "FII Holding", "%"),
    "dii_pct": MetricDef("dii_pct", MetricCategory.SHAREHOLDING, "DII Holding", "%"),
    "public_pct": MetricDef("public_pct", MetricCategory.SHAREHOLDING, "Public Holding", "%"),
    "fii_pct_change": MetricDef(
        "fii_pct_change", MetricCategory.SHAREHOLDING, "FII Holding Change (QoQ)", "pp"
    ),
    "dii_pct_change": MetricDef(
        "dii_pct_change", MetricCategory.SHAREHOLDING, "DII Holding Change (QoQ)", "pp"
    ),
    # Growth — CAGR at 1/3/5Y. 10Y dropped: real history only goes back
    # 6-8 years for even the longest-tracked symbols (see
    # snapshot.py::build_snapshot), so a 10Y figure would be None for
    # effectively everyone.
    "revenue_cagr_1y": MetricDef(
        "revenue_cagr_1y", MetricCategory.GROWTH, "Revenue CAGR (1Y)", "%"
    ),
    "revenue_cagr_3y": MetricDef(
        "revenue_cagr_3y", MetricCategory.GROWTH, "Revenue CAGR (3Y)", "%"
    ),
    "revenue_cagr_5y": MetricDef(
        "revenue_cagr_5y", MetricCategory.GROWTH, "Revenue CAGR (5Y)", "%"
    ),
    "net_profit_cagr_1y": MetricDef(
        "net_profit_cagr_1y", MetricCategory.GROWTH, "Net Profit CAGR (1Y)", "%"
    ),
    "net_profit_cagr_3y": MetricDef(
        "net_profit_cagr_3y", MetricCategory.GROWTH, "Net Profit CAGR (3Y)", "%"
    ),
    "net_profit_cagr_5y": MetricDef(
        "net_profit_cagr_5y", MetricCategory.GROWTH, "Net Profit CAGR (5Y)", "%"
    ),
    "eps_cagr_1y": MetricDef("eps_cagr_1y", MetricCategory.GROWTH, "EPS CAGR (1Y)", "%"),
    "eps_cagr_3y": MetricDef("eps_cagr_3y", MetricCategory.GROWTH, "EPS CAGR (3Y)", "%"),
    "eps_cagr_5y": MetricDef("eps_cagr_5y", MetricCategory.GROWTH, "EPS CAGR (5Y)", "%"),
    # Margins — level. None for banks (no COGS/gross-profit structure in
    # their filings); EBITDA-based ones also None wherever
    # Depreciation/Amortization isn't reported (confirmed for real:
    # missing for Infosys specifically, not just banks — see
    # docs/PROMPT3_DATA_DICTIONARY.md's Prompt 17 spot-check).
    "gross_margin": MetricDef("gross_margin", MetricCategory.MARGIN, "Gross Margin", "%"),
    "ebitda": MetricDef("ebitda", MetricCategory.MARGIN, "EBITDA", "₹ cr"),
    "ebitda_margin": MetricDef("ebitda_margin", MetricCategory.MARGIN, "EBITDA Margin", "%"),
    # Efficiency — None for banks/NBFCs (no inventory/current-asset
    # structure).
    "current_ratio": MetricDef("current_ratio", MetricCategory.EFFICIENCY, "Current Ratio", "x"),
    "quick_ratio": MetricDef("quick_ratio", MetricCategory.EFFICIENCY, "Quick Ratio", "x"),
    "inventory_days": MetricDef(
        "inventory_days", MetricCategory.EFFICIENCY, "Inventory Days", "days"
    ),
    "receivable_days": MetricDef(
        "receivable_days", MetricCategory.EFFICIENCY, "Receivable Days", "days"
    ),
    "payable_days": MetricDef("payable_days", MetricCategory.EFFICIENCY, "Payable Days", "days"),
    "cash_conversion_cycle": MetricDef(
        "cash_conversion_cycle", MetricCategory.EFFICIENCY, "Cash Conversion Cycle", "days"
    ),
    "fixed_asset_turnover": MetricDef(
        "fixed_asset_turnover", MetricCategory.EFFICIENCY, "Fixed Asset Turnover", "x"
    ),
    # Leverage — interest_coverage is None whenever a company has net
    # interest INCOME rather than expense (see
    # parsers.py::parse_stock_financials -- coverage isn't a meaningful
    # concept without a real interest burden to cover).
    "interest_coverage": MetricDef(
        "interest_coverage", MetricCategory.LEVERAGE, "Interest Coverage", "x"
    ),
    "net_debt_to_ebitda": MetricDef(
        "net_debt_to_ebitda", MetricCategory.LEVERAGE, "Net Debt / EBITDA", "x"
    ),
    # Returns
    "roa": MetricDef("roa", MetricCategory.RETURNS, "ROA", "%"),
    "roic": MetricDef("roic", MetricCategory.RETURNS, "ROIC", "%"),
    # Cash flow — the one family with real data even for banks (see
    # snapshot.py's real HDFCBANK spot-check).
    "ocf_to_net_profit": MetricDef(
        "ocf_to_net_profit", MetricCategory.CASH_FLOW, "OCF / Net Profit", "x"
    ),
    "fcf": MetricDef("fcf", MetricCategory.CASH_FLOW, "Free Cash Flow", "₹ cr"),
    "fcf_yield": MetricDef("fcf_yield", MetricCategory.CASH_FLOW, "FCF Yield", "%"),
    "fcf_capex_intensity": MetricDef(
        "fcf_capex_intensity", MetricCategory.CASH_FLOW, "Capex Intensity", "%"
    ),
    # Technical -- EMA-200 needs the /historical_data fetch window
    # extended from 6m to 1yr (see technicals.py's module docstring);
    # ATR/ADX deliberately not registered, see the same docstring for
    # why (real high/low history isn't there yet, not a code gap).
    "ema_20": MetricDef("ema_20", MetricCategory.TECHNICAL, "20 EMA", "₹"),
    "ema_50": MetricDef("ema_50", MetricCategory.TECHNICAL, "50 EMA", "₹"),
    "ema_200": MetricDef("ema_200", MetricCategory.TECHNICAL, "200 EMA", "₹"),
    "bollinger_pct_b": MetricDef("bollinger_pct_b", MetricCategory.TECHNICAL, "Bollinger %B", ""),
    "obv": MetricDef("obv", MetricCategory.TECHNICAL, "On-Balance Volume", "shares"),
    "volatility_20d": MetricDef(
        "volatility_20d", MetricCategory.TECHNICAL, "Volatility (20D, ann.)", "%"
    ),
    "volume_ratio": MetricDef("volume_ratio", MetricCategory.TECHNICAL, "Volume Ratio", "x"),
    "high_52wk_distance": MetricDef(
        "high_52wk_distance", MetricCategory.TECHNICAL, "Distance from 52W High", "%"
    ),
    # Prompt 17 Slice D -- prev_sma_50/prev_sma_200 were already
    # computed in snapshot.py (for the technical scanners' own
    # crossover detection) but never registered as filterable metrics;
    # prev_rsi_14 needed one line added to snapshot.py to expose
    # already-fetched data. All three exist specifically so a real
    # golden-crossover/RSI-reversal preset can compare "yesterday vs
    # today" through the ordinary query DSL, not a separate mechanism.
    "prev_sma_50": MetricDef("prev_sma_50", MetricCategory.TECHNICAL, "50 DMA (Prev. Day)", "₹"),
    "prev_sma_200": MetricDef("prev_sma_200", MetricCategory.TECHNICAL, "200 DMA (Prev. Day)", "₹"),
    "prev_rsi_14": MetricDef("prev_rsi_14", MetricCategory.TECHNICAL, "RSI (14, Prev. Day)", ""),
    # sma_50/sma_200 collapsed into a single ratio, checked against the
    # constant 1.0 -- see snapshot.py's own comment for why this exists
    # (Condition can't compare one metric to another metric directly).
    "sma_ratio": MetricDef("sma_ratio", MetricCategory.TECHNICAL, "50/200 DMA Ratio", "x"),
    "prev_sma_ratio": MetricDef(
        "prev_sma_ratio", MetricCategory.TECHNICAL, "50/200 DMA Ratio (Prev. Day)", "x"
    ),
    "net_net_ratio": MetricDef(
        "net_net_ratio", MetricCategory.VALUATION, "Net-Net Ratio (Graham)", "%"
    ),
    # Margin trend -- point change in percentage points over 1 year
    # (see snapshot.py's _margin_change_1y).
    "gross_margin_change_1y": MetricDef(
        "gross_margin_change_1y", MetricCategory.MARGIN, "Gross Margin Change (1Y)", "pp"
    ),
    "ebitda_margin_change_1y": MetricDef(
        "ebitda_margin_change_1y", MetricCategory.MARGIN, "EBITDA Margin Change (1Y)", "pp"
    ),
    "net_margin_change_1y": MetricDef(
        "net_margin_change_1y", MetricCategory.MARGIN, "Net Margin Change (1Y)", "pp"
    ),
    "opm_pct_change_1y": MetricDef(
        "opm_pct_change_1y", MetricCategory.MARGIN, "Operating Margin Change (1Y)", "pp"
    ),
    # Quarterly growth -- from fundamentals.Quarterly, real data that
    # existed well before Slice A but was never used by the screener.
    "revenue_growth_qoq": MetricDef(
        "revenue_growth_qoq", MetricCategory.GROWTH, "Revenue Growth (QoQ)", "%"
    ),
    "revenue_growth_yoy": MetricDef(
        "revenue_growth_yoy", MetricCategory.GROWTH, "Revenue Growth (YoY)", "%"
    ),
    "net_profit_growth_qoq": MetricDef(
        "net_profit_growth_qoq", MetricCategory.GROWTH, "Net Profit Growth (QoQ)", "%"
    ),
    "net_profit_growth_yoy": MetricDef(
        "net_profit_growth_yoy", MetricCategory.GROWTH, "Net Profit Growth (YoY)", "%"
    ),
    "eps_growth_qoq": MetricDef("eps_growth_qoq", MetricCategory.GROWTH, "EPS Growth (QoQ)", "%"),
    "eps_growth_yoy": MetricDef("eps_growth_yoy", MetricCategory.GROWTH, "EPS Growth (YoY)", "%"),
    # Valuation additions -- all cross-table computations at snapshot
    # time, see snapshot.py's build_snapshot for the exact formulas.
    "peg_ratio": MetricDef("peg_ratio", MetricCategory.VALUATION, "PEG Ratio", "x"),
    "earnings_yield": MetricDef("earnings_yield", MetricCategory.VALUATION, "Earnings Yield", "%"),
    "price_to_fcf": MetricDef("price_to_fcf", MetricCategory.VALUATION, "Price / FCF", "x"),
    "dividend_yield": MetricDef("dividend_yield", MetricCategory.VALUATION, "Dividend Yield", "%"),
    "payout_ratio": MetricDef("payout_ratio", MetricCategory.VALUATION, "Payout Ratio", "%"),
    # Academic composites -- published, externally defined formulas
    # (CLAUDE.md Rule 8), never IndiScreener's own opinion. Display
    # convention per BUILD_PLAN_V2: "Piotroski F-Score: 7/9" with a
    # component breakdown and citation, never a bare quality label --
    # the breakdown itself is a Prompt 18 (stock page depth) display
    # concern, not a screener-filterable metric, so only the numeric
    # score is registered here.
    "piotroski_f_score": MetricDef(
        "piotroski_f_score", MetricCategory.COMPOSITE, "Piotroski F-Score", "/9"
    ),
    "altman_z_score": MetricDef("altman_z_score", MetricCategory.COMPOSITE, "Altman Z-Score", ""),
    "graham_number": MetricDef("graham_number", MetricCategory.COMPOSITE, "Graham Number", "₹"),
    # Analyst consensus & forecast metrics
    "target_price_mean": MetricDef(
        "target_price_mean", MetricCategory.ANALYST, "Target Price (Mean)", "₹"
    ),
    "target_upside_pct": MetricDef(
        "target_upside_pct", MetricCategory.ANALYST, "Target Price Upside", "%"
    ),
    "analyst_count": MetricDef(
        "analyst_count", MetricCategory.ANALYST, "Analyst Coverage Count", ""
    ),
    "analyst_buy_pct": MetricDef("analyst_buy_pct", MetricCategory.ANALYST, "Analyst Buy %", "%"),
    "mean_rating": MetricDef(
        "mean_rating", MetricCategory.ANALYST, "Analyst Rating Score (1=Buy, 5=Sell)", ""
    ),
    "risk_volatility_std_dev": MetricDef(
        "risk_volatility_std_dev", MetricCategory.ANALYST, "Return Volatility (Std Dev)", "%"
    ),
}
