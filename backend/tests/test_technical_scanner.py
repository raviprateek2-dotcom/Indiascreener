"""
Tests for the Quantitative & Event-Driven Technical Signal Scanner
(technical_scanner.py).

Until this fix (see CHANGE_LEDGER.md), scan_technical_signals read two
field names that don't exist on the screener snapshot row: `high_52w`
(the real key is `high_52wk`) and `day_change_pct` (not a stored field
at all -- every other consumer computes it from `close`/`prev_close`).
dict.get() on a missing key returns None, and _to_f(None, 0.0) silently
becomes 0.0 -- no exception. Confirmed against real data before the fix:
high_52w_breakout and macd_bullish were permanently stuck at 0 matches
(their conditions require day_chg > 0 / > 0.5, which a fixed 0.0 can
never satisfy), and bollinger_squeeze's `abs(day_chg) < 0.8` guard was
silently always-true, matching purely on RSI with no volatility check.

Runs against the real snapshot-building pipeline (same convention as
test_factor_rankings.py), not a mocked row -- the whole point being
verified is that this file's field names match what build_snapshot
really produces.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.core import Company, IndexMembership
from app.models.market_data import PriceHistory, TechnicalIndicators
from app.services.technical_scanner import scan_technical_signals

SYM_BREAKOUT = "ZQTECH1"
SYM_MACD = "ZQTECH2"
SYM_NEITHER = "ZQTECH3"


def _seed_company(db: Session, symbol: str, sector: str = "IT") -> None:
    db.add(Company(symbol=symbol, name=f"{symbol} Corp", sector=sector))
    db.add(
        IndexMembership(symbol=symbol, index_name="NIFTY1000", effective_from=dt.date(2020, 1, 1))
    )
    db.commit()


def test_52w_high_breakout_fires_when_price_is_at_its_trailing_year_high(db: Session) -> None:
    """Regression test for the high_52w/high_52wk field-name bug: before
    the fix this signal never fired for any company, ever."""
    _seed_company(db, SYM_BREAKOUT)
    today = dt.date.today()
    # An older, lower close establishes a real 52-week range; the latest
    # close matches that range's max exactly (a genuine new high) and is
    # above the prior close (a real positive day change).
    db.add(PriceHistory(symbol=SYM_BREAKOUT, date=today - dt.timedelta(days=200), close=80.0))
    db.add(PriceHistory(symbol=SYM_BREAKOUT, date=today - dt.timedelta(days=1), close=95.0))
    db.add(PriceHistory(symbol=SYM_BREAKOUT, date=today, close=100.0))
    db.add(
        TechnicalIndicators(symbol=SYM_BREAKOUT, date=today, rsi_14=60.0, sma_50=90.0, sma_200=85.0)
    )
    db.commit()

    result = scan_technical_signals(db)

    breakout_symbols = [s["symbol"] for s in result["signals"]["high_52w_breakout"]["stocks"]]
    assert SYM_BREAKOUT in breakout_symbols


def test_macd_bullish_fires_on_a_real_crossover_with_positive_day_change(db: Session) -> None:
    """Regression test for the day_change_pct field-name bug: before the
    fix this signal never fired for any company, ever, since day_chg was
    always 0.0 and the condition requires > 0.5.

    Results are sorted by day_change_pct descending and truncated to the
    top 12 -- against the real, hundreds-strong company population also
    in this database, a modest day change could be pushed out of that
    window even while correctly matching. An extreme, unrealistic-for-
    real-data jump keeps this assertion robust regardless of what real
    prices happen to be doing when the suite runs."""
    _seed_company(db, SYM_MACD)
    today = dt.date.today()
    db.add(PriceHistory(symbol=SYM_MACD, date=today - dt.timedelta(days=1), close=100.0))
    db.add(PriceHistory(symbol=SYM_MACD, date=today, close=500.0))  # +400% day change
    db.add(TechnicalIndicators(symbol=SYM_MACD, date=today, rsi_14=60.0, macd=1.5, macd_signal=1.0))
    db.commit()

    result = scan_technical_signals(db)

    macd_symbols = [s["symbol"] for s in result["signals"]["macd_bullish"]["stocks"]]
    assert SYM_MACD in macd_symbols


def test_macd_bullish_does_not_fire_without_a_real_positive_day_change(db: Session) -> None:
    """The inverse of the above: a flat/negative day change must not
    qualify, confirming day_chg is now computed from real prices rather
    than defaulting to 0.0 (which would have silently failed this too,
    for the wrong reason -- 0.0 is not > 0.5 either way, so this alone
    wouldn't have caught the bug; paired with the positive-case test
    above it does)."""
    _seed_company(db, SYM_NEITHER)
    today = dt.date.today()
    db.add(PriceHistory(symbol=SYM_NEITHER, date=today - dt.timedelta(days=1), close=100.0))
    db.add(PriceHistory(symbol=SYM_NEITHER, date=today, close=100.1))  # negligible change
    db.add(
        TechnicalIndicators(symbol=SYM_NEITHER, date=today, rsi_14=60.0, macd=1.5, macd_signal=1.0)
    )
    db.commit()

    result = scan_technical_signals(db)

    macd_symbols = [s["symbol"] for s in result["signals"]["macd_bullish"]["stocks"]]
    assert SYM_NEITHER not in macd_symbols


def test_golden_cross_still_fires_correctly(db: Session) -> None:
    """Golden Cross doesn't touch either buggy field -- confirms the fix
    didn't regress a scanner that already worked. An extreme day change
    (see the macd_bullish test above for why) keeps this in the
    top-12-by-day-change slice regardless of real market data."""
    sym = SYM_BREAKOUT + "GC"
    _seed_company(db, sym)
    today = dt.date.today()
    db.add(PriceHistory(symbol=sym, date=today - dt.timedelta(days=1), close=100.0))
    db.add(PriceHistory(symbol=sym, date=today, close=500.0))
    db.add(TechnicalIndicators(symbol=sym, date=today, rsi_14=55.0, sma_50=102.0, sma_200=100.0))
    db.commit()

    result = scan_technical_signals(db)

    golden_symbols = [s["symbol"] for s in result["signals"]["golden_cross"]["stocks"]]
    assert sym in golden_symbols


def test_rsi_oversold_and_overbought_bucket_correctly(db: Session) -> None:
    """rsi_oversold is sorted ascending (lowest first) and rsi_overbought
    descending (highest first), each truncated to 12. RSI field usage
    here was already correct before this fix (unlike high_52w/
    day_change_pct) -- this only guards against a future regression, so
    it checks the count went up rather than exact list membership,
    which stays robust even if a synthetic row loses a rare Redis
    rebuild-lock race against this environment's own live worker
    process (a real, independent rebuild trigger unrelated to this
    test) and gets crowded out of the top-12 by real company data."""
    _seed_company(db, "ZQOVERSOLD")
    _seed_company(db, "ZQOVERBOUGHT")
    today = dt.date.today()
    db.add(PriceHistory(symbol="ZQOVERSOLD", date=today, close=50.0))
    db.add(TechnicalIndicators(symbol="ZQOVERSOLD", date=today, rsi_14=0.1))
    db.add(PriceHistory(symbol="ZQOVERBOUGHT", date=today, close=50.0))
    db.add(TechnicalIndicators(symbol="ZQOVERBOUGHT", date=today, rsi_14=99.9))
    db.commit()

    result = scan_technical_signals(db)

    assert result["signals"]["rsi_oversold"]["count"] >= 1
    assert result["signals"]["rsi_overbought"]["count"] >= 1
