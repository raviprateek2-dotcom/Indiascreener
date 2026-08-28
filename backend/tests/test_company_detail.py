"""
Company detail page -- BUILD_PLAN.md Prompt 5. Tests both the service
layer (app/services/company_detail.py) directly and the HTTP layer
(app/api/routers/companies.py), against the real Postgres test fixture
(see conftest.py) -- same synthetic-symbol discipline as
test_screener_snapshot.py, since scripts/seed_companies.py has already
committed the real ~250 constituents outside any test transaction.
"""

from __future__ import annotations

import datetime as dt
import re
import uuid as uuid_module

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password
from app.models.content import NewsArticle
from app.models.core import Company, IndexMembership
from app.models.fundamentals import Annual, Quarterly, ShareholdingPattern
from app.models.market_data import CorporateAction, DividendRecord, PriceHistory, ValuationHistory
from app.models.users import Account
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
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            )
            for s in (SYM, SYM_PEER, SYM_OTHER_SECTOR)
        ]
    )
    db.commit()


def test_build_company_detail_unknown_symbol_returns_none(db: Session) -> None:
    assert company_detail.build_company_detail(db, "ZQNOTREAL") is None


def test_cached_detail_falls_through_and_matches_uncached(db: Session, monkeypatch) -> None:
    # With no Redis available the wrapper must still return the correct, fresh
    # result — the cache can only ever make it faster, never wrong/unavailable.
    _seed_base_company(db)
    monkeypatch.setattr(company_detail, "_detail_cache", lambda: None)
    cached = company_detail.build_company_detail_cached(db, SYM, None)
    fresh = company_detail.build_company_detail(db, SYM, None)
    assert cached is not None
    assert set(cached.keys()) == set(fresh.keys())
    assert cached["symbol"] == fresh["symbol"]


def test_cached_detail_bypassed_for_signed_in_user(db: Session, monkeypatch) -> None:
    # A signed-in user has their own key-metrics ordering, so their response is
    # per-user and must be built fresh (never served from the shared cache).
    _seed_base_company(db)
    calls = {"n": 0}
    real = company_detail.build_company_detail

    def spy(dbx, sym, usr=None):
        calls["n"] += 1
        return real(dbx, sym, usr)

    monkeypatch.setattr(company_detail, "build_company_detail", spy)
    # A transient (non-None) user is enough to force the fresh, un-cached path.
    account = Account(email="cachebypass@example.com", password_hash="x")
    company_detail.build_company_detail_cached(db, SYM, account)
    assert calls["n"] == 1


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


def test_peer_percentile_section_empty_when_industry_unknown(db: Session) -> None:
    _seed_base_company(db)
    company = db.get(Company, SYM_OTHER_SECTOR)  # industry left unset in _seed_base_company
    assert company_detail.build_peer_percentile_section(db, SYM_OTHER_SECTOR, company) == []


def test_peer_percentile_section_omits_industry_below_min_peer_count(db: Session) -> None:
    # SYM + SYM_PEER share industry="Software" but that's only 1 real
    # peer -- below MIN_PEER_COUNT_FOR_PERCENTILE (3), so nothing should
    # be computed even though both have real roe data.
    _seed_base_company(db)
    db.add_all(
        [
            Annual(symbol=SYM, fiscal_year="2025-2026", basis="consolidated", roe=10.0),
            Annual(symbol=SYM_PEER, fiscal_year="2025-2026", basis="consolidated", roe=20.0),
        ]
    )
    db.commit()
    company = db.get(Company, SYM)
    assert company_detail.build_peer_percentile_section(db, SYM, company) == []


