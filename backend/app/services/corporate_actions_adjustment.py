"""
Corporate Action Retroactive Price & EPS Adjustment Engine
Indiscreener Institutional Intelligence Engine.

Computes cumulative adjustment factors (F_t) across historical split and bonus events
to ensure continuous, uncorrupted price series, technical indicators, and historical EPS.
"""

from __future__ import annotations

import datetime as dt
import re

from sqlalchemy.orm import Session

from app.models.market_data import CorporateAction


def parse_ratio(ratio_str: str | None) -> tuple[float, float] | None:
    """
    Parses a ratio string (e.g. "1:10", "10:1", "1:1", "2:1", "1:2") into (new_shares, old_shares).
    Returns None if unparseable.
    """
    if not ratio_str or not isinstance(ratio_str, str):
        return None

    # Matches patterns like "1:10", "10:1", "1/10", "1 for 10"
    match = re.search(r"(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)", ratio_str)
    if match:
        try:
            num1 = float(match.group(1))
            num2 = float(match.group(2))
            if num1 > 0 and num2 > 0:
                return (num1, num2)
        except (ValueError, TypeError):
            pass

    return None


def calculate_adjustment_factor(action_type: str, ratio_str: str | None) -> float:
    """
    Calculates the multiplier for historical prices before the ex-date.
    For a stock split:
      If 1 share of FV 10 becomes 10 shares of FV 1 (Ratio 10:1 or 1:10 depending on convention):
      Historical price before split should be multiplied by (old_shares / new_shares).
    For a bonus issue:
      If 1:1 bonus (1 bonus share for every 1 existing share, total 2 shares):
      Historical price before bonus should be multiplied by 1 / (1 + bonus_ratio) = 1/2 = 0.5.
    """
    action_type_lower = (action_type or "").lower().strip()
    parsed = parse_ratio(ratio_str)
    if not parsed:
        return 1.0

    a, b = parsed

    if "split" in action_type_lower or "sub-division" in action_type_lower:
        # Standard convention: if new > old (e.g. 10:1), factor is old / new = 0.1
        # If written as 1:10 (1 old to 10 new), factor is 1/10 = 0.1
        if a > b:
            return b / a
        elif b > a:
            return a / b
        return 1.0

    elif "bonus" in action_type_lower:
        # Standard convention: X:Y bonus means X bonus shares for Y existing shares
        # Total shares become Y + X for every Y shares
        # Price multiplier = Y / (X + Y)
        # e.g., 1:1 bonus -> 1 / (1 + 1) = 0.5
        # e.g., 1:2 bonus (1 bonus for 2 held) -> 2 / (1 + 2) = 2/3 ≈ 0.6667
        # e.g., 2:1 bonus (2 bonus for 1 held) -> 1 / (2 + 1) = 1/3 ≈ 0.3333
        bonus_shares = a
        held_shares = b
        return held_shares / (bonus_shares + held_shares)

    return 1.0


def compute_cumulative_adjustment_series(
    db: Session,
    symbol: str,
) -> list[tuple[dt.date, float]]:
    """
    Fetches all historical split and bonus corporate actions for a symbol
    and returns a sorted list of (ex_date, cumulative_factor) tuples.
    """
    actions = (
        db.query(CorporateAction)
        .filter(
            CorporateAction.symbol == symbol.upper(),
            CorporateAction.type.ilike("%split%") | CorporateAction.type.ilike("%bonus%"),
        )
        .order_by(CorporateAction.action_date.desc())
        .all()
    )

    if not actions:
        return []

    # Calculate cumulative factors from latest to oldest
    # For dates before action_date, prices are multiplied by cum_factor
    cum_factor = 1.0
    adjustment_points: list[tuple[dt.date, float]] = []

    for action in actions:
        factor = calculate_adjustment_factor(action.type, action.ratio_or_amount)
        if factor > 0 and factor != 1.0:
            cum_factor *= factor
            adjustment_points.append((action.action_date, cum_factor))

    return sorted(adjustment_points, key=lambda x: x[0])


def adjust_price_row(
    price: float | None,
    action_date: dt.date,
    adjustment_points: list[tuple[dt.date, float]],
) -> float | None:
    """
    Applies the appropriate cumulative adjustment factor to a historical price
    on date `action_date`.
    """
    if price is None:
        return None

    # Find the applicable cumulative factor
    # If action_date < ex_date, multiply by the factor
    multiplier = 1.0
    for ex_date, factor in adjustment_points:
        if action_date < ex_date:
            multiplier = factor
            break

    return round(price * multiplier, 4)
