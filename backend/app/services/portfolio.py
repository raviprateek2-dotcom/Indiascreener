"""
Portfolio tracking -- BUILD_PLAN.md Prompt 10.

`portfolio.transactions` is the only stored table (see
app/models/portfolio.py's docstring for why the earlier `Holding` table
was dropped). Everything else here is derived from it, on read, by
`match_fifo`: current open lots, unrealized P&L, XIRR cash flows, and
realized capital gains all come from walking the same ledger once.

**FIFO, consistently.** BUILD_PLAN specifies FIFO because it matches how
Indian capital gains rules generally treat equity disposals -- a sell
consumes the oldest remaining buy lot(s) for that symbol first. This is
the one and only place that matching happens; `compute_holdings`,
`portfolio_xirr`, and `capital_gains_report` all call `match_fifo` rather
than each doing their own partial version of it.

**Oversold is flagged, not guessed.** A sell that exceeds every buy lot
currently on record (bad data entry, or a buy transaction that was never
entered) is not an error to crash on and not something to paper over with
a fabricated zero-cost lot -- both would misstate a number this feature
exists to get right. It's collected into `unmatched_sells` and surfaced
alongside whatever *could* be computed, same "flag, don't fabricate"
posture as app/services/indianapi/validation.py.

**Per-user isolation** (CLAUDE.md rule 7): every function here takes
`user_id` and filters at the query level -- `_user_transactions` is the
only place that queries `Transaction` at all, so there is exactly one
place a missing filter could leak, and it's covered by
tests/test_portfolio.py's cross-user isolation test.
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import re
import uuid as uuid_module
from collections import defaultdict, deque
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.core import Company
from app.models.market_data import PriceHistory
from app.models.portfolio import Transaction

TRANSACTION_TYPES = ("buy", "sell")
_QTY_EPSILON = 1e-9
# Indian equity LTCG threshold: strictly more than 12 months held. 365 is
# an approximation of "12 months" that ignores leap years by design --
# BUILD_PLAN's own disclaimer text (CAPITAL_GAINS_DISCLAIMER) already
# tells the user this doesn't capture every nuance of the real rule.
LONG_TERM_HOLDING_DAYS = 365


# --------------------------------------------------------------------------
# Reading the ledger (isolation boundary)
# --------------------------------------------------------------------------


def _user_transactions(db: Session, user_id: uuid_module.UUID) -> list[Transaction]:
    """Every transaction for one user, across all symbols. The only
    function in this module that queries Transaction directly."""
    stmt = (
        select(Transaction)
        .where(Transaction.user_id == user_id)
        .order_by(Transaction.transaction_date.asc(), Transaction.id.asc())
    )
    return list(db.execute(stmt).scalars())


def list_transactions(db: Session, user_id: uuid_module.UUID) -> list[Transaction]:
    """Public wrapper for the router's GET /portfolio/transactions --
    _user_transactions stays "private to this module" for every internal
    caller (compute_holdings, portfolio_xirr, capital_gains_report), this
    is the one sanctioned way to reach it from outside."""
    return _user_transactions(db, user_id)


# --------------------------------------------------------------------------
# Writing
# --------------------------------------------------------------------------


def _validate_transaction_fields(
    symbol: str, transaction_type: str, quantity: float, price: float
) -> str | None:
    """Returns an error message, or None if the fields are valid. Shared
    by the single-entry path and the CSV import path so the two can't
    silently accept different things."""
    if transaction_type not in TRANSACTION_TYPES:
        return f"transaction_type must be one of {TRANSACTION_TYPES}, got {transaction_type!r}"
    if quantity <= 0:
        return "quantity must be positive"
    if price < 0:
        return "price cannot be negative"
    if not symbol:
        return "symbol is required"
    return None


def record_transaction(
    db: Session,
    user_id: uuid_module.UUID,
    symbol: str,
    transaction_type: str,
    quantity: float,
    price: float,
    transaction_date: dt.date,
    fees: float | None = None,
) -> Transaction:
    """Raises ValueError on invalid input or an unknown symbol -- the
    router turns that into a 400. Does not check whether a sell is
    coverable by existing buy lots at write time: that's evaluated
    holistically by match_fifo on read, same as a screener condition
    never validates against future data it can't see yet."""
    error = _validate_transaction_fields(symbol, transaction_type, quantity, price)
    if error:
        raise ValueError(error)
    if db.get(Company, symbol) is None:
        raise ValueError(f"Unknown symbol: {symbol!r}")

    txn = Transaction(
        user_id=user_id,
        symbol=symbol,
        transaction_type=transaction_type,
        quantity=quantity,
        price=price,
        transaction_date=transaction_date,
        fees=fees,
    )
    db.add(txn)
    db.commit()
    db.refresh(txn)
    return txn


