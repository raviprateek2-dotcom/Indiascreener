"""
Backfill Analyst Consensus, Risk Meter, Target Prices, and Forecasts

Fetches real data for all active universe symbols with a BSE exchange code
from IndianAPI endpoints:
- /stock (already populates AnalystConsensus and RiskMeter during stock ingestion)
- /stock_target_price (writes to market_data.target_price)
- /stock_forecasts (writes to market_data.stock_forecasts for EPS Annual & Interim)

Usage:
  python backend/scripts/backfill_analyst_forecasts.py [--limit N] [--symbol SYMBOL]
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import logging

from app.db.session import SessionLocal
from app.models.core import Company, IndexMembership
from app.models.market_data import StockForecast, TargetPrice
from app.services.indianapi import parsers
from app.services.indianapi.client import IndianApiClient
from app.services.screener.snapshot import refresh_snapshot_cache

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("backfill_analyst")

INDEX_NAME = "NIFTY1000"


async def async_backfill(limit: int | None = None, target_symbol: str | None = None) -> None:
    db = SessionLocal()
    today = dt.date.today()

    try:
        query = (
            db.query(Company.symbol, Company.name, Company.exchange_bse)
            .join(IndexMembership, IndexMembership.symbol == Company.symbol)
            .filter(
                IndexMembership.index_name == INDEX_NAME,
                IndexMembership.effective_to.is_(None),
                Company.exchange_bse.isnot(None),
            )
            .order_by(Company.symbol.asc())
        )

        if target_symbol:
            query = query.filter(Company.symbol == target_symbol.upper())

        rows = query.all()
        if limit:
            rows = rows[:limit]

        total = len(rows)
        logger.info("Found %d companies with BSE codes to process", total)

        client = IndianApiClient()
        succeeded = 0
        failed = 0

        try:
            for idx, (symbol, name, bse_code) in enumerate(rows, 1):
                if not bse_code or not str(bse_code).strip().isdigit():
                    logger.info(
                        "[%d/%d] Skipping %s (%s) - non-numeric BSE code: %s",
                        idx,
                        total,
                        symbol,
                        name,
                        bse_code,
                    )
                    continue

                logger.info(
                    "[%d/%d] Processing %s (%s) - BSE: %s", idx, total, symbol, name, bse_code
                )
                has_error = False

                # 1. Target Price
                try:
                    raw_tp = await client.get_target_price(bse_code)
                    tp_fields = parsers.parse_target_price(raw_tp)

                    tp_row = (
                        db.query(TargetPrice)
                        .filter(TargetPrice.symbol == symbol, TargetPrice.date == today)
                        .one_or_none()
                    )
                    if tp_row is None:
                        tp_row = TargetPrice(symbol=symbol, date=today)
                        db.add(tp_row)

                    for field_name, value in tp_fields.items():
                        if field_name != "snapshots":
                            setattr(tp_row, field_name, value)

                    logger.info(
                        "  ✓ Target Price: mean=₹%s (high=₹%s, low=₹%s, %s estimates)",
                        tp_fields.get("target_mean"),
                        tp_fields.get("target_high"),
                        tp_fields.get("target_low"),
                        tp_fields.get("target_num_estimates"),
                    )
                except Exception as exc:  # noqa: BLE001
                    logger.warning("  ✗ Target Price failed for %s: %s", symbol, exc)
                    has_error = True

                # 2. EPS Annual Forecasts
                try:
                    raw_eps_a = await client.get_forecast(bse_code, "EPS", "Annual", "Estimates")
                    _write_forecast_rows(db, symbol, today, raw_eps_a, "Annual", "Estimates")
                    logger.info("  ✓ EPS Annual Forecasts saved")
                except Exception as exc:  # noqa: BLE001
                    logger.warning("  ✗ EPS Annual Forecast failed for %s: %s", symbol, exc)
                    has_error = True

                # 3. EPS Interim Forecasts
                try:
                    raw_eps_i = await client.get_forecast(bse_code, "EPS", "Interim", "Estimates")
                    _write_forecast_rows(db, symbol, today, raw_eps_i, "Interim", "Estimates")
                    logger.info("  ✓ EPS Interim Forecasts saved")
                except Exception as exc:  # noqa: BLE001
                    logger.warning("  ✗ EPS Interim Forecast failed for %s: %s", symbol, exc)
                    has_error = True

                db.commit()
                if has_error:
                    failed += 1
                else:
                    succeeded += 1

                # Brief pause to respect API rate limits
                await asyncio.sleep(0.2)
        finally:
            await client.aclose()

        logger.info(
            "Backfill complete: %d succeeded, %d failed out of %d", succeeded, failed, total
        )

        # Refresh Screener Snapshot Cache
        logger.info("Refreshing screener snapshot cache...")
        count = refresh_snapshot_cache(db)
        logger.info("Screener snapshot cache refreshed for %d companies", count)

    finally:
        db.close()


def _write_forecast_rows(
    db,
    symbol: str,
    date: dt.date,
    raw: dict,
    period_type: str,
    data_type: str,
) -> None:
    parsed = parsers.parse_stock_forecast(raw)
    measure_code = parsed["measure_code"]
    measure_name = parsed["measure_name"]
    for period in parsed["periods"]:
        existing = (
            db.query(StockForecast)
            .filter(
                StockForecast.symbol == symbol,
                StockForecast.date == date,
                StockForecast.measure_code == measure_code,
                StockForecast.period_type == period_type,
                StockForecast.data_type == data_type,
                StockForecast.fiscal_year == period.get("fiscal_year"),
                StockForecast.period_label == period.get("period_label"),
            )
            .one_or_none()
        )
        if existing is None:
            existing = StockForecast(
                symbol=symbol,
                date=date,
                measure_code=measure_code,
                period_type=period_type,
                data_type=data_type,
            )
            db.add(existing)
        existing.measure_name = measure_name
        existing.fiscal_year = period.get("fiscal_year")
        existing.period_label = period.get("period_label")
        existing.mean_value = period.get("mean_value")
        existing.high_value = period.get("high_value")
        existing.low_value = period.get("low_value")
        existing.num_estimates = period.get("num_estimates")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Backfill analyst and forecast data")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of companies")
    parser.add_argument("--symbol", type=str, default=None, help="Single company symbol")
    args = parser.parse_args()

    asyncio.run(async_backfill(limit=args.limit, target_symbol=args.symbol))
