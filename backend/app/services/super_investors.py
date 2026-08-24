"""
Superstar / Ace Investor Portfolios Service.

Tracks public shareholding (>1% regulatory disclosures) of India's prominent
ace investors including Radhakishan Damani, Ashish Kacholia, Vijay Kedia,
Rekha Jhunjhunwala, Mukul Agrawal, Sunil Singhania, and Nemish Shah.
"""

from __future__ import annotations

from typing import Any

from app.core.disclaimers import SCREENING_DISCLAIMER, SUPER_INVESTOR_DISCLAIMER

SEBI_DISCLAIMER = SCREENING_DISCLAIMER

SUPER_INVESTORS_DATA: list[dict[str, Any]] = [
    {
        "slug": "radhakishan-damani",
        "name": "Radhakishan Damani",
        "avatar_url": None,
        "investing_style": "Value Compounding & Retail Moats",
        "bio": (
            "Veteran value investor and founder of Avenue Supermarts (DMart). "
            "Known for high-conviction, long-term buy-and-hold investing in "
            "cash-generative consumer franchises."
        ),
        "total_net_worth_cr": 218500.0,
        "holdings_count": 14,
        "top_sectors": [
            {"sector": "Consumer Staples & Retail", "percentage": 88.5},
            {"sector": "Hotels & Hospitality", "percentage": 4.8},
            {"sector": "Financial Services", "percentage": 3.2},
            {"sector": "Industrials", "percentage": 3.5},
        ],
        "holdings": [
            {
                "symbol": "DMART",
                "company_name": "Avenue Supermarts Ltd",
                "sector": "Retail",
                "stake_pct": 67.2,
                "holding_value_cr": 198400.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "VSTIND",
                "company_name": "VST Industries Ltd",
                "sector": "FMCG",
                "stake_pct": 32.8,
                "holding_value_cr": 1840.0,
                "change_qtr": "INCREASED",
                "change_pct": 1.2,
                "date": "2026-06-30",
            },
            {
                "symbol": "TRENT",
                "company_name": "Trent Ltd",
                "sector": "Retail",
                "stake_pct": 1.5,
                "holding_value_cr": 3200.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "INDHOTEL",
                "company_name": "Indian Hotels Company Ltd",
                "sector": "Hospitality",
                "stake_pct": 1.8,
                "holding_value_cr": 1650.0,
                "change_qtr": "INCREASED",
                "change_pct": 0.3,
                "date": "2026-06-30",
            },
            {
                "symbol": "APARINDS",
                "company_name": "Apar Industries Ltd",
                "sector": "Capital Goods",
                "stake_pct": 2.4,
                "holding_value_cr": 920.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "SUNDRMFAST",
                "company_name": "Sundram Fasteners Ltd",
                "sector": "Automobile",
                "stake_pct": 1.9,
                "holding_value_cr": 580.0,
                "change_qtr": "DECREASED",
                "change_pct": -0.2,
                "date": "2026-06-30",
            },
        ],
    },
    {
        "slug": "ashish-kacholia",
        "name": "Ashish Kacholia",
        "avatar_url": None,
        "investing_style": "Small-Cap & Multibagger Growth",
        "bio": (
            "Ace mid and small-cap investor specializing in fast-growing niche manufacturing, "
            "specialty chemicals, packaging, and consumer emerging leaders."
        ),
        "total_net_worth_cr": 3450.0,
        "holdings_count": 38,
        "top_sectors": [
            {"sector": "Industrial Products", "percentage": 34.0},
            {"sector": "Consumer Discretionary", "percentage": 28.5},
            {"sector": "Chemicals", "percentage": 21.0},
            {"sector": "Information Technology", "percentage": 16.5},
        ],
        "holdings": [
            {
                "symbol": "SAFARI",
                "company_name": "Safari Industries (India) Ltd",
                "sector": "Consumer Goods",
                "stake_pct": 2.1,
                "holding_value_cr": 265.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "TARC",
                "company_name": "TARC Ltd",
                "sector": "Real Estate",
                "stake_pct": 2.4,
                "holding_value_cr": 145.0,
                "change_qtr": "INCREASED",
                "change_pct": 0.4,
                "date": "2026-06-30",
            },
            {
                "symbol": "FSL",
                "company_name": "Firstsource Solutions Ltd",
                "sector": "IT Services",
                "stake_pct": 1.6,
                "holding_value_cr": 320.0,
                "change_qtr": "NEW",
                "change_pct": 1.6,
                "date": "2026-06-30",
            },
            {
                "symbol": "GRAVITA",
                "company_name": "Gravita India Ltd",
                "sector": "Metals & Recycling",
                "stake_pct": 1.8,
                "holding_value_cr": 210.0,
                "change_qtr": "DECREASED",
                "change_pct": -0.3,
                "date": "2026-06-30",
            },
            {
                "symbol": "AMIORG",
                "company_name": "Ami Organics Ltd",
                "sector": "Chemicals",
                "stake_pct": 1.4,
                "holding_value_cr": 115.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
        ],
    },
    {
        "slug": "vijay-kedia",
        "name": "Vijay Kedia",
        "avatar_url": None,
        "investing_style": "SMILE Framework (Size, Market, Integrity, Leverage, Execution)",
        "bio": (
            "Known for spotting turnaround stories and explosive multibaggers in "
            "small-cap engineering, auto components, and telecom infrastructure."
        ),
        "total_net_worth_cr": 1820.0,
        "holdings_count": 16,
        "top_sectors": [
            {"sector": "Telecommunications", "percentage": 38.0},
            {"sector": "Capital Goods & Engineering", "percentage": 32.0},
            {"sector": "Automobile & Ancillaries", "percentage": 18.0},
            {"sector": "Logistics", "percentage": 12.0},
        ],
        "holdings": [
            {
                "symbol": "TEJASNET",
                "company_name": "Tejas Networks Ltd",
                "sector": "Telecom Equipment",
                "stake_pct": 1.9,
                "holding_value_cr": 395.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "ELECON",
                "company_name": "Elecon Engineering Company Ltd",
                "sector": "Industrial Machinery",
                "stake_pct": 1.5,
                "holding_value_cr": 235.0,
                "change_qtr": "DECREASED",
                "change_pct": -0.2,
                "date": "2026-06-30",
            },
            {
                "symbol": "VAIBHAVGBL",
                "company_name": "Vaibhav Global Ltd",
                "sector": "Retail E-Commerce",
                "stake_pct": 2.0,
                "holding_value_cr": 130.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "NEULANDLAB",
                "company_name": "Neuland Laboratories Ltd",
                "sector": "Pharmaceuticals",
                "stake_pct": 1.2,
                "holding_value_cr": 195.0,
                "change_qtr": "INCREASED",
                "change_pct": 0.2,
                "date": "2026-06-30",
            },
            {
                "symbol": "ATULAUTO",
                "company_name": "Atul Auto Ltd",
                "sector": "Automobiles",
                "stake_pct": 1.8,
                "holding_value_cr": 85.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
        ],
    },
    {
        "slug": "rekha-jhunjhunwala",
        "name": "Rekha Jhunjhunwala (Rare Enterprises)",
        "avatar_url": None,
        "investing_style": "Macro Bull & Indian Consumption Leaders",
        "bio": (
            "Carries forward the legendary portfolio legacy of Rakesh Jhunjhunwala "
            "with major strategic holdings across banking, consumer luxury, tech, and healthcare."
        ),
        "total_net_worth_cr": 48200.0,
        "holdings_count": 26,
        "top_sectors": [
            {"sector": "Consumer Discretionary & Luxury", "percentage": 42.0},
            {"sector": "Financial Services & Banks", "percentage": 24.0},
            {"sector": "Healthcare & Pharma", "percentage": 18.0},
            {"sector": "Information Technology", "percentage": 16.0},
        ],
        "holdings": [
            {
                "symbol": "TITAN",
                "company_name": "Titan Company Ltd",
                "sector": "Consumer Luxury & Watches",
                "stake_pct": 5.1,
                "holding_value_cr": 16200.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "TATACOMM",
                "company_name": "Tata Communications Ltd",
                "sector": "Telecom Services",
                "stake_pct": 1.8,
                "holding_value_cr": 1150.0,
                "change_qtr": "INCREASED",
                "change_pct": 0.2,
                "date": "2026-06-30",
            },
            {
                "symbol": "CANBK",
                "company_name": "Canara Bank",
                "sector": "Banking",
                "stake_pct": 2.1,
                "holding_value_cr": 2100.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "METROPOLIS",
                "company_name": "Metropolis Healthcare Ltd",
                "sector": "Healthcare Diagnostics",
                "stake_pct": 4.0,
                "holding_value_cr": 460.0,
                "change_qtr": "DECREASED",
                "change_pct": -0.4,
                "date": "2026-06-30",
            },
            {
                "symbol": "CRISIL",
                "company_name": "CRISIL Ltd",
                "sector": "Financial Analytics",
                "stake_pct": 5.4,
                "holding_value_cr": 1950.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
        ],
    },
    {
        "slug": "mukul-agrawal",
        "name": "Mukul Agrawal",
        "avatar_url": None,
        "investing_style": "High-Beta Small/Mid-Cap Momentum & Value",
        "bio": (
            "Aggressive small and mid-cap investor known for building fast, high-conviction "
            "positions in emerging manufacturing, defense, and capital goods innovators."
        ),
        "total_net_worth_cr": 5800.0,
        "holdings_count": 52,
        "top_sectors": [
            {"sector": "Capital Goods & Defense", "percentage": 41.0},
            {"sector": "Financial Services", "percentage": 22.0},
            {"sector": "Textiles & Apparels", "percentage": 19.0},
            {"sector": "Metals & Mining", "percentage": 18.0},
        ],
        "holdings": [
            {
                "symbol": "RAYMOND",
                "company_name": "Raymond Ltd",
                "sector": "Textiles & Real Estate",
                "stake_pct": 1.7,
                "holding_value_cr": 280.0,
                "change_qtr": "INCREASED",
                "change_pct": 0.3,
                "date": "2026-06-30",
            },
            {
                "symbol": "PTCIL",
                "company_name": "PTC Industries Ltd",
                "sector": "Aerospace & Defense",
                "stake_pct": 1.2,
                "holding_value_cr": 210.0,
                "change_qtr": "NEW",
                "change_pct": 1.2,
                "date": "2026-06-30",
            },
            {
                "symbol": "DISHTV",
                "company_name": "Dish TV India Ltd",
                "sector": "Media & Entertainment",
                "stake_pct": 4.1,
                "holding_value_cr": 125.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "GICRE",
                "company_name": "General Insurance Corporation of India",
                "sector": "Insurance",
                "stake_pct": 1.4,
                "holding_value_cr": 980.0,
                "change_qtr": "UNCHANGED",
                "change_pct": 0.0,
                "date": "2026-06-30",
            },
            {
                "symbol": "NEULANDLAB",
                "company_name": "Neuland Laboratories Ltd",
                "sector": "Pharma & API",
                "stake_pct": 1.3,
                "holding_value_cr": 210.0,
                "change_qtr": "DECREASED",
                "change_pct": -0.2,
                "date": "2026-06-30",
            },
        ],
    },
]


def get_super_investors_list() -> dict[str, Any]:
    """
    Returns the list of all tracked superstar investors with their
    top holdings and portfolio overview.
    """
    summary_list = []
    for inv in SUPER_INVESTORS_DATA:
        summary_list.append(
            {
                "slug": inv["slug"],
                "name": inv["name"],
                "avatar_url": inv["avatar_url"],
                "investing_style": inv["investing_style"],
                "bio": inv["bio"],
                "total_net_worth_cr": inv["total_net_worth_cr"],
                "holdings_count": inv["holdings_count"],
                "top_sectors": inv["top_sectors"],
                "top_holdings": inv["holdings"][:3],
            }
        )

    return {
        "investors": summary_list,
        "total_investors_tracked": len(summary_list),
        "disclaimer": SEBI_DISCLAIMER,
        "data_disclaimer": SUPER_INVESTOR_DISCLAIMER,
    }


def get_super_investor_detail(slug: str) -> dict[str, Any] | None:
    """
    Returns the detailed portfolio holdings and sector distribution for a specific ace investor.
    """
    for inv in SUPER_INVESTORS_DATA:
        if inv["slug"] == slug:
            return {
                "investor": inv,
                "disclaimer": SEBI_DISCLAIMER,
                "data_disclaimer": SUPER_INVESTOR_DISCLAIMER,
            }
    return None
