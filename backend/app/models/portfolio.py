"""
portfolio: the manual transaction ledger Prompt 10 is built on.

Originally this file also had a `Holding` table (one row per lot, entered
directly by the user, no separate ledger). Dropped before Prompt 10's
service layer was written: BUILD_PLAN requires FIFO cost basis, XIRR
against real buy/sell timing, and a realized capital-gains report, none
of which are answerable from a single static lot row — they all need the
full buy/sell history, which is what `Transaction` already is. Keeping
both would have meant two disagreeing sources of "what do I own," so
`Transaction` became the only source of truth (migration
`f4a1c8e93b56_drop_portfolio_holdings.py`) and current holdings are
computed from it (`app/services/portfolio.py::match_fifo`), not entered
separately.

UUID PK — user-facing/security-sensitive, same isolation rule as
app/models/users.py.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy import ForeignKey, Index, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        # Every read in app/services/portfolio.py filters by user_id first
        # (isolation, CLAUDE.md rule 7) and then walks one symbol's history
        # in date order for FIFO matching -- this index serves both.
        Index("ix_transactions_user_symbol_date", "user_id", "symbol", "transaction_date"),
        {"schema": "portfolio"},
    )

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    transaction_type: Mapped[str] = mapped_column(String(8), nullable=False)  # buy | sell
    quantity: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False)
    price: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False)
    transaction_date: Mapped[dt.date] = mapped_column(nullable=False)
    fees: Mapped[float | None] = mapped_column(Numeric(12, 4))
