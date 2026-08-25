"""
Price series for the company detail chart -- BUILD_PLAN.md Prompt 5.
Tests both app/services/price_series.py and the HTTP layer, using the
same synthetic-symbol discipline as test_company_detail.py.

The centre of gravity here is the OHLC gap: historical rows carry close
only, and only rows filled by the forward-only Bhavcopy job have true
open/high/low. These tests exist mainly to pin the rule that the gap is
*reported*, never papered over.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import (
    CorporateAction,
    IndexHistory,
    PriceHistory,
    TechnicalIndicators,
)
from app.services import price_series

SYM = "ZQPRICES"
TODAY = dt.date(2026, 8, 3)


def _seed_company(db: Session) -> None:
    db.add(Company(symbol=SYM, name="ZQ Prices Test Co", sector="IT"))
    db.commit()


def _close_only(date: dt.date, close: float) -> PriceHistory:
    """A historical row as IndianAPI ingestion actually leaves it."""
    return PriceHistory(symbol=SYM, date=date, close=close, volume=1000)


def _with_ohlc(date: dt.date, close: float) -> PriceHistory:
    """A row after the Bhavcopy job has filled open/high/low."""
    return PriceHistory(
        symbol=SYM,
        date=date,
        open=close - 2,
        high=close + 3,
        low=close - 4,
        close=close,
        volume=2000,
    )


def test_unknown_symbol_returns_none(db: Session) -> None:
    assert price_series.build_price_series(db, "ZQNOTREAL", today=TODAY) is None


def test_unknown_range_raises(db: Session) -> None:
    _seed_company(db)
    try:
        price_series.build_price_series(db, SYM, "3decades", today=TODAY)
    except price_series.UnknownRangeError as exc:
        assert "3decades" in str(exc)
    else:  # pragma: no cover - failure path
        raise AssertionError("expected UnknownRangeError")


def test_close_only_rows_are_flagged_as_lacking_ohlc(db: Session) -> None:
    _seed_company(db)
    db.add_all(
        [
            _close_only(dt.date(2026, 7, 1), 100.0),
            _close_only(dt.date(2026, 7, 2), 101.0),
        ]
    )
    db.commit()

    result = price_series.build_price_series(db, SYM, "1y", today=TODAY)
    assert result is not None
    assert [p["has_ohlc"] for p in result["prices"]] == [False, False]
    # Nulls stay null -- never backfilled from close, which would
    # fabricate a candle.
    assert result["prices"][0]["open"] is None
    assert result["prices"][0]["high"] is None
    assert result["prices"][0]["low"] is None
    assert result["prices"][0]["close"] == 100.0
    assert result["ohlc_points"] == 0
    assert result["ohlc_from"] is None
    assert result["ohlc_complete"] is False


def test_mixed_series_reports_where_candles_begin(db: Session) -> None:
    _seed_company(db)
    db.add_all(
        [
            _close_only(dt.date(2026, 7, 1), 100.0),
            _close_only(dt.date(2026, 7, 2), 101.0),
            _with_ohlc(dt.date(2026, 7, 3), 102.0),
            _with_ohlc(dt.date(2026, 7, 4), 103.0),
        ]
    )
    db.commit()

    result = price_series.build_price_series(db, SYM, "1y", today=TODAY)
    assert result is not None
    assert result["points"] == 4
    assert result["ohlc_points"] == 2
    assert result["ohlc_from"] == "2026-07-03"
    assert result["ohlc_complete"] is False


def test_fully_covered_series_reports_complete(db: Session) -> None:
    _seed_company(db)
    db.add_all([_with_ohlc(dt.date(2026, 7, 1), 100.0), _with_ohlc(dt.date(2026, 7, 2), 101.0)])
    db.commit()

    result = price_series.build_price_series(db, SYM, "1y", today=TODAY)
    assert result is not None
    assert result["ohlc_complete"] is True
    assert result["ohlc_from"] == "2026-07-01"


def test_empty_series_is_not_reported_as_complete(db: Session) -> None:
    # 0 == 0 would make a naive completeness check say "yes" for a
    # company with no price data at all.
    _seed_company(db)
    result = price_series.build_price_series(db, SYM, "1y", today=TODAY)
    assert result is not None
    assert result["points"] == 0
    assert result["ohlc_complete"] is False


def test_partial_ohlc_counts_as_absent(db: Session) -> None:
    # A high with no low isn't a candle; treating it as one would draw a
    # body from a guessed value.
    _seed_company(db)
    db.add(PriceHistory(symbol=SYM, date=dt.date(2026, 7, 1), high=105.0, close=100.0, volume=10))
    db.commit()

    result = price_series.build_price_series(db, SYM, "1y", today=TODAY)
    assert result is not None
    assert result["prices"][0]["has_ohlc"] is False
    assert result["prices"][0]["high"] == 105.0  # still reported, just not a candle


def test_range_filters_by_window_and_returns_ascending(db: Session) -> None:
    _seed_company(db)
    db.add_all(
        [
            _close_only(dt.date(2025, 1, 1), 50.0),  # outside 1m and 6m
            _close_only(dt.date(2026, 7, 20), 100.0),  # inside 1m
            _close_only(dt.date(2026, 8, 1), 101.0),  # inside 1m
        ]
    )
    db.commit()

    one_month = price_series.build_price_series(db, SYM, "1m", today=TODAY)
    assert one_month is not None
    assert [p["date"] for p in one_month["prices"]] == ["2026-07-20", "2026-08-01"]

    everything = price_series.build_price_series(db, SYM, "max", today=TODAY)
    assert everything is not None
    assert [p["date"] for p in everything["prices"]] == [
        "2025-01-01",
        "2026-07-20",
        "2026-08-01",
    ]


def test_indicators_and_actions_share_the_window(db: Session) -> None:
    _seed_company(db)
    db.add_all(
        [
            _close_only(dt.date(2026, 7, 20), 100.0),
            TechnicalIndicators(symbol=SYM, date=dt.date(2025, 1, 1), rsi_14=40.0),  # outside 1m
            TechnicalIndicators(symbol=SYM, date=dt.date(2026, 7, 20), rsi_14=55.5, macd=1.2),
            CorporateAction(
                symbol=SYM, action_date=dt.date(2025, 1, 1), type="Dividend"
            ),  # outside 1m
            CorporateAction(
                symbol=SYM,
                action_date=dt.date(2026, 7, 20),
                type="Split",
                ratio_or_amount="1:2",
            ),
        ]
    )
    db.commit()

    result = price_series.build_price_series(db, SYM, "1m", today=TODAY)
    assert result is not None
    assert [i["date"] for i in result["indicators"]] == ["2026-07-20"]
    assert result["indicators"][0]["rsi_14"] == 55.5
    assert [a["action_date"] for a in result["corporate_actions"]] == ["2026-07-20"]
    assert result["corporate_actions"][0]["ratio_or_amount"] == "1:2"


def test_prices_endpoint_returns_series_and_disclaimer(client: TestClient, db: Session) -> None:
    _seed_company(db)
    db.add(_with_ohlc(dt.date(2026, 7, 1), 100.0))
    db.commit()

    resp = client.get(f"/companies/{SYM.lower()}/prices?range=max")
    assert resp.status_code == 200
    body = resp.json()
    assert body["symbol"] == SYM  # lowercase request normalised
    assert body["range"] == "max"
    assert body["prices"][0]["has_ohlc"] is True
    assert body["disclaimer"]


def test_prices_endpoint_404s_for_unknown_company(client: TestClient) -> None:
    assert client.get("/companies/ZQNOTREAL/prices").status_code == 404


def test_prices_endpoint_400s_for_unknown_range(client: TestClient, db: Session) -> None:
    _seed_company(db)
    resp = client.get(f"/companies/{SYM}/prices?range=forever")
    assert resp.status_code == 400


def test_prices_endpoint_400s_for_unknown_interval(client: TestClient, db: Session) -> None:
    _seed_company(db)
    resp = client.get(f"/companies/{SYM}/prices?range=1y&interval=hourly")
    assert resp.status_code == 400


def test_extended_ranges_and_interval_aggregation(client: TestClient, db: Session) -> None:
    _seed_company(db)
    db.add_all(
        [
            _with_ohlc(dt.date(2026, 7, 6), 100.0),
            _with_ohlc(dt.date(2026, 7, 7), 102.0),
            _with_ohlc(dt.date(2026, 7, 8), 104.0),
            _with_ohlc(dt.date(2026, 7, 13), 110.0),
        ]
    )
    db.commit()

    # 1w range
    res_1w = price_series.build_price_series(db, SYM, "1w", today=dt.date(2026, 7, 13))
    assert res_1w is not None
    assert res_1w["range"] == "1w"

    # weekly aggregation
    res_agg = price_series.build_price_series(
        db, SYM, "max", interval="1w", today=dt.date(2026, 7, 13)
    )
    assert res_agg is not None
    assert res_agg["interval"] == "1w"
    assert len(res_agg["prices"]) == 2  # 2 weeks
    assert res_agg["history_start_date"] == "2026-07-06"


def test_export_price_series_csv(db: Session) -> None:
    _seed_company(db)
    db.add(_with_ohlc(dt.date(2026, 7, 6), 100.0))
    db.commit()

    csv_data = price_series.export_price_series_csv(db, SYM, "max")
    assert "Date,Open,High,Low,Close,Volume" in csv_data
    assert "2026-07-06,98.0,103.0,96.0,100.0,2000" in csv_data


def test_prices_export_endpoint(client: TestClient, db: Session) -> None:
    _seed_company(db)
    db.add(_with_ohlc(dt.date(2026, 7, 6), 100.0))
    db.commit()

    resp = client.get(f"/companies/{SYM}/prices/export?range=1y")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    assert f'filename="{SYM}_price_history_1y.csv"' in resp.headers["content-disposition"]
    assert "2026-07-06" in resp.text


def test_export_price_series_csv_empty(db: Session) -> None:
    csv_data = price_series.export_price_series_csv(db, "EMPTYCO", "max")
    assert csv_data == "Date,Open,High,Low,Close,Volume\n"


def test_build_rebased_compare_series(db: Session) -> None:
    _seed_company(db)
    db.add(Company(symbol="PEERCO", name="Peer Test Co", sector="IT"))

    d1 = dt.date(2026, 7, 1)
    d2 = dt.date(2026, 7, 2)

    db.query(IndexHistory).filter(
        IndexHistory.index_name == "NIFTY500", IndexHistory.date.in_([d1, d2])
    ).delete()
    db.query(PriceHistory).filter(
        PriceHistory.symbol.in_([SYM, "PEERCO"]), PriceHistory.date.in_([d1, d2])
    ).delete()

    db.add_all(
        [
            PriceHistory(symbol=SYM, date=d1, close=100.0, volume=1000),
            PriceHistory(symbol=SYM, date=d2, close=110.0, volume=1200),
            PriceHistory(symbol="PEERCO", date=d1, close=50.0, volume=500),
            PriceHistory(symbol="PEERCO", date=d2, close=60.0, volume=600),
            IndexHistory(index_name="NIFTY500", date=d1, close=20000.0),
            IndexHistory(index_name="NIFTY500", date=d2, close=21000.0),
        ]
    )
    db.commit()

    res = price_series.build_rebased_compare_series(
        db, [SYM, "PEERCO"], range_key="1y", include_benchmark=False
    )
    assert len(res["timeline"]) == 2
    assert res["timeline"][0]["date"] == "2026-07-01"
    assert res["timeline"][0][SYM] == 100.0
    assert res["timeline"][1][SYM] == 110.0
    assert res["timeline"][0]["PEERCO"] == 100.0
    assert res["timeline"][1]["PEERCO"] == 120.0
    assert res["returns"][SYM] == 10.0
    assert res["returns"]["PEERCO"] == 20.0


def test_build_rebased_compare_series_empty(db: Session) -> None:
    res = price_series.build_rebased_compare_series(
        db, ["EMPTY1", "EMPTY2"], range_key="1y", include_benchmark=False
    )
    assert res["timeline"] == []
    assert res["returns"] == {}
