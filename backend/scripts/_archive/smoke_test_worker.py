"""
End-to-end smoke test: run two real jobs (one market-wide, one
per-company against a couple of Nifty 250 symbols) directly — bypassing
arq's queue/cron, just awaiting the job functions — against the real
IndianAPI and real database. Unit tests cover the pieces in isolation;
this is the only thing that proves the whole pipeline actually works
together, per this project's "a claim of done requires evidence" rule.

Run: docker compose exec backend env PYTHONPATH=/app python scripts/smoke_test_worker.py
"""

from __future__ import annotations

import asyncio
import datetime as dt

from app import worker
from app.db.session import SessionLocal
from app.models.core import IndexMembership
from app.models.fundamentals import Annual, Quarterly
from app.models.market_data import (
    CorporateAction,
    PriceHistory,
    TechnicalIndicators,
    ValuationHistory,
)
from app.models.market_pulse import SnapshotCache
from app.models.ops import ApiUsageLog, JobRun


async def main() -> None:
    print("=== ingest_market_wide ===")
    await worker.ingest_market_wide({})

    db = SessionLocal()
    symbols = (
        db.query(IndexMembership.symbol)
        .filter(IndexMembership.index_name == "NIFTY1000", IndexMembership.effective_to.is_(None))
        .limit(2)
        .all()
    )
    symbols = [s[0] for s in symbols]
    db.close()
    print(f"Using sample symbols: {symbols}")

    print("=== _ingest_one_stock (direct, 2 companies) ===")
    from app.services.indianapi.client import IndianApiClient

    db = SessionLocal()
    async with IndianApiClient() as client:
        for symbol in symbols:
            await worker._ingest_one_stock(db, client, symbol)
            print(f"  ingested /stock for {symbol}")

    print("=== _ingest_price_technicals_one (direct, 2 companies) ===")
    async with IndianApiClient() as client:
        for symbol in symbols:
            await worker._ingest_price_technicals_one(db, client, symbol)
            print(f"  ingested price/technicals for {symbol}")

    print("=== _ingest_corporate_actions_one (direct, 2 companies) ===")
    async with IndianApiClient() as client:
        for symbol in symbols:
            await worker._ingest_corporate_actions_one(db, client, symbol)
            print(f"  ingested corporate actions for {symbol}")
    db.close()

    print("\n=== ingest_bhavcopy_ohlc_daily (real, whole cron job) ===")
    bhav_target_date = worker._previous_business_day(dt.date.today())
    print(
        f"Targets the most recent business day before today ({bhav_target_date}) -- "
        "the price/technicals ingestion just above should have written that "
        "same day's close, so this is a real end-to-end test of the "
        "'update existing row's open/high/low' path, not just a no-op skip."
    )
    await worker.ingest_bhavcopy_ohlc_daily({})

    print("\n=== Evidence ===")
    db = SessionLocal()
    print("ops.job_runs:", db.query(JobRun).count())
    for run in db.query(JobRun).order_by(JobRun.id.desc()).limit(3):
        print(
            f"  {run.job_type}: status={run.status} succeeded={run.tickers_succeeded} failed={run.tickers_failed}"
        )

    print("ops.api_usage_log rows:")
    for row in db.query(ApiUsageLog).all():
        print(f"  {row.month} {row.endpoint}: {row.request_count}")

    print("market_pulse.snapshot_cache rows:", db.query(SnapshotCache).count())
    for row in db.query(SnapshotCache).all():
        print(f"  type={row.type} refreshed_at={row.refreshed_at}")

    for symbol in symbols:
        ph_count = db.query(PriceHistory).filter(PriceHistory.symbol == symbol).count()
        ti_count = (
            db.query(TechnicalIndicators).filter(TechnicalIndicators.symbol == symbol).count()
        )
        ca_count = db.query(CorporateAction).filter(CorporateAction.symbol == symbol).count()
        annual_count = db.query(Annual).filter(Annual.symbol == symbol).count()
        quarterly_count = db.query(Quarterly).filter(Quarterly.symbol == symbol).count()
        print(
            f"{symbol}: price_history={ph_count} technical_indicators={ti_count} "
            f"corporate_actions={ca_count} annual={annual_count} quarterly={quarterly_count}"
        )
        annual_sample = (
            db.query(Annual)
            .filter(Annual.symbol == symbol)
            .order_by(Annual.reported_date.desc())
            .first()
        )
        if annual_sample:
            print(
                f"  latest annual row: FY={annual_sample.fiscal_year} revenue={annual_sample.revenue} "
                f"net_profit={annual_sample.net_profit} eps={annual_sample.eps} roe={annual_sample.roe} "
                f"roce={annual_sample.roce} debt_to_equity={annual_sample.debt_to_equity}"
            )
        val_sample = (
            db.query(ValuationHistory)
            .filter(ValuationHistory.symbol == symbol)
            .order_by(ValuationHistory.date.desc())
            .first()
        )
        if val_sample:
            print(
                f"  latest valuation row: date={val_sample.date} pe={val_sample.pe} "
                f"ptb={val_sample.ptb} market_cap={val_sample.market_cap} ev_ebitda={val_sample.ev_ebitda}"
            )
        sample = (
            db.query(PriceHistory)
            .filter(PriceHistory.symbol == symbol)
            .order_by(PriceHistory.date.desc())
            .first()
        )
        if sample:
            print(
                f"  latest price_history row: date={sample.date} close={sample.close} "
                f"volume={sample.volume} open={sample.open} high={sample.high} low={sample.low}"
            )
        bhav_row = (
            db.query(PriceHistory)
            .filter(PriceHistory.symbol == symbol, PriceHistory.date == bhav_target_date)
            .one_or_none()
        )
        if bhav_row:
            print(
                f"  Bhavcopy target date ({bhav_target_date}) row: close={bhav_row.close} "
                f"open={bhav_row.open} high={bhav_row.high} low={bhav_row.low} "
                f"(open/high/low should now be real numbers, not None, if Bhavcopy was published)"
            )
        else:
            print(
                f"  no price_history row for {symbol} on {bhav_target_date} (IndianAPI hasn't ingested it)"
            )
        tech_sample = (
            db.query(TechnicalIndicators)
            .filter(TechnicalIndicators.symbol == symbol)
            .order_by(TechnicalIndicators.date.desc())
            .first()
        )
        if tech_sample:
            print(
                f"  latest technical_indicators row: date={tech_sample.date} sma_50={tech_sample.sma_50} "
                f"sma_200={tech_sample.sma_200} rsi_14={tech_sample.rsi_14} macd={tech_sample.macd}"
            )
    db.close()


asyncio.run(main())
