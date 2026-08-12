"""Deterministic, explainable research scoring for Moomoo market data.

The scorer is intentionally independent from the Moomoo SDK so it can be
tested without OpenD. It ranks research evidence; it never creates an order,
portfolio action, or return forecast.
"""

from __future__ import annotations

import math
import statistics
from typing import Any, Iterable


FACTOR_WEIGHTS = {
    "Technical momentum": 30,
    "Fundamental quality": 25,
    "Catalysts & sentiment": 20,
    "Volume / participation": 15,
    "Risk resilience": 10,
}


def _finite(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(value, upper))


def normalise_history(rows: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convert Moomoo candlestick rows to the small public history contract."""

    points: list[dict[str, Any]] = []
    for row in rows:
        close = _finite(row.get("close"))
        volume = _finite(row.get("volume"))
        if close is None or close <= 0:
            continue
        time_key = str(row.get("time_key") or "")
        if not time_key:
            continue
        points.append(
            {
                "date": time_key[:10],
                "close": round(close, 4),
                "volume": round(max(volume or 0.0, 0.0), 2),
            }
        )

    points.sort(key=lambda point: point["date"])
    return points


def _return_between(closes: list[float], sessions: int) -> float:
    if len(closes) <= sessions or closes[-sessions - 1] <= 0:
        return 0.0
    return (closes[-1] / closes[-sessions - 1]) - 1.0


def _annualised_volatility(closes: list[float]) -> float:
    returns = [
        (current / previous) - 1.0
        for previous, current in zip(closes, closes[1:])
        if previous > 0
    ]
    if len(returns) < 2:
        return 0.0
    return statistics.pstdev(returns) * math.sqrt(252)


def _max_drawdown(closes: list[float]) -> float:
    peak = 0.0
    drawdown = 0.0
    for close in closes:
        peak = max(peak, close)
        if peak > 0:
            drawdown = min(drawdown, (close / peak) - 1.0)
    return abs(drawdown)


def _risk_label(volatility: float, drawdown: float) -> str:
    if volatility >= 0.42 or drawdown >= 0.28:
        return "Elevated"
    if volatility >= 0.24 or drawdown >= 0.16:
        return "Moderate"
    return "Lower"


def _band(score: int) -> str:
    if score >= 80:
        return "Positive research signal"
    if score >= 70:
        return "Watch and investigate"
    return "No clear opportunity"


def analyse_instrument(
    *,
    quote: dict[str, Any],
    history: list[dict[str, Any]],
    metadata: dict[str, Any],
    market_state: str | None,
) -> dict[str, Any]:
    """Build an explainable score from live history plus labelled baselines."""

    closes = [float(point["close"]) for point in history]
    volumes = [float(point["volume"]) for point in history if float(point["volume"]) > 0]

    return_20 = _return_between(closes, 20)
    return_60 = _return_between(closes, 60)
    ma20 = statistics.fmean(closes[-20:]) if closes else 0.0
    price = float(quote["lastPrice"])

    momentum = 15.0
    momentum += _clamp(return_20 / 0.15, -1.0, 1.0) * 7.5
    momentum += _clamp(return_60 / 0.30, -1.0, 1.0) * 4.5
    if ma20 > 0:
        momentum += _clamp(((price / ma20) - 1.0) / 0.08, -1.0, 1.0) * 3.0
    momentum = _clamp(momentum, 0.0, 30.0)

    quality = _clamp(float(metadata.get("quality_baseline", 15)), 0.0, 25.0)
    catalysts = _clamp(float(metadata.get("catalyst_baseline", 10)), 0.0, 20.0)

    participation = 7.5
    if len(volumes) >= 40:
        recent_volume = statistics.fmean(volumes[-20:])
        prior_volume = statistics.fmean(volumes[-40:-20])
        ratio = recent_volume / prior_volume if prior_volume > 0 else 1.0
        participation += _clamp((ratio - 1.0) / 0.6, -1.0, 1.0) * 7.5
    participation = _clamp(participation, 0.0, 15.0)

    volatility = _annualised_volatility(closes[-90:])
    drawdown = _max_drawdown(closes[-90:])
    resilience = 10.0
    resilience -= _clamp((volatility - 0.15) / 0.45, 0.0, 1.0) * 5.5
    resilience -= _clamp(drawdown / 0.35, 0.0, 1.0) * 4.5
    resilience = _clamp(resilience, 0.0, 10.0)

    factor_values = [
        ("Technical momentum", momentum, "Moomoo adjusted daily history"),
        ("Fundamental quality", quality, "Curated baseline; fundamental feed pending"),
        ("Catalysts & sentiment", catalysts, "Curated baseline; news feed pending"),
        ("Volume / participation", participation, "Moomoo adjusted daily history"),
        ("Risk resilience", resilience, "Moomoo adjusted daily history"),
    ]
    factors = [
        {
            "label": label,
            "score": int(round(score)),
            "max": FACTOR_WEIGHTS[label],
            "source": source,
        }
        for label, score, source in factor_values
    ]
    total = int(round(sum(factor["score"] for factor in factors)))
    risk = _risk_label(volatility, drawdown)

    if len(history) >= 80 and len(volumes) >= 40:
        confidence = "Medium-high"
    elif len(history) >= 40:
        confidence = "Medium"
    else:
        confidence = "Low"

    direction = "improved" if return_20 > 0.03 else "softened" if return_20 < -0.03 else "held steady"
    participation_text = "above" if participation > 9 else "below" if participation < 6 else "near"
    summary = (
        f"The market-data baseline is {_band(total).lower()}. "
        f"Twenty-session momentum is {return_20 * 100:+.1f}% and recent participation is {participation_text} its prior baseline."
    )
    changed = (
        f"Momentum {direction}: 20-session change {return_20 * 100:+.1f}% and "
        f"60-session change {return_60 * 100:+.1f}%."
    )
    invalidates = (
        "The evidence should be reviewed if price loses its 20-session trend, participation weakens materially, "
        "or new company information contradicts the curated quality baseline."
    )

    risks = list(metadata.get("risks", []))
    if volatility >= 0.32:
        risks.append("Elevated historical price volatility")
    if drawdown >= 0.20:
        risks.append("Material drawdown observed in the analysis window")

    return {
        "code": quote["code"],
        "ticker": quote["code"].split(".", 1)[-1],
        "name": quote["name"],
        "exchange": metadata["exchange"],
        "sector": metadata["sector"],
        "currency": metadata["currency"],
        "lastPrice": quote["lastPrice"],
        "previousClose": quote["previousClose"],
        "changePercent": quote["changePercent"],
        "sourceTime": quote.get("sourceTime"),
        "marketState": market_state or "UNKNOWN",
        "history": history,
        "score": total,
        "band": _band(total),
        "risk": risk,
        "confidence": confidence,
        "summary": summary,
        "changed": changed,
        "invalidates": invalidates,
        "risks": risks[:4],
        "factors": factors,
        "metrics": {
            "return20": round(return_20 * 100, 2),
            "return60": round(return_60 * 100, 2),
            "annualisedVolatility": round(volatility * 100, 2),
            "maxDrawdown": round(drawdown * 100, 2),
            "historySessions": len(history),
        },
        "dataCompleteness": "partial",
        "modelVersion": "Market-data baseline v1.0",
    }
