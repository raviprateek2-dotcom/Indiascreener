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

from app.models.content import IpoData, NewsArticle
from app.models.core import Company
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
    #
    # This test owns the table for its duration. `snapshot_cache.type` is
    # UNIQUE and the worker ingests exactly these type values, so a bare
    # insert collides the moment a real ingestion run has happened, and
    # asserting a section is *absent* only holds while nothing has
    # ingested it. Clearing first makes both halves depend on what this
    # test put there rather than on what the live database happens to
    # hold; the fixture's savepoint rollback restores the real rows.
    db.query(SnapshotCache).delete()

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
            IpoData(
                company_name="ZQ Upcoming Ltd",
                status="upcoming",
                price_band="100-110",
                open_date=dt.date(2020, 1, 1),
            ),
            IpoData(company_name="ZQ Listed Ltd", status="listed", close_date=dt.date(2099, 1, 1)),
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

    commodities = {c["symbol"]: c for c in market_pulse.build_commodities(db)["commodities"]}
    # build_commodities groups by symbol with a "contracts" list — each contract
    # carries its own price. Since we inserted only two timestamps and the
    # "newer" one is picked, there's exactly one contract for ZQGOLD.
    assert commodities["ZQGOLD"]["contracts"][0]["price"] == 105.0
    assert commodities["ZQGOLD"]["contracts"][0]["as_of"].startswith("2026-08-03")


# Briefing fixtures are dated ahead of real ingested news on purpose.
# content.news_articles holds genuinely recent rows committed outside the
# test transaction, and the briefing returns only the newest few -- so
# fixtures dated "now" would be crowded out by real headlines and the
# test would fail on a day the ingestion job ran well. Dating them into
# the future puts the real rows outside the window entirely, which is the
# writing form of conftest.py's rule about not assuming you own a table.
BRIEF_NOW = dt.datetime(2027, 1, 15, 12, tzinfo=dt.UTC)


def _news(db: Session, symbol: str | None, when: dt.datetime, title: str) -> None:
    db.add(
        NewsArticle(
            symbol=symbol,
            published_at=when,
            title=title,
            source_url=f"https://example.com/{title.replace(' ', '-')}",
            source_name="ZQ Wire",
        )
    )


def test_briefing_separates_market_wide_from_company_news(db: Session) -> None:
    # Interleaving them would imply a single ranked feed. They're
    # different kinds of thing and the page labels them differently.
    db.add(Company(symbol="ZQBRIEF", name="ZQ Brief Co", sector="IT"))
    db.commit()
    _news(db, None, BRIEF_NOW - dt.timedelta(hours=2), "ZQ Nifty ends higher")
    _news(db, "ZQBRIEF", BRIEF_NOW - dt.timedelta(hours=1), "ZQ Brief Co wins order")
    db.commit()

    briefing = market_pulse.build_briefing(db, now=BRIEF_NOW)
    assert [a["title"] for a in briefing["market"]] == ["ZQ Nifty ends higher"]
    assert [a["title"] for a in briefing["company"]] == ["ZQ Brief Co wins order"]
    # A market-wide item carries no symbol; that's what makes it one.
    assert briefing["market"][0]["symbol"] is None
    assert briefing["stale"] is False


def test_briefing_orders_by_recency_only(db: Session) -> None:
    """
    "Most relevant" must not become a scored ranking. Any importance or
    sentiment score would be an editorial opinion about securities.
    Recency is a fact about an article.
    """
    _news(db, None, BRIEF_NOW - dt.timedelta(hours=5), "ZQ older market item")
    _news(db, None, BRIEF_NOW - dt.timedelta(hours=1), "ZQ newer market item")
    db.commit()

    titles = [a["title"] for a in market_pulse.build_briefing(db, now=BRIEF_NOW)["market"]]
    assert titles == ["ZQ newer market item", "ZQ older market item"]


def test_briefing_shows_one_article_per_company(db: Session) -> None:
    # Otherwise one company having a busy day fills the whole briefing.
    db.add_all(
        [
            Company(symbol="ZQLOUD", name="ZQ Loud Co", sector="IT"),
            Company(symbol="ZQQUIET", name="ZQ Quiet Co", sector="IT"),
        ]
    )
    db.commit()
    for n in range(4):
        _news(db, "ZQLOUD", BRIEF_NOW - dt.timedelta(minutes=n), f"ZQ loud story {n}")
    _news(db, "ZQQUIET", BRIEF_NOW - dt.timedelta(hours=3), "ZQ quiet story")
    db.commit()

    company = market_pulse.build_briefing(db, now=BRIEF_NOW)["company"]
    assert len([a for a in company if a["symbol"] == "ZQLOUD"]) == 1
    assert "ZQ quiet story" in [a["title"] for a in company]


def test_briefing_falls_back_to_older_news_and_says_so(db: Session) -> None:
    """
    An empty briefing looks like a broken page. Showing the latest we
    have, labelled with its real date, is just true.
    """
    _news(db, None, BRIEF_NOW, "ZQ stale market item")
    db.commit()

    # Far enough ahead that nothing at all -- real or fixture -- is
    # inside the three-day window.
    briefing = market_pulse.build_briefing(db, now=BRIEF_NOW + dt.timedelta(days=400))
    assert briefing["stale"] is True
    assert briefing["market"][0]["title"] == "ZQ stale market item"


