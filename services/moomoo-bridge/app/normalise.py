"""Pure helpers for converting Moomoo snapshot rows to the public quote contract."""

from __future__ import annotations

import math
from typing import Any, Iterable


def _finite_float(value: Any) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("value must be finite")
    return number


def normalise_snapshot(rows: Iterable[dict[str, Any]], allowed_codes: set[str]) -> list[dict[str, Any]]:
    quotes: list[dict[str, Any]] = []

    for row in rows:
        code = str(row.get("code", "")).upper()
        if code not in allowed_codes:
            continue

        try:
            last_price = _finite_float(row.get("last_price"))
            previous_close = _finite_float(row.get("prev_close_price"))
        except (TypeError, ValueError):
            continue

        change_percent = 0.0
        if previous_close > 0:
            change_percent = ((last_price - previous_close) / previous_close) * 100

        source_time = row.get("update_time")
        quotes.append(
            {
                "code": code,
                "name": str(row.get("name") or code),
                "lastPrice": round(last_price, 4),
                "previousClose": round(previous_close, 4),
                "changePercent": round(change_percent, 4),
                "sourceTime": str(source_time) if source_time else None,
                "volume": round(_finite_float(row.get("volume") or 0), 2),
                "turnover": round(_finite_float(row.get("turnover") or 0), 2),
            }
        )

    return quotes
