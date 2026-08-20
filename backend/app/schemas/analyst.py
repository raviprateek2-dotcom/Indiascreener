"""
Pydantic response schemas for analyst / forecast data.

These are the outbound shapes returned by the API layer — they are
deliberately separate from the SQLAlchemy models (market_data.py) so
the public contract can evolve independently of the storage schema.

Field naming follows the existing convention in this codebase: snake_case
everywhere, with numeric types as float | None rather than Decimal to
keep JSON serialisation clean.
"""

from __future__ import annotations

import datetime as dt

from pydantic import BaseModel, ConfigDict


class AnalystRatingBucket(BaseModel):
    """One row of the analystView array — counts per rating category."""

    model_config = ConfigDict(from_attributes=True)

    rating_name: str  # "Strong Buy" | "Buy" | "Hold" | "Sell" | "Strong Sell" | "Total"
    rating_value: int  # 1–5 (6 = "Total" row)
    count_latest: int | None = None
    count_1w_ago: int | None = None
    count_1m_ago: int | None = None
    count_2m_ago: int | None = None
    count_3m_ago: int | None = None


class AnalystConsensusResponse(BaseModel):
    """
    Full analyst consensus block for a stock.

    `rating_buckets` is the detailed per-category breakdown (5 rows +
    optional Total row). `mean_rating` is IndianAPI's weighted mean on
    the 1–5 scale (lower = more bullish). `consensus_label` is the
    human-readable overall verdict (e.g. "Strong Buy").
    """

    model_config = ConfigDict(from_attributes=True)

    symbol: str
    date: dt.date
    strong_buy: int | None = None
    buy: int | None = None
    hold: int | None = None
    sell: int | None = None
    strong_sell: int | None = None
    total_analysts: int | None = None
    mean_rating: float | None = None
    consensus_rating_value: int | None = None
    consensus_label: str | None = None

    # Full time-series breakdown (5 + Total rows)
    rating_buckets: list[AnalystRatingBucket] = []


class RiskMeterResponse(BaseModel):
    """IndianAPI proprietary risk classification for a stock."""

    model_config = ConfigDict(from_attributes=True)

    symbol: str
    date: dt.date
    category_name: str | None = None
    std_dev: float | None = None


class TargetPriceSnapshotItem(BaseModel):
    """Historical price-target snapshot at one lookback age."""

    age: str  # "OneWeekAgo" | "ThirtyDaysAgo" | "SixtyDaysAgo" | "NinetyDaysAgo"
    mean: float | None = None
    high: float | None = None
    low: float | None = None
    median: float | None = None
    num_estimates: int | None = None
    std_dev: float | None = None


class TargetPriceResponse(BaseModel):
    """
    Analyst price target and recommendation summary for a stock.

    `upside_pct` is computed server-side from the current price and
    `target_mean` — None if either is missing.
    """

    model_config = ConfigDict(from_attributes=True)

    symbol: str
    date: dt.date
    target_mean: float | None = None
    target_high: float | None = None
    target_low: float | None = None
    target_median: float | None = None
    target_num_estimates: int | None = None
    target_std_dev: float | None = None
    rec_mean: float | None = None
    rec_num: int | None = None
    # Derived: (target_mean / current_price - 1) * 100
    upside_pct: float | None = None
    # Historical snapshots (up to 4 ages)
    snapshots: list[TargetPriceSnapshotItem] = []


class ForecastPeriod(BaseModel):
    """One fiscal-period row within a /stock_forecasts response."""

    fiscal_year: int | None = None
    period_label: str | None = None  # e.g. "FY", "QTR4"
    mean_value: float | None = None
    high_value: float | None = None
    low_value: float | None = None
    num_estimates: int | None = None


class StockForecastResponse(BaseModel):
    """
    Analyst estimates / actuals for one measure across multiple fiscal periods.

    `measure_code` e.g. "EPS", `period_type` "Annual"|"Interim",
    `data_type` "Estimates"|"Actuals".
    """

    model_config = ConfigDict(from_attributes=True)

    symbol: str
    date: dt.date
    measure_code: str
    measure_name: str | None = None
    period_type: str
    data_type: str
    periods: list[ForecastPeriod] = []


class AnalystSummaryResponse(BaseModel):
    """
    Combined analyst summary returned by GET /companies/{symbol}/analyst.

    Groups all analyst data into one response to avoid multiple round-trips
    from the frontend.
    """

    symbol: str
    consensus: AnalystConsensusResponse | None = None
    risk_meter: RiskMeterResponse | None = None
    target_price: TargetPriceResponse | None = None
    # EPS and EBITDA Annual Estimates — the two most-used forecast series
    eps_annual_estimates: StockForecastResponse | None = None
    ebitda_annual_estimates: StockForecastResponse | None = None