def test_briefing_endpoint_carries_the_disclaimer(client: TestClient) -> None:
    resp = client.get("/market/briefing")
    assert resp.status_code == 200
    assert resp.json()["disclaimer"]  # CLAUDE.md rule 4


def test_heatmap_endpoint_reports_how_many_tiles_are_priced(client: TestClient) -> None:
    resp = client.get("/market/heatmap")
    assert resp.status_code == 200
    body = resp.json()
    assert "tiles" in body
    assert body["priced"] <= body["count"]
    assert body["disclaimer"]  # CLAUDE.md rule 4


def test_every_market_endpoint_carries_the_disclaimer(client: TestClient) -> None:
    for path in (
        "/market/heatmap",
        "/market/movers",
        "/market/pulse",
        "/market/ipos",
        "/market/deals",
        "/market/super-investors",
    ):
        resp = client.get(path)
        assert resp.status_code == 200, path
        assert resp.json()["disclaimer"], path
    # Commodities nests differently but must still carry it.
    assert client.get("/market/commodities").json()["disclaimer"]


def test_bulk_block_deals_endpoint(client: TestClient) -> None:
    resp = client.get("/market/deals?limit=10")
    assert resp.status_code == 200
    data = resp.json()
    assert "deals" in data
    assert "summary" in data
    assert "net_institutional_flow_cr" in data["summary"]


def test_build_market_breadth_empty_and_metrics() -> None:
    # Empty rows test
    empty_res = market_pulse.build_market_breadth([])
    assert empty_res["total_stocks"] == 0
    assert empty_res["sentiment_label"] == "Neutral"

    # Multi-stock breadth with advances, declines, moving averages
    rows = [
        {
            "close": 110.0,
            "prev_close": 100.0,
            "sma_50": 95.0,
            "sma_200": 90.0,
            "high_52wk_distance": -1.0,
        },
        {
            "close": 120.0,
            "prev_close": 110.0,
            "sma_50": 100.0,
            "sma_200": 95.0,
            "high_52wk_distance": -0.5,
        },
        {
            "close": 80.0,
            "prev_close": 90.0,
            "sma_50": 85.0,
            "sma_200": 100.0,
            "high_52wk_distance": -40.0,
        },
    ]
    res = market_pulse.build_market_breadth(rows)
    assert res["total_stocks"] == 3
    assert res["advances"] == 2
    assert res["declines"] == 1
    assert res["high_52wk_count"] == 2
    assert res["low_52wk_count"] == 1
    assert res["advance_decline_ratio"] == 2.0


def test_build_heatmap_filtering() -> None:
    rows = [
        {
            "symbol": "ZQA",
            "sector": "IT",
            "close": 100.0,
            "prev_close": 90.0,
            "indices": ["NIFTY50"],
        },
        {
            "symbol": "ZQB",
            "sector": "Auto",
            "close": 200.0,
            "prev_close": 190.0,
            "indices": ["NIFTYNEXT50"],
        },
    ]
    # Index filter
    n50_tiles = market_pulse.build_heatmap(rows, index_filter="NIFTY50")
    assert len(n50_tiles) == 1
    assert n50_tiles[0]["symbol"] == "ZQA"

    # Sector filter
    auto_tiles = market_pulse.build_heatmap(rows, sector_filter="Auto")
    assert len(auto_tiles) == 1
    assert auto_tiles[0]["symbol"] == "ZQB"


def test_build_movers_with_cap_tier_filter() -> None:
    rows = [
        {"symbol": "ZQLARGE", "cap_tier": "Large Cap", "close": 110.0, "prev_close": 100.0},
        {"symbol": "ZQMID", "cap_tier": "Mid Cap", "close": 120.0, "prev_close": 100.0},
        {"symbol": "ZQSMALL", "cap_tier": "Small Cap", "close": 90.0, "prev_close": 100.0},
    ]
    large_movers = market_pulse.build_movers(rows, cap_tier="large")
    assert len(large_movers["gainers"]) == 1
    assert large_movers["gainers"][0]["symbol"] == "ZQLARGE"
    assert large_movers["cap_tier"] == "large"


def test_build_ipos_categories(db: Session) -> None:
    db.add_all(
        [
            IpoData(
                company_name="ZQ IPO Upcoming",
                symbol=None,
                status="upcoming",
                open_date=dt.date.today(),
            ),
            IpoData(
                company_name="ZQ IPO Current",
                symbol=None,
                status="current",
                close_date=dt.date.today(),
            ),
            IpoData(
                company_name="ZQ IPO Listed",
                symbol=None,
                status="listed",
                close_date=dt.date.today(),
            ),
        ]
    )
    db.commit()

    ipos = market_pulse.build_ipos(db)
    assert any(x["company_name"] == "ZQ IPO Upcoming" for x in ipos["upcoming"])
    assert any(x["company_name"] == "ZQ IPO Current" for x in ipos["current"])
    assert any(x["company_name"] == "ZQ IPO Listed" for x in ipos["listed"])
