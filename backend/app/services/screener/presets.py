"""
The 5-8 built-in fundamental screener presets BUILD_PLAN.md Prompt 4
calls for. Deliberately limited to metrics that are actually populated
in the snapshot (see snapshot.py) — no growth-rate presets, since
build_snapshot only carries each company's latest fiscal year, not a
prior year to diff against.

Each PRESET_QUERY here is plain dict JSON, run through the same
parse_query() every user-submitted query goes through (see
seed_presets.py and test_screener_presets.py) — presets get no special
trust or a different code path, just a fixed, reviewed query.

market_cap is in ₹ crore (see docs/PROMPT3_DATA_DICTIONARY.md — IndianAPI's
keyMetrics.priceandVolume.marketCap field, cross-checked against a real
large-cap figure), so "Large Cap Leaders" >= 100000 means >= ₹1,00,000 Cr.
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
        description="Promoters hold a majority stake with minimal pledging: Promoter holding >= 50%, pledge < 1%.",  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
        query={
            "type": "group",
            "logic": "AND",
            "conditions": [
                {"type": "condition", "metric": "promoter_pct", "operator": "gte", "value": 50},
                {
                    "type": "condition",
                    "metric": "promoter_pledge_pct",
                    "operator": "lt",
                    "value": 1,
                },  # noqa: E501 -- user-facing prose; wrapping fragments it for no reader benefit
            ],
        },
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
]

PRESETS_BY_SLUG: dict[str, PresetDef] = {p.slug: p for p in PRESETS}
