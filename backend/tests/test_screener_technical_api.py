"""
Technical screener API router — endpoint-level tests against the real
Postgres/Redis test fixture (see conftest.py). Screener snapshot data
lives in Redis, not inside the test's rolled-back Postgres transaction,
so CACHE_KEY is explicitly flushed before/after any test that touches
it -- same discipline as test_screener_snapshot.py/test_screener_api.py.
"""

from __future__ import annotations

import datetime as dt

import redis as redis_lib
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.core import Company, IndexMembership
from app.models.market_data import PriceHistory, TechnicalIndicators
from app.services.screener.snapshot import CACHE_KEY

SYM = "ZQTECHAPI"
SYM_CANDLE = "ZQCANDLEAPI"


def _flush_snapshot_cache() -> None:
    redis_lib.from_url(settings.redis_url).delete(CACHE_KEY)


def _seed_golden_cross_company(db: Session) -> None:
    db.add(Company(symbol=SYM, name="ZQ Technical API Test Co", sector="IT"))
    db.add(
        IndexMembership(
            symbol=SYM,
            index_name="NIFTY1000",
            effective_from=dt.date(2020, 1, 1),
            effective_to=None,
        )
    )
    # Yesterday: sma_50 below sma_200. Today: sma_50 above -- a genuine
    # golden cross.
    db.add(
        TechnicalIndicators(
            symbol=SYM, date=dt.date(2026, 7, 1), sma_50=95.0, sma_200=100.0, rsi_14=55.0
        )
    )
    db.add(
        TechnicalIndicators(
            symbol=SYM, date=dt.date(2026, 8, 1), sma_50=105.0, sma_200=100.0, rsi_14=60.0
        )
    )
    db.commit()


def _seed_bullish_engulfing_company(db: Session) -> None:
    db.add(Company(symbol=SYM_CANDLE, name="ZQ Candle API Test Co", sector="IT"))
    db.add(
        IndexMembership(
            symbol=SYM_CANDLE,
            index_name="NIFTY1000",
            effective_from=dt.date(2020, 1, 1),
            effective_to=None,
        )
    )
    # Yesterday: red candle (105 -> 100). Today: green candle (99 -> 107)
    # that fully engulfs it -- a genuine bullish engulfing.
    db.add(
        PriceHistory(
            symbol=SYM_CANDLE,
            date=dt.date(2026, 7, 1),
            open=105,
            high=106,
            low=99,
            close=100,
            volume=500_000,
        )
    )
    db.add(
        PriceHistory(
            symbol=SYM_CANDLE,
            date=dt.date(2026, 8, 1),
            open=99,
            high=108,
            low=98,
            close=107,
            volume=900_000,
        )
    )
    db.commit()


def test_run_bullish_engulfing_finds_seeded_company(pro_client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_bullish_engulfing_company(db)
    try:
        response = pro_client.post("/screener/technical/run", json={"slug": "bullish-engulfing"})
        assert response.status_code == 200
        body = response.json()
        assert SYM_CANDLE in {r["symbol"] for r in body["results"]}
    finally:
        _flush_snapshot_cache()


def test_list_scanners_returns_all(client: TestClient) -> None:
    response = client.get("/screener/technical/scanners")
    assert response.status_code == 200
    scanners = response.json()
    slugs = {s["slug"] for s in scanners}
    # The working technical scanners are exposed.
    assert "golden-cross" in slugs
    assert "rsi-oversold" in slugs
    assert "near-52wk-high" in slugs
    assert "volume-spike" in slugs
    # Candlestick scanners are hidden until the OHLC pipeline actually
    # populates open/high/low — their predicates can only return 0 otherwise.
    # See technical_screener._HIDDEN_SCANNER_CATEGORIES.
    assert "doji" not in slugs
    assert "bullish-engulfing" not in slugs
    assert "hammer" not in slugs
    assert all(s["category"] != "candlestick" for s in scanners)


def test_run_unknown_scanner_returns_404(client: TestClient) -> None:
    response = client.post("/screener/technical/run", json={"slug": "not-a-real-scanner"})
    assert response.status_code == 404


def test_run_golden_cross_finds_seeded_company(client: TestClient, db: Session) -> None:
    _flush_snapshot_cache()
    _seed_golden_cross_company(db)
    try:
        response = client.post("/screener/technical/run", json={"slug": "golden-cross"})
        assert response.status_code == 200
        body = response.json()
        assert SYM in {r["symbol"] for r in body["results"]}
        assert body["scanner"]["slug"] == "golden-cross"
        assert body["disclaimer"]  # CLAUDE.md rule 4
        assert body["snapshot_refreshed_at"] is not None
    finally:
        _flush_snapshot_cache()


def test_run_death_cross_does_not_match_a_golden_cross_company(
    pro_client: TestClient, db: Session
) -> None:
    _flush_snapshot_cache()
    _seed_golden_cross_company(db)
    try:
        response = pro_client.post("/screener/technical/run", json={"slug": "death-cross"})
        assert response.status_code == 200
        body = response.json()
        assert SYM not in {r["symbol"] for r in body["results"]}
    finally:
        _flush_snapshot_cache()
