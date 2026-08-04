"""
Mutual funds read layer -- BUILD_PLAN.md Prompt 6.

**The `star_rating` constraint is the load-bearing thing in this file.**
BUILD_PLAN requires it be labelled everywhere it appears as a
backward-looking performance classification, not a recommendation. It is
quantitative (NAV/returns-derived, Morningstar-style) rather than an
analyst opinion, which is why it survived rule 2's strip list -- see
docs/PROMPT3_DATA_DICTIONARY.md.

Rather than leave that labelling to each consumer to remember, the
rating is returned as a *structured object* carrying its own basis
string. A caller cannot render the number without having the
qualification in hand, and a second frontend or an export would inherit
it automatically. Returning a bare integer would make the label a
convention, and conventions get dropped.

Returns are reported as stored. No risk-adjusted derivations, no
peer-rank percentiles, no "consistency" scoring -- each of those is an
opinion dressed as arithmetic, and this is an informational tool.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from app.models.funds import MutualFund, NavHistory, Returns

SEARCH_LIMIT = 25
NAV_HISTORY_DAYS = 1826  # 5y, matching the longest return period stored.

# Attached to every rating the API emits. Deliberately phrased as what
# the number *is* rather than what it isn't, so it reads as information
# rather than as a disclaimer people learn to skip.
STAR_RATING_BASIS = (
    "A backward-looking classification derived from past NAV and returns. "
    "It describes historical performance only and is not a recommendation."
)


def _rating(value: int | None) -> dict | None:
    """
    None when unrated -- distinct from a real 1-star rating, which is a
    genuine (poor) classification rather than an absence of one.
    """
    if value is None:
        return None
    return {"value": value, "max": 5, "basis": STAR_RATING_BASIS}


def _returns_row(row: Returns | None) -> dict:
    def num(field: str) -> float | None:
        if row is None:
            return None
        value = getattr(row, field, None)
        return float(value) if value is not None else None

    return {
        "as_of_date": row.as_of_date.isoformat() if row else None,
        "return_1m": num("return_1m"),
        "return_3m": num("return_3m"),
        "return_6m": num("return_6m"),
        "return_1y": num("return_1y"),
        "return_3y": num("return_3y"),
        "return_5y": num("return_5y"),
        "star_rating": _rating(row.star_rating if row else None),
    }


def _latest_returns(db: Session, fund_ids: list[int]) -> dict[int, Returns]:
    if not fund_ids:
        return {}
    latest: dict[int, Returns] = {}
    for row in (
        db.query(Returns)
        .filter(Returns.fund_id.in_(fund_ids))
        .order_by(Returns.fund_id, Returns.as_of_date.desc())
        .all()
    ):
        # setdefault, so the first row per fund wins -- rows arrive
        # newest-first per fund, and a comprehension would let the
        # oldest silently overwrite the newest.
        latest.setdefault(row.fund_id, row)
    return latest


def _fund_summary(fund: MutualFund, returns: Returns | None) -> dict:
    return {
        "id": fund.id,
        "scheme_name": fund.scheme_name,
        "isin": fund.isin,
        "scheme_type": fund.scheme_type,
        "category_id": fund.category_id,
        **_returns_row(returns),
    }


def search_funds(db: Session, query: str, limit: int = SEARCH_LIMIT) -> dict:
    """
    Case-insensitive substring match on scheme name.

    An empty or whitespace-only query returns nothing rather than the
    whole table: "show me everything" is what category browsing is for,
    and silently returning 25 arbitrary funds for an empty search would
    look like a result.
    """
    cleaned = query.strip()
    if not cleaned:
        return {"query": cleaned, "results": [], "returned": 0}

    funds = (
        db.query(MutualFund)
        .filter(MutualFund.scheme_name.ilike(f"%{cleaned}%"))
        .order_by(MutualFund.scheme_name.asc())
        .limit(limit)
        .all()
    )
    returns = _latest_returns(db, [f.id for f in funds])
    results = [_fund_summary(f, returns.get(f.id)) for f in funds]
    return {"query": cleaned, "results": results, "returned": len(results)}


def list_categories(db: Session) -> dict:
    """
    Distinct scheme types with a fund count each, so the UI can show how
    much sits behind a category rather than presenting empty ones as
    equal to populated ones.
    """
    rows = db.query(MutualFund.scheme_type).all()
    counts: dict[str, int] = {}
    unclassified = 0
    for (scheme_type,) in rows:
        if scheme_type is None:
            unclassified += 1
        else:
            counts[scheme_type] = counts.get(scheme_type, 0) + 1

    categories = [
        {"scheme_type": scheme_type, "count": count}
        for scheme_type, count in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
    return {
        "categories": categories,
        # Reported rather than hidden: funds with no scheme type exist
        # and are unreachable by category browsing alone.
        "unclassified": unclassified,
        "total": len(rows),
    }


def list_by_category(db: Session, scheme_type: str, limit: int = SEARCH_LIMIT) -> dict:
    funds = (
        db.query(MutualFund)
        .filter(MutualFund.scheme_type == scheme_type)
        .order_by(MutualFund.scheme_name.asc())
        .limit(limit)
        .all()
    )
    returns = _latest_returns(db, [f.id for f in funds])
    return {
        "scheme_type": scheme_type,
        "results": [_fund_summary(f, returns.get(f.id)) for f in funds],
        "returned": len(funds),
    }


def build_fund_detail(db: Session, fund_id: int, today: dt.date | None = None) -> dict | None:
    """
    One fund: identity, latest returns with the labelled rating, and NAV
    history for the comparison chart. None for an unknown id.
    """
    fund = db.query(MutualFund).filter(MutualFund.id == fund_id).one_or_none()
    if fund is None:
        return None

    today = today or dt.date.today()
    start = today - dt.timedelta(days=NAV_HISTORY_DAYS)
    nav_rows = (
        db.query(NavHistory)
        .filter(NavHistory.fund_id == fund_id, NavHistory.date >= start)
        .order_by(NavHistory.date.asc())
        .all()
    )
    latest_returns = _latest_returns(db, [fund_id]).get(fund_id)

    return {
        **_fund_summary(fund, latest_returns),
        "nav_history": [{"date": row.date.isoformat(), "nav": float(row.nav)} for row in nav_rows],
        "nav_points": len(nav_rows),
    }
