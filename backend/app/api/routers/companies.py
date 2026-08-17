"""
Company detail page API -- BUILD_PLAN.md Prompt 5.

Public read, no login required, same posture as the screener routers:
nothing here mutates state or exposes per-user data, and rule 5
(IndianAPI only from background jobs) is satisfied by construction --
this module only ever reads already-ingested tables via
app/services/company_detail.py, never touches IndianApiClient.

No benchmark-overlay endpoint here, deliberately -- see
company_detail.py's module docstring and market_data.py's IndexHistory
docstring for why.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional, get_db
from app.core.disclaimers import SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import (
    company_detail,
    factor_rankings,
    financial_health,
    forensic_scores,
    price_series,
    valuation_models,
)

router = APIRouter(prefix="/companies", tags=["companies"])

MIN_COMPARE_SYMBOLS = 2
MAX_COMPARE_SYMBOLS = 4


@router.get("")
def list_companies(db: Session = Depends(get_db)) -> dict:
    """Prompt 19 -- the full Nifty 250 roster, for the command
    palette's stock search. No pagination: 250 rows is small enough to
    ship whole, and a client-side filter over the full list is simpler
    and faster than a debounced per-keystroke search endpoint for a
    universe this size."""
    return {"companies": company_detail.list_all_companies(db)}


@router.get("/compare/custom")
def get_custom_compare(
    symbols: str = Query(..., description="Comma-separated symbols, 2-4 companies"),
    db: Session = Depends(get_db),
) -> dict:
    parsed = [s.strip().upper() for s in symbols.split(",") if s.strip()]
    seen: set[str] = set()
    deduped = []
    for s in parsed:
        if s not in seen:
            seen.add(s)
            deduped.append(s)

    if not (MIN_COMPARE_SYMBOLS <= len(deduped) <= MAX_COMPARE_SYMBOLS):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Custom compare needs {MIN_COMPARE_SYMBOLS}-{MAX_COMPARE_SYMBOLS} distinct "
            f"symbols, got {len(deduped)}",
        )

    results = company_detail.build_custom_compare(db, deduped)
    return {
        "requested": deduped,
        "results": results,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/compare/rebased")
def get_rebased_compare(
    symbols: str = Query(..., description="Comma-separated symbols e.g. RELIANCE,TCS,INFY"),
    range: str = Query("1y", description="Time horizon e.g. 1m, 3m, 6m, 1y, 3y, 5y, max"),
    include_benchmark: bool = Query(True, description="Include Nifty 500 benchmark"),
    db: Session = Depends(get_db),
) -> dict:
    parsed = [s.strip().upper() for s in symbols.split(",") if s.strip()]
    if not (1 <= len(parsed) <= 6):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Rebased compare supports 1 to 6 symbols")

    data = price_series.build_rebased_compare_series(
        db, parsed, range_key=range, include_benchmark=include_benchmark
    )
    data["disclaimer"] = SCREENING_DISCLAIMER
    return data


@router.get("/{symbol}")
def get_company_detail(
    symbol: str,
    db: Session = Depends(get_db),
    user: Account | None = Depends(get_current_user_optional),
) -> dict:
    detail = company_detail.build_company_detail(db, symbol.upper(), user)
    if detail is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")
    detail["disclaimer"] = SCREENING_DISCLAIMER
    return detail


@router.get("/{symbol}/prices")
def get_company_prices(
    symbol: str,
    range: str = Query(
        price_series.DEFAULT_RANGE,
        description=f"One of {sorted(price_series.RANGE_DAYS)}",
    ),
    interval: str = Query(
        "1d",
        description=f"One of {sorted(price_series.VALID_INTERVALS)}",
    ),
    db: Session = Depends(get_db),
) -> dict:
    try:
        series = price_series.build_price_series(
            db, symbol.upper(), range_key=range, interval=interval
        )
    except (price_series.UnknownRangeError, price_series.UnknownIntervalError) as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    if series is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")

    series["disclaimer"] = SCREENING_DISCLAIMER
    return series


@router.get("/{symbol}/forensics")
def get_company_forensics(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Forensic Accounting & Multi-Factor Scoring:
    Piotroski F-Score (0-9), Altman Z''-Score, Beneish M-Score, CAMEL scorecard,
    QVGM Factor Percentiles, and Financial Health Pros/Cons.
    """
    dossier = forensic_scores.get_full_forensic_dossier(db, symbol.upper())
    if not dossier:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")

    qvgm = factor_rankings.compute_company_qvgm(db, symbol.upper())
    health = financial_health.generate_financial_health_summary(db, symbol.upper())

    return {
        **dossier,
        "qvgm_scores": qvgm,
        "financial_health": health,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/{symbol}/valuation-models")
def get_company_valuation_models(
    symbol: str,
    wacc: float = Query(0.115, ge=0.06, le=0.25, description="Cost of Capital / Discount Rate"),
    terminal_growth: float = Query(0.045, ge=0.01, le=0.08, description="Perpetual Growth Rate"),
    revenue_growth: float | None = Query(None, ge=-0.20, le=0.60, description="5Y Revenue CAGR"),
    db: Session = Depends(get_db),
) -> dict:
    """
    Interactive DCF Modeler, Reverse DCF Implied Growth, and Graham/Lynch Multiples.
    """
    dcf = valuation_models.compute_dcf_model(
        db,
        symbol.upper(),
        wacc=wacc,
        terminal_growth=terminal_growth,
        growth_rate_5y=revenue_growth,
    )
    if "error" in dcf:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")

    rev_dcf = valuation_models.compute_reverse_dcf(db, symbol.upper())
    graham = valuation_models.compute_graham_and_peter_lynch(db, symbol.upper())

    return {
        "symbol": symbol.upper(),
        "dcf_model": dcf,
        "reverse_dcf": rev_dcf,
        "graham_and_lynch": graham,
        "disclaimer": SCREENING_DISCLAIMER,
    }


@router.get("/{symbol}/valuation-bands")
def get_company_valuation_bands(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Historical statistical PE & PB valuation corridors (+/- 1-sigma, 2-sigma channels).
    """
    bands = valuation_models.compute_valuation_bands(db, symbol.upper())
    if not bands.get("series"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}")
    bands["disclaimer"] = SCREENING_DISCLAIMER
    return bands


@router.get("/{symbol}/export-excel")
def export_company_excel(
    symbol: str,
    db: Session = Depends(get_db),
):
    """
    Exports full 10-year multi-sheet institutional financial model in Excel (.xlsx).
    """
    from fastapi.responses import Response

    from app.services.financial_export import export_company_financial_model

    try:
        excel_stream = export_company_financial_model(db, symbol.upper())
    except ValueError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {symbol!r}") from None

    filename = f"{symbol.upper()}_10Y_Financial_Model.xlsx"
    return Response(
        content=excel_stream.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
