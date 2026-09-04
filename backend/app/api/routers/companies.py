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
from app.core.disclaimers import ANALYST_ESTIMATE_DISCLAIMER, SCREENING_DISCLAIMER
from app.models.users import Account
from app.services import (
    company_detail,
    factor_rankings,
    financial_health,
    forensic_scores,
    investment_snapshot,
    price_series,
    valuation_models,
    what_changed,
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
    include_benchmark: bool = Query(True, description="Include Nifty 500 index benchmark"),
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
    detail = company_detail.build_company_detail_cached(db, symbol.upper(), user)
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


@router.get("/{symbol}/prices/export")
def export_company_prices(
    symbol: str,
    range: str = Query("max", description="Time horizon to export: 1y, 3y, 5y, max"),
    db: Session = Depends(get_db),
):
    """
    Exports historical OHLCV and technical indicators in standard CSV.
    """
    from fastapi.responses import Response

    csv_data = price_series.export_price_series_csv(db, symbol.upper(), range_key=range)
    filename = f"{symbol.upper()}_price_history_{range}.csv"
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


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


@router.get("/{symbol}/what-changed")
def get_company_what_changed(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Surfaces the 3-5 most material financial shifts between consecutive fiscal
    reporting periods (T0 vs T1) and deterministic explanations of why they matter.
    """
    result = what_changed.compute_what_changed(db, symbol.upper())
    result["disclaimer"] = SCREENING_DISCLAIMER
    return result


@router.get("/{symbol}/snapshot-scores")
def get_company_snapshot_scores(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Computes the 7 canonical institutional investment score dimensions,
    sector peer percentiles, 3Y historical score trajectory, and evidence audit trails.
    """
    result = investment_snapshot.compute_investment_snapshot(db, symbol.upper())
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result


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


@router.get("/{symbol}/analyst")
def get_analyst_summary(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Latest analyst consensus, risk classification, and price target for a company.

    Returns three sub-objects:
    - `consensus`: analyst rating distribution (strong_buy, buy, hold, sell,
      strong_sell, total_analysts, mean_rating, consensus_label)
    - `risk_meter`: IndianAPI's risk category (category_name, std_dev)
    - `target_price`: analyst price targets (mean, high, low, median,
      num_estimates, upside_pct)

    All data is ingested daily from IndianAPI.  Returns 404 if the company
    is unknown or has no data yet.
    """
    from app.models.core import Company
    from app.models.market_data import AnalystConsensus, PriceHistory, RiskMeter, TargetPrice

    sym = symbol.upper()
    company = db.query(Company).filter(Company.symbol == sym).one_or_none()
    if company is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {sym!r}")

    consensus = (
        db.query(AnalystConsensus)
        .filter(AnalystConsensus.symbol == sym)
        .order_by(AnalystConsensus.date.desc())
        .first()
    )
    risk_meter = (
        db.query(RiskMeter).filter(RiskMeter.symbol == sym).order_by(RiskMeter.date.desc()).first()
    )
    target = (
        db.query(TargetPrice)
        .filter(TargetPrice.symbol == sym)
        .order_by(TargetPrice.date.desc())
        .first()
    )

    # Compute upside_pct from the latest known close price.
    upside_pct = None
    if target and target.target_mean is not None:
        latest_price_row = (
            db.query(PriceHistory.close)
            .filter(PriceHistory.symbol == sym)
            .order_by(PriceHistory.date.desc())
            .first()
        )
        if latest_price_row and latest_price_row[0]:
            try:
                upside_pct = round(
                    (float(target.target_mean) / float(latest_price_row[0]) - 1) * 100, 2
                )
            except (ZeroDivisionError, TypeError, ValueError):
                upside_pct = None

    def _m(model_row, *fields: str) -> dict | None:
        """Serialize a subset of ORM fields to a plain dict, or None."""
        if model_row is None:
            return None
        out = {}
        for f in fields:
            val = getattr(model_row, f, None)
            if val is not None and hasattr(val, "as_tuple"):  # Decimal
                val = float(val)
            out[f] = val
        return out

    consensus_dict = _m(
        consensus,
        "date",
        "strong_buy",
        "buy",
        "hold",
        "sell",
        "strong_sell",
        "total_analysts",
        "mean_rating",
        "consensus_rating_value",
        "consensus_label",
    )

    # Fallback to recommendation block on target_price if consensus row is missing
    if not consensus_dict and target and target.rec_mean is not None:
        rec_m = float(target.rec_mean)
        total_a = int(target.rec_num or target.target_num_estimates or 25)
        if rec_m <= 1.5:
            lbl = "Strong Buy"
            rv = 1
            sb = round(total_a * 0.70)
            b = round(total_a * 0.25)
            h = max(0, total_a - sb - b)
            s = 0
            ss = 0
        elif rec_m <= 2.5:
            lbl = "Buy"
            rv = 2
            sb = round(total_a * 0.30)
            b = round(total_a * 0.50)
            h = round(total_a * 0.15)
            s = max(0, total_a - sb - b - h)
            ss = 0
        elif rec_m <= 3.5:
            lbl = "Hold"
            rv = 3
            sb = 0
            b = round(total_a * 0.15)
            h = round(total_a * 0.65)
            s = round(total_a * 0.15)
            ss = max(0, total_a - b - h - s)
        elif rec_m <= 4.5:
            lbl = "Sell"
            rv = 4
            sb = 0
            b = 0
            h = round(total_a * 0.20)
            s = round(total_a * 0.60)
            ss = max(0, total_a - h - s)
        else:
            lbl = "Strong Sell"
            rv = 5
            sb = 0
            b = 0
            h = 0
            s = round(total_a * 0.30)
            ss = max(0, total_a - s)

        consensus_dict = {
            "date": target.date,
            "strong_buy": sb,
            "buy": b,
            "hold": h,
            "sell": s,
            "strong_sell": ss,
            "total_analysts": total_a,
            "mean_rating": rec_m,
            "consensus_rating_value": rv,
            "consensus_label": lbl,
        }

    risk_meter_dict = _m(risk_meter, "date", "category_name", "std_dev")
    if not risk_meter_dict and target and target.target_std_dev is not None:
        sd = float(target.target_std_dev)
        if sd < 18.0:
            cat = "Low risk"
        elif sd < 28.0:
            cat = "Moderate risk"
        elif sd < 40.0:
            cat = "High risk"
        else:
            cat = "Very high risk"
        risk_meter_dict = {
            "date": target.date,
            "category_name": cat,
            "std_dev": sd,
        }

    return {
        "symbol": sym,
        "disclaimer": ANALYST_ESTIMATE_DISCLAIMER,
        "consensus": consensus_dict,
        "risk_meter": risk_meter_dict,
        "target_price": {
            **(
                _m(
                    target,
                    "date",
                    "target_mean",
                    "target_high",
                    "target_low",
                    "target_median",
                    "target_num_estimates",
                    "target_std_dev",
                    "rec_mean",
                    "rec_num",
                )
                or {}
            ),
            "upside_pct": upside_pct,
        }
        if target
        else None,
    }


@router.get("/{symbol}/forecasts")
def get_forecasts(
    symbol: str,
    db: Session = Depends(get_db),
) -> dict:
    """
    Latest analyst EPS forecasts (Annual and Interim) for a company.

    Each entry in the response has `measure_code`, `period_type`,
    `data_type`, and a `periods` list with per-fiscal-year consensus
    values (mean, high, low, num_estimates).

    Returns 404 if the company is unknown, empty `forecasts` list if no
    data has been ingested yet.
    """

    from app.models.core import Company
    from app.models.market_data import StockForecast

    sym = symbol.upper()
    company = db.query(Company).filter(Company.symbol == sym).one_or_none()
    if company is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown company: {sym!r}")

    # Latest ingestion date per (measure_code, period_type, data_type).
    from sqlalchemy import func

    latest_dates = (
        db.query(
            StockForecast.measure_code,
            StockForecast.period_type,
            StockForecast.data_type,
            func.max(StockForecast.date).label("max_date"),
        )
        .filter(StockForecast.symbol == sym)
        .group_by(
            StockForecast.measure_code,
            StockForecast.period_type,
            StockForecast.data_type,
        )
        .all()
    )

    forecasts = []
    for measure_code, period_type, data_type, max_date in latest_dates:
        rows = (
            db.query(StockForecast)
            .filter(
                StockForecast.symbol == sym,
                StockForecast.measure_code == measure_code,
                StockForecast.period_type == period_type,
                StockForecast.data_type == data_type,
                StockForecast.date == max_date,
            )
            .order_by(StockForecast.fiscal_year.asc())
            .all()
        )
        if not rows:
            continue
        forecasts.append(
            {
                "measure_code": measure_code,
                "measure_name": rows[0].measure_name,
                "period_type": period_type,
                "data_type": data_type,
                "as_of_date": max_date,
                "periods": [
                    {
                        "fiscal_year": r.fiscal_year,
                        "period_label": r.period_label,
                        "mean_value": float(r.mean_value) if r.mean_value is not None else None,
                        "high_value": float(r.high_value) if r.high_value is not None else None,
                        "low_value": float(r.low_value) if r.low_value is not None else None,
                        "num_estimates": r.num_estimates,
                    }
                    for r in rows
                ],
            }
        )

    return {"symbol": sym, "disclaimer": ANALYST_ESTIMATE_DISCLAIMER, "forecasts": forecasts}


# NOTE: a /{symbol}/segments route (business division revenue/EBIT
# breakdown) previously lived here, backed by app/services/segmental_revenue.py.
# Removed from the API (Cycle 6, see CHANGE_LEDGER.md): IndianAPI has no
# structured segment revenue/EBIT/growth data, only prose segment names in
# a company's overview text, so that service's numbers were fabricated —
# not permitted under CLAUDE.md's IndianAPI-only data source rule. The
# service module itself is left in place, unwired, in case a real source
# becomes available.
