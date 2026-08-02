"""
portfolio: manual holdings + transactions (Prompt 10 builds the feature
on top of this; schema exists now since it's listed under Prompt 2).
UUID PKs — user-facing/security-sensitive, same isolation rule as
app/models/users.py.
"""

from __future__ import annotations

import datetime as dt
import uuid as uuid_module

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Holding(Base):
    __tablename__ = "holdings"
    __table_args__ = {"schema": "portfolio"}

    id: Mapped[uuid_module.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid_module.uuid4
    )
    user_id: Mapped[uuid_module.UUID] = mapped_column(
        ForeignKey("users.accounts.id"), nullable=False
    )
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    quantity: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False)
    buy_price: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False)
    buy_date: Mapped[dt.date] = mapped_column(nullable=False)
    transaction_type: Mapped[str] = mapped_column(String(8), nullable=False)  # buy | sell


class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = {"schema": "portfolio"}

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
