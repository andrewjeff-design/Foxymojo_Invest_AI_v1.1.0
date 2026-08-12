"""Read-only HTTPS gateway from Foxymojo Invest AI to Moomoo OpenD.

Only quotation, market-state, historical candlestick and deterministic research
data are exposed. Account, position, order and trade contexts are not imported.
"""

from __future__ import annotations

import os
import secrets
import threading
import time
from datetime import datetime, timezone
from typing import Any, Callable

from fastapi import FastAPI, Header, HTTPException, Query
from moomoo import AuType, KLType, OpenQuoteContext, RET_OK

from .normalise import normalise_snapshot
from .research import analyse_instrument, normalise_history


UNIVERSE: dict[str, dict[str, dict[str, Any]]] = {
    "MY": {
        "MY.5347": {"exchange": "BURSA", "sector": "Utilities", "currency": "MYR", "quality_baseline": 22, "catalyst_baseline": 14, "risks": ["Regulatory changes", "Fuel-cost volatility", "Capital expenditure execution"]},
        "MY.1155": {"exchange": "BURSA", "sector": "Financials", "currency": "MYR", "quality_baseline": 23, "catalyst_baseline": 13, "risks": ["Credit-cycle exposure", "Net interest margin pressure", "Regional currency effects"]},
        "MY.0166": {"exchange": "BURSA", "sector": "Technology", "currency": "MYR", "quality_baseline": 17, "catalyst_baseline": 15, "risks": ["Customer concentration", "Semiconductor cycle", "Supply-chain exposure"]},
        "MY.5288": {"exchange": "BURSA", "sector": "Real Estate", "currency": "MYR", "quality_baseline": 19, "catalyst_baseline": 12, "risks": ["Property-cycle exposure", "Interest-rate sensitivity", "Execution timing"]},
    },
    "US": {
        "US.MSFT": {"exchange": "NASDAQ", "sector": "Technology", "currency": "USD", "quality_baseline": 24, "catalyst_baseline": 16, "risks": ["Valuation sensitivity", "Cloud competition", "Regulatory scrutiny"]},
        "US.COST": {"exchange": "NASDAQ", "sector": "Consumer Staples", "currency": "USD", "quality_baseline": 24, "catalyst_baseline": 14, "risks": ["Premium valuation", "Consumer spending shifts", "Margin pressure"]},
        "US.NVDA": {"exchange": "NASDAQ", "sector": "Technology", "currency": "USD", "quality_baseline": 21, "catalyst_baseline": 17, "risks": ["High volatility", "Supply-chain concentration", "Competitive response"]},
        "US.DIS": {"exchange": "NYSE", "sector": "Communication Services", "currency": "USD", "quality_baseline": 18, "catalyst_baseline": 12, "risks": ["Execution complexity", "Content economics", "Cyclical advertising"]},
    },
}

ALLOWED_CODES = {market: set(instruments) for market, instruments in UNIVERSE.items()}
ALL_ALLOWED_CODES = set().union(*ALLOWED_CODES.values())

OPEN_D_HOST = os.getenv("OPEN_D_HOST", "127.0.0.1")
OPEN_D_PORT = int(os.getenv("OPEN_D_PORT", "11111"))
CACHE_TTL_SECONDS = max(5, min(int(os.getenv("CACHE_TTL_SECONDS", "15")), 300))
RESEARCH_CACHE_TTL_SECONDS = max(30, min(int(os.getenv("RESEARCH_CACHE_TTL_SECONDS", "300")), 3600))
BRIDGE_API_TOKEN = os.getenv("BRIDGE_API_TOKEN", "")
QUOTE_MODE = os.getenv("MOOMOO_QUOTE_MODE", "account-entitled")