_CSV_REQUIRED_COLUMNS = ("symbol", "transaction_type", "quantity", "price", "transaction_date")


def import_transactions_csv(
    db: Session, user_id: uuid_module.UUID, csv_text: str
) -> dict[str, object]:
    """
    Validates every row before writing anything -- an all-or-nothing
    import, not a partial one. A ledger this app computes tax-relevant
    figures from should not end up half-imported with no clear record of
    which rows landed; if any row is bad, none are written, and every
    error is reported together so the file can be fixed once and
    re-uploaded, rather than discovered one row at a time.

    Expected columns: symbol, transaction_type, quantity, price,
    transaction_date (YYYY-MM-DD), fees (optional).
    """
    reader = csv.DictReader(io.StringIO(csv_text))
    if reader.fieldnames is None:
        return {"imported": 0, "errors": ["CSV file is empty"]}

    missing_columns = [c for c in _CSV_REQUIRED_COLUMNS if c not in reader.fieldnames]
    if missing_columns:
        return {"imported": 0, "errors": [f"Missing required column(s): {missing_columns}"]}

    parsed: list[dict[str, object]] = []
    errors: list[str] = []
    known_symbols: set[str] = set()

    for row_num, row in enumerate(reader, start=2):  # header is row 1
        symbol = (row.get("symbol") or "").strip().upper()
        transaction_type = (row.get("transaction_type") or "").strip().lower()
        try:
            quantity = float(row["quantity"])
        except (KeyError, ValueError, TypeError):
            errors.append(f"Row {row_num}: invalid quantity {row.get('quantity')!r}")
            continue
        try:
            price = float(row["price"])
        except (KeyError, ValueError, TypeError):
            errors.append(f"Row {row_num}: invalid price {row.get('price')!r}")
            continue
        try:
            txn_date = dt.date.fromisoformat((row.get("transaction_date") or "").strip())
        except ValueError:
            errors.append(
                f"Row {row_num}: invalid transaction_date "
                f"{row.get('transaction_date')!r} (expected YYYY-MM-DD)"
            )
            continue
        fees_raw = (row.get("fees") or "").strip()
        fees: float | None
        try:
            fees = float(fees_raw) if fees_raw else None
        except ValueError:
            errors.append(f"Row {row_num}: invalid fees {fees_raw!r}")
            continue

        field_error = _validate_transaction_fields(symbol, transaction_type, quantity, price)
        if field_error:
            errors.append(f"Row {row_num}: {field_error}")
            continue

        parsed.append(
            {
                "symbol": symbol,
                "transaction_type": transaction_type,
                "quantity": quantity,
                "price": price,
                "transaction_date": txn_date,
                "fees": fees,
            }
        )
        known_symbols.add(symbol)

    if errors:
        return {"imported": 0, "errors": errors}

    if known_symbols:
        existing = {
            row[0]
            for row in db.execute(
                select(Company.symbol).where(Company.symbol.in_(known_symbols))
            ).all()
        }
        unknown = sorted(known_symbols - existing)
        if unknown:
            return {"imported": 0, "errors": [f"Unknown symbol(s): {unknown}"]}

    for row_data in parsed:
        db.add(Transaction(user_id=user_id, **row_data))
    db.commit()
    return {"imported": len(parsed), "errors": []}


def delete_transaction(
    db: Session, user_id: uuid_module.UUID, transaction_id: uuid_module.UUID
) -> bool:
    """Returns False (no-op) if the transaction doesn't exist or isn't
    this user's -- the user_id filter here is the isolation enforcement,
    identical in shape to watchlist.py's remove_from_watchlist."""
    txn = db.execute(
        select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == user_id)
    ).scalar_one_or_none()
    if txn is None:
        return False
    db.delete(txn)
    db.commit()
    return True


