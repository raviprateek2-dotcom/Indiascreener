"""
Mutual funds read layer -- BUILD_PLAN.md Prompt 6.

The centre of gravity is `star_rating`. BUILD_PLAN requires it be
labelled everywhere as a backward-looking performance classification
rather than a recommendation; these tests pin that the label travels
*with* the number structurally, so no consumer can render one without
the other.

Assertions are by membership where they touch the database -- real
ingested funds exist outside the test transaction.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.funds import MutualFund, NavHistory, Returns
from app.services import funds as funds_service


def _seed_fund(db: Session, name: str, scheme_type: str = "ZQ Equity") -> MutualFund:
    fund = MutualFund(
        scheme_name=name, scheme_type=scheme_type, isin=f"ZQ{abs(hash(name)) % 10**10:010d}"
    )
    db.add(fund)
    db.commit()
    return fund


def test_star_rating_carries_its_own_basis(db: Session) -> None:
    fund = _seed_fund(db, "ZQ Alpha Growth Fund")
    db.add(Returns(fund_id=fund.id, as_of_date=dt.date(2026, 8, 1), return_1y=12.5, star_rating=4))
    db.commit()

    detail = funds_service.build_fund_detail(db, fund.id)
    assert detail is not None
    rating = detail["star_rating"]
    # Structural, not a frontend convention: the number cannot be read
    # without the qualification.
    assert rating["value"] == 4
    assert rating["max"] == 5
    assert "not a recommendation" in rating["basis"]
    assert "backward-looking" in rating["basis"].lower()


def test_unrated_fund_is_none_not_zero_stars(db: Session) -> None:
    # A 1-star rating is a real (poor) classification; no rating at all
    # is a different statement and must not collapse into it.
    fund = _seed_fund(db, "ZQ Unrated Fund")
    db.add(Returns(fund_id=fund.id, as_of_date=dt.date(2026, 8, 1), star_rating=None))
    db.commit()

    detail = funds_service.build_fund_detail(db, fund.id)
    assert detail is not None
    assert detail["star_rating"] is None


def test_fund_with_no_returns_row_reports_nulls_not_zeros(db: Session) -> None:
    fund = _seed_fund(db, "ZQ No Returns Fund")
    detail = funds_service.build_fund_detail(db, fund.id)
    assert detail is not None
    assert detail["return_1y"] is None
    assert detail["star_rating"] is None
    assert detail["as_of_date"] is None


def test_latest_returns_row_wins(db: Session) -> None:
    fund = _seed_fund(db, "ZQ Multi Returns Fund")
    db.add_all(
        [
            Returns(fund_id=fund.id, as_of_date=dt.date(2026, 1, 1), return_1y=5.0, star_rating=2),
            Returns(fund_id=fund.id, as_of_date=dt.date(2026, 8, 1), return_1y=15.0, star_rating=5),
        ]
    )
    db.commit()

    detail = funds_service.build_fund_detail(db, fund.id)
    assert detail is not None
    assert detail["return_1y"] == 15.0
    assert detail["star_rating"]["value"] == 5


def test_unknown_fund_returns_none(db: Session) -> None:
    assert funds_service.build_fund_detail(db, -1) is None


def test_search_matches_case_insensitively(db: Session) -> None:
    _seed_fund(db, "ZQ Bluechip Opportunities Fund")
    result = funds_service.search_funds(db, "bluechip opportun")
    names = {r["scheme_name"] for r in result["results"]}
    assert "ZQ Bluechip Opportunities Fund" in names


def test_empty_search_returns_nothing_rather_than_everything(db: Session) -> None:
    _seed_fund(db, "ZQ Should Not Appear Fund")
    for query in ("", "   "):
        result = funds_service.search_funds(db, query)
        assert result["results"] == []
        assert result["returned"] == 0


def test_search_results_carry_the_labelled_rating(db: Session) -> None:
    fund = _seed_fund(db, "ZQ Rated Search Fund")
    db.add(Returns(fund_id=fund.id, as_of_date=dt.date(2026, 8, 1), star_rating=3))
    db.commit()

    result = funds_service.search_funds(db, "ZQ Rated Search")
    match = next(r for r in result["results"] if r["scheme_name"] == "ZQ Rated Search Fund")
    assert match["star_rating"]["basis"]


def test_categories_report_counts_and_unclassified(db: Session) -> None:
    _seed_fund(db, "ZQ Cat One Fund", scheme_type="ZQ Category Alpha")
    _seed_fund(db, "ZQ Cat Two Fund", scheme_type="ZQ Category Alpha")
    unclassified = MutualFund(scheme_name="ZQ Uncategorised Fund", scheme_type=None)
    db.add(unclassified)
    db.commit()

    result = funds_service.list_categories(db)
    by_type = {c["scheme_type"]: c["count"] for c in result["categories"]}
    assert by_type["ZQ Category Alpha"] == 2
    # Funds with no scheme type are unreachable by category browsing, so
    # their existence is reported rather than hidden.
    assert result["unclassified"] >= 1


def test_list_by_category_filters(db: Session) -> None:
    _seed_fund(db, "ZQ In Category Fund", scheme_type="ZQ Category Beta")
    _seed_fund(db, "ZQ Other Category Fund", scheme_type="ZQ Category Gamma")

    result = funds_service.list_by_category(db, "ZQ Category Beta")
    names = {r["scheme_name"] for r in result["results"]}
    assert "ZQ In Category Fund" in names
    assert "ZQ Other Category Fund" not in names


def test_nav_history_is_ascending_and_windowed(db: Session) -> None:
    fund = _seed_fund(db, "ZQ Nav History Fund")
    db.add_all(
        [
            NavHistory(fund_id=fund.id, date=dt.date(2019, 1, 1), nav=10.0),  # outside 5y
            NavHistory(fund_id=fund.id, date=dt.date(2026, 7, 1), nav=20.0),
            NavHistory(fund_id=fund.id, date=dt.date(2026, 8, 1), nav=21.0),
        ]
    )
    db.commit()

    detail = funds_service.build_fund_detail(db, fund.id, today=dt.date(2026, 8, 3))
    assert detail is not None
    assert [p["date"] for p in detail["nav_history"]] == ["2026-07-01", "2026-08-01"]
    assert detail["nav_points"] == 2


def test_fund_endpoints_carry_the_disclaimer(client: TestClient, db: Session) -> None:
    fund = _seed_fund(db, "ZQ Endpoint Fund")
    for path in ("/funds/search?q=ZQ", "/funds/categories", f"/funds/{fund.id}"):
        resp = client.get(path)
        assert resp.status_code == 200, path
        assert resp.json()["disclaimer"], path  # CLAUDE.md rule 4


def test_fund_endpoint_404s_for_unknown_id(client: TestClient) -> None:
    assert client.get("/funds/-1").status_code == 404


def test_list_top_performers_for_periods(db: Session) -> None:
    f1 = _seed_fund(db, "ZQ Top Fund A")
    f2 = _seed_fund(db, "ZQ Top Fund B")
    db.add_all(
        [
            Returns(
                fund_id=f1.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=888.0,
                return_3y=555.0,
                return_5y=333.0,
            ),
            Returns(
                fund_id=f2.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=999.0,
                return_3y=666.0,
                return_5y=444.0,
            ),
        ]
    )
    db.commit()

    res_1y = funds_service.list_top_performers(db, period="1y", limit=10)
    assert res_1y["period"] == "1y"
    assert len(res_1y["results"]) >= 2
    # Verify ordering descending by 1y return
    top_1y = [
        r for r in res_1y["results"] if r["scheme_name"] in ("ZQ Top Fund A", "ZQ Top Fund B")
    ]
    assert len(top_1y) == 2
    assert top_1y[0]["scheme_name"] == "ZQ Top Fund B"
    assert top_1y[1]["scheme_name"] == "ZQ Top Fund A"

    # Test invalid period falls back to 1y
    res_invalid = funds_service.list_top_performers(db, period="invalid_period", limit=10)
    assert res_invalid["period"] == "1y"


def test_build_fund_category_comparison_with_peers(db: Session) -> None:
    cat = "ZQ Peer Test Category"
    target = _seed_fund(db, "ZQ Target Fund", scheme_type=cat)
    p1 = _seed_fund(db, "ZQ Peer 1", scheme_type=cat)
    p2 = _seed_fund(db, "ZQ Peer 2", scheme_type=cat)
    p3 = _seed_fund(db, "ZQ Peer 3", scheme_type=cat)

    db.add_all(
        [
            Returns(
                fund_id=target.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=18.0,
                return_3y=14.0,
                star_rating=4,
            ),
            Returns(
                fund_id=p1.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=10.0,
                return_3y=12.0,
                star_rating=3,
            ),
            Returns(
                fund_id=p2.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=15.0,
                return_3y=16.0,
                star_rating=3,
            ),
            Returns(
                fund_id=p3.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=22.0,
                return_3y=11.0,
                star_rating=5,
            ),
        ]
    )
    db.commit()

    comparisons = funds_service.build_fund_category_comparison(db, target)
    assert len(comparisons) > 0
    comp_1y = next(c for c in comparisons if c["metric"] == "return_1y")
    assert comp_1y["value"] == 18.0
    assert comp_1y["peer_count"] == 3
    # 2 peers (10.0, 15.0) are below 18.0, so percentile is (2/3)*100 = 66.67%
    assert round(comp_1y["percentile"], 1) == 66.7
    assert comp_1y["peer_median"] == 15.0


def test_compare_funds_multi_scheme(db: Session) -> None:
    f1 = _seed_fund(db, "ZQ Compare Fund 1")
    f2 = _seed_fund(db, "ZQ Compare Fund 2")
    db.add_all(
        [
            Returns(fund_id=f1.id, as_of_date=dt.date(2026, 8, 1), return_1y=14.0, star_rating=4),
            Returns(fund_id=f2.id, as_of_date=dt.date(2026, 8, 1), return_1y=19.0, star_rating=5),
        ]
    )
    db.commit()

    res = funds_service.compare_funds(db, [f1.id, f2.id])
    assert res["count"] == 2
    assert len(res["funds"]) == 2
    assert res["funds"][0]["scheme_name"] in ("ZQ Compare Fund 1", "ZQ Compare Fund 2")

    # Empty and invalid IDs
    assert funds_service.compare_funds(db, []) == {"funds": [], "count": 0}
    assert funds_service.compare_funds(db, [-999])["count"] == 0


def test_sorting_and_null_handling(db: Session) -> None:
    cat = "ZQ Sort Category"
    f1 = _seed_fund(db, "ZQ Sort Alpha", scheme_type=cat)
    f2 = _seed_fund(db, "ZQ Sort Beta", scheme_type=cat)
    f3 = _seed_fund(db, "ZQ Sort Gamma", scheme_type=cat)
    db.add_all(
        [
            Returns(
                fund_id=f1.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=25.0,
                return_3y=12.0,
                star_rating=5,
            ),
            Returns(
                fund_id=f2.id,
                as_of_date=dt.date(2026, 8, 1),
                return_1y=10.0,
                return_3y=20.0,
                star_rating=3,
            ),
            # f3 has no returns row (tests nulls last)
        ]
    )
    db.commit()

    # Search with sort
    search_res = funds_service.search_funds(db, "ZQ Sort", sort="return_1y")
    matched = [r for r in search_res["results"] if r["scheme_name"].startswith("ZQ Sort")]
    assert len(matched) >= 2
    assert matched[0]["scheme_name"] == "ZQ Sort Alpha"

    # Category with sort
    cat_res = funds_service.list_by_category(db, cat, sort="return_3y")
    assert cat_res["returned"] == 3
    assert cat_res["results"][0]["scheme_name"] == "ZQ Sort Beta"
    assert cat_res["results"][2]["scheme_name"] == f3.scheme_name