def test_peer_percentile_section_computes_real_percentile_and_median(db: Session) -> None:
    _seed_base_company(db)
    peer_b, peer_c = "ZQDETAILPEERB", "ZQDETAILPEERC"
    db.add_all(
        [
            Company(symbol=peer_b, name="ZQ Detail Peer B", industry="Software"),
            Company(symbol=peer_c, name="ZQ Detail Peer C", industry="Software"),
            IndexMembership(
                symbol=peer_b,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
            IndexMembership(
                symbol=peer_c,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
        ]
    )
    db.add_all(
        [
            # SYM=10 beats none of its 3 real peers (20, 30, 40) -> 0th
            # percentile; peer median (excluding self) is 30.
            Annual(symbol=SYM, fiscal_year="2025-2026", basis="consolidated", roe=10.0),
            Annual(symbol=SYM_PEER, fiscal_year="2025-2026", basis="consolidated", roe=20.0),
            Annual(symbol=peer_b, fiscal_year="2025-2026", basis="consolidated", roe=30.0),
            Annual(symbol=peer_c, fiscal_year="2025-2026", basis="consolidated", roe=40.0),
        ]
    )
    db.commit()

    company = db.get(Company, SYM)
    result = company_detail.build_peer_percentile_section(db, SYM, company)
    by_metric = {r["metric"]: r for r in result}

    assert "roe" in by_metric
    roe_entry = by_metric["roe"]
    assert roe_entry["value"] == 10.0
    assert roe_entry["peer_median"] == 30.0
    assert roe_entry["percentile"] == 0.0
    assert roe_entry["peer_count"] == 3
    # No metric IndiScreener doesn't already register -- and no
    # composite/blended field of any kind (BUILD_PLAN_V2 Prompt 18 kill
    # criterion: no first-party score reaching a rendered page).
    assert set(by_metric) <= set(company_detail.DEFAULT_KEY_METRICS)
    assert "score" not in result and "composite" not in result


def test_peer_percentile_section_omits_metric_when_self_value_missing(db: Session) -> None:
    _seed_base_company(db)
    peer_b, peer_c = "ZQDETAILPEERB", "ZQDETAILPEERC"
    db.add_all(
        [
            Company(symbol=peer_b, name="ZQ Detail Peer B", industry="Software"),
            Company(symbol=peer_c, name="ZQ Detail Peer C", industry="Software"),
            IndexMembership(
                symbol=peer_b,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
            IndexMembership(
                symbol=peer_c,
                index_name="NIFTY1000",
                effective_from=dt.date(2020, 1, 1),
                effective_to=None,
            ),
        ]
    )
    # Peers have real roe; SYM itself does not -- SYM has no Annual row
    # at all here.
    db.add_all(
        [
            Annual(symbol=SYM_PEER, fiscal_year="2025-2026", basis="consolidated", roe=20.0),
            Annual(symbol=peer_b, fiscal_year="2025-2026", basis="consolidated", roe=30.0),
            Annual(symbol=peer_c, fiscal_year="2025-2026", basis="consolidated", roe=40.0),
        ]
    )
    db.commit()

    company = db.get(Company, SYM)
    result = company_detail.build_peer_percentile_section(db, SYM, company)
    assert "roe" not in {r["metric"] for r in result}


# --- 18b: rule-based factual observations ---


def test_roce_observation_all_years_above_threshold(db: Session) -> None:
    annual_rows = [
        {"fiscal_year": "2023-2024", "roce": 25.0},
        {"fiscal_year": "2024-2025", "roce": 30.0},
        {"fiscal_year": "2025-2026", "roce": 22.0},
    ]
    obs = company_detail._roce_threshold_observation(annual_rows)
    assert obs == (
        "ROCE above 20% in each of the last 3 financial years (2023-2024, 2024-2025, 2025-2026)."
    )


def test_roce_observation_all_years_below_threshold(db: Session) -> None:
    annual_rows = [{"fiscal_year": "2025-2026", "roce": 5.0}]
    obs = company_detail._roce_threshold_observation(annual_rows)
    assert obs == "ROCE below 20% in each of the last 1 financial years (2025-2026)."


def test_roce_observation_mixed_years(db: Session) -> None:
    annual_rows = [
        {"fiscal_year": "2024-2025", "roce": 10.0},
        {"fiscal_year": "2025-2026", "roce": 30.0},
    ]
    obs = company_detail._roce_threshold_observation(annual_rows)
    assert obs == "ROCE above 20% in 1 of the last 2 financial years (2024-2025, 2025-2026)."


def test_roce_observation_none_with_no_real_data(db: Session) -> None:
    rows = [{"fiscal_year": "2025-2026", "roce": None}]
    assert company_detail._roce_threshold_observation(rows) is None


def test_yoy_trend_observation_all_growth(db: Session) -> None:
    annual_rows = [
        {"fiscal_year": "2024-2025", "revenue": 100.0},
        {"fiscal_year": "2025-2026", "revenue": 110.0},
    ]
    obs = company_detail._yoy_trend_observation(annual_rows, "revenue", "Revenue")
    assert obs == "Revenue grew year-on-year in each of the last 1 years."


def test_yoy_trend_observation_all_decline(db: Session) -> None:
    annual_rows = [
        {"fiscal_year": "2023-2024", "revenue": 300.0},
        {"fiscal_year": "2024-2025", "revenue": 200.0},
        {"fiscal_year": "2025-2026", "revenue": 100.0},
    ]
    obs = company_detail._yoy_trend_observation(annual_rows, "revenue", "Revenue")
    assert obs == "Revenue declined year-on-year in each of the last 2 years."


def test_yoy_trend_observation_mixed(db: Session) -> None:
    annual_rows = [
        {"fiscal_year": "2022-2023", "revenue": 100.0},
        {"fiscal_year": "2023-2024", "revenue": 90.0},
        {"fiscal_year": "2024-2025", "revenue": 150.0},
        {"fiscal_year": "2025-2026", "revenue": 140.0},
    ]
    obs = company_detail._yoy_trend_observation(annual_rows, "revenue", "Revenue")
    assert obs == "Revenue declined year-on-year in 2 of the last 3 years."


def test_yoy_trend_observation_none_with_fewer_than_two_real_values(db: Session) -> None:
    assert (
        company_detail._yoy_trend_observation(
            [{"fiscal_year": "2025-2026", "revenue": 100.0}], "revenue", "Revenue"
        )
        is None
    )


def test_promoter_holding_observation_includes_pledge_when_present(db: Session) -> None:
    trend = [{"promoter_pct": 74.2, "promoter_pledge_pct": 0.0}]
    assert company_detail._promoter_holding_observation(trend) == (
        "Promoter holding 74.2%, of which 0.0% pledged."
    )


def test_promoter_holding_observation_notes_missing_pledge_data(db: Session) -> None:
    trend = [{"promoter_pct": 60.0, "promoter_pledge_pct": None}]
    assert company_detail._promoter_holding_observation(trend) == (
        "Promoter holding 60.0% (pledge data not available)."
    )


def test_promoter_holding_observation_none_when_no_trend_rows(db: Session) -> None:
    assert company_detail._promoter_holding_observation([]) is None


def test_debt_to_equity_vs_peers_observation_above_median(db: Session) -> None:
    percentiles = [
        {"metric": "debt_to_equity", "value": 2.4, "peer_median": 0.3},
        {"metric": "roe", "value": 10.0, "peer_median": 8.0},
    ]
    obs = company_detail._debt_to_equity_vs_peers_observation(percentiles, "Information Technology")
    assert obs == "Debt-to-equity 2.40 — above the Information Technology median of 0.30."


def test_debt_to_equity_vs_peers_observation_none_when_metric_absent(db: Session) -> None:
    assert company_detail._debt_to_equity_vs_peers_observation([], "Information Technology") is None


def test_debt_to_equity_vs_peers_observation_none_when_industry_unknown(db: Session) -> None:
    percentiles = [{"metric": "debt_to_equity", "value": 2.4, "peer_median": 0.3}]
    assert company_detail._debt_to_equity_vs_peers_observation(percentiles, None) is None


def test_build_observations_section_omits_rules_with_insufficient_data(db: Session) -> None:
    # No annual rows, no shareholding trend, no peer percentiles at all --
    # every rule should decline to speak rather than emit a fabricated
    # observation from missing data.
    assert company_detail.build_observations_section([], [], [], None) == []


def test_build_observations_section_never_contains_scoring_or_recommendation_language(
    db: Session,
) -> None:
    annual_rows = [
        {"fiscal_year": "2023-2024", "roce": 25.0, "revenue": 100.0, "net_margin": 10.0},
        {"fiscal_year": "2024-2025", "roce": 30.0, "revenue": 90.0, "net_margin": 12.0},
        {"fiscal_year": "2025-2026", "roce": 22.0, "revenue": 120.0, "net_margin": 8.0},
    ]
    shareholding_trend = [{"promoter_pct": 74.2, "promoter_pledge_pct": 12.5}]
    peer_percentiles = [{"metric": "debt_to_equity", "value": 2.4, "peer_median": 0.3}]
    observations = company_detail.build_observations_section(
        annual_rows, shareholding_trend, peer_percentiles, "Information Technology"
    )
    assert len(observations) == 5  # every rule fired
    joined = " ".join(observations).lower()
    banned_words = (
        r"\bbuy\b",
        r"\bsell\b",
        r"\bhold\b",
        r"\bscore\b",
        r"\brating\b",
        r"\brecommend",
    )
    for banned in banned_words:
        assert re.search(banned, joined) is None


def test_get_company_detail_200_includes_observations_and_threshold(
    client: TestClient, db: Session
) -> None:
    _seed_base_company(db)
    response = client.get(f"/companies/{SYM}")
    assert response.status_code == 200
    body = response.json()
    assert body["observations"] == []  # no financial data seeded for SYM
    assert body["roce_observation_threshold_pct"] == 20.0


# --- 19.1: company roster for the command palette ---


def test_list_all_companies_scopes_to_nifty500_index_membership(db: Session) -> None:
    _seed_base_company(db)
    # A company that exists but isn't a current Nifty 250 constituent
    # (no IndexMembership row) must not appear.
    db.add(Company(symbol="ZQNOTINDEX", name="ZQ Not In Index", industry="Software"))
    db.commit()

    roster = company_detail.list_all_companies(db)
    symbols = {c["symbol"] for c in roster}
    assert SYM in symbols
    assert SYM_PEER in symbols
    assert "ZQNOTINDEX" not in symbols


def test_list_all_companies_ordered_alphabetically_by_name(db: Session) -> None:
    _seed_base_company(db)
    roster = company_detail.list_all_companies(db)
    names = [c["name"] for c in roster]
    assert names == sorted(names)


def test_list_companies_endpoint_returns_the_roster(client: TestClient, db: Session) -> None:
    _seed_base_company(db)
    response = client.get("/companies")
    assert response.status_code == 200
    body = response.json()
    symbols = {c["symbol"] for c in body["companies"]}
    assert SYM in symbols


# --- 18c: editable key metrics header ---


def test_key_metrics_section_uses_platform_default_for_anonymous_request(db: Session) -> None:
    _seed_base_company(db)
    db.add(ValuationHistory(symbol=SYM, date=dt.date(2026, 8, 1), pe=15.0, ptb=3.0))
    db.commit()
    detail = company_detail.build_company_detail(db, SYM, user=None)
    metrics_shown = [m["metric"] for m in detail["key_metrics"]]
    assert metrics_shown == company_detail.DEFAULT_KEY_METRICS


def test_key_metrics_section_reflects_a_signed_in_users_selection(db: Session) -> None:
    _seed_base_company(db)
    db.add(ValuationHistory(symbol=SYM, date=dt.date(2026, 8, 1), pe=15.0, ptb=3.0))
    user = Account(
        id=uuid_module.uuid4(),
        email="key-metrics-detail@example.com",
        password_hash=hash_password("irrelevant"),
        created_at=dt.datetime.now(dt.UTC),
        is_active=True,
        key_metrics=["pe", "ptb"],
    )
    db.add(user)
    db.commit()

    detail = company_detail.build_company_detail(db, SYM, user=user)
    assert [m["metric"] for m in detail["key_metrics"]] == ["pe", "ptb"]
    pe_entry = next(m for m in detail["key_metrics"] if m["metric"] == "pe")
    assert pe_entry["value"] == 15.0


def test_get_company_detail_200_uses_default_key_metrics_when_signed_out(
    client: TestClient, db: Session
) -> None:
    _seed_base_company(db)
    response = client.get(f"/companies/{SYM}")
    assert response.status_code == 200
    body = response.json()
    assert [m["metric"] for m in body["key_metrics"]] == company_detail.DEFAULT_KEY_METRICS


def test_get_company_detail_200_reflects_signed_in_users_key_metrics(
    client: TestClient, db: Session
) -> None:
    _seed_base_company(db)
    user = Account(
        id=uuid_module.uuid4(),
        email="key-metrics-endpoint@example.com",
        password_hash=hash_password("irrelevant"),
        created_at=dt.datetime.now(dt.UTC),
        is_active=True,
        key_metrics=["roe", "roce"],
    )
    db.add(user)
    db.commit()

    client.cookies.set("access_token", create_access_token(user_id=user.id, is_admin=False))
    response = client.get(f"/companies/{SYM}")
    assert response.status_code == 200
    assert [m["metric"] for m in response.json()["key_metrics"]] == ["roe", "roce"]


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
