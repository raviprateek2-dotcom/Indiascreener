"""
Watchlist enrichment and digest -- BUILD_PLAN.md Prompt 7.

Two things are being pinned here beyond "it returns data".

**Isolation** (rule 7), for the same reason as alerts: these are the
first watchlist endpoints that return substantial per-user content, and
both take user_id into the query rather than filtering afterwards.

**The absence of engagement mechanics.** BUILD_PLAN rules out
compulsive-engagement patterns, which is easy to state and easy to
regress. The digest is stateless by construction -- a fixed rolling
window, no last-seen timestamp -- so there is no unread count that could
later be badged. The test below asserts the same call twice returns the
same thing, which is the observable form of that property.
"""

from __future__ import annotations

import datetime as dt

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.content import NewsArticle
from app.models.core import Company
from app.models.market_data import CorporateAction, PriceHistory
from app.models.users import Account, WatchlistItem
from app.services import watchlist as watchlist_service

SYM = "ZQWATCH"
OTHER = "ZQWATCH2"
TODAY = dt.date(2026, 8, 4)


def _account(db: Session, email: str) -> Account:
    account = Account(
        email=email,
        password_hash="x",
        email_verified=True,
        created_at=dt.datetime.now(dt.UTC),
    )
    db.add(account)
    db.commit()
    return account


def _companies(db: Session) -> None:
    for symbol, name in ((SYM, "ZQ Watch Co"), (OTHER, "ZQ Watch Two")):
        if db.query(Company).filter(Company.symbol == symbol).first() is None:
            db.add(Company(symbol=symbol, name=name, sector="IT"))
    db.commit()


def _watch(db: Session, user_id, *symbols: str) -> None:
    for offset, symbol in enumerate(symbols):
        db.add(
            WatchlistItem(
                user_id=user_id,
                symbol=symbol,
                added_at=dt.datetime.now(dt.UTC) + dt.timedelta(seconds=offset),
            )
        )
    db.commit()


def _fake_snapshot(rows: list[dict]):
    return lambda _db: (rows, "2026-08-04T13:30:00+00:00")


# --------------------------------------------------------------------------
# Enrichment
# --------------------------------------------------------------------------


def test_enriched_watchlist_carries_the_glance_fields(db: Session, monkeypatch) -> None:
    _companies(db)
    user = _account(db, "zq-wl-glance@example.com")
    _watch(db, user.id, SYM)

    monkeypatch.setattr(
        watchlist_service,
        "get_cached_snapshot",
        _fake_snapshot(
            [
                {
                    "symbol": SYM,
                    "name": "ZQ Watch Co",
                    "sector": "IT",
                    "close": 110.0,
                    "prev_close": 100.0,
                    "pe": 22.5,
                    "roe": 18.0,
                    "market_cap": 1.0e12,
                    "rsi_14": 61.0,
                    "sma_50": 105.0,
                    "sma_200": 95.0,
                }
            ]
        ),
    )

    result = watchlist_service.build_watchlist(db, user.id)
    item = next(i for i in result["items"] if i["symbol"] == SYM)
    assert item["data_available"] is True
    assert item["day_change_pct"] == 10.0
    assert item["pe"] == 22.5
    assert item["rsi_14"] == 61.0


def test_a_company_missing_from_the_snapshot_still_appears(db: Session, monkeypatch) -> None:
    # The user put it there themselves. Dropping it would make it vanish
    # with no explanation; showing it unpriced is honest.
    _companies(db)
    user = _account(db, "zq-wl-missing@example.com")
    _watch(db, user.id, SYM)
    monkeypatch.setattr(watchlist_service, "get_cached_snapshot", _fake_snapshot([]))

    result = watchlist_service.build_watchlist(db, user.id)
    item = next(i for i in result["items"] if i["symbol"] == SYM)
    assert item["data_available"] is False
    assert item["day_change_pct"] is None
    assert item["close"] is None


def test_enrichment_is_scoped_to_the_owner(db: Session, monkeypatch) -> None:
    _companies(db)
    alice = _account(db, "zq-wl-alice@example.com")
    bob = _account(db, "zq-wl-bob@example.com")
    _watch(db, alice.id, SYM)
    monkeypatch.setattr(watchlist_service, "get_cached_snapshot", _fake_snapshot([]))

    assert [i["symbol"] for i in watchlist_service.build_watchlist(db, alice.id)["items"]] == [SYM]
    assert watchlist_service.build_watchlist(db, bob.id)["items"] == []


# --------------------------------------------------------------------------
# Digest
# --------------------------------------------------------------------------


def test_move_is_measured_across_the_window_not_just_yesterday(db: Session) -> None:
    _companies(db)
    user = _account(db, "zq-wl-move@example.com")
    _watch(db, user.id, SYM)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 7, 30), close=100.0),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=105.0),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 3), close=120.0),
        ]
    )
    db.commit()

    digest = watchlist_service.build_digest(db, user.id, today=TODAY)
    move = next(m for m in digest["moves"] if m["symbol"] == SYM)
    # First and last close inside the window, not the last two days.
    assert move["from_close"] == 100.0
    assert move["to_close"] == 120.0
    assert move["change_pct"] == 20.0


