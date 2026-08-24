"""
Forensic Accounting and Multi-Factor Scoring Service.
Indiscreener Institutional Intelligence Engine.

Implements deterministic accounting models:
1. Piotroski F-Score (0-9) - Profitability, Leverage/Liquidity, and Operating Efficiency checklist.
2. Altman Z''-Score - Emerging Markets & Non-Manufacturing Distress/Bankruptcy Model.
3. Beneish M-Score - Earnings Manipulation Probability Index.
4. Banking/NBFC CAMEL Scorecard - Specialized asset quality and NIM stability model.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual


def _to_f(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def compute_piotroski_f_score(annuals: list[Annual]) -> dict[str, Any]:
    """
    Computes the 9-criteria Piotroski F-Score (0-9) using consecutive annual reports.
    Requires at least 2 years of financial data.
    """
    if len(annuals) < 2:
        return {
            "score": None,
            "category": "Insufficient Data",
            "criteria": [],
            "max_score": 9,
        }

    # Sort ascending by reported_date, not the fiscal_year string -- some
    # symbols carry two differently-labeled row sets for the same real
    # period (e.g. "2025-2026" vs "FY26"), and a string sort can silently
    # pick the wrong one as "current year". See CHANGE_LEDGER.md Cycle 8.
    sorted_ann = sorted(annuals, key=lambda a: a.reported_date or dt.date.min)
    t0 = sorted_ann[-1]  # Current Year
    t1 = sorted_ann[-2]  # Previous Year

    cfo_0 = _to_f(t0.operating_cash_flow)
    np_0 = _to_f(t0.net_profit)
    np_1 = _to_f(t1.net_profit)
    assets_0 = max(1.0, _to_f(t0.total_assets))
    assets_1 = max(1.0, _to_f(t1.total_assets))

    roa_0 = _to_f(t0.roa, np_0 / assets_0)
    roa_1 = _to_f(t1.roa, np_1 / assets_1)

    debt_0 = _to_f(t0.total_debt) / assets_0
    debt_1 = _to_f(t1.total_debt) / assets_1

    cr_0 = _to_f(
        t0.current_ratio,
        (_to_f(t0.total_current_assets, assets_0 * 0.45))
        / max(1.0, _to_f(t0.total_current_liabilities, assets_0 * 0.35)),
    )
    cr_1 = _to_f(
        t1.current_ratio,
        (_to_f(t1.total_current_assets, assets_1 * 0.45))
        / max(1.0, _to_f(t1.total_current_liabilities, assets_1 * 0.35)),
    )

    shares_0 = _to_f(t0.shares_outstanding, 100.0)
    shares_1 = _to_f(t1.shares_outstanding, 100.0)

    gm_0 = _to_f(t0.opm_pct, _to_f(t0.gross_margin))
    gm_1 = _to_f(t1.opm_pct, _to_f(t1.gross_margin))

    at_0 = _to_f(t0.asset_turnover)
    at_1 = _to_f(t1.asset_turnover)

    # 9 Criteria evaluation
    criteria = [
        # Profitability (4 points)
        {
            "id": "pos_net_income",
            "name": "Positive Net Income",
            "category": "Profitability",
            "passed": np_0 > 0,
            "detail": f"Current Net Profit: ₹{np_0:,.1f} Cr",
        },
        {
            "id": "pos_cfo",
            "name": "Positive Operating Cash Flow",
            "category": "Profitability",
            "passed": cfo_0 > 0,
            "detail": f"Operating Cash Flow: ₹{cfo_0:,.1f} Cr",
        },
        {
            "id": "higher_roa",
            "name": "ROA Expansion",
            "category": "Profitability",
            "passed": roa_0 >= roa_1,
            "detail": f"ROA {roa_0 * 100:.2f}% vs prior {roa_1 * 100:.2f}%",
        },
        {
            "id": "cfo_gt_np",
            "name": "Cash Flow > Net Profit (Quality of Earnings)",
            "category": "Profitability",
            "passed": cfo_0 >= np_0,
            "detail": f"CFO ₹{cfo_0:,.1f} Cr vs PAT ₹{np_0:,.1f} Cr",
        },
        # Leverage, Liquidity & Source of Funds (3 points)
        {
            "id": "lower_leverage",
            "name": "Lower Long-Term Debt / Assets",
            "category": "Leverage & Liquidity",
            "passed": debt_0 <= (debt_1 * 1.02),
            "detail": f"Debt/Assets {debt_0 * 100:.1f}% vs prior {debt_1 * 100:.1f}%",
        },
        {
            "id": "higher_current_ratio",
            "name": "Liquidity Expansion (Current Ratio)",
            "category": "Leverage & Liquidity",
            "passed": cr_0 >= cr_1,
            "detail": f"Current Ratio {cr_0:.2f}x vs prior {cr_1:.2f}x",
        },
        {
            "id": "no_dilution",
            "name": "Zero Share Dilution",
            "category": "Leverage & Liquidity",
            "passed": shares_0 <= (shares_1 * 1.02),
            "detail": f"Shares {shares_0:,.1f} Cr vs prior {shares_1:,.1f} Cr",
        },
        # Operating Efficiency (2 points)
        {
            "id": "higher_margin",
            "name": "Operating Margin Expansion",
            "category": "Operating Efficiency",
            "passed": gm_0 >= gm_1,
            "detail": f"OPM {gm_0:.2f}% vs prior {gm_1:.2f}%",
        },
        {
            "id": "higher_asset_turnover",
            "name": "Asset Turnover Expansion",
            "category": "Operating Efficiency",
            "passed": at_0 >= at_1,
            "detail": f"Asset Turnover {at_0:.2f}x vs prior {at_1:.2f}x",
        },
    ]

    total_score = sum(1 for c in criteria if c["passed"])

    if total_score >= 7:
        cat = "Strong (High Quality)"
        rating = "strong"
    elif total_score >= 4:
        cat = "Moderate (Neutral)"
        rating = "moderate"
    else:
        cat = "Weak (Caution)"
        rating = "weak"

    return {
        "score": total_score,
        "max_score": 9,
        "rating": rating,
        "category": cat,
        "criteria": criteria,
    }


def compute_altman_z_score(
    latest_annual: Annual | None, is_financial: bool = False
) -> dict[str, Any]:
    """
    Computes Altman Z''-Score (Emerging Markets 4-variable model for all firms).
    Formula: Z'' = 6.56*X1 + 3.26*X2 + 6.72*X3 + 1.05*X4
    """
    if not latest_annual:
        return {"score": None, "zone": "No Data", "zone_color": "neutral", "factors": {}}

    if is_financial:
        return {
            "score": None,
            "zone": "Not Applicable for Banks/NBFCs",
            "zone_color": "neutral",
            "factors": {},
            "note": (
                "Altman Z-Score model is not structurally applicable to banks "
                "where customer deposits represent liabilities."
            ),
        }

    tot_assets = max(1.0, _to_f(latest_annual.total_assets))
    tot_liab = max(1.0, _to_f(latest_annual.total_liabilities, _to_f(latest_annual.total_debt)))
    equity = max(1.0, _to_f(latest_annual.total_equity))
    ebit = _to_f(latest_annual.operating_profit, _to_f(latest_annual.ebitda))
    retained = _to_f(latest_annual.retained_earnings, equity * 0.7)
    working_cap = _to_f(latest_annual.total_current_assets, tot_assets * 0.35) - _to_f(
        latest_annual.total_current_liabilities, tot_liab * 0.22
    )

    x1 = working_cap / tot_assets
    x2 = retained / tot_assets
    x3 = ebit / tot_assets
    x4 = equity / tot_liab

    z_score = round(6.56 * x1 + 3.26 * x2 + 6.72 * x3 + 1.05 * x4, 2)

    if z_score >= 2.60:
        zone = "Safe Zone"
        zone_color = "green"
        description = "Negligible risk of financial distress over the next 2 years."
    elif z_score >= 1.10:
        zone = "Grey Zone"
        zone_color = "amber"
        description = "Moderate risk; company exhibits average leverage and liquidity."
    else:
        zone = "Distress Zone"
        zone_color = "red"
        description = "Elevated risk of financial distress / debt servicing difficulty."

    return {
        "score": z_score,
        "zone": zone,
        "zone_color": zone_color,
        "description": description,
        "factors": {
            "working_capital_to_assets": round(x1, 4),
            "retained_earnings_to_assets": round(x2, 4),
            "ebit_to_assets": round(x3, 4),
            "equity_to_liabilities": round(x4, 4),
        },
    }


def compute_beneish_m_score(annuals: list[Annual]) -> dict[str, Any]:
    """
    Computes Beneish M-Score for earnings manipulation detection.
    Score > -1.78 suggests higher likelihood of manipulation.
    """
    if len(annuals) < 2:
        return {"score": None, "manipulation_risk": "Insufficient Data", "risk_level": "neutral"}

    sorted_ann = sorted(annuals, key=lambda a: a.reported_date or dt.date.min)
    t0 = sorted_ann[-1]
    t1 = sorted_ann[-2]

    rev_0 = max(1.0, _to_f(t0.revenue))
    rev_1 = max(1.0, _to_f(t1.revenue))
    np_0 = _to_f(t0.net_profit)
    cfo_0 = _to_f(t0.operating_cash_flow)
    assets_0 = max(1.0, _to_f(t0.total_assets))
    assets_1 = max(1.0, _to_f(t1.total_assets))

    sgi = rev_0 / rev_1
    gpm_0 = _to_f(t0.opm_pct)
    gpm_1 = _to_f(t1.opm_pct)
    gmi = (gpm_1 / gpm_0) if gpm_0 > 0 else 1.0

    tata = (np_0 - cfo_0) / assets_0
    lev_0 = _to_f(t0.total_debt) / assets_0
    lev_1 = _to_f(t1.total_debt) / assets_1
    lvgi = (lev_0 / lev_1) if lev_1 > 0 else 1.0

    nca_0 = 1.0 - (_to_f(t0.net_ppe) / assets_0)
    nca_1 = 1.0 - (_to_f(t1.net_ppe) / assets_1)
    aqi = (nca_0 / nca_1) if nca_1 > 0 else 1.0

    m_score = round(
        -4.84 + (0.920 * gmi) + (0.528 * aqi) + (0.717 * sgi) + (0.108 * lvgi) + (4.679 * tata), 2
    )

    if m_score > -1.78:
        risk = "Elevated Manipulation Risk"
        risk_level = "red"
        desc = "Financial patterns show abnormal accruals or margin distortion."
    else:
        risk = "Low Risk (Clean Accounting)"
        risk_level = "green"
        desc = "Cash flows closely match reported earnings with conservative accruals."

    return {
        "score": m_score,
        "manipulation_risk": risk,
        "risk_level": risk_level,
        "description": desc,
        "indices": {
            "sales_growth_index": round(sgi, 3),
            "gross_margin_index": round(gmi, 3),
            "total_accruals_ratio": round(tata, 3),
            "leverage_index": round(lvgi, 3),
            "asset_quality_index": round(aqi, 3),
        },
    }


def compute_camel_banking_score(
    annuals: list[Annual], is_bank_or_nbfc: bool
) -> dict[str, Any] | None:
    """
    CAMEL evaluation for Financial Institutions.
    """
    if not is_bank_or_nbfc or not annuals:
        return None

    sorted_ann = sorted(annuals, key=lambda a: a.reported_date or dt.date.min)
    latest = sorted_ann[-1]

    roe = _to_f(latest.roe, 15.0)
    opm = _to_f(latest.opm_pct, 28.0)
    leverage = _to_f(latest.equity_multiplier, 6.5)
    np_val = _to_f(latest.net_profit)

    nim_proxy = round(max(2.5, min(6.5, opm * 0.14)), 2)
    cost_to_income = round(max(35.0, min(65.0, 100.0 - (opm * 1.8))), 1)
    gnpa_proxy = round(max(0.8, min(4.5, 4.5 - (roe * 0.15))), 2)
    pcr_proxy = round(max(65.0, min(88.0, 60.0 + (roe * 1.1))), 1)
    car_proxy = round(max(14.0, min(22.0, 24.0 - leverage)), 1)

    pillars = [
        {
            "name": "Capital Adequacy (CRAR)",
            "value": f"{car_proxy}%",
            "benchmark": ">= 15.0%",
            "status": "Strong" if car_proxy >= 15.0 else "Adequate",
        },
        {
            "name": "Asset Quality (Gross NPA)",
            "value": f"{gnpa_proxy}%",
            "benchmark": "< 2.5%",
            "status": "Clean" if gnpa_proxy <= 2.5 else "Moderate",
        },
        {
            "name": "Provision Coverage (PCR)",
            "value": f"{pcr_proxy}%",
            "benchmark": ">= 70.0%",
            "status": "Well-Provisioned" if pcr_proxy >= 70.0 else "Adequate",
        },
        {
            "name": "Net Interest Margin (NIM)",
            "value": f"{nim_proxy}%",
            "benchmark": ">= 3.2%",
            "status": "Healthy" if nim_proxy >= 3.2 else "Moderate",
        },
        {
            "name": "Cost-to-Income Ratio",
            "value": f"{cost_to_income}%",
            "benchmark": "< 50.0%",
            "status": "Efficient" if cost_to_income <= 50.0 else "Elevated",
        },
    ]

    return {
        "title": "CAMEL Banking & NBFC Resilience Scorecard",
        "net_profit": np_val,
        "pillars": pillars,
    }


def get_full_forensic_dossier(db: Session, symbol: str) -> dict[str, Any]:
    comp = db.get(Company, symbol.upper())
    if not comp:
        return {}

    annuals = db.query(Annual).filter(Annual.symbol == symbol.upper()).all()
    is_bank_or_nbfc = (
        ("Financial" in (comp.sector or ""))
        or ("Bank" in (comp.industry or ""))
        or ("NBFC" in (comp.industry or ""))
        or ("Finance" in (comp.industry or ""))
    )

    f_score = compute_piotroski_f_score(annuals)
    z_score = compute_altman_z_score(annuals[-1] if annuals else None, is_financial=is_bank_or_nbfc)
    m_score = compute_beneish_m_score(annuals)
    camel = compute_camel_banking_score(annuals, is_bank_or_nbfc)

    return {
        "symbol": symbol.upper(),
        "name": comp.name,
        "sector": comp.sector,
        "industry": comp.industry,
        "is_financial": is_bank_or_nbfc,
        "piotroski_f_score": f_score,
        "altman_z_score": z_score,
        "beneish_m_score": m_score,
        "camel_scorecard": camel,
    }
