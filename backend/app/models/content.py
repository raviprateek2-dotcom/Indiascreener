"""content: news, announcements, IPOs, glossary, and learn articles.

`glossary_terms` / `learn_articles` back the Learning layer (Prompt 8) —
schema exists now so Prompt 8 doesn't also need a schema-design pass.
Content in those two tables must be original writing, never scraped/
paraphrased from another source, and strictly definitional (never
advisory) — see docs/BUILD_PLAN.md Prompt 8's non-negotiable constraints.
That's enforced editorially when content is authored, not by this schema.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class NewsArticle(Base):
    __tablename__ = "news_articles"
    __table_args__ = (
        Index("ix_news_articles_symbol_published", "symbol", "published_at"),
        {"schema": "content"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str | None] = mapped_column(ForeignKey("core.companies.symbol"))
    published_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    summary: Mapped[str | None] = mapped_column(Text)
    source_url: Mapped[str] = mapped_column(String(1024), nullable=False)
    source_name: Mapped[str | None] = mapped_column(String(128))


class Announcement(Base):
    __tablename__ = "announcements"
    __table_args__ = (
        Index("ix_announcements_symbol_date", "symbol", "date"),
        {"schema": "content"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    symbol: Mapped[str] = mapped_column(ForeignKey("core.companies.symbol"), nullable=False)
    date: Mapped[dt.date] = mapped_column(nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(1024))


class IpoData(Base):
    __tablename__ = "ipo_data"
    __table_args__ = {"schema": "content"}

    id: Mapped[int] = mapped_column(primary_key=True)
    company_name: Mapped[str] = mapped_column(String(255), nullable=False)
    symbol: Mapped[str | None] = mapped_column(ForeignKey("core.companies.symbol"))
    open_date: Mapped[dt.date | None] = mapped_column()
    close_date: Mapped[dt.date | None] = mapped_column()
    price_band: Mapped[str | None] = mapped_column(String(64))
    issue_size: Mapped[str | None] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(32), nullable=False)


class GlossaryTerm(Base):
    __tablename__ = "glossary_terms"
    __table_args__ = {"schema": "content"}

    id: Mapped[int] = mapped_column(primary_key=True)
    term: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    short_definition: Mapped[str] = mapped_column(Text, nullable=False)
    long_explanation: Mapped[str | None] = mapped_column(Text)
    category: Mapped[str | None] = mapped_column(String(64))


class LearnArticle(Base):
    __tablename__ = "learn_articles"
    __table_args__ = {"schema": "content"}

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    # Rendered through the markdown sanitizer (app/services/sanitize.py)
    # before ever reaching HTML — never rendered raw.
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str | None] = mapped_column(String(64))
