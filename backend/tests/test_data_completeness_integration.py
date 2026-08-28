"""DB-backed contract tests for the completeness matrix + integrity invariants
(ultra-stability Step 7 regression net).

Seeds a known company state into the transactional test DB (unique synthetic
symbols, so it is isolated from any real rows sharing the database) and asserts
the matrix classifies it and the standing invariants fire -- the
persistence-level counterpart to the pure classifier tests in
test_data_completeness.py.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.fundamentals import Annual
from app.models.market_data import PriceHistory, TechnicalIndicators
from app.services.data_completeness import (
    check_integrity_invariants,
    compute_completeness_matrix,
)


def _mk_company(db: Session, symbol: str) -> None:
    if db.get(Company, symbol) is None:
        db.add(Company(symbol=symbol, name=f"Test {symbol}"))


def _row(companies: list[dict], symbol: str) -> dict:
    return next(m for m in companies if m["symbol"] == symbol)


def _last_weekday(d: dt.date) -> dt.date:
    while d.weekday() >= 5:
        d -= dt.timedelta(days=1)
    return d


def test_matrix_marks_current_company_ok(db: Session) -> None:
    today = _last_weekday(dt.date.today())
    _mk_company(db, "ZZCUR")
    db.add(PriceHistory(symbol="ZZCUR", date=today, close=4000))
    db.add(TechnicalIndicators(symbol="ZZCUR", date=today, rsi_14=55))
    db.add(Annual(symbol="ZZCUR", fiscal_year="FY26", basis="consolidated"))
    db.commit()

    tzz = _row(compute_completeness_matrix(db)["companies"], "ZZCUR")
    assert tzz["states"]["price"] == "ok"
    assert tzz["states"]["technicals"] == "ok"
    assert tzz["states"]["annual"] == "ok"


def test_matrix_marks_empty_company_missing(db: Session) -> None:
    _mk_company(db, "ZZEMPTY")
    db.commit()

    empty = _row(compute_completeness_matrix(db)["companies"], "ZZEMPTY")
    assert empty["states"]["price"] == "missing"
    assert empty["states"]["annual"] == "missing"


def test_integrity_catches_price_before_listing(db: Session) -> None:
    db.add(Company(symbol="ZZPRELIST", name="Test ZZPRELIST", listing_date=dt.date(2020, 1, 1)))
    db.add(PriceHistory(symbol="ZZPRELIST", date=dt.date(2019, 6, 1), close=1000))
    db.commit()

    violations = check_integrity_invariants(db)
    hit = next((v for v in violations if v["invariant"] == "price_before_listing"), None)
    assert hit is not None and "ZZPRELIST" in hit["symbols"]


def test_integrity_catches_future_price_date(db: Session) -> None:
    _mk_company(db, "ZZFUTURE")
    db.add(PriceHistory(symbol="ZZFUTURE", date=dt.date.today() + dt.timedelta(days=5), close=42))
    db.commit()

    hit = next(
        (v for v in check_integrity_invariants(db) if v["invariant"] == "future_price_date"), None
    )
    assert hit is not None and "ZZFUTURE" in hit["symbols"]


def test_integrity_catches_price_tech_misalignment(db: Session) -> None:
    _mk_company(db, "ZZMISALIGN")
    db.add(PriceHistory(symbol="ZZMISALIGN", date=dt.date(2026, 8, 28), close=4000))
    db.add(TechnicalIndicators(symbol="ZZMISALIGN", date=dt.date(2026, 8, 20), rsi_14=50))
    db.commit()

    hit = next(
        (v for v in check_integrity_invariants(db) if v["invariant"] == "price_tech_misaligned"),
        None,
    )
    assert hit is not None and "ZZMISALIGN" in hit["symbols"]