# --------------------------------------------------------------------------
# FIFO matching -- pure functions, no DB access, independently testable
# --------------------------------------------------------------------------


@dataclass
class OpenLot:
    symbol: str
    quantity: float
    price: float
    fee_per_unit: float
    buy_date: dt.date


@dataclass
class RealizedGain:
    symbol: str
    quantity: float
    buy_date: dt.date
    sell_date: dt.date
    buy_price: float
    sell_price: float
    cost_basis: float
    proceeds: float
    gain: float
    holding_period_days: int
    term: str  # "short_term" | "long_term"


@dataclass
class UnmatchedSell:
    symbol: str
    sell_date: dt.date
    unmatched_quantity: float


@dataclass
class FifoResult:
    open_lots: dict[str, list[OpenLot]] = field(default_factory=dict)
    realized_gains: list[RealizedGain] = field(default_factory=list)
    unmatched_sells: list[UnmatchedSell] = field(default_factory=list)


def _classify_term(holding_period_days: int) -> str:
    return "long_term" if holding_period_days > LONG_TERM_HOLDING_DAYS else "short_term"


def match_fifo(transactions: list[Transaction]) -> FifoResult:
    """
    Walks each symbol's transactions in date order (ties broken by
    insertion order via Transaction.id, since same-day buy-then-sell
    ordering matters for FIFO and a date alone can't disambiguate it).
    Every sell consumes the oldest remaining buy lot(s) first.

    Fees are allocated per-unit at the transaction they belong to, not
    lumped onto the first or last matched lot -- so cost basis and
    proceeds stay proportional even when one sell spans multiple lots or
    one lot is split across multiple sells.
    """
    by_symbol: dict[str, list[Transaction]] = defaultdict(list)
    for txn in transactions:
        by_symbol[txn.symbol].append(txn)

    result = FifoResult()

    for symbol, txns in by_symbol.items():
        ordered = sorted(txns, key=lambda t: (t.transaction_date, t.id))
        queue: deque[OpenLot] = deque()

        for txn in ordered:
            quantity = float(txn.quantity)
            price = float(txn.price)
            fees = float(txn.fees) if txn.fees is not None else 0.0

            if txn.transaction_type == "buy":
                fee_per_unit = fees / quantity if quantity else 0.0
                queue.append(
                    OpenLot(
                        symbol=symbol,
                        quantity=quantity,
                        price=price,
                        fee_per_unit=fee_per_unit,
                        buy_date=txn.transaction_date,
                    )
                )
                continue

            # sell
            remaining = quantity
            sell_fee_per_unit = fees / quantity if quantity else 0.0
            while remaining > _QTY_EPSILON and queue:
                lot = queue[0]
                matched = min(lot.quantity, remaining)
                cost_basis = matched * (lot.price + lot.fee_per_unit)
                proceeds = matched * (price - sell_fee_per_unit)
                holding_days = (txn.transaction_date - lot.buy_date).days
                result.realized_gains.append(
                    RealizedGain(
                        symbol=symbol,
                        quantity=matched,
                        buy_date=lot.buy_date,
                        sell_date=txn.transaction_date,
                        buy_price=lot.price,
                        sell_price=price,
                        cost_basis=cost_basis,
                        proceeds=proceeds,
                        gain=proceeds - cost_basis,
                        holding_period_days=holding_days,
                        term=_classify_term(holding_days),
                    )
                )
                lot.quantity -= matched
                remaining -= matched
                if lot.quantity <= _QTY_EPSILON:
                    queue.popleft()

            if remaining > _QTY_EPSILON:
                # Sold more than this ledger shows as bought -- a data
                # entry problem (missing buy, wrong symbol, wrong order),
                # not something to resolve by inventing a lot. Flagged,
                # not silently dropped or treated as a zero-cost gain.
                result.unmatched_sells.append(
                    UnmatchedSell(
                        symbol=symbol, sell_date=txn.transaction_date, unmatched_quantity=remaining
                    )
                )

        if queue:
            result.open_lots[symbol] = list(queue)

    return result


# --------------------------------------------------------------------------
# Holdings (current open lots + live unrealized P&L)
# --------------------------------------------------------------------------


def _latest_close(db: Session, symbol: str) -> float | None:
    row = (
        db.query(PriceHistory)
        .filter(PriceHistory.symbol == symbol, PriceHistory.close.is_not(None))
        .order_by(PriceHistory.date.desc())
        .first()
    )
    return float(row.close) if row is not None and row.close is not None else None