def test_a_single_close_in_the_window_is_not_a_change(db: Session) -> None:
    # One price is a price. Reporting it as 0% would claim the week was
    # flat when we simply have nothing to compare against.
    _companies(db)
    user = _account(db, "zq-wl-onepoint@example.com")
    _watch(db, user.id, SYM)
    db.add(PriceHistory(symbol=SYM, date=dt.date(2026, 8, 3), close=120.0))
    db.commit()

    digest = watchlist_service.build_digest(db, user.id, today=TODAY)
    assert [m for m in digest["moves"] if m["symbol"] == SYM] == []


def test_prices_older_than_the_window_are_excluded(db: Session) -> None:
    _companies(db)
    user = _account(db, "zq-wl-oldprice@example.com")
    _watch(db, user.id, SYM)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 6, 1), close=50.0),  # outside
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=100.0),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 3), close=110.0),
        ]
    )
    db.commit()

    move = next(
        m
        for m in watchlist_service.build_digest(db, user.id, today=TODAY)["moves"]
        if m["symbol"] == SYM
    )
    assert move["from_close"] == 100.0  # not 50.0


def test_news_is_capped_per_company(db: Session) -> None:
    # One noisy stock must not crowd every other company off the digest.
    _companies(db)
    user = _account(db, "zq-wl-news@example.com")
    _watch(db, user.id, SYM)
    for n in range(6):
        db.add(
            NewsArticle(
                symbol=SYM,
                published_at=dt.datetime(2026, 8, 2, 9, n, tzinfo=dt.UTC),
                title=f"ZQ headline {n}",
                source_url=f"https://example.com/{n}",
                source_name="ZQ Wire",
            )
        )
    db.commit()

    digest = watchlist_service.build_digest(db, user.id, today=TODAY)
    mine = [a for a in digest["news"] if a["symbol"] == SYM]
    assert len(mine) == watchlist_service.NEWS_PER_SYMBOL


def test_corporate_actions_look_forward_while_news_looks_back(db: Session) -> None:
    """
    The asymmetry is the point. A dividend that already went ex is not
    something the reader can act on; an announcement from last Tuesday
    still is.
    """
    _companies(db)
    user = _account(db, "zq-wl-actions@example.com")
    _watch(db, user.id, SYM)
    db.add_all(
        [
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 8, 1), type="Dividend"),  # past
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 8, 20), type="Dividend"),
            CorporateAction(symbol=SYM, action_date=dt.date(2026, 12, 1), type="Bonus"),  # far
        ]
    )
    db.commit()

    dates = {
        a["action_date"]
        for a in watchlist_service.build_digest(db, user.id, today=TODAY)["upcoming_actions"]
        if a["symbol"] == SYM
    }
    assert dates == {"2026-08-20"}


def test_empty_watchlist_and_quiet_week_are_different_states(db: Session) -> None:
    # A generic empty state would make a working feature look broken.
    _companies(db)
    empty_user = _account(db, "zq-wl-empty@example.com")
    quiet_user = _account(db, "zq-wl-quiet@example.com")
    _watch(db, quiet_user.id, SYM)

    assert (
        watchlist_service.build_digest(db, empty_user.id, today=TODAY)["empty_reason"]
        == "no_watchlist"
    )
    assert (
        watchlist_service.build_digest(db, quiet_user.id, today=TODAY)["empty_reason"]
        == "nothing_changed"
    )


def test_digest_is_stateless_and_repeats_identically(db: Session) -> None:
    """
    The observable form of "no compulsive-engagement patterns". Nothing
    is marked read, so nothing can accumulate into an unread count to
    badge at the user later.
    """
    _companies(db)
    user = _account(db, "zq-wl-stateless@example.com")
    _watch(db, user.id, SYM)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=100.0),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 3), close=110.0),
        ]
    )
    db.commit()

    first = watchlist_service.build_digest(db, user.id, today=TODAY)
    second = watchlist_service.build_digest(db, user.id, today=TODAY)
    assert first == second


def test_digest_is_scoped_to_the_owner(db: Session) -> None:
    _companies(db)
    alice = _account(db, "zq-wl-digest-alice@example.com")
    bob = _account(db, "zq-wl-digest-bob@example.com")
    _watch(db, alice.id, SYM)
    db.add_all(
        [
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 1), close=100.0),
            PriceHistory(symbol=SYM, date=dt.date(2026, 8, 3), close=110.0),
        ]
    )
    db.commit()

    assert any(
        m["symbol"] == SYM
        for m in watchlist_service.build_digest(db, alice.id, today=TODAY)["moves"]
    )
    bob_digest = watchlist_service.build_digest(db, bob.id, today=TODAY)
    assert bob_digest["empty_reason"] == "no_watchlist"
    assert bob_digest["moves"] == []


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------


def test_watchlist_read_endpoints_require_authentication(client: TestClient) -> None:
    from app.main import app

    anon = TestClient(app)
    assert anon.get("/watchlist/enriched").status_code == 401
    assert anon.get("/watchlist/digest").status_code == 401


def test_watchlist_read_endpoints_carry_the_disclaimer(client: TestClient) -> None:
    from app.core.cookies import CSRF_COOKIE
    from app.main import app

    owner = TestClient(app)
    resp = owner.post(
        "/auth/signup",
        json={
            "email": "zq-wl-http@example.com",
            "password": "correct-horse-battery-staple",
            "consent_given": True,
            "consent_version": "v1",
        },
    )
    assert resp.status_code == 201, resp.text
    assert owner.cookies.get(CSRF_COOKIE)

    for path in ("/watchlist/enriched", "/watchlist/digest"):
        got = owner.get(path)
        assert got.status_code == 200, path
        assert got.json()["disclaimer"], path  # rule 4
