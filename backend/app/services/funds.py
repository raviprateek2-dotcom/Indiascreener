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
"consistency" scoring -- each of those is an opinion dressed as
arithmetic, and this is an informational tool.

**Peer-rank percentiles were excluded here on the same reasoning until
this session**, when the user explicitly reviewed that reasoning
(ranking funds against category peers reads closer to "buy this one,
it beats X%" than the equivalent stock-fundamentals comparison does)
and chose to override it for `build_fund_category_comparison` below.
That function mirrors `company_detail.py`'s `build_peer_percentile_
section` deliberately -- real category peers only, a minimum peer
count before showing anything, [] rather than a fabricated
single-fund percentile. If this reasoning is revisited, that function
is the one to remove or gate, not this docstring's stance on the rest
of the file.
"""

from __future__ import annotations

import datetime as dt
import statistics

from sqlalchemy import and_, func
from sqlalchemy.orm import Query, Session

from app.models.funds import MutualFund, NavHistory, Returns

SEARCH_LIMIT = 25

# Same threshold as company_detail.py's MIN_PEER_COUNT_FOR_PERCENTILE --
# a category with fewer real peers than this never shows a comparison,
# rather than a percentile computed against 1-2 other funds.
MIN_FUND_PEER_COUNT = 3

FUND_COMPARISON_METRICS = {
    "return_1y": "1Y return",
    "return_3y": "3Y return",
    "star_rating": "Rating",
}
NAV_HISTORY_DAYS = 1826  # 5y, matching the longest return period stored.

# Sortable fields for search/category/top results. "name" is the
# existing default (alphabetical); the rest read off the fund's latest
# Returns row, joined in _funds_with_latest_returns_query below.
_SORT_FIELDS = {
    "name": MutualFund.scheme_name,
    "return_1y": Returns.return_1y,
    "return_3y": Returns.return_3y,
    "return_5y": Returns.return_5y,
    "star_rating": Returns.star_rating,
}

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
        # AUM (crores) and today's NAV move -- real /mutual_funds fields,
        # parsed since parse_mutual_fund_item was written but never
        # persisted until migration d8a4c17e9f6b.
        "asset_size": num("asset_size"),
        "day_change_pct": num("day_change_pct"),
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


def _funds_with_latest_returns_query(db: Session) -> Query:
    """
    MutualFund LEFT JOINed to its own latest Returns row, as
    (MutualFund, Returns | None) tuples -- the join sort/top need,
    since sorting or ranking by a return period has to happen in SQL
    across the whole table, not just within an already-limited page
    the way _latest_returns (used by build_fund_detail, one fund at a
    time) does it.
    """
    latest = (
        db.query(Returns.fund_id, func.max(Returns.as_of_date).label("max_date"))
        .group_by(Returns.fund_id)
        .subquery()
    )
    return (
        db.query(MutualFund, Returns)
        .outerjoin(latest, latest.c.fund_id == MutualFund.id)
        .outerjoin(
            Returns,
            and_(Returns.fund_id == latest.c.fund_id, Returns.as_of_date == latest.c.max_date),
        )
    )


def _apply_sort(query: Query, sort: str | None) -> Query:
    column = _SORT_FIELDS.get(sort or "name", MutualFund.scheme_name)
    if column is MutualFund.scheme_name:
        return query.order_by(column.asc())
    # Nulls last: a fund with no return data for this period shouldn't
    # rank above or below real numbers based on the database's default
    # null-ordering, which differs by column and isn't something a
    # reader would expect to matter here.
    return query.order_by(column.is_(None), column.desc())


def search_funds(
    db: Session, query: str, limit: int = SEARCH_LIMIT, sort: str | None = None
) -> dict:
    """
    Case-insensitive substring match on scheme name.

    An empty or whitespace-only query returns nothing rather than the
    whole table: "show me everything" is what category browsing is for,
    and silently returning 25 arbitrary funds for an empty search would
    look like a result.
    """
    cleaned = query.strip()
    if not cleaned:
        return {"query": cleaned, "results": [], "returned": 0, "sort": sort or "name"}

    rows = (
        _apply_sort(
            _funds_with_latest_returns_query(db).filter(
                MutualFund.scheme_name.ilike(f"%{cleaned}%")
            ),
            sort,
        )
        .limit(limit)
        .all()
    )
    results = [_fund_summary(fund, returns) for fund, returns in rows]
    return {"query": cleaned, "results": results, "returned": len(results), "sort": sort or "name"}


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


def list_by_category(
    db: Session, scheme_type: str, limit: int = SEARCH_LIMIT, sort: str | None = None
) -> dict:
    rows = (
        _apply_sort(
            _funds_with_latest_returns_query(db).filter(MutualFund.scheme_type == scheme_type),
            sort,
        )
        .limit(limit)
        .all()
    )
    return {
        "scheme_type": scheme_type,
        "results": [_fund_summary(fund, returns) for fund, returns in rows],
        "returned": len(rows),
        "sort": sort or "name",
    }


def list_top_performers(db: Session, period: str = "1y", limit: int = SEARCH_LIMIT) -> dict:
    """
    Funds ranked by a real returns column, descending, nulls excluded
    entirely (not just sorted last) -- a "top performers" list showing
    funds with no data for the period would misrepresent absence as a
    genuine (zero) return.
    """
    sort_key = f"return_{period}"
    column = _SORT_FIELDS.get(sort_key)
    if column is None:
        period, column = "1y", Returns.return_1y

    rows = (
        _funds_with_latest_returns_query(db)
        .filter(column.isnot(None))
        .order_by(column.desc())
        .limit(limit)
        .all()
    )
    return {
        "period": period,
        "results": [_fund_summary(fund, returns) for fund, returns in rows],
        "returned": len(rows),
    }


def build_fund_category_comparison(db: Session, fund: MutualFund) -> list[dict]:
    """
    Real percentile rank against real same-category (scheme_type)
    peers -- mirrors company_detail.py's build_peer_percentile_section:
    a metric appears only when both this fund and at least
    MIN_FUND_PEER_COUNT peers have a real value for it. [] whenever the
    fund's category is unknown or too small, never a fabricated
    single-fund percentile. See the module docstring for why this
    exists despite the file's general no-peer-percentiles stance.
    """
    if fund.scheme_type is None:
        return []

    self_returns = _latest_returns(db, [fund.id]).get(fund.id)
    if self_returns is None:
        return []

    peer_ids = [
        fid
        for (fid,) in db.query(MutualFund.id)
        .filter(MutualFund.scheme_type == fund.scheme_type, MutualFund.id != fund.id)
        .all()
    ]
    peer_returns = _latest_returns(db, peer_ids)

    result = []
    for field, display_name in FUND_COMPARISON_METRICS.items():
        self_value = getattr(self_returns, field, None)
        if self_value is None:
            continue
        peer_values = [
            getattr(r, field) for r in peer_returns.values() if getattr(r, field, None) is not None
        ]
        if len(peer_values) < MIN_FUND_PEER_COUNT:
            continue
        beaten = sum(1 for v in peer_values if v < self_value)
        result.append(
            {
                "metric": field,
                "display_name": display_name,
                "value": float(self_value),
                "peer_median": float(statistics.median(peer_values)),
                "percentile": beaten / len(peer_values) * 100,
                "peer_count": len(peer_values),
            }
        )
    return result


def build_fund_detail(db: Session, fund_id: int, today: dt.date | None = None) -> dict | None:
    """
    One fund: identity, latest returns with the labelled rating, NAV
    history for the chart, and a real category-peer comparison. None
    for an unknown id.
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
        "category_comparison": build_fund_category_comparison(db, fund),
    }


def compare_funds(db: Session, fund_ids: list[int]) -> dict:
    """
    Compares 2-5 mutual funds side-by-side:
    returns (1Y, 3Y, 5Y), ratings, categories, and peer percentiles.
    """
    if not fund_ids:
        return {"funds": [], "count": 0}

    valid_ids = [fid for fid in fund_ids if isinstance(fid, int) and fid > 0][:5]
    funds = db.query(MutualFund).filter(MutualFund.id.in_(valid_ids)).all()
    returns_map = _latest_returns(db, [f.id for f in funds])

    compared = []
    for f in funds:
        ret = returns_map.get(f.id)
        compared.append(
            {
                **_fund_summary(f, ret),
                "category_comparison": build_fund_category_comparison(db, f),
            }
        )

    return {
        "funds": compared,
        "count": len(compared),
    }
