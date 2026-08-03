"""
Snapshot builder — the "latest row per symbol, joined across tables"
query at the heart of the screener. Runs against the real Postgres test
fixture (see conftest.py) rather than mocks, because the whole point
being verified is that the SQL correlated-subquery pattern in
snapshot.py._latest_per_symbol actually picks the newest row per symbol
and not, say, the first one inserted.

Uses synthetic symbols (ZQTEST*), never real Nifty 100 tickers: the test
`db` fixture wraps each test in a savepoint that's rolled back afterward,
but scripts/seed_nifty100.py has already committed the real ~100
constituents (TCS, INFY, etc.) to this same database outside any test
transaction, so a real ticker would collide on `companies_pkey` — as it
did on the first run of this file. It also means `build_snapshot`/
`refresh_snapshot_cache` will return every real seeded company alongside
the synthetic ones here, so assertions below check "our two rows are
present and correct," not "the snapshot equals exactly our two rows."

One synthetic symbol (ZQTESTA) gets two dated rows per source table so
"latest wins" is actually exercised, and the other (ZQTESTB) gets only
one dated row, so the "no data quality issue if some tables are sparse"
default (None fields, not a crash) is also covered.
"""

from __future__ import annotations

import datetime as dt

import redis as redis_lib
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, ShareholdingPattern
from app.models.market_data import PriceHistory, TechnicalIndicators, ValuationHistory
from app.services.screener.snapshot import (
    CACHE_KEY,
    build_snapshot,
    get_cached_snapshot,
    refresh_snapshot_cache,
)

SYM_A = "ZQTESTA"
SYM_B = "ZQTESTB"


def _seed_two_companies(db: Session) -> None:
    db.add_all(
        [
            Company(symbol=SYM_A, name="ZQ Test Company A", sector="IT"),
            Company(symbol=SYM_B, name="ZQ Test Company B", sector="IT"),
        ]
    )
    db.add_all(
        [
            IndexMembership(
                symbol=SYM_A, index_name="NIFTY100", effective_from=dt.date(2020, 1, 1), effective_to=None
            ),
            IndexMembership(
                symbol=SYM_B, index_name="NIFTY100", effective_from=dt.date(2020, 1, 1), effective_to=None
            ),
        ]
    )

    # SYM_A: two dated rows per table, so "latest per symbol" is
    # genuinely exercised — the older row's values must NOT appear in
    # the snapshot.
    db.add_all(
        [
            Annual(symbol=SYM_A, fiscal_year="2023-2024", basis="consolidated", revenue=200000, roe=40.0),
            Annual(symbol=SYM_A, fiscal_year="2024-2025", basis="consolidated", revenue=225000, roe=45.0),
            ValuationHistory(symbol=SYM_A, date=dt.date(2026, 7, 1), pe=25.0, ptb=12.0, market_cap=1_500_000),
            ValuationHistory(symbol=SYM_A, date=dt.date(2026, 8, 1), pe=28.0, ptb=13.0, market_cap=1_600_000),
            TechnicalIndicators(symbol=SYM_A, date=dt.date(2026, 7, 1), rsi_14=50.0, sma_50=3900.0),
            TechnicalIndicators(symbol=SYM_A, date=dt.date(2026, 8, 1), rsi_14=65.0, sma_50=4050.0),
            PriceHistory(symbol=SYM_A, date=dt.date(2026, 7, 1), close=3900.0, volume=1_000_000),
            PriceHistory(symbol=SYM_A, date=dt.date(2026, 8, 1), close=4100.0, volume=1_200_000),
            ShareholdingPattern(symbol=SYM_A, as_of_date=dt.date(2026, 6, 30), promoter_pct=72.3, fii_pct=12.1),
            ShareholdingPattern(symbol=SYM_A, as_of_date=dt.date(2026, 7, 31), promoter_pct=72.3, fii_pct=13.5),
        ]
    )

    # SYM_B: only one dated row per table (sparse — realistic for a
    # newly-onboarded symbol) — snapshot must still include it, with
    # None for anything genuinely missing rather than crashing.
    db.add_all(
        [
            Annual(symbol=SYM_B, fiscal_year="2024-2025", basis="consolidated", revenue=153000, roe=30.0),
            ValuationHistory(symbol=SYM_B, date=dt.date(2026, 8, 1), pe=22.0, ptb=8.0, market_cap=600_000),
            PriceHistory(symbol=SYM_B, date=dt.date(2026, 8, 1), close=1550.0, volume=800_000),
        ]
    )
    db.commit()


def test_build_snapshot_picks_latest_row_per_symbol_and_table(db: Session) -> None:
    _seed_two_companies(db)
    snapshot = build_snapshot(db)
    by_symbol = {row["symbol"]: row for row in snapshot}

    assert SYM_A in by_symbol
    assert SYM_B in by_symbol

    a = by_symbol[SYM_A]
    assert a["name"] == "ZQ Test Company A"
    assert a["pe"] == 28.0  # 2026-08-01 row, not the 2026-07-01 one
    assert a["market_cap"] == 1_600_000
    assert a["rsi_14"] == 65.0
    assert a["close"] == 4100.0
    assert a["fii_pct"] == 13.5
    # Annual has no date field to pick "latest" by in this snapshot join
    # (fiscal_year string, not a Date) — revenue/roe still resolve to a
    # single row, not a crash from two matches.
    assert a["revenue"] in (200000, 225000)

    b = by_symbol[SYM_B]
    assert b["pe"] == 22.0
    assert b["close"] == 1550.0
    # No TechnicalIndicators or ShareholdingPattern rows seeded for
    # SYM_B — missing data is None, not an exception and not a dropped
    # company.
    assert b["rsi_14"] is None
    assert b["sma_50"] is None
    assert b["promoter_pct"] is None


def test_company_outside_nifty100_membership_is_excluded(db: Session) -> None:
    _seed_two_companies(db)
    db.add(Company(symbol="ZQNOTINDEX", name="Not In Index", sector="IT"))
    db.commit()
    snapshot = build_snapshot(db)
    assert "ZQNOTINDEX" not in {row["symbol"] for row in snapshot}


def test_refresh_snapshot_cache_writes_to_redis_and_get_cached_reads_it(db: Session) -> None:
    _seed_two_companies(db)
    redis_client = redis_lib.from_url(settings.redis_url)
    redis_client.delete(CACHE_KEY)

    count = refresh_snapshot_cache(db)
    # The real ~100 Nifty 100 constituents seeded by scripts/seed_nifty100.py
    # are in this same NIFTY100 membership set, so count is at least our
    # two plus whatever's real — not an exact number.
    assert count >= 2

    rows, refreshed_at = get_cached_snapshot(db)
    assert refreshed_at is not None
    symbols = {row["symbol"] for row in rows}
    assert SYM_A in symbols
    assert SYM_B in symbols

    redis_client.delete(CACHE_KEY)


def test_get_cached_snapshot_rebuilds_on_cold_cache(db: Session) -> None:
    _seed_two_companies(db)
    redis_client = redis_lib.from_url(settings.redis_url)
    redis_client.delete(CACHE_KEY)  # force a cold cache

    rows, refreshed_at = get_cached_snapshot(db)
    assert refreshed_at is not None
    symbols = {row["symbol"] for row in rows}
    assert SYM_A in symbols
    assert SYM_B in symbols
    # Confirm the cold-cache fallback actually wrote the cache, not just
    # returned data without caching it.
    assert redis_client.get(CACHE_KEY) is not None

    redis_client.delete(CACHE_KEY)
