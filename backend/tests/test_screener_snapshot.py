"""
Snapshot builder — the "latest row per symbol, joined across tables"
query at the heart of the screener. Runs against the real Postgres test
fixture (see conftest.py) rather than mocks, because the whole point
being verified is that the SQL correlated-subquery pattern in
snapshot.py._latest_per_symbol actually picks the newest row per symbol
and not, say, the first one inserted.

Uses synthetic symbols (ZQTEST*), never real Nifty 250 tickers: the test
`db` fixture wraps each test in a savepoint that's rolled back afterward,
but scripts/seed_companies.py has already committed the real ~250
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
    _altman_z_score,
    _cagr,
    _graham_number,
    _piotroski_f_score,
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
                symbol=SYM_A,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
            IndexMembership(
                symbol=SYM_B,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
        ]
    )

    # SYM_A: two dated rows per table, so "latest per symbol" is
    # genuinely exercised — the older row's values must NOT appear in
    # the snapshot.
    db.add_all(
        [
            Annual(
                symbol=SYM_A,
                fiscal_year="2023-2024",
                basis="consolidated",
                revenue=200000,
                roe=40.0,
            ),
            Annual(
                symbol=SYM_A,
                fiscal_year="2024-2025",
                basis="consolidated",
                revenue=225000,
                roe=45.0,
            ),
            ValuationHistory(
                symbol=SYM_A, date=dt.date(2026, 7, 1), pe=25.0, ptb=12.0, market_cap=1_500_000
            ),
            ValuationHistory(
                symbol=SYM_A, date=dt.date(2026, 8, 1), pe=28.0, ptb=13.0, market_cap=1_600_000
            ),
            TechnicalIndicators(symbol=SYM_A, date=dt.date(2026, 7, 1), rsi_14=50.0, sma_50=3900.0),
            TechnicalIndicators(symbol=SYM_A, date=dt.date(2026, 8, 1), rsi_14=65.0, sma_50=4050.0),
            # open/high/low populated on only the 2026-08-01 row -- mirrors
            # reality: these come from the Bhavcopy job (forward-only, see
            # worker.py::ingest_bhavcopy_ohlc_daily), so an older row can
            # legitimately have close/volume from IndianAPI but still be
            # missing OHLC if it predates that feature shipping.
            PriceHistory(symbol=SYM_A, date=dt.date(2026, 7, 1), close=3900.0, volume=1_000_000),
            PriceHistory(
                symbol=SYM_A,
                date=dt.date(2026, 8, 1),
                open=4050.0,
                high=4150.0,
                low=4020.0,
                close=4100.0,
                volume=1_200_000,
            ),
            ShareholdingPattern(
                symbol=SYM_A, as_of_date=dt.date(2026, 6, 30), promoter_pct=72.3, fii_pct=12.1
            ),
            ShareholdingPattern(
                symbol=SYM_A, as_of_date=dt.date(2026, 7, 31), promoter_pct=72.3, fii_pct=13.5
            ),
        ]
    )

    # SYM_B: only one dated row per table (sparse — realistic for a
    # newly-onboarded symbol) — snapshot must still include it, with
    # None for anything genuinely missing rather than crashing.
    db.add_all(
        [
            Annual(
                symbol=SYM_B,
                fiscal_year="2024-2025",
                basis="consolidated",
                revenue=153000,
                roe=30.0,
            ),
            ValuationHistory(
                symbol=SYM_B, date=dt.date(2026, 8, 1), pe=22.0, ptb=8.0, market_cap=600_000
            ),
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
    # The second-most-recent row per table -- what technical_scanners.py's
    # crossover/volume-spike predicates compare "today" against.
    assert a["prev_close"] == 3900.0
    assert a["prev_volume"] == 1_000_000
    assert a["prev_sma_50"] == 3900.0
    # open/high/low from the latest row (Bhavcopy-sourced, forward-only).
    assert a["open"] == 4050.0
    assert a["high"] == 4150.0
    assert a["low"] == 4020.0
    # The 2026-07-01 row never had open/high/low -- prev_open is None,
    # not a crash and not a fabricated value.
    assert a["prev_open"] is None

    b = by_symbol[SYM_B]
    assert b["pe"] == 22.0
    assert b["close"] == 1550.0
    # No TechnicalIndicators or ShareholdingPattern rows seeded for
    # SYM_B — missing data is None, not an exception and not a dropped
    # company.
    assert b["rsi_14"] is None
    assert b["sma_50"] is None
    assert b["promoter_pct"] is None
    # Only one PriceHistory row for SYM_B -- no second row to be "prev".
    assert b["prev_close"] is None
    assert b["prev_volume"] is None


def test_company_outside_nifty500_membership_is_excluded(db: Session) -> None:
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
    # The real ~250 Nifty 250 constituents seeded by scripts/seed_companies.py
    # are in this same NIFTY1000 membership set, so count is at least our
    # two plus whatever's real — not an exact number.
    assert count >= 2

    rows, refreshed_at = get_cached_snapshot(db)
    assert refreshed_at is not None
    symbols = {row["symbol"] for row in rows}
    assert SYM_A in symbols
    assert SYM_B in symbols

    redis_client.delete(CACHE_KEY)


def test_high_low_52wk_reflects_a_full_year_not_just_the_latest_two_rows(db: Session) -> None:
    """high_52wk/low_52wk are a real MAX/MIN aggregate over the trailing
    year (snapshot.py::_high_low_52wk), a genuinely different query from
    _latest_two_per_symbol's "top 2 rows" -- this seeds a third, older
    PriceHistory row with a more extreme close than either of the two
    latest rows, and confirms the aggregate picks it up while prev_close
    (which only looks at the second-latest row) does not."""
    _seed_two_companies(db)
    today = dt.date.today()
    old_but_within_year = today - dt.timedelta(days=300)
    db.add(PriceHistory(symbol=SYM_A, date=old_but_within_year, close=4500.0, volume=900_000))
    db.commit()

    snapshot = build_snapshot(db)
    a = next(row for row in snapshot if row["symbol"] == SYM_A)

    assert a["high_52wk"] == 4500.0  # from the 300-day-old row, not the latest two
    assert a["low_52wk"] == 3900.0  # the lowest of all three seeded closes
    # prev_close is unaffected -- it's still the second-most-recent row
    # (2026-07-01, close=3900.0), not this older one.
    assert a["prev_close"] == 3900.0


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


# --------------------------------------------------------------------------
# Prompt 17 Slice A -- pure derivation functions, no DB needed. A plain
# object with the right attributes stands in for an Annual row, since
# _num()/the composite functions only ever call getattr() on it.
# --------------------------------------------------------------------------


class _Row:
    def __init__(self, **kwargs: float | None) -> None:
        for key, value in kwargs.items():
            setattr(self, key, value)


def test_cagr_basic_case() -> None:
    # Doubling over 1 year is a 100% CAGR.
    assert round(_cagr(100.0, 200.0, 1), 2) == 100.0


def test_cagr_none_for_non_positive_start() -> None:
    assert _cagr(0.0, 200.0, 3) is None
    assert _cagr(-50.0, 200.0, 3) is None
    assert _cagr(None, 200.0, 3) is None


def test_cagr_none_for_non_positive_years() -> None:
    assert _cagr(100.0, 200.0, 0) is None


def test_piotroski_needs_two_years_of_history() -> None:
    assert _piotroski_f_score([{"roa": 5.0}]) is None
    assert _piotroski_f_score([]) is None


def test_piotroski_awards_a_point_per_criterion_met() -> None:
    # newest-first: index 0 is this year, index 1 is last year. Every
    # criterion set up to pass here -- a synthetic "textbook improving
    # company," not real data, to exercise every branch independently.
    this_year = {
        "roa": 10.0,
        "operating_cash_flow": 500.0,
        "net_profit": 400.0,
        "total_debt": 100.0,
        "total_assets": 1000.0,
        "current_ratio": 1.5,
        "shares_outstanding": 100.0,
        "gross_margin": 40.0,
        "asset_turnover": 1.2,
    }
    last_year = {
        "roa": 8.0,
        "total_debt": 150.0,
        "total_assets": 1000.0,
        "current_ratio": 1.2,
        "shares_outstanding": 100.0,
        "gross_margin": 35.0,
        "asset_turnover": 1.0,
    }
    assert _piotroski_f_score([this_year, last_year]) == 9.0


def test_piotroski_zero_when_every_criterion_fails() -> None:
    this_year = {
        "roa": -5.0,
        "operating_cash_flow": -100.0,
        "net_profit": 50.0,  # ocf < net_profit, so criterion 4 also fails
        "total_debt": 200.0,
        "total_assets": 1000.0,
        "current_ratio": 0.8,
        "shares_outstanding": 120.0,  # increased -- criterion 7 fails
        "gross_margin": 20.0,
        "asset_turnover": 0.5,
    }
    last_year = {
        "roa": 2.0,  # roa declined -- criterion 3 fails
        "total_debt": 100.0,
        "total_assets": 1000.0,  # debt ratio improved (lower last year) -- criterion 5 fails
        "current_ratio": 1.2,  # declined -- criterion 6 fails
        "shares_outstanding": 100.0,
        "gross_margin": 30.0,  # declined -- criterion 8 fails
        "asset_turnover": 0.9,  # declined -- criterion 9 fails
    }
    assert _piotroski_f_score([this_year, last_year]) == 0.0


def test_altman_z_none_when_annual_row_missing() -> None:
    assert _altman_z_score(None, 1000.0) is None


def test_altman_z_none_when_market_cap_missing() -> None:
    row = _Row(
        total_current_assets=500.0,
        total_current_liabilities=300.0,
        total_assets=1000.0,
        retained_earnings=200.0,
        operating_profit=150.0,
        total_liabilities=600.0,
        revenue=900.0,
    )
    assert _altman_z_score(row, None) is None


def test_altman_z_computed_correctly_against_hand_worked_example() -> None:
    row = _Row(
        total_current_assets=500.0,
        total_current_liabilities=300.0,
        total_assets=1000.0,
        retained_earnings=200.0,
        operating_profit=150.0,
        total_liabilities=600.0,
        revenue=900.0,
    )
    market_cap = 1200.0
    expected = (
        1.2 * ((500.0 - 300.0) / 1000.0)
        + 1.4 * (200.0 / 1000.0)
        + 3.3 * (150.0 / 1000.0)
        + 0.6 * (1200.0 / 600.0)
        + 1.0 * (900.0 / 1000.0)
    )
    assert round(_altman_z_score(row, market_cap), 6) == round(expected, 6)


def test_graham_number_computed_correctly() -> None:
    # book value per share = close / ptb = 200 / 2 = 100
    # graham number = sqrt(22.5 * 10 * 100) = sqrt(22500) = 150
    assert round(_graham_number(eps=10.0, close=200.0, ptb=2.0), 4) == 150.0


def test_graham_number_none_for_a_loss_making_company() -> None:
    assert _graham_number(eps=-5.0, close=200.0, ptb=2.0) is None
    assert _graham_number(eps=0.0, close=200.0, ptb=2.0) is None


def test_graham_number_none_when_ptb_not_positive() -> None:
    assert _graham_number(eps=10.0, close=200.0, ptb=None) is None
    assert _graham_number(eps=10.0, close=200.0, ptb=0.0) is None
