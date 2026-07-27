from concurrent.futures import (
    Future,
    ThreadPoolExecutor,
    as_completed,
)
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
from scanner.stock import (
    StockDefinition,
    StockUniverseError,
    get_bist_500_stocks,
)


# ==========================================================
# Backtest Ayarları
# ==========================================================

BACKTEST_PERIOD = "5y"
BACKTEST_INTERVAL = "1d"
BACKTEST_FORWARD_DAYS = 10
BACKTEST_MINIMUM_RETURN_PERCENT = 3.0


# ==========================================================
# Tarama Ayarları
# ==========================================================

# Yahoo Finance aynı anda çok fazla istek alınca
# hata verebilir.
#
# İlk denemede 6 kullanılabilir.
# Çok fazla bağlantı hatası oluşursa 4 yap.
MAX_SCAN_WORKERS = 6


# ==========================================================
# Yardımcı Fonksiyonlar
# ==========================================================

def candles_to_close_series(
    candles: list[dict[str, Any]],
) -> pd.Series:
    """
    API mum listesinden kullanılabilir bir
    kapanış fiyatı serisi oluşturur.

    Geçersiz ve boş kapanış değerleri temizlenir.
    """

    if not candles:
        raise RuleEngineError(
            "Mum verisi bulunamadı."
        )

    close_values = [
        candle.get("close")
        for candle in candles
    ]

    close = pd.to_numeric(
        pd.Series(
            close_values,
            dtype="float64",
        ),
        errors="coerce",
    )

    close = (
        close
        .dropna()
        .reset_index(drop=True)
        .astype("float64")
    )

    if close.empty:
        raise RuleEngineError(
            "Kapanış fiyatı bulunamadı."
        )

    return close


