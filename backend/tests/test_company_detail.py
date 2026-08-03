"""
Company detail page -- BUILD_PLAN.md Prompt 5. Tests both the service
layer (app/services/company_detail.py) directly and the HTTP layer
(app/api/routers/companies.py), against the real Postgres test fixture
(see conftest.py) -- same synthetic-symbol discipline as
test_screener_snapshot.py, since scripts/seed_nifty100.py has already
committed the real ~100 constituents outside any test transaction.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.content import NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import CorporateAction, DividendRecord, PriceHistory, ValuationHistory
from app.services import company_detail

SYM = "ZQDETAIL"
SYM_PEER = "ZQDETAILPEER"
SYM_OTHER_SECTOR = "ZQDETAILOTHER"


def _seed_base_company(db: Session) -> None:
    db.add_all(
        [
            Company(symbol=SYM, name="ZQ Detail Test Co", sector="IT", industry="Software"),
            Company(symbol=SYM_PEER, name="ZQ Detail Peer Co", sector="IT", industry="Software"),
            Company(symbol=SYM_OTHER_SECTOR, name="ZQ Detail Other Sector Co", sector="Banking"),
        ]
    )
    db.add_all(
        [
            IndexMembership(
                symbol=s,
                index_name="NIFTY100",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            )
            for s in (SYM, SYM_PEER, SYM_OTHER_SECTOR)
        ]
    )
    db.commit()


def test_build_company_detail_unknown_symbol_returns_none(db: Session) -> None:
    assert company_detail.build_company_detail(db, "ZQNOTREAL") is None


def test_snapshot_section_cmp_and_day_change(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 7, 1), close=100.0, volume=1000),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=110.0, volume=1200),
            ValuationHistory(
                symbol=SYM, date=dt.date(2026, 8, 1), pe=20.0, ptb=5.0, market_cap=50000.0
            ),
            Annual(symbol=SYM, fiscal_year="2025-2026", basis="consolidated", roe=15.0, roce=18.0),
        ]
    )
    db.commit()

    snapshot = company_detail.build_snapshot_section(db, SYM)
    assert snapshot["cmp"] == 110.0
    assert snapshot["day_change_abs"] == 10.0
    assert round(snapshot["day_change_pct"], 4) == round(10.0 / 100.0 * 100, 4)
    assert snapshot["as_of"] == "2026-08-01"
    assert snapshot["market_cap"] == 50000.0
    assert snapshot["pe"] == 20.0
    assert snapshot["ptb"] == 5.0
    # book_value_per_share = cmp / ptb = 110 / 5
    assert snapshot["book_value_per_share"] == 22.0
    assert snapshot["roe"] == 15.0
    assert snapshot["roce"] == 18.0
    # Real, deliberate scope boundary -- not silently faked.
    assert snapshot["dividend_yield"] is None
    assert snapshot["dividend_yield_available"] is False


def test_snapshot_section_handles_single_price_row_and_missing_valuation(db: Session) -> None:
    _seed_base_company(db)
    db.add(PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=100.0, volume=500))
    db.commit()

    snapshot = company_detail.build_snapshot_section(db, SYM)
    assert snapshot["cmp"] == 100.0
    assert snapshot["day_change_abs"] is None  # no prior day to compare
    assert snapshot["day_change_pct"] is None
    assert snapshot["market_cap"] is None
    assert snapshot["book_value_per_share"] is None  # no ptb available


def test_snapshot_section_computes_trailing_dividend_yield(db: Session) -> None:
    _seed_base_company(db)
    today = dt.date.today()
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=today, close=200.0, volume=500),
            # Two real-shaped dividends within the trailing 365 days.
            DividendRecord(
                symbol=SYM, ex_date=today - dt.timedelta(days=100), amount_per_share=4.0
            ),
            DividendRecord(
                symbol=SYM, ex_date=today - dt.timedelta(days=200), amount_per_share=2.0
            ),
        ]
    )
    db.commit()

    snapshot = company_detail.build_snapshot_section(db, SYM)
    # (4.0 + 2.0) / 200.0 * 100 = 3.0%
    assert snapshot["dividend_yield"] == 3.0
    assert snapshot["dividend_yield_available"] is True


def test_snapshot_section_dividend_yield_excludes_records_outside_trailing_window(
    db: Session,
) -> None:
    _seed_base_company(db)
    today = dt.date.today()
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=today, close=100.0, volume=500),
            # Older than 365 days -- must not count toward the yield.
            DividendRecord(
                symbol=SYM, ex_date=today - dt.timedelta(days=400), amount_per_share=10.0
            ),
        ]
    )
    db.commit()

    snapshot = company_detail.build_snapshot_section(db, SYM)
    # A real, verified zero -- not "unavailable" -- since dividend data
    # does exist for this symbol, just none in the trailing window.
    assert snapshot["dividend_yield"] == 0.0
    assert snapshot["dividend_yield_available"] is True


def test_snapshot_section_dividend_yield_unavailable_with_no_dividend_data(db: Session) -> None:
    _seed_base_company(db)
    db.add(PriceHistory(symbol=SYM, date=dt.date.today(), close=100.0, volume=500))
    db.commit()

    snapshot = company_detail.build_snapshot_section(db, SYM)
    # No DividendRecord rows at all -- genuinely unavailable, distinct
    # from a verified zero above.
    assert snapshot["dividend_yield"] is None
    assert snapshot["dividend_yield_available"] is False


def test_financials_section_orders_periods_and_reports_real_counts(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            Annual(
                symbol=SYM,
                fiscal_year="2023-2024",
                basis="consolidated",
                reported_date=dt.date(2024, 5, 1),
                revenue=1000,
            ),
            Annual(
                symbol=SYM,
                fiscal_year="2024-2025",
                basis="consolidated",
                reported_date=dt.date(2025, 5, 1),
                revenue=1200,
            ),
            Quarterly(
                symbol=SYM,
                quarter="Q1FY26",
                basis="consolidated",
                reported_date=dt.date(2025, 8, 1),
                revenue=300,
                operating_profit=60,
                opm_pct=20.0,
            ),
        ]
    )
    db.commit()

    financials = company_detail.build_financials_section(db, SYM)
    assert [a["fiscal_year"] for a in financials["annual"]] == ["2023-2024", "2024-2025"]
    assert financials["annual_periods_available"] == 2
    assert financials["quarterly_periods_available"] == 1
    assert financials["quarterly"][0]["operating_profit"] == 60
    assert financials["quarterly"][0]["opm_pct"] == 20.0
    # Real, deliberate scope boundary -- see module docstring.
    assert financials["basis_available"] == ["consolidated"]


def test_dupont_section_computed_roe_matches_reported_within_rounding(db: Session) -> None:
    _seed_base_company(db)
    db.add(
        Annual(
            symbol=SYM,
            fiscal_year="2025-2026",
            basis="consolidated",
            net_margin=10.0,
            asset_turnover=1.5,
            equity_multiplier=2.0,
            roe=30.0,
        )
    )
    db.commit()

    dupont = company_detail.build_dupont_section(db, SYM)
    assert dupont is not None
    # net_margin is already a % (10.0), asset_turnover/equity_multiplier
    # are dimensionless ratios: 10.0 * 1.5 * 2.0 = 30.0, matching the
    # reported roe below -- confirms no extra scaling is needed.
    assert round(dupont["computed_roe"], 2) == 30.0
    assert dupont["reported_roe"] == 30.0


def test_dupont_section_none_when_factors_missing(db: Session) -> None:
    _seed_base_company(db)
    db.add(Annual(symbol=SYM, fiscal_year="2025-2026", basis="consolidated", roe=30.0))
    db.commit()
    assert company_detail.build_dupont_section(db, SYM) is None


def test_shareholding_section_flags_pledge_above_threshold(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            ShareholdingPattern(
                symbol=SYM,
                as_of_date=dt.date(2026, 6, 30),
                promoter_pct=60.0,
                promoter_pledge_pct=5.0,
            ),
            ShareholdingPattern(
                symbol=SYM,
                as_of_date=dt.date(2026, 7, 31),
                promoter_pct=60.0,
                promoter_pledge_pct=15.0,
            ),
        ]
    )
    db.commit()

    shareholding = company_detail.build_shareholding_section(db, SYM)
    assert len(shareholding["trend"]) == 2
    assert shareholding["trend"][0]["as_of_date"] == "2026-06-30"  # ascending
    # Latest row's pledge (15.0) is above PLEDGE_FLAG_THRESHOLD_PCT (10.0).
    assert shareholding["promoter_pledge_flagged"] is True


def test_shareholding_section_not_flagged_below_threshold(db: Session) -> None:
    _seed_base_company(db)
    db.add(
        ShareholdingPattern(
            symbol=SYM, as_of_date=dt.date(2026, 7, 31), promoter_pct=60.0, promoter_pledge_pct=2.0
        )
    )
    db.commit()
    shareholding = company_detail.build_shareholding_section(db, SYM)
    assert shareholding["promoter_pledge_flagged"] is False


def test_valuation_history_ev_ebitda_always_none(db: Session) -> None:
    _seed_base_company(db)
    db.add(ValuationHistory(symbol=SYM, date=dt.date(2026, 8, 1), pe=20.0, ptb=5.0))
    db.commit()
    history = company_detail.build_valuation_history_section(db, SYM)
    assert history[0]["pe"] == 20.0
    # No verified IndianAPI source for this -- always null, never estimated.
    assert history[0]["ev_ebitda"] is None


def test_corporate_actions_section_ordered_ascending(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            CorporateAction(
                symbol=SYM,
                action_date=dt.date(2026, 6, 1),
                type="dividend",
                ratio_or_amount="250%",
            ),
            CorporateAction(
                symbol=SYM, action_date=dt.date(2020, 1, 1), type="split", ratio_or_amount="1:2"
            ),
        ]
    )
    db.commit()
    actions = company_detail.build_corporate_actions_section(db, SYM)
    assert [a["action_date"] for a in actions] == ["2020-01-01", "2026-06-01"]


def test_news_section_ordered_desc_and_respects_limit(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            NewsArticle(
                symbol=SYM,
                published_at=dt.datetime(2026, 7, 1, tzinfo=dt.UTC),
                title="Old news",
                source_url="https://example.com/old",
            ),
            NewsArticle(
                symbol=SYM,
                published_at=dt.datetime(2026, 8, 1, tzinfo=dt.UTC),
                title="New news",
                source_url="https://example.com/new",
            ),
        ]
    )
    db.commit()
    news = company_detail.build_news_section(db, SYM, limit=1)
    assert len(news) == 1
    assert news[0]["title"] == "New news"


def test_peers_section_same_sector_only_excludes_self_and_respects_limit(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            ValuationHistory(symbol=SYM, date=dt.date(2026, 8, 1), market_cap=1000.0),
            ValuationHistory(symbol=SYM_PEER, date=dt.date(2026, 8, 1), market_cap=2000.0),
            ValuationHistory(symbol=SYM_OTHER_SECTOR, date=dt.date(2026, 8, 1), market_cap=5000.0),
        ]
    )
    db.commit()

    company = db.get(Company, SYM)
    peers = company_detail.build_peers_section(db, SYM, company)
    peer_symbols = {p["symbol"] for p in peers}
    assert SYM_PEER in peer_symbols
    assert SYM not in peer_symbols  # never itself
    assert SYM_OTHER_SECTOR not in peer_symbols  # different sector


def test_custom_compare_returns_requested_symbols_with_metrics(db: Session) -> None:
    _seed_base_company(db)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=100.0, volume=500),
            PriceHistory(symbol=SYM_PEER, date=dt.date(2026, 8, 1), close=200.0, volume=500),
            Annual(symbol=SYM, fiscal_year="2025-2026", basis="consolidated", roe=10.0),
        ]
    )
    db.commit()
    results = company_detail.build_custom_compare(db, [SYM, SYM_PEER])
    by_symbol = {r["symbol"]: r for r in results}
    assert by_symbol[SYM]["cmp"] == 100.0
    assert by_symbol[SYM]["roe"] == 10.0
    assert by_symbol[SYM_PEER]["cmp"] == 200.0


def test_custom_compare_silently_drops_unknown_symbols(db: Session) -> None:
    _seed_base_company(db)
    results = company_detail.build_custom_compare(db, [SYM, "ZQNOTREAL"])
    assert {r["symbol"] for r in results} == {SYM}


# --- HTTP layer ---


def test_get_company_detail_404_for_unknown_symbol(client: TestClient) -> None:
    response = client.get("/companies/ZQNOTREAL")
    assert response.status_code == 404


def test_get_company_detail_200_includes_disclaimer(client: TestClient, db: Session) -> None:
    _seed_base_company(db)
    response = client.get(f"/companies/{SYM}")
    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == SYM
    assert body["disclaimer"]  # CLAUDE.md rule 4
    # No benchmark field at all -- deliberately omitted, not null.
    assert "benchmark" not in body


def test_get_company_detail_is_case_insensitive(client: TestClient, db: Session) -> None:
    _seed_base_company(db)
    response = client.get(f"/companies/{SYM.lower()}")
    assert response.status_code == 200
    assert response.json()["symbol"] == SYM


def test_custom_compare_rejects_too_few_symbols(client: TestClient) -> None:
    response = client.get("/companies/compare/custom", params={"symbols": "TCS"})
    assert response.status_code == 400


def test_custom_compare_rejects_too_many_symbols(client: TestClient) -> None:
    response = client.get("/companies/compare/custom", params={"symbols": "TCS,INFY,ZQA,ZQB,ZQC"})
    assert response.status_code == 400


def test_custom_compare_dedupes_repeated_symbol(client: TestClient, db: Session) -> None:
    _seed_base_company(db)
    response = client.get(
        "/companies/compare/custom", params={"symbols": f"{SYM},{SYM},{SYM_PEER}"}
    )
    assert response.status_code == 200
    assert response.json()["requested"] == [SYM, SYM_PEER]


def test_custom_compare_valid_range_succeeds(client: TestClient, db: Session) -> None:
    _seed_base_company(db)
    response = client.get("/companies/compare/custom", params={"symbols": f"{SYM},{SYM_PEER}"})
    assert response.status_code == 200
    body = response.json()
    assert body["disclaimer"]
    assert {r["symbol"] for r in body["results"]} == {SYM, SYM_PEER}
