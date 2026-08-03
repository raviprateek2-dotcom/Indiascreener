"""
Home page / market discovery -- BUILD_PLAN.md Prompt 6.

The recurring concern here is the same one as the rest of the product:
a missing number must never render as a real one. On a heatmap that
matters more than usual, because an unpriced tile and a flat tile look
identical unless the code is careful to distinguish them.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.content import IpoData
from app.models.market_pulse import Commodity, SnapshotCache
from app.services import market_pulse


def _row(symbol: str, close: float | None, prev_close: float | None, **extra: object) -> dict:
    """A row shaped like the screener snapshot's output."""
    return {
        "symbol": symbol,
        "name": f"{symbol} Ltd",
        "sector": "IT",
        "close": close,
        "prev_close": prev_close,
        "market_cap": 1.0e12,
        **extra,
    }


def test_day_change_is_computed_from_our_own_prices() -> None:
    tiles = market_pulse.build_heatmap([_row("ZQA", 110.0, 100.0)])
    assert tiles[0]["day_change_pct"] == 10.0


def test_unpriced_tile_is_none_not_zero() -> None:
    # A flat day and an unknown day must not look the same.
    tiles = market_pulse.build_heatmap(
        [
            _row("ZQFLAT", 100.0, 100.0),
            _row("ZQNOPRICE", None, 100.0),
            _row("ZQNOPREV", 100.0, None),
        ]
    )
    by_symbol = {t["symbol"]: t["day_change_pct"] for t in tiles}
    assert by_symbol["ZQFLAT"] == 0.0
    assert by_symbol["ZQNOPRICE"] is None
    assert by_symbol["ZQNOPREV"] is None


def test_zero_previous_close_does_not_divide_by_zero() -> None:
    tiles = market_pulse.build_heatmap([_row("ZQZERO", 100.0, 0.0)])
    assert tiles[0]["day_change_pct"] is None


def test_heatmap_keeps_unpriced_companies_as_tiles() -> None:
    # Dropping them would silently show fewer than 100 tiles.
    tiles = market_pulse.build_heatmap([_row("ZQA", 110.0, 100.0), _row("ZQB", None, None)])
    assert len(tiles) == 2


def test_movers_rank_by_day_change_and_exclude_unpriced() -> None:
    movers = market_pulse.build_movers(
        [
            _row("ZQUP", 110.0, 100.0),  # +10%
            _row("ZQMID", 102.0, 100.0),  # +2%
            _row("ZQDOWN", 90.0, 100.0),  # -10%
            _row("ZQUNKNOWN", None, None),
        ],
        limit=2,
    )
    assert [m["symbol"] for m in movers["gainers"]] == ["ZQUP", "ZQMID"]
    # Losers read worst-first, not least-bad-first.
    assert movers["losers"][0]["symbol"] == "ZQDOWN"
    # An unknown mover is not a flat one -- it is ranked in neither list.
    ranked_symbols = {m["symbol"] for m in movers["gainers"] + movers["losers"]}
    assert "ZQUNKNOWN" not in ranked_symbols
    assert movers["ranked_from"] == 3
    assert movers["total"] == 4


def test_movers_on_empty_snapshot_returns_empty_lists() -> None:
    movers = market_pulse.build_movers([])
    assert movers["gainers"] == []
    assert movers["losers"] == []


def test_pulse_reports_each_section_separately(db: Session) -> None:
    # One job ingests all five, but they can fail individually -- a
    # single page-level timestamp would overstate freshness.
    now = dt.datetime.now(dt.UTC)
    db.add(
        SnapshotCache(
            type="trending",
            data_json={"top_gainers": [{"ticker_id": "ZQA"}], "top_losers": []},
            refreshed_at=now,
        )
    )
    db.commit()

    pulse = market_pulse.build_market_pulse(db)
    assert pulse["trending"]["available"] is True
    assert pulse["trending"]["refreshed_at"] is not None
    assert pulse["trending"]["data"]["top_gainers"][0]["ticker_id"] == "ZQA"
    # Sections that were never ingested say so rather than looking empty.
    assert pulse["shockers"]["available"] is False
    assert pulse["shockers"]["data"] is None


def test_ipos_split_by_stored_status(db: Session) -> None:
    db.add_all(
        [
            IpoData(company_name="ZQ Upcoming Ltd", status="upcoming", price_band="100-110"),
            IpoData(company_name="ZQ Listed Ltd", status="listed"),
        ]
    )
    db.commit()

    ipos = market_pulse.build_ipos(db)

    # Asserted by membership, not equality: real IPO rows are already
    # committed outside the test transaction (same as the seeded Nifty
    # 100 constituents), so any assertion about the *whole* list is a
    # time bomb -- exactly the failure fixed in test_screener_api.py.
    upcoming = {i["company_name"]: i for i in ipos["upcoming"]}
    listed = {i["company_name"]: i for i in ipos["listed"]}

    assert "ZQ Upcoming Ltd" in upcoming
    assert "ZQ Listed Ltd" in listed
    # Split by status, so neither leaks into the other bucket.
    assert "ZQ Upcoming Ltd" not in listed
    assert "ZQ Listed Ltd" not in upcoming

    assert upcoming["ZQ Upcoming Ltd"]["price_band"] == "100-110"
    # Unlinked IPOs carry a null symbol, so the UI links only where a
    # real company page exists.
    assert upcoming["ZQ Upcoming Ltd"]["symbol"] is None


def test_commodities_return_only_the_latest_row_per_symbol(db: Session) -> None:
    older = dt.datetime(2026, 8, 1, tzinfo=dt.UTC)
    newer = dt.datetime(2026, 8, 3, tzinfo=dt.UTC)
    db.add_all(
        [
            Commodity(commodity_symbol="ZQGOLD", timestamp=older, price=100.0),
            Commodity(commodity_symbol="ZQGOLD", timestamp=newer, price=105.0),
        ]
    )
    db.commit()

    commodities = {c["symbol"]: c for c in market_pulse.build_commodities(db)}
    assert commodities["ZQGOLD"]["price"] == 105.0
    assert commodities["ZQGOLD"]["as_of"].startswith("2026-08-03")


def test_heatmap_endpoint_reports_how_many_tiles_are_priced(client: TestClient) -> None:
    resp = client.get("/market/heatmap")
    assert resp.status_code == 200
    body = resp.json()
    assert "tiles" in body
    assert body["priced"] <= body["count"]
    assert body["disclaimer"]  # CLAUDE.md rule 4


def test_every_market_endpoint_carries_the_disclaimer(client: TestClient) -> None:
    for path in ("/market/heatmap", "/market/movers", "/market/pulse", "/market/ipos"):
        resp = client.get(path)
        assert resp.status_code == 200, path
        assert resp.json()["disclaimer"], path
    # Commodities nests differently but must still carry it.
    assert client.get("/market/commodities").json()["disclaimer"]