app = FastAPI(
    title="Foxymojo Moomoo Research Bridge",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

_cache: dict[str, tuple[float, dict[str, Any]]] = {}
_cache_lock = threading.Lock()


def _authorise(authorization: str | None) -> None:
    if not BRIDGE_API_TOKEN:
        raise HTTPException(status_code=503, detail="Bridge token is not configured")
    expected = f"Bearer {BRIDGE_API_TOKEN}"
    if not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Unauthorised")


def _cached(key: str, ttl: int) -> dict[str, Any] | None:
    with _cache_lock:
        cached = _cache.get(key)
        if not cached or time.monotonic() - cached[0] > ttl:
            return None
        return cached[1]


def _remember(key: str, payload: dict[str, Any]) -> dict[str, Any]:
    with _cache_lock:
        _cache[key] = (time.monotonic(), payload)
    return payload


def _with_quote_context(callback: Callable[[OpenQuoteContext], dict[str, Any]]) -> dict[str, Any]:
    context = OpenQuoteContext(host=OPEN_D_HOST, port=OPEN_D_PORT)
    try:
        return callback(context)
    finally:
        context.close()


def _snapshot_rows(context: OpenQuoteContext, market: str) -> list[dict[str, Any]]:
    return_code, snapshot = context.get_market_snapshot(sorted(ALLOWED_CODES[market]))
    if return_code != RET_OK:
        raise RuntimeError("OpenD rejected the market snapshot request")
    quotes = normalise_snapshot(snapshot.to_dict("records"), ALLOWED_CODES[market])
    if not quotes:
        raise RuntimeError("OpenD returned no authorised quote rows")
    return quotes


def _market_states(context: OpenQuoteContext, market: str) -> dict[str, str]:
    return_code, data = context.get_market_state(sorted(ALLOWED_CODES[market]))
    if return_code != RET_OK:
        return {}
    states: dict[str, str] = {}
    for row in data.to_dict("records"):
        code = str(row.get("code", "")).upper()
        if code in ALLOWED_CODES[market]:
            states[code] = str(row.get("market_state") or "UNKNOWN")
    return states


def _history_rows(context: OpenQuoteContext, code: str, count: int = 120) -> list[dict[str, Any]]:
    return_code, data, _ = context.request_history_kline(
        code,
        ktype=KLType.K_DAY,
        autype=AuType.QFQ,
        max_count=count,
    )
    if return_code != RET_OK:
        raise RuntimeError(f"OpenD rejected historical data for {code}")
    return normalise_history(data.to_dict("records"))


def _fetch_quotes(market: str) -> dict[str, Any]:
    key = f"quotes:{market}"
    cached = _cached(key, CACHE_TTL_SECONDS)
    if cached:
        return cached

    def operation(context: OpenQuoteContext) -> dict[str, Any]:
        return {
            "status": "connected",
            "provider": "Moomoo OpenAPI",
            "market": market,
            "quoteMode": QUOTE_MODE,
            "receivedAt": datetime.now(timezone.utc).isoformat(),
            "quotes": _snapshot_rows(context, market),
        }

    return _remember(key, _with_quote_context(operation))


def _fetch_history(code: str, count: int) -> dict[str, Any]:
    key = f"history:{code}:{count}"
    cached = _cached(key, RESEARCH_CACHE_TTL_SECONDS)
    if cached:
        return cached

    def operation(context: OpenQuoteContext) -> dict[str, Any]:
        return {
            "status": "connected",
            "provider": "Moomoo OpenAPI",
            "code": code,
            "adjustment": "forward-adjusted",
            "interval": "1d",
            "receivedAt": datetime.now(timezone.utc).isoformat(),
            "history": _history_rows(context, code, count),
        }

    return _remember(key, _with_quote_context(operation))


def _fetch_research(market: str) -> dict[str, Any]:
    key = f"research:{market}"
    cached = _cached(key, RESEARCH_CACHE_TTL_SECONDS)
    if cached:
        return cached

    def operation(context: OpenQuoteContext) -> dict[str, Any]:
        quotes = _snapshot_rows(context, market)
        states = _market_states(context, market)
        instruments: list[dict[str, Any]] = []
        warnings: list[str] = []
        for quote in quotes:
            code = quote["code"]
            try:
                history = _history_rows(context, code, 120)
            except RuntimeError:
                history = []
                warnings.append(f"Historical data unavailable for {code}")
            instruments.append(
                analyse_instrument(
                    quote=quote,
                    history=history,
                    metadata=UNIVERSE[market][code],
                    market_state=states.get(code),
                )
            )
        instruments.sort(key=lambda item: item["score"], reverse=True)
        return {
            "status": "connected",
            "provider": "Moomoo OpenAPI",
            "market": market,
            "quoteMode": QUOTE_MODE,
            "receivedAt": datetime.now(timezone.utc).isoformat(),
            "modelVersion": "Market-data baseline v1.0",
            "dataCompleteness": "partial",
            "instruments": instruments,
            "warnings": warnings,
        }

    return _remember(key, _with_quote_context(operation))


@app.get("/healthz")
def healthz(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    _authorise(authorization)
    return {
        "status": "ready",
        "scope": "quotes-history-research-only",
        "version": "1.0.0",
        "markets": sorted(UNIVERSE),
        "trading": False,
    }


@app.get("/v1/quotes")
def quotes(
    market: str = Query(pattern="^(MY|US)$"),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    _authorise(authorization)
    try:
        return _fetch_quotes(market)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="OpenD quote service is unavailable") from exc


@app.get("/v1/history")
def history(
    code: str = Query(min_length=4, max_length=16),
    count: int = Query(default=120, ge=30, le=250),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    _authorise(authorization)
    code = code.upper()
    if code not in ALL_ALLOWED_CODES:
        raise HTTPException(status_code=400, detail="Instrument is outside the approved research universe")
    try:
        return _fetch_history(code, count)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="OpenD history service is unavailable") from exc


@app.get("/v1/research")
def research(
    market: str = Query(pattern="^(MY|US)$"),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    _authorise(authorization)
    try:
        return _fetch_research(market)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="OpenD research service is unavailable") from exc