def determine_risk(
    backtest_score: int,
    signal_count: int,
) -> str:
    """
    Backtest skoru ve geçmiş sinyal sayısına
    göre risk seviyesini belirler.

    Sinyal sayısı azsa sonuç istatistiksel olarak
    yeterli kabul edilmez.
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
    stock: StockDefinition,
    request: ScanRequest,
) -> ScanResult | None:
    """
    Tek bir BIST hissesini tarar.

    İşlem sırası:

    1. Hissenin 5 yıllık fiyat verisini alır.
    2. Strateji koşullarını güncel değerlerle test eder.
    3. Güncel koşullar eşleşmiyorsa None döndürür.
    4. Eşleşiyorsa geçmiş veride backtest yapar.
    5. Sonucu ScanResult biçiminde döndürür.
    """

    symbol = stock["symbol"]
    company = stock["company"]

    market_data = download_stock_history(
        symbol=symbol,
        period=BACKTEST_PERIOD,
        interval=BACKTEST_INTERVAL,
        use_cache=True,
    )

    candles = market_data.get(
        "candles",
        [],
    )

    if not isinstance(
        candles,
        list,
    ):
        raise MarketDataError(
            f"{symbol} için mum verisi "
            "liste biçiminde değil."
        )

    if not candles:
        raise MarketDataError(
            f"{symbol} için mum verisi bulunamadı."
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

    risk = determine_risk(
        backtest_score=(
            backtest_result.backtest_score
        ),
        signal_count=(
            backtest_result.signal_count
        ),
    )

    return ScanResult(
        symbol=symbol,
        company=company,
        score=score,
        backtestScore=(
            backtest_result.backtest_score
        ),
        winRate=(
            backtest_result.win_rate
        ),
        signalCount=(
            backtest_result.signal_count
        ),
        risk=risk,
        matchedIndicators=matched_indicators,
        indicatorMatches=indicator_matches,
    )


def print_scan_error(
    stock: StockDefinition,
    error: Exception,
    completed_number: int | None = None,
    total_stock_count: int | None = None,
) -> None:
    """
    Hisse tarama hatasını terminale düzenli
    bir biçimde yazdırır.
    """

    progress_text = ""

    if (
        completed_number is not None
        and total_stock_count is not None
    ):
        progress_text = (
            f"[{completed_number}/"
            f"{total_stock_count}] "
        )

    print(
        f"{progress_text}"
        f"[HATA] {stock['symbol']} "
        f"| {type(error).__name__}: "
        f"{error}"
    )


# ==========================================================
# Ana Tarama Fonksiyonu
# ==========================================================

def run_real_scan(
    request: ScanRequest,
) -> ScanResponse:
    """
    CSV dosyasındaki BIST 500 hisselerini
    paralel şekilde tarar.

    Bir hissede oluşan hata diğer hisselerin
    taranmasını durdurmaz.
    """

    try:
        stocks = get_bist_500_stocks()

    except StockUniverseError as error:
        print(
            "BIST 500 listesi yüklenemedi:",
            error,
        )
        raise

    if not stocks:
        raise StockUniverseError(
            "BIST 500 listesinde hisse bulunamadı."
        )

    total_stock_count = len(stocks)

    results: list[ScanResult] = []

    successfully_scanned_count = 0
    failed_stock_count = 0
    matched_stock_count = 0

    print("")
    print("=" * 72)
    print(
        f"BIST 500 taraması başladı: "
        f"{total_stock_count} hisse"
    )
    print(
        f"Strateji: "
        f"{request.strategyName}"
    )
    print(
        f"Koşul sayısı: "
        f"{len(request.conditions)}"
    )
    print(
        f"Paralel işçi: "
        f"{MAX_SCAN_WORKERS}"
    )
    print(
        f"Backtest dönemi: "
        f"{BACKTEST_PERIOD}"
    )
    print("=" * 72)

    future_stock_map: dict[
        Future[ScanResult | None],
        StockDefinition,
    ] = {}

    with ThreadPoolExecutor(
        max_workers=MAX_SCAN_WORKERS
    ) as executor:

        for stock in stocks:
            future = executor.submit(
                scan_single_stock,
                stock,
                request,
            )

            future_stock_map[future] = stock

        completed_futures = as_completed(
            future_stock_map
        )

        for completed_number, future in enumerate(
            completed_futures,
            start=1,
        ):
            stock = future_stock_map[future]

            try:
                result = future.result()

                successfully_scanned_count += 1

                if result is not None:
                    results.append(result)
                    matched_stock_count += 1

                    print(
                        f"[{completed_number}/"
                        f"{total_stock_count}] "
                        f"{stock['symbol']} "
                        f"| EŞLEŞTİ "
                        f"| Teknik skor: "
                        f"{result.score} "
                        f"| Backtest: "
                        f"{result.backtestScore} "
                        f"| Başarı: "
                        f"%{result.winRate:.2f} "
                        f"| Sinyal: "
                        f"{result.signalCount}"
                    )

                else:
                    print(
                        f"[{completed_number}/"
                        f"{total_stock_count}] "
                        f"{stock['symbol']} "
                        f"| EŞLEŞMEDİ"
                    )

            except (
                MarketDataError,
                RuleEngineError,
                BacktestError,
            ) as error:
                failed_stock_count += 1

                print_scan_error(
                    stock=stock,
                    error=error,
                    completed_number=completed_number,
                    total_stock_count=(
                        total_stock_count
                    ),
                )

            except Exception as error:
                failed_stock_count += 1

                print_scan_error(
                    stock=stock,
                    error=error,
                    completed_number=completed_number,
                    total_stock_count=(
                        total_stock_count
                    ),
                )

    results.sort(
        key=lambda result: (
            result.backtestScore,
            result.winRate,
            result.signalCount,
            result.score,
        ),
        reverse=True,
    )

    print("=" * 72)
    print("BIST 500 taraması tamamlandı.")
    print(
        f"Toplam hedeflenen: "
        f"{total_stock_count}"
    )
    print(
        f"Başarıyla taranan: "
        f"{successfully_scanned_count}"
    )
    print(
        f"Taranamayan / hatalı: "
        f"{failed_stock_count}"
    )
    print(
        f"Stratejiyle eşleşen: "
        f"{matched_stock_count}"
    )
    print("=" * 72)
    print("")

    return ScanResponse(
        strategyId=request.strategyId,
        strategyName=request.strategyName,
        totalStockCount=(
            total_stock_count
        ),
        scannedStockCount=(
            successfully_scanned_count
        ),
        failedStockCount=(
            failed_stock_count
        ),
        matchedStockCount=(
            matched_stock_count
        ),
        backtestPeriod=(
            f"{BACKTEST_PERIOD} veri, "
            f"{BACKTEST_FORWARD_DAYS} işlem günü, "
            f"%{BACKTEST_MINIMUM_RETURN_PERCENT:g} hedef"
        ),
        results=results,
    )