def compute_holdings(db: Session, user_id: uuid_module.UUID) -> dict:
    """
    Bare `dict` return type on purpose, matching company_detail.py's own
    computed-payload functions: each holding mixes str/float/bool/None
    values, and a precise `dict[str, object]` annotation just pushes that
    heterogeneity onto every caller as a wall of mypy narrowing (isinstance
    checks or casts) for no real safety gain on a dict that only ever
    flows straight into a JSON response.
    """
    transactions = _user_transactions(db, user_id)
    fifo = match_fifo(transactions)

    holdings: list[dict] = []
    for symbol, lots in fifo.open_lots.items():
        quantity = sum(lot.quantity for lot in lots)
        cost_value = sum(lot.quantity * (lot.price + lot.fee_per_unit) for lot in lots)
        avg_cost = cost_value / quantity if quantity else None
        current_price = _latest_close(db, symbol)
        market_value = current_price * quantity if current_price is not None else None
        unrealized_pnl = (market_value - cost_value) if market_value is not None else None
        holdings.append(
            {
                "symbol": symbol,
                "quantity": quantity,
                "avg_cost": avg_cost,
                "cost_value": cost_value,
                "current_price": current_price,
                "market_value": market_value,
                "unrealized_pnl": unrealized_pnl,
                "unrealized_pnl_pct": (
                    (unrealized_pnl / cost_value * 100)
                    if unrealized_pnl is not None and cost_value
                    else None
                ),
                "price_available": current_price is not None,
            }
        )
    holdings.sort(key=lambda h: h["symbol"])

    return {
        "holdings": holdings,
        "unmatched_sells": [
            {
                "symbol": u.symbol,
                "sell_date": u.sell_date.isoformat(),
                "unmatched_quantity": u.unmatched_quantity,
            }
            for u in fifo.unmatched_sells
        ],
        "total_cost_value": sum(h["cost_value"] for h in holdings),
        "total_market_value": (
            sum(h["market_value"] for h in holdings if h["market_value"] is not None)
            if any(h["market_value"] is not None for h in holdings)
            else None
        ),
    }


# --------------------------------------------------------------------------
# XIRR
# --------------------------------------------------------------------------


def _xnpv(rate: float, cash_flows: list[tuple[dt.date, float]]) -> float:
    t0 = cash_flows[0][0]
    return float(sum(cf / (1.0 + rate) ** ((d - t0).days / 365.0) for d, cf in cash_flows))


def _xnpv_derivative(rate: float, cash_flows: list[tuple[dt.date, float]]) -> float:
    t0 = cash_flows[0][0]
    total = 0.0
    for d, cf in cash_flows:
        years = (d - t0).days / 365.0
        if years == 0:
            continue
        total += -years * cf / (1.0 + rate) ** (years + 1)
    return total


def xirr(
    cash_flows: list[tuple[dt.date, float]], guess: float = 0.1, max_iterations: int = 100
) -> float | None:
    """
    Newton's method over dated cash flows. Returns None rather than a
    number that didn't actually converge -- BUILD_PLAN's verify step asks
    for hand-checking against a simple case, not for a value at any cost.

    Hand-checked case (the one this function is verified against): a
    single ₹10,000 buy, held for exactly 365 days, now worth ₹11,000.
    Expected XIRR: 10% (-10000 + 11000 / (1+r)^1 = 0  =>  r = 0.10).
    """
    if len(cash_flows) < 2:
        return None
    if not any(cf < 0 for _, cf in cash_flows) or not any(cf > 0 for _, cf in cash_flows):
        # No sign change: every flow the same direction has no finite
        # rate that discounts one side to equal the other.
        return None

    ordered = sorted(cash_flows, key=lambda cf: cf[0])
    rate = guess
    for _ in range(max_iterations):
        npv = _xnpv(rate, ordered)
        derivative = _xnpv_derivative(rate, ordered)
        if derivative == 0:
            return None
        new_rate = rate - npv / derivative
        # Keep the base of a fractional power positive -- a rate at or
        # below -100% is not a meaningful annualized return here.
        if new_rate <= -0.999999:
            new_rate = -0.999999
        if abs(new_rate - rate) < 1e-7:
            return new_rate
        rate = new_rate
    return None


