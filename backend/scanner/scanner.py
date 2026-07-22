from typing import Any

import pandas as pd

from market_data import (
    MarketDataError,
    download_stock_history,
)
from models import (
    ScanRequest,
    ScanResponse,
    ScanResult,
)
from rule_engine import (
    RuleEngineError,
    evaluate_strategy,
)


BIST_STOCKS: list[dict[str, str]] = [
    {
        "symbol": "ASELS",
        "company": "Aselsan Elektronik",
    },
    {
        "symbol": "THYAO",
        "company": "Türk Hava Yolları",
    },
    {
        "symbol": "TUPRS",
        "company": "Tüpraş",
    },
    {
        "symbol": "BIMAS",
        "company": "BİM Birleşik Mağazalar",
    },
    {
        "symbol": "EREGL",
        "company": "Ereğli Demir ve Çelik",
    },
]


def candles_to_close_series(
    candles: list[dict[str, Any]],
) -> pd.Series:
    """
    API mum listesinden kapanış fiyatı serisi oluşturur.
    """

    close_values = [
        candle.get("close")
        for candle in candles
    ]

    close = pd.Series(
        close_values,
        dtype="float64",
    )

    close = close.dropna().reset_index(
        drop=True
    )

    if close.empty:
        raise RuleEngineError(
            "Kapanış fiyatı bulunamadı."
        )

    return close


def determine_risk(
    score: int,
) -> str:
    """
    Geçici risk sınıflandırması.

    Gerçek volatilite tabanlı risk sistemi
    daha sonraki aşamada eklenecek.
    """

    if score >= 80:
        return "Düşük"

    if score >= 50:
        return "Orta"

    return "Yüksek"


def scan_single_stock(
    stock: dict[str, str],
    request: ScanRequest,
) -> ScanResult | None:
    """
    Tek bir hisseyi gerçek piyasa verisiyle tarar.
    """

    market_data = download_stock_history(
        symbol=stock["symbol"],
        period="1y",
        interval="1d",
    )

    candles = market_data.get(
        "candles",
        []
    )

    close = candles_to_close_series(
        candles
    )

    (
        fully_matched,
        score,
        matched_indicators,
        indicator_matches,
    ) = evaluate_strategy(
        close=close,
        conditions=request.conditions,
    )

    # Şimdilik yalnızca bütün koşulları sağlayan
    # hisseleri sonuç listesine ekliyoruz.
    if not fully_matched:
        return None

    return ScanResult(
        symbol=stock["symbol"],
        company=stock["company"],
        score=score,

        # Backtest motoru sonraki aşamada eklenecek.
        backtestScore=0,
        winRate=0,
        signalCount=0,

        risk=determine_risk(score),
        matchedIndicators=matched_indicators,
        indicatorMatches=indicator_matches,
    )


def run_real_scan(
    request: ScanRequest,
) -> ScanResponse:
    """
    Tanımlı BIST hisselerini gerçek verilerle tarar.
    """

    results: list[ScanResult] = []

    scanned_stock_count = 0

    for stock in BIST_STOCKS:
        try:
            result = scan_single_stock(
                stock=stock,
                request=request,
            )

            scanned_stock_count += 1

            if result is not None:
                results.append(result)

        except (
            MarketDataError,
            RuleEngineError,
        ) as error:
            print(
                f"{stock['symbol']} taranamadı: "
                f"{error}"
            )

        except Exception as error:
            print(
                f"{stock['symbol']} beklenmeyen hata: "
                f"{error}"
            )

    results.sort(
        key=lambda result: result.score,
        reverse=True,
    )

    return ScanResponse(
        strategyId=request.strategyId,
        strategyName=request.strategyName,
        scannedStockCount=scanned_stock_count,
        matchedStockCount=len(results),
        backtestPeriod=(
            "Backtest henüz uygulanmadı"
        ),
        results=results,
    )