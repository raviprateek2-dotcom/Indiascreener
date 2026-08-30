"""
Technical screener API router — endpoint-level tests against the real
Postgres/Redis test fixture (see conftest.py). Screener snapshot data
lives in Redis, not inside the test's rolled-back Postgres transaction,
so CACHE_KEY is explicitly flushed before/after any test that touches
it -- same discipline as test_screener_snapshot.py/test_screener_api.py.
"""

from __future__ import annotations

import datetime as dt

import pytest
import redis as redis_lib
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.routers import technical_screener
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


def test_list_scanners_always_lists_the_working_scanners(client: TestClient) -> None:
    response = client.get("/screener/technical/scanners")
    assert response.status_code == 200
    slugs = {s["slug"] for s in response.json()}
    assert "golden-cross" in slugs
    assert "rsi-oversold" in slugs
    assert "near-52wk-high" in slugs
    assert "volume-spike" in slugs


def test_list_scanners_hides_candlestick_without_ohlc(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # No prior-day OHLC available -> the whole candlestick category is gated
    # out (its predicates could only return 0). See _candlestick_data_available.
    monkeypatch.setattr(technical_screener, "_candlestick_data_available", lambda _db: False)
    scanners = client.get("/screener/technical/scanners").json()
    slugs = {s["slug"] for s in scanners}
    assert "doji" not in slugs
    assert "bullish-engulfing" not in slugs
    assert all(s["category"] != "candlestick" for s in scanners)


def test_list_scanners_shows_candlestick_when_ohlc_available(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # OHLC is populated (Bhavcopy has run on consecutive days) -> candlestick
    # scanners self-heal back into the list.
    monkeypatch.setattr(technical_screener, "_candlestick_data_available", lambda _db: True)
    slugs = {s["slug"] for s in client.get("/screener/technical/scanners").json()}
    assert "doji" in slugs
    assert "bullish-engulfing" in slugs
    assert "hammer" in slugs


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
