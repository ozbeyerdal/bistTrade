from typing import Any

import pandas as pd

from backtest.engine import (
    BacktestError,
    run_backtest,
)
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


BACKTEST_PERIOD = "5y"
BACKTEST_INTERVAL = "1d"
BACKTEST_FORWARD_DAYS = 10
BACKTEST_MINIMUM_RETURN_PERCENT = 3.0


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

    close = pd.to_numeric(
        pd.Series(close_values),
        errors="coerce",
    )

    close = close.dropna().reset_index(
        drop=True
    )

    if close.empty:
        raise RuleEngineError(
            "Kapanış fiyatı bulunamadı."
        )

    return close.astype("float64")


def determine_risk(
    backtest_score: int,
    signal_count: int,
) -> str:
    """
    Backtest skoru ve sinyal sayısına göre
    geçici risk sınıflandırması yapar.
    """

    if signal_count < 5:
        return "Yüksek"

    if (
        backtest_score >= 70
        and signal_count >= 20
    ):
        return "Düşük"

    if (
        backtest_score >= 40
        and signal_count >= 10
    ):
        return "Orta"

    return "Yüksek"


def scan_single_stock(
    stock: dict[str, str],
    request: ScanRequest,
) -> ScanResult | None:
    """
    Tek bir hisseyi gerçek piyasa verisiyle tarar
    ve stratejiyi geçmiş verilerde backtest eder.
    """

    market_data = download_stock_history(
        symbol=stock["symbol"],
        period=BACKTEST_PERIOD,
        interval=BACKTEST_INTERVAL,
    )

    candles = market_data.get(
        "candles",
        [],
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

    if not fully_matched:
        return None

    backtest_result = run_backtest(
        close=close,
        conditions=request.conditions,
        forward_days=BACKTEST_FORWARD_DAYS,
        minimum_return_percent=(
            BACKTEST_MINIMUM_RETURN_PERCENT
        ),
        only_new_signals=True,
    )

    return ScanResult(
        symbol=stock["symbol"],
        company=stock["company"],
        score=score,
        backtestScore=(
            backtest_result.backtest_score
        ),
        winRate=backtest_result.win_rate,
        signalCount=(
            backtest_result.signal_count
        ),
        risk=determine_risk(
            backtest_score=(
                backtest_result.backtest_score
            ),
            signal_count=(
                backtest_result.signal_count
            ),
        ),
        matchedIndicators=matched_indicators,
        indicatorMatches=indicator_matches,
    )


def run_real_scan(
    request: ScanRequest,
) -> ScanResponse:
    """
    Tanımlı BIST hisselerini gerçek verilerle
    tarar ve sonuçları sıralar.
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
            BacktestError,
        ) as error:
            print(
                f"{stock['symbol']} taranamadı: "
                f"{error}"
            )

        except Exception as error:
            print(
                f"{stock['symbol']} beklenmeyen hata: "
                f"{type(error).__name__}: {error}"
            )

    results.sort(
        key=lambda result: (
            result.backtestScore,
            result.winRate,
            result.score,
            result.signalCount,
        ),
        reverse=True,
    )

    return ScanResponse(
        strategyId=request.strategyId,
        strategyName=request.strategyName,
        scannedStockCount=scanned_stock_count,
        matchedStockCount=len(results),
        backtestPeriod=(
            f"{BACKTEST_PERIOD} veri, "
            f"{BACKTEST_FORWARD_DAYS} işlem günü, "
            f"%{BACKTEST_MINIMUM_RETURN_PERCENT:g} hedef"
        ),
        results=results,
    )