"""
Unit tests for app/services/corporate_actions_calendar.py.

Uses the same savepoint-rollback pattern as the rest of the suite (see
conftest.py) and ZQ-prefixed synthetic symbols that never collide with
real ingested data.
"""

from __future__ import annotations

import datetime as dt
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import CorporateAction, DividendRecord
from app.services.corporate_actions_calendar import get_market_corporate_actions

SYM_A = "ZQCALTEST"
SYM_B = "ZQCALTEST2"
TODAY = dt.date.today()


def _seed(db: Session) -> None:
    db.add_all(
        [
            Company(symbol=SYM_A, name="ZQ Calendar Test A", sector="IT"),
            Company(symbol=SYM_B, name="ZQ Calendar Test B", sector="Pharma"),
        ]
    )
    db.commit()


def test_returns_upcoming_and_recent_corporate_actions(db: Session) -> None:
    _seed(db)
    db.add_all(
        [
            CorporateAction(
                symbol=SYM_A,
                action_date=TODAY + dt.timedelta(days=10),
                type="Split",
                ratio_or_amount="1:2",
            ),
            CorporateAction(
                symbol=SYM_B,
                action_date=TODAY - dt.timedelta(days=5),
                type="Bonus",
                ratio_or_amount="1:1",
            ),
        ]
    )
    db.commit()

    result = get_market_corporate_actions(db, days_ahead=45, days_past=90, limit=5000)
    items = result["corporate_actions"]
    symbols = {i["symbol"] for i in items}

    assert SYM_A in symbols
    assert SYM_B in symbols

    upcoming = [i for i in items if i["symbol"] == SYM_A]
    assert upcoming[0]["is_upcoming"] is True
    assert upcoming[0]["days_until"] == 10
    assert upcoming[0]["action_type"] == "Split"

    recent = [i for i in items if i["symbol"] == SYM_B]
    assert recent[0]["is_upcoming"] is False
    assert recent[0]["days_ago"] == 5


def test_includes_dividend_records(db: Session) -> None:
    _seed(db)
    db.add(
        DividendRecord(
            symbol=SYM_A,
            ex_date=TODAY + dt.timedelta(days=3),
            dividend_type="Interim",
            amount_per_share=Decimal("12.50"),
        )
    )
    db.commit()

    result = get_market_corporate_actions(db, days_ahead=45, days_past=90, limit=5000)
    div_items = [
        i for i in result["corporate_actions"] if i["symbol"] == SYM_A and "12.50" in i["details"]
    ]
    assert len(div_items) == 1
    assert div_items[0]["is_upcoming"] is True
    assert div_items[0]["action_type"] == "Interim"


def test_deduplicates_corporate_actions(db: Session) -> None:
    _seed(db)
    action_date = TODAY + dt.timedelta(days=5)
    db.add_all(
        [
            CorporateAction(
                symbol=SYM_A, action_date=action_date, type="Split", ratio_or_amount="1:5"
            ),
            CorporateAction(
                symbol=SYM_A, action_date=action_date, type="Split", ratio_or_amount="1:5"
            ),
        ]
    )
    db.commit()

    result = get_market_corporate_actions(db, days_ahead=45, days_past=90, limit=5000)
    split_items = [
        i
        for i in result["corporate_actions"]
        if i["symbol"] == SYM_A and i["action_type"] == "Split"
    ]
    assert len(split_items) == 1


def test_respects_limit_parameter(db: Session) -> None:
    _seed(db)
    for offset in range(10):
        db.add(
            CorporateAction(
                symbol=SYM_A,
                action_date=TODAY - dt.timedelta(days=offset + 1),
                type=f"Action{offset}",
            )
        )
    db.commit()

    result = get_market_corporate_actions(db, days_ahead=45, days_past=90, limit=3)
    assert len(result["corporate_actions"]) <= 3


def test_summary_counts_are_accurate(db: Session) -> None:
    _seed(db)
    db.add_all(
        [
            CorporateAction(
                symbol=SYM_A,
                action_date=TODAY + dt.timedelta(days=5),
                type="Split",
            ),
            CorporateAction(
                symbol=SYM_B,
                action_date=TODAY - dt.timedelta(days=10),
                type="Bonus",
            ),
        ]
    )
    db.commit()

    result = get_market_corporate_actions(db, days_ahead=45, days_past=90, limit=5000)
    summary = result["summary"]

    zq_items = [i for i in result["corporate_actions"] if i["symbol"] in (SYM_A, SYM_B)]
    zq_upcoming = sum(1 for i in zq_items if i["is_upcoming"])
    zq_recent = sum(1 for i in zq_items if not i["is_upcoming"])

    assert zq_upcoming >= 1
    assert zq_recent >= 1
    assert summary["total_events"] == len(result["corporate_actions"])


def test_empty_result_for_no_events(db: Session) -> None:
    _seed(db)

    result = get_market_corporate_actions(db, days_ahead=1, days_past=1)
    zq_items = [i for i in result["corporate_actions"] if i["symbol"] in (SYM_A, SYM_B)]
    assert len(zq_items) == 0
    assert result["as_of"] == dt.date.today().isoformat()
