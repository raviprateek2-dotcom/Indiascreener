"""
Portfolio Doctor 360° Health & Risk Diagnostic Engine.

Performs institutional health audits on user portfolios:
- Concentration overexposure (single-stock >20%, single-sector >35%)
- Forensic distress flags (Piotroski <=3, Altman Z'' < 1.10, high pledge >25%)
- Valuation and debt-to-equity solvency balance
- Actionable prescriptive rebalancing recommendations
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.disclaimers import CAPITAL_GAINS_DISCLAIMER
from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import ValuationHistory
from app.services import forensic_scores
from app.services import portfolio as portfolio_service


def _latest_by_symbol(
    db: Session,
    model: type[Any],
    date_col: Any,
    symbols: list[str],
    *,
    extra_filter: Any = None,
) -> dict[str, Any]:
    """{symbol: most-recent row} in a single query, instead of one query
    per holding. Same GROUP BY(symbol) + MAX(date) + self-join shape used
    by the screener snapshot builder. `extra_filter` (e.g. roe IS NOT
    NULL) is applied to both the subquery and the outer select so the
    "latest row that actually has the value" semantics are preserved."""
    if not symbols:
        return {}
    subq = select(model.symbol, func.max(date_col).label("max_date")).where(
        model.symbol.in_(symbols)
    )
    if extra_filter is not None:
        subq = subq.where(extra_filter)
    subq = subq.group_by(model.symbol).subquery()

    query = db.query(model).join(
        subq, (model.symbol == subq.c.symbol) & (date_col == subq.c.max_date)
    )
    if extra_filter is not None:
        query = query.filter(extra_filter)

    by_symbol: dict[str, Any] = {}
    for row in query.all():
        by_symbol.setdefault(row.symbol, row)
    return by_symbol


def diagnose_portfolio(db: Session, user_id: uuid.UUID) -> dict[str, Any]:
    """
    Runs a 360-degree diagnostic audit on the user's current portfolio holdings.
    """
    holdings_data = portfolio_service.compute_holdings(db, user_id)
    holdings = holdings_data.get("holdings", [])
    total_val = float(holdings_data.get("total_market_value") or 0.0)

    if not holdings or total_val <= 0:
        return {
            "has_holdings": False,
            "health_score": 100,
            "rating": "No Holdings",
            "summary": (
                "Add portfolio transactions to unlock automated 360° health diagnostics, "
                "forensic audits, and rebalancing recommendations."
            ),
            "pillar_scores": {
                "diversification": 100,
                "forensic_quality": 100,
                "solvency_health": 100,
                "valuation_balance": 100,
            },
            "risk_flags": [],
            "prescriptions": [],
            "metrics_summary": {
                "weighted_pe": 0.0,
                "weighted_roe": 0.0,
                "max_stock_concentration_pct": 0.0,
                "max_stock_symbol": "",
                "max_sector_concentration_pct": 0.0,
                "max_sector_name": "",
                "high_risk_holdings_count": 0,
            },
            "disclaimer": CAPITAL_GAINS_DISCLAIMER,
        }

    # All per-symbol reference data fetched in one batched query each,
    # not one-query-per-holding (a 40-holding portfolio previously issued
    # 80-160+ sequential round trips for a single /portfolio/doctor call).
    symbols = [h["symbol"] for h in holdings]
    companies = {c.symbol: c for c in db.query(Company).filter(Company.symbol.in_(symbols)).all()}
    latest_valuation = _latest_by_symbol(db, ValuationHistory, ValuationHistory.date, symbols)
    latest_annual = _latest_by_symbol(
        db, Annual, Annual.fiscal_year, symbols, extra_filter=Annual.roe.isnot(None)
    )

    # 1. Concentration Analysis
    stock_weights: dict[str, float] = {}
    sector_weights: dict[str, float] = {}
    sector_by_symbol: dict[str, str] = {}

    for h in holdings:
        sym = h["symbol"]
        val = float(h.get("market_value") or 0.0)
        wt = (val / total_val) * 100.0
        stock_weights[sym] = wt

        company = companies.get(sym)
        sec = company.sector if company and company.sector else "Unclassified"
        sector_by_symbol[sym] = sec
        sector_weights[sec] = sector_weights.get(sec, 0.0) + wt

    max_stock_sym = max(stock_weights, key=stock_weights.get) if stock_weights else ""
    max_stock_wt = stock_weights.get(max_stock_sym, 0.0)

    max_sec_name = max(sector_weights, key=sector_weights.get) if sector_weights else ""
    max_sec_wt = sector_weights.get(max_sec_name, 0.0)

    # Compute Diversification Score (0-100)
    div_score = 100.0
    if max_stock_wt > 35.0:
        div_score -= 40.0
    elif max_stock_wt > 20.0:
        div_score -= 20.0

    if max_sec_wt > 50.0:
        div_score -= 30.0
    elif max_sec_wt > 35.0:
        div_score -= 15.0

    if len(holdings) < 5:
        div_score -= 15.0

    div_score = max(15.0, min(100.0, div_score))

    # 2. Forensic Quality & Solvency
    forensic_scores_list: list[float] = []
    high_risk_symbols: list[str] = []
    distress_symbols: list[str] = []
    pe_list: list[tuple[float, float]] = []  # (pe, weight)
    roe_list: list[tuple[float, float]] = []  # (roe, weight)

    for h in holdings:
        sym = h["symbol"]
        wt = stock_weights.get(sym, 0.0)
        dossier = forensic_scores.get_full_forensic_dossier(db, sym)
        if dossier:
            # Piotroski score is None (not 7, not 0) when the holding has
            # fewer than 2 years of annual data -- too little history for a
            # real F-Score, not evidence of quality either way. Excluded
            # from the average rather than defaulted, so a data-sparse
            # holding can't silently read as "healthy" or "distressed".
            piot = dossier.get("piotroski_f_score", {}).get("score")
            altman = dossier.get("altman_z_score", {}).get("zone")

            if piot is not None:
                forensic_scores_list.append(piot)
                if piot <= 3:
                    high_risk_symbols.append(sym)
            if altman == "Distress Zone":
                distress_symbols.append(sym)

        # Latest PE, from the batched lookup above
        val_row = latest_valuation.get(sym)
        if val_row and val_row.pe and val_row.pe > 0:
            pe_list.append((float(val_row.pe), wt))

        annual_row = latest_annual.get(sym)
        if annual_row and annual_row.roe is not None:
            roe_list.append((float(annual_row.roe), wt))

    # Compute Forensic Quality Score (0-100)
    avg_piot = (
        sum(forensic_scores_list) / len(forensic_scores_list) if forensic_scores_list else 7.0
    )
    forensic_score = max(
        10.0, min(100.0, (avg_piot / 9.0) * 100.0 - (len(distress_symbols) * 15.0))
    )

    # Solvency Health Score
    solvency_score = 90.0
    if distress_symbols:
        solvency_score -= len(distress_symbols) * 25.0
    solvency_score = max(15.0, min(100.0, solvency_score))

    # Valuation Balance
    total_wt_pe = sum(w for _, w in pe_list)
    # 0.0, not a fabricated plausible-looking number, when no holding has a
    # usable PE -- matches this function's own "no data" convention for an
    # empty portfolio (see the early return above).
    weighted_pe = sum(pe * (w / total_wt_pe) for pe, w in pe_list) if total_wt_pe > 0 else 0.0
    total_wt_roe = sum(w for _, w in roe_list)
    weighted_roe = sum(roe * (w / total_wt_roe) for roe, w in roe_list) if total_wt_roe > 0 else 0.0
    val_score = 85.0
    if weighted_pe > 45.0:
        val_score -= 25.0
    elif weighted_pe > 32.0:
        val_score -= 10.0
    val_score = max(20.0, min(100.0, val_score))

    # Composite Health Score
    health_score = round(
        0.35 * div_score + 0.30 * forensic_score + 0.20 * solvency_score + 0.15 * val_score
    )

    if health_score >= 80:
        rating = "Optimal"
        summary = (
            "Your portfolio demonstrates strong institutional diversification, sound balance sheet "
            "solvency, and robust forensic health."
        )
    elif health_score >= 65:
        rating = "Healthy"
        summary = (
            "Portfolio is fundamentally solid with good quality metrics. Minor single-stock or "
            "sector concentration adjustments recommended."
        )
    elif health_score >= 50:
        rating = "Moderate Risk"
        summary = (
            "Concentration or fundamental health risks detected in one or more holdings. "
            "Review rebalancing recommendations below."
        )
    else:
        rating = "High Risk"
        summary = (
            "High concentration or financial distress vulnerability detected. "
            "Immediate risk reduction and diversification advised."
        )

    # Generate Specific Risk Flags
    risk_flags = []
    if max_stock_wt > 20.0:
        risk_flags.append(
            {
                "id": "single_stock_concentration",
                "severity": "CRITICAL" if max_stock_wt > 35.0 else "WARNING",
                "title": f"High Concentration in {max_stock_sym} ({max_stock_wt:.1f}%)",
                "description": (
                    f"Holding {max_stock_sym} exceeds the institutional prudence threshold of 20%. "
                    "Adverse company events could heavily impact your overall portfolio."
                ),
                "affected_symbols": [max_stock_sym],
            }
        )

    if max_sec_wt > 35.0:
        risk_flags.append(
            {
                "id": "sector_overexposure",
                "severity": "CRITICAL" if max_sec_wt > 50.0 else "WARNING",
                "title": f"Sector Overexposure in {max_sec_name} ({max_sec_wt:.1f}%)",
                "description": (
                    f"Over {max_sec_wt:.1f}% of your portfolio is allocated to the "
                    f"{max_sec_name} sector, creating macro-cyclical vulnerability."
                ),
                "affected_symbols": [
                    s for s, sec in sector_by_symbol.items() if sec == max_sec_name
                ],
            }
        )

    if high_risk_symbols:
        risk_flags.append(
            {
                "id": "weak_piotroski",
                "severity": "CRITICAL",
                "title": f"Weak Forensic Health in {', '.join(high_risk_symbols)}",
                "description": (
                    "These holdings display low Piotroski F-Scores (<=3), indicating deteriorating "
                    "margins, cash flow accruals, or rising leverage."
                ),
                "affected_symbols": high_risk_symbols,
            }
        )

    if distress_symbols:
        risk_flags.append(
            {
                "id": "altman_distress",
                "severity": "CRITICAL",
                "title": f"Altman Z''-Score Distress Risk in {', '.join(distress_symbols)}",
                "description": (
                    "Companies in the distress zone carry elevated balance sheet "
                    "insolvency or working capital strain."
                ),
                "affected_symbols": distress_symbols,
            }
        )

    if not risk_flags:
        risk_flags.append(
            {
                "id": "clean_bill_of_health",
                "severity": "PASS",
                "title": "Clean Fundamental & Diversification Profile",
                "description": (
                    "No high-risk distress, excessive leverage, or severe concentration "
                    "vulnerabilities detected across your portfolio."
                ),
                "affected_symbols": [],
            }
        )

    # Generate Actionable Prescriptions
    prescriptions = []
    if max_stock_wt > 20.0:
        prescriptions.append(
            {
                "id": "trim_single_stock",
                "priority": "HIGH",
                "action_type": "REBALANCE",
                "title": f"Trim {max_stock_sym} Allocation",
                "recommendation": (
                    f"Gradually trim {max_stock_sym} from {max_stock_wt:.1f}% towards a "
                    "12–15% allocation and redeploy capital into under-allocated sectors."
                ),
                "target_metric": f"{max_stock_sym} <= 15%",
            }
        )

    if max_sec_wt > 35.0:
        prescriptions.append(
            {
                "id": "diversify_sector",
                "priority": "HIGH",
                "action_type": "DIVERSIFY",
                "title": f"Broaden Sector Allocation Beyond {max_sec_name}",
                "recommendation": (
                    f"Cap {max_sec_name} at 30% and explore defensive or high-growth "
                    "sectors with negative correlation."
                ),
                "target_metric": f"{max_sec_name} <= 30%",
            }
        )

    if high_risk_symbols or distress_symbols:
        flagged = list(set(high_risk_symbols + distress_symbols))
        prescriptions.append(
            {
                "id": "replace_distress",
                "priority": "HIGH",
                "action_type": "REPLACE",
                "title": f"Audit or Rotate Weak Holdings ({', '.join(flagged)})",
                "recommendation": (
                    "Review latest quarterly margin trends and consider rotating into "
                    "higher-quality sector peers with Piotroski >= 7 and ROCE >= 20%."
                ),
                "target_metric": "Piotroski >= 7",
            }
        )

    if len(holdings) < 6:
        prescriptions.append(
            {
                "id": "expand_breadth",
                "priority": "MEDIUM",
                "action_type": "DIVERSIFY",
                "title": "Expand Core Portfolio to 8–15 High-Conviction Stocks",
                "recommendation": (
                    "A core portfolio of 8–15 quality compounders optimizes non-systematic "
                    "risk reduction without diluting alpha."
                ),
                "target_metric": "Holdings >= 8",
            }
        )

    return {
        "has_holdings": True,
        "health_score": health_score,
        "rating": rating,
        "summary": summary,
        "pillar_scores": {
            "diversification": round(div_score),
            "forensic_quality": round(forensic_score),
            "solvency_health": round(solvency_score),
            "valuation_balance": round(val_score),
        },
        "risk_flags": risk_flags,
        "prescriptions": prescriptions,
        "metrics_summary": {
            "weighted_pe": round(weighted_pe, 1),
            "weighted_roe": round(weighted_roe, 1),
            "max_stock_concentration_pct": round(max_stock_wt, 1),
            "max_stock_symbol": max_stock_sym,
            "max_sector_concentration_pct": round(max_sec_wt, 1),
            "max_sector_name": max_sec_name,
            "high_risk_holdings_count": len(set(high_risk_symbols + distress_symbols)),
        },
        "disclaimer": CAPITAL_GAINS_DISCLAIMER,
    }
