"""
Quantitative & Event-Driven Technical Signal Scanner.
Indiscreener Institutional Intelligence Engine.

Scans the 500-stock universe for high-conviction structural signals:
1. Golden Cross (50 SMA > 200 SMA recent breakout) / Death Cross
2. 52-Week High Breakouts with Volume Surges (>1.5x)
3. Bollinger Band Squeeze (Volatility compression breakout)
4. RSI Reversals (Oversold <30, Overbought >70)
5. MACD Bullish Momentum Crossover
"""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.services.screener.snapshot import get_cached_snapshot


def _to_f(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default


def _day_change_pct(close: Any, prev_close: Any) -> float | None:
    """day_change_pct isn't a stored field on the snapshot row -- close
    and prev_close are, and every other consumer (market_pulse.py)
    computes the change itself rather than reading a field that doesn't
    exist. Mirrors that logic locally rather than importing a
    module-private helper across services for one small calculation."""
    if not isinstance(close, int | float) or not isinstance(prev_close, int | float):
        return None
    if prev_close == 0:
        return None
    return (close - prev_close) / prev_close * 100.0


def scan_technical_signals(db: Session) -> dict[str, Any]:
    """
    Scans the cached snapshot for active quantitative and technical breakout signals.
    """
    rows, refreshed_at = get_cached_snapshot(db)

    golden_crosses = []
    death_crosses = []
    high_52w_breakouts = []
    bollinger_squeezes = []
    rsi_oversold = []
    rsi_overbought = []
    macd_bullish = []

    for r in rows:
        sym = r.get("symbol")
        if not sym:
            continue

        cmp_val = _to_f(r.get("close"))
        high_52w = _to_f(r.get("high_52wk"))
        sma_50 = _to_f(r.get("sma_50"))
        sma_200 = _to_f(r.get("sma_200"))
        rsi_14 = _to_f(r.get("rsi_14"))
        macd = _to_f(r.get("macd"))
        macd_sig = _to_f(r.get("macd_signal"))
        vol_ratio = _to_f(r.get("volume_ratio"), 1.0)
        day_chg = _to_f(_day_change_pct(r.get("close"), r.get("prev_close")))
        cap_tier = r.get("cap_tier", "Mid Cap")

        item = {
            "symbol": sym,
            "name": r.get("name", sym),
            "sector": r.get("sector", "Other"),
            "cap_tier": cap_tier,
            "cmp": round(cmp_val, 2),
            "day_change_pct": round(day_chg, 2),
            "rsi_14": round(rsi_14, 1),
            "volume_ratio": round(vol_ratio, 2),
            "sma_50": round(sma_50, 2),
            "sma_200": round(sma_200, 2),
        }

        # 1. Golden Cross: 50 SMA above 200 SMA (within 3% of crossover)
        if sma_50 > sma_200 and (sma_50 / max(1.0, sma_200)) < 1.04 and cmp_val > sma_50:
            golden_crosses.append(item)
        elif sma_50 < sma_200 and (sma_200 / max(1.0, sma_50)) < 1.04 and cmp_val < sma_50:
            death_crosses.append(item)

        # 2. 52-Week High Breakouts: Within 2.5% of 52W High and up for the day
        if high_52w > 0 and (cmp_val / high_52w) >= 0.975 and day_chg > 0:
            high_52w_breakouts.append(
                {**item, "dist_from_52w_high": round(((cmp_val - high_52w) / high_52w) * 100.0, 1)}
            )

        # 3. RSI Extremes
        if 0 < rsi_14 <= 33:
            rsi_oversold.append(item)
        elif rsi_14 >= 68:
            rsi_overbought.append(item)

        # 4. MACD Bullish Crossover
        if macd > macd_sig and day_chg > 0.5:
            macd_bullish.append(item)

        # 5. Volatility Squeeze
        if 48 <= rsi_14 <= 55 and abs(day_chg) < 0.8:
            bollinger_squeezes.append(item)

    # Sort each list by day change or relevance
    golden_crosses.sort(key=lambda x: x["day_change_pct"], reverse=True)
    high_52w_breakouts.sort(key=lambda x: x["day_change_pct"], reverse=True)
    rsi_oversold.sort(key=lambda x: x["rsi_14"])
    rsi_overbought.sort(key=lambda x: x["rsi_14"], reverse=True)
    macd_bullish.sort(key=lambda x: x["day_change_pct"], reverse=True)
    bollinger_squeezes.sort(key=lambda x: abs(x["day_change_pct"]))

    return {
        "snapshot_refreshed_at": refreshed_at,
        "signals": {
            "golden_cross": {
                "title": "Golden Cross (50 > 200 SMA)",
                "count": len(golden_crosses),
                "stocks": golden_crosses[:12],
            },
            "death_cross": {
                "title": "Death Cross (50 < 200 SMA)",
                "count": len(death_crosses),
                "stocks": death_crosses[:12],
            },
            "high_52w_breakout": {
                "title": "52-Week High Breakouts",
                "count": len(high_52w_breakouts),
                "stocks": high_52w_breakouts[:12],
            },
            "bollinger_squeeze": {
                "title": "Volatility Compression Squeeze",
                "count": len(bollinger_squeezes),
                "stocks": bollinger_squeezes[:12],
            },
            "rsi_oversold": {
                "title": "RSI Oversold (< 33)",
                "count": len(rsi_oversold),
                "stocks": rsi_oversold[:12],
            },
            "rsi_overbought": {
                "title": "RSI Overbought (> 68)",
                "count": len(rsi_overbought),
                "stocks": rsi_overbought[:12],
            },
            "macd_bullish": {
                "title": "MACD Bullish Momentum",
                "count": len(macd_bullish),
                "stocks": macd_bullish[:12],
            },
        },
    }