def portfolio_xirr(db: Session, user_id: uuid_module.UUID, as_of: dt.date | None = None) -> dict:
    """
    Cash flows: every buy is a negative flow on its date, every sell a
    positive flow on its date, and the portfolio's current market value
    (open lots priced at the latest close) is one final positive flow on
    `as_of`. Symbols with no live price are excluded from that final flow
    and reported separately -- they'd otherwise silently understate the
    return with a missing value treated as zero.
    """
    as_of = as_of or dt.date.today()
    transactions = _user_transactions(db, user_id)

    flows: list[tuple[dt.date, float]] = []
    for txn in transactions:
        amount = float(txn.quantity) * float(txn.price)
        fees = float(txn.fees) if txn.fees is not None else 0.0
        if txn.transaction_type == "buy":
            flows.append((txn.transaction_date, -(amount + fees)))
        else:
            flows.append((txn.transaction_date, amount - fees))

    holdings_payload = compute_holdings(db, user_id)
    unpriced_symbols = [
        h["symbol"] for h in holdings_payload["holdings"] if not h["price_available"]
    ]
    current_value = sum(
        h["market_value"] for h in holdings_payload["holdings"] if h["market_value"] is not None
    )
    if current_value:
        flows.append((as_of, current_value))

    result = xirr(flows)
    return {
        "xirr": result,
        "as_of": as_of.isoformat(),
        "current_portfolio_value": current_value or None,
        "unpriced_symbols": unpriced_symbols,
        "cash_flow_count": len(flows),
    }


# --------------------------------------------------------------------------
# Capital gains report
# --------------------------------------------------------------------------

_FY_LABEL_RE = re.compile(r"^(\d{4})-(\d{4})$")


def parse_financial_year(label: str) -> tuple[dt.date, dt.date] | None:
    """'2025-2026' -> (2025-04-01, 2026-03-31), matching the Apr-Mar
    convention and 'YYYY-YYYY' label format already used for fundamentals
    (app/worker.py::_annual_fiscal_year_label). Returns None for anything
    that doesn't parse as exactly one real, consecutive fiscal year."""
    match = _FY_LABEL_RE.match(label)
    if not match:
        return None
    start_year, end_year = int(match.group(1)), int(match.group(2))
    if end_year != start_year + 1:
        return None
    return dt.date(start_year, 4, 1), dt.date(end_year, 3, 31)


def capital_gains_report(
    db: Session, user_id: uuid_module.UUID, financial_year: str
) -> dict | None:
    """Returns None for an unparseable financial_year -- the router turns
    that into a 400 rather than silently reporting an empty year."""
    bounds = parse_financial_year(financial_year)
    if bounds is None:
        return None
    fy_start, fy_end = bounds

    transactions = _user_transactions(db, user_id)
    fifo = match_fifo(transactions)

    in_year = [g for g in fifo.realized_gains if fy_start <= g.sell_date <= fy_end]
    short_term = [g for g in in_year if g.term == "short_term"]
    long_term = [g for g in in_year if g.term == "long_term"]

    def _serialize(gains: list[RealizedGain]) -> list[dict[str, object]]:
        return [
            {
                "symbol": g.symbol,
                "quantity": g.quantity,
                "buy_date": g.buy_date.isoformat(),
                "sell_date": g.sell_date.isoformat(),
                "buy_price": g.buy_price,
                "sell_price": g.sell_price,
                "cost_basis": g.cost_basis,
                "proceeds": g.proceeds,
                "gain": g.gain,
                "holding_period_days": g.holding_period_days,
                "term": g.term,
            }
            for g in gains
        ]

    return {
        "financial_year": financial_year,
        "period_start": fy_start.isoformat(),
        "period_end": fy_end.isoformat(),
        "short_term": _serialize(short_term),
        "long_term": _serialize(long_term),
        "short_term_total_gain": sum(g.gain for g in short_term),
        "long_term_total_gain": sum(g.gain for g in long_term),
        "unmatched_sells": [
            {
                "symbol": u.symbol,
                "sell_date": u.sell_date.isoformat(),
                "unmatched_quantity": u.unmatched_quantity,
            }
            for u in fifo.unmatched_sells
            if fy_start <= u.sell_date <= fy_end
        ],
    }
