"""
Watchlist enrichment and digest -- BUILD_PLAN.md Prompt 7.

Two features, one constraint each.

**Enrichment** ("key fundamental + technical fields at a glance") reads
the screener's existing Redis snapshot rather than issuing its own
latest-per-symbol queries. Those queries are the most expensive in the
codebase, and running a second copy of them here would produce identical
numbers that could still disagree with the screener whenever the two ran
at different moments. Same reasoning as market_pulse.py.

**Digest** ("what changed in your watchlist") is deliberately stateless:
a fixed rolling seven-day window, not "since you last visited". There is
no last-seen timestamp to accumulate against, so there is no unread count
to badge and nothing that can be reframed as "you missed six things".
BUILD_PLAN rules out compulsive-engagement patterns, and the cheapest way
to honour that is to build a digest that has no state capable of
producing one. It says the same honest thing on every visit.

The asymmetry in the windows is intentional and not a bug: price moves
and news look *backward* seven days, while corporate actions look
*forward* thirty. A dividend that already went ex is not news the reader
can act on, and an announcement from last Tuesday still is.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy.orm import Session

from app.models.content import NewsArticle
from app.models.market_data import CorporateAction, PriceHistory
from app.models.users import WatchlistItem
from app.services.screener.snapshot import get_cached_snapshot

DIGEST_LOOKBACK_DAYS = 7
CORPORATE_ACTION_LOOKAHEAD_DAYS = 30
NEWS_PER_SYMBOL = 3

# The columns shown at a glance. Ordered as they should read: identity,
# then price, then the handful of ratios that actually change a decision.
# Kept short on purpose -- a watchlist that shows twenty columns is a
# screener, and the product already has one of those.
GLANCE_FIELDS = (
    "close",
    "pe",
    "roe",
    "market_cap",
    "rsi_14",
    "sma_50",
    "sma_200",
)


def _day_change_pct(close: object, prev_close: object) -> float | None:
    """
    None rather than 0.0 whenever it can't be computed. Identical rule to
    market_pulse._day_change_pct: an unknown move must never render as a
    flat one.
    """
    if not isinstance(close, int | float) or not isinstance(prev_close, int | float):
        return None
    if prev_close == 0:
        return None
    return (close - prev_close) / prev_close * 100


def _watchlist_entries(db: Session, user_id: uuid_module.UUID) -> list[tuple[int, str]]:
    """
    (item id, symbol) for one user, oldest first.

    Filtered by user_id in the query -- CLAUDE.md rule 7. Every function
    in this module routes through here rather than accepting a symbol
    list from the caller, so no future endpoint can enrich or digest a
    watchlist that isn't the authenticated user's.

    The id travels with the symbol because removal addresses the item,
    not the company: without it the UI would have to fetch the plain list
    a second time just to translate a symbol back into something
    deletable.
    """
    rows = (
        db.query(WatchlistItem.id, WatchlistItem.symbol)
        .filter(WatchlistItem.user_id == user_id)
        .order_by(WatchlistItem.added_at.asc())
        .all()
    )
    return [(row[0], row[1]) for row in rows]


def _watchlist_symbols(db: Session, user_id: uuid_module.UUID) -> list[str]:
    return [symbol for _id, symbol in _watchlist_entries(db, user_id)]


def build_watchlist(db: Session, user_id: uuid_module.UUID) -> dict:
    """
    The watchlist with each company's headline numbers attached.

    A symbol with no snapshot row is still returned, with every field
    null and `data_available: False`. Dropping it would make a company
    silently vanish from a list the user built themselves, which is worse
    than showing it as unpriced.
    """
    entries = _watchlist_entries(db, user_id)
    if not entries:
        return {"items": [], "count": 0, "snapshot_refreshed_at": None}

    rows, refreshed_at = get_cached_snapshot(db)
    by_symbol = {row["symbol"]: row for row in rows}

    items: list[dict[str, object]] = []
    for item_id, symbol in entries:
        row = by_symbol.get(symbol)
        if row is None:
            items.append(
                {
                    "id": item_id,
                    "symbol": symbol,
                    "name": None,
                    "sector": None,
                    "day_change_pct": None,
                    "data_available": False,
                    **{field: None for field in GLANCE_FIELDS},
                }
            )
            continue
        items.append(
            {
                "id": item_id,
                "symbol": symbol,
                "name": row.get("name"),
                "sector": row.get("sector"),
                "day_change_pct": _day_change_pct(row.get("close"), row.get("prev_close")),
                "data_available": True,
                **{field: row.get(field) for field in GLANCE_FIELDS},
            }
        )

    return {
        "items": items,
        "count": len(items),
        "priced": sum(1 for i in items if i["day_change_pct"] is not None),
        "snapshot_refreshed_at": refreshed_at,
    }


def _period_moves(db: Session, symbols: list[str], since: dt.date) -> list[dict]:
    """
    Percentage change per symbol across the window, computed from the
    first and last close we actually hold inside it.

    Reported for every symbol with two usable closes, in symbol order --
    not filtered to "big" moves and not sorted by magnitude. Ranking the
    reader's own watchlist by drama is the nudge this module is written
    to avoid; a flat week is information too.
    """
    rows = (
        db.query(PriceHistory.symbol, PriceHistory.date, PriceHistory.close)
        .filter(
            PriceHistory.symbol.in_(symbols),
            PriceHistory.date >= since,
            PriceHistory.close.is_not(None),
        )
        .order_by(PriceHistory.symbol, PriceHistory.date)
        .all()
    )

    first: dict[str, float] = {}
    last: dict[str, float] = {}
    first_date: dict[str, dt.date] = {}
    last_date: dict[str, dt.date] = {}
    for symbol, date, close in rows:
        value = float(close)
        if symbol not in first:
            first[symbol] = value
            first_date[symbol] = date
        last[symbol] = value
        last_date[symbol] = date

    moves = []
    for symbol in symbols:
        if symbol not in first or first[symbol] == 0:
            continue
        # One close in the window is a price, not a change.
        if first_date[symbol] == last_date[symbol]:
            continue
        change = (last[symbol] - first[symbol]) / first[symbol] * 100
        moves.append(
            {
                "symbol": symbol,
                "from_close": first[symbol],
                "to_close": last[symbol],
                "from_date": first_date[symbol].isoformat(),
                "to_date": last_date[symbol].isoformat(),
                "change_pct": change,
            }
        )
    return moves


def _recent_news(db: Session, symbols: list[str], since: dt.datetime) -> list[dict]:
    """At most NEWS_PER_SYMBOL per company, so one noisy stock can't
    crowd out every other company on the list."""
    rows = (
        db.query(NewsArticle)
        .filter(NewsArticle.symbol.in_(symbols), NewsArticle.published_at >= since)
        .order_by(NewsArticle.symbol, NewsArticle.published_at.desc())
        .all()
    )
    per_symbol: dict[str, int] = {}
    articles = []
    for row in rows:
        # NewsArticle.symbol is nullable -- market-wide items carry None.
        # The query filters those out, but the guard keeps that true if
        # the filter is ever loosened, instead of grouping them under a
        # single null key.
        if row.symbol is None:
            continue
        seen = per_symbol.get(row.symbol, 0)
        if seen >= NEWS_PER_SYMBOL:
            continue
        per_symbol[row.symbol] = seen + 1
        articles.append(
            {
                "symbol": row.symbol,
                "title": row.title,
                "published_at": row.published_at.isoformat(),
                "source_name": row.source_name,
                "source_url": row.source_url,
            }
        )
    return articles


def _upcoming_actions(db: Session, symbols: list[str], today: dt.date) -> list[dict]:
    horizon = today + dt.timedelta(days=CORPORATE_ACTION_LOOKAHEAD_DAYS)
    rows = (
        db.query(CorporateAction)
        .filter(
            CorporateAction.symbol.in_(symbols),
            CorporateAction.action_date >= today,
            CorporateAction.action_date <= horizon,
        )
        .order_by(CorporateAction.action_date.asc())
        .all()
    )
    return [
        {
            "symbol": row.symbol,
            "type": row.type,
            "action_date": row.action_date.isoformat(),
            "ratio_or_amount": row.ratio_or_amount,
        }
        for row in rows
    ]


def build_digest(db: Session, user_id: uuid_module.UUID, today: dt.date | None = None) -> dict:
    """
    What changed across the user's watchlist in the last seven days,
    plus what's coming in the next thirty.

    `empty_reason` distinguishes "you haven't added anything" from
    "nothing happened", because those need different words on the page
    and a generic empty state would make a working feature look broken.
    """
    today = today or dt.date.today()
    since_date = today - dt.timedelta(days=DIGEST_LOOKBACK_DAYS)
    since_dt = dt.datetime.combine(since_date, dt.time.min, tzinfo=dt.UTC)

    symbols = _watchlist_symbols(db, user_id)
    if not symbols:
        return {
            "window_days": DIGEST_LOOKBACK_DAYS,
            "since": since_date.isoformat(),
            "moves": [],
            "news": [],
            "upcoming_actions": [],
            "empty_reason": "no_watchlist",
        }

    moves = _period_moves(db, symbols, since_date)
    news = _recent_news(db, symbols, since_dt)
    actions = _upcoming_actions(db, symbols, today)

    return {
        "window_days": DIGEST_LOOKBACK_DAYS,
        "since": since_date.isoformat(),
        "moves": moves,
        "news": news,
        "upcoming_actions": actions,
        "empty_reason": ("nothing_changed" if not (moves or news or actions) else None),
    }
