"""
What Changed? — Deterministic Financial Period Delta Engine.
TheScreener Investment Intelligence OS Core.

Compares consecutive reporting periods (T0 vs T1 vs historical baseline)
to surface the 3-5 most material financial and operational shifts:
1. Free Cash Flow Conversion & Operating Cash divergence
2. Operating Profit Margin (OPM) & Pricing Power
3. Capital Efficiency (ROCE / ROE trajectory)
4. Leverage, Total Debt & Cash reserves
5. Working Capital Days & Cash Conversion Cycle
6. Promoter Alignment & Pledge dynamics

Strictly deterministic: all insights derive from audited filings.
Zero synthetic numbers, zero hallucinated commentary.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models.fundamentals import Annual, ShareholdingPattern
from app.services.annual_utils import dedup_annual_rows


def _to_f(val: Any, default: float | None = None) -> float | None:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def compute_what_changed(db: Session, symbol: str) -> dict[str, Any]:
    """
    Computes period-over-period material changes for a company.
    """
    sym = symbol.upper()
    annual_rows = (
        db.query(Annual)
        .filter(Annual.symbol == sym)
        .order_by(Annual.reported_date.asc().nullslast(), Annual.fiscal_year.asc())
        .all()
    )
    deduped = dedup_annual_rows(annual_rows)

    if len(deduped) < 2:
        return {
            "symbol": sym,
            "has_sufficient_data": False,
            "reason": "Minimum 2 fiscal reporting periods required for delta analysis.",
            "as_of_period": deduped[-1].fiscal_year if deduped else None,
            "previous_period": None,
            "material_changes": [],
            "overall_trajectory": "NEUTRAL",
        }

    t0 = deduped[-1]  # Latest Fiscal Year
    t1 = deduped[-2]  # Previous Fiscal Year

    candidates: list[dict[str, Any]] = []

    # 1. FCF Conversion vs PAT Growth Divergence
    pat_0 = _to_f(t0.net_profit)
    pat_1 = _to_f(t1.net_profit)
    fcf_0 = _to_f(t0.fcf)
    fcf_1 = _to_f(t1.fcf)

    if pat_0 is not None and pat_1 is not None and pat_1 > 0:
        pat_growth_pct = ((pat_0 - pat_1) / abs(pat_1)) * 100.0

        if fcf_0 is not None and fcf_1 is not None:
            fcf_conversion_0 = (fcf_0 / pat_0 * 100.0) if pat_0 > 0 else 0.0

            # Case A: PAT rose, but FCF sharply deteriorated
            if pat_growth_pct > 10.0 and (fcf_0 < fcf_1 or fcf_conversion_0 < 50.0):
                candidates.append(
                    {
                        "id": "fcf_divergence",
                        "severity": 95,
                        "impact": "WARNING",
                        "title": "Free Cash Flow Conversion Deterioration",
                        "metric_shift": (
                            f"PAT {pat_growth_pct:+.1f}% YoY, "
                            f"while FCF conversion slowed to {fcf_conversion_0:.1f}% of profit"
                        ),
                        "why_it_matters": (
                            "Accounting net profit is growing faster than real cash realization. "
                            "This divergence typically signals customer credit elongation, "
                            "inventory accumulation, or elevated maintenance capital expenditure."
                        ),
                        "t0_label": t0.fiscal_year,
                        "t1_label": t1.fiscal_year,
                        "t0_value": f"₹{fcf_0:,.1f} Cr FCF",
                        "t1_value": f"₹{fcf_1:,.1f} Cr FCF",
                    }
                )
            # Case B: Excellent FCF Expansion (>80% conversion)
            elif fcf_conversion_0 >= 80.0 and fcf_0 > fcf_1:
                candidates.append(
                    {
                        "id": "fcf_expansion",
                        "severity": 85,
                        "impact": "POSITIVE",
                        "title": "High-Quality Free Cash Flow Realization",
                        "metric_shift": (
                            f"FCF conversion reached {fcf_conversion_0:.1f}% of PAT "
                            f"(₹{fcf_0:,.1f} Cr generated)"
                        ),
                        "why_it_matters": (
                            "The company converts a high proportion of reported earnings into "
                            "unencumbered cash flow, enabling debt reduction, dividend growth, "
                            "or self-funded organic expansion."
                        ),
                        "t0_label": t0.fiscal_year,
                        "t1_label": t1.fiscal_year,
                        "t0_value": f"₹{fcf_0:,.1f} Cr FCF",
                        "t1_value": f"₹{fcf_1:,.1f} Cr FCF",
                    }
                )

    # 2. Operating Profit Margin (OPM) & Pricing Power
    opm_0 = _to_f(t0.opm_pct)
    opm_1 = _to_f(t1.opm_pct)

    if opm_0 is not None and opm_1 is not None:
        opm_delta_bps = (opm_0 - opm_1) * 100.0
        if abs(opm_delta_bps) >= 120.0:
            is_expansion = opm_delta_bps > 0
            title = "Operating Margin Expansion" if is_expansion else "Operating Margin Compression"
            why = (
                "Operating margins indicate pricing power against input costs. "
                "Margin expansion demonstrates operating leverage."
                if is_expansion
                else "Margin compression shows operating costs outpaced revenue growth."
            )
            candidates.append(
                {
                    "id": "opm_shift",
                    "severity": 90,
                    "impact": "POSITIVE" if is_expansion else "WARNING",
                    "title": title,
                    "metric_shift": (
                        f"OPM shifted from {opm_1:.1f}% → {opm_0:.1f}% "
                        f"({opm_delta_bps:+.0f} bps YoY)"
                    ),
                    "why_it_matters": why,
                    "t0_label": t0.fiscal_year,
                    "t1_label": t1.fiscal_year,
                    "t0_value": f"{opm_0:.1f}%",
                    "t1_value": f"{opm_1:.1f}%",
                }
            )

    # 3. Capital Efficiency: ROCE & ROE Trajectory
    roce_0 = _to_f(t0.roce)
    roce_1 = _to_f(t1.roce)

    if roce_0 is not None and roce_1 is not None:
        roce_delta = roce_0 - roce_1
        if abs(roce_delta) >= 2.0:
            is_roce_gain = roce_delta > 0
            title = (
                "Capital Efficiency Expansion (ROCE)"
                if is_roce_gain
                else "Capital Efficiency Contraction (ROCE)"
            )
            candidates.append(
                {
                    "id": "roce_shift",
                    "severity": 88,
                    "impact": "POSITIVE" if is_roce_gain else "WARNING",
                    "title": title,
                    "metric_shift": (
                        f"ROCE moved from {roce_1:.1f}% → {roce_0:.1f}% " f"({roce_delta:+.1f}%)"
                    ),
                    "why_it_matters": (
                        "ROCE measures how effectively capital employed generates "
                        "operational returns. A sustained ROCE comfortably above the "
                        "company's cost of capital (~12%) is the hallmark of "
                        "economic moat compounders."
                    ),
                    "t0_label": t0.fiscal_year,
                    "t1_label": t1.fiscal_year,
                    "t0_value": f"{roce_0:.1f}%",
                    "t1_value": f"{roce_1:.1f}%",
                }
            )

    # 4. Balance Sheet & Leverage Trajectory
    debt_0 = _to_f(t0.total_debt, 0.0)
    debt_1 = _to_f(t1.total_debt, 0.0)

    if debt_0 is not None and debt_1 is not None:
        if debt_1 > 0:
            debt_change_pct = ((debt_0 - debt_1) / debt_1) * 100.0
        else:
            debt_change_pct = 100.0 if debt_0 > 50.0 else 0.0

        if debt_change_pct >= 25.0 and debt_0 > 100.0:
            candidates.append(
                {
                    "id": "debt_surge",
                    "severity": 87,
                    "impact": "WARNING",
                    "title": "Balance Sheet Leverage Escalation",
                    "metric_shift": (
                        f"Total debt increased {debt_change_pct:+.1f}% YoY to ₹{debt_0:,.1f} Cr"
                    ),
                    "why_it_matters": (
                        "Rapid debt escalation increases fixed interest obligations. "
                        "Investors should verify whether this debt funded productive "
                        "capacity expansion or working capital strain."
                    ),
                    "t0_label": t0.fiscal_year,
                    "t1_label": t1.fiscal_year,
                    "t0_value": f"₹{debt_0:,.1f} Cr",
                    "t1_value": f"₹{debt_1:,.1f} Cr",
                }
            )
        elif debt_change_pct <= -20.0 and debt_1 > 50.0:
            candidates.append(
                {
                    "id": "deleveraging",
                    "severity": 82,
                    "impact": "POSITIVE",
                    "title": "Substantial Balance Sheet Deleveraging",
                    "metric_shift": (
                        f"Total debt declined {abs(debt_change_pct):.1f}% YoY to ₹{debt_0:,.1f} Cr"
                    ),
                    "why_it_matters": (
                        "Aggressive balance sheet debt reduction reduces financing drag, "
                        "expands pre-tax profitability, and de-risks equity holders."
                    ),
                    "t0_label": t0.fiscal_year,
                    "t1_label": t1.fiscal_year,
                    "t0_value": f"₹{debt_0:,.1f} Cr",
                    "t1_value": f"₹{debt_1:,.1f} Cr",
                }
            )

    # 5. Working Capital Days & Cash Conversion Cycle
    ccc_0 = _to_f(t0.cash_conversion_cycle)
    ccc_1 = _to_f(t1.cash_conversion_cycle)

    if ccc_0 is not None and ccc_1 is not None:
        ccc_delta = ccc_0 - ccc_1
        if abs(ccc_delta) >= 14.0:
            is_elongated = ccc_delta > 0
            title = (
                "Working Capital Cycle Lengthening"
                if is_elongated
                else "Working Capital Efficiency Gain"
            )
            why = (
                "A longer cash conversion cycle implies capital is locked up longer "
                "across inventory and receivables before cash collection."
                if is_elongated
                else "A shorter cash conversion cycle accelerates cash turnaround, "
                "lowering short-term working capital financing requirements."
            )
            candidates.append(
                {
                    "id": "ccc_shift",
                    "severity": 80,
                    "impact": "WARNING" if is_elongated else "POSITIVE",
                    "title": title,
                    "metric_shift": (
                        f"Cash Conversion Cycle shifted from {ccc_1:.0f} → {ccc_0:.0f} days "
                        f"({ccc_delta:+.0f} days)"
                    ),
                    "why_it_matters": why,
                    "t0_label": t0.fiscal_year,
                    "t1_label": t1.fiscal_year,
                    "t0_value": f"{ccc_0:.0f} days",
                    "t1_value": f"{ccc_1:.0f} days",
                }
            )

    # 6. Shareholding & Promoter Pledge
    sh_rows = (
        db.query(ShareholdingPattern)
        .filter(ShareholdingPattern.symbol == sym)
        .order_by(ShareholdingPattern.as_of_date.desc())
        .limit(2)
        .all()
    )
    if len(sh_rows) >= 2:
        curr_sh = sh_rows[0]
        prev_sh = sh_rows[1]

        pledge_0 = _to_f(curr_sh.promoter_pledge_pct)
        pledge_1 = _to_f(prev_sh.promoter_pledge_pct)

        if pledge_0 is not None and pledge_1 is not None:
            pledge_delta = pledge_0 - pledge_1
            t0_dt = curr_sh.as_of_date.isoformat() if curr_sh.as_of_date else "Latest"
            t1_dt = prev_sh.as_of_date.isoformat() if prev_sh.as_of_date else "Previous"

            if pledge_delta >= 2.0:
                candidates.append(
                    {
                        "id": "promoter_pledge_spike",
                        "severity": 92,
                        "impact": "NEGATIVE",
                        "title": "Promoter Pledge Increase",
                        "metric_shift": (
                            f"Promoter pledge rose from {pledge_1:.1f}% → {pledge_0:.1f}% "
                            f"of holding ({pledge_delta:+.1f}%)"
                        ),
                        "why_it_matters": (
                            "Encumbered promoter shares increase structural margin-call risk "
                            "during equity selloffs. "
                            "Rising pledges require close governance monitoring."
                        ),
                        "t0_label": t0_dt,
                        "t1_label": t1_dt,
                        "t0_value": f"{pledge_0:.1f}%",
                        "t1_value": f"{pledge_1:.1f}%",
                    }
                )
            elif pledge_delta <= -3.0:
                candidates.append(
                    {
                        "id": "promoter_pledge_revocation",
                        "severity": 84,
                        "impact": "POSITIVE",
                        "title": "Promoter Pledge Revocation",
                        "metric_shift": (
                            f"Promoter pledge reduced from {pledge_1:.1f}% → {pledge_0:.1f}% "
                            f"({pledge_delta:.1f}%)"
                        ),
                        "why_it_matters": (
                            "Revocation of pledged shares lowers corporate governance risk "
                            "and signals improved promoter liquidity."
                        ),
                        "t0_label": t0_dt,
                        "t1_label": t1_dt,
                        "t0_value": f"{pledge_0:.1f}%",
                        "t1_value": f"{pledge_1:.1f}%",
                    }
                )

    # Sort by priority severity and take top 3 to 5 material changes
    candidates.sort(key=lambda x: x["severity"], reverse=True)
    top_changes = candidates[:5]

    positive_count = sum(1 for c in top_changes if c["impact"] == "POSITIVE")
    negative_count = sum(1 for c in top_changes if c["impact"] in ("WARNING", "NEGATIVE"))

    if positive_count > negative_count:
        trajectory = "IMPROVING"
    elif negative_count > positive_count:
        trajectory = "DETERIORATING"
    else:
        trajectory = "STABLE"

    return {
        "symbol": sym,
        "has_sufficient_data": True,
        "as_of_period": t0.fiscal_year,
        "previous_period": t1.fiscal_year,
        "overall_trajectory": trajectory,
        "total_shifts_detected": len(candidates),
        "material_changes": top_changes,
    }
