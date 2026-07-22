from datetime import date, datetime
from typing import Any

import pandas as pd
import yfinance as yf

from indicators.indicators import (
    IndicatorError,
    add_indicators,
    get_latest_indicators,
    round_optional,
)


class MarketDataError(Exception):
    """Piyasa verisi alınamadığında oluşan hata."""


def normalize_bist_symbol(
    symbol: str,
) -> str:
    """
    ASELS veya ASELS.IS biçimindeki sembolü
    Yahoo Finance biçimine dönüştürür.
    """

    cleaned_symbol = symbol.strip().upper()

    if not cleaned_symbol:
        raise MarketDataError(
            "Hisse sembolü boş bırakılamaz."
        )

    if cleaned_symbol.endswith(".IS"):
        return cleaned_symbol

    return f"{cleaned_symbol}.IS"


def clean_number(
    value: Any,
) -> float | None:
    """
    Pandas veya NumPy sayısal değerlerini
    JSON ile uyumlu float değerine dönüştürür.
    """

    if value is None:
        return None

    try:
        numeric_value = float(value)
    except (TypeError, ValueError):
        return None

    if pd.isna(numeric_value):
        return None

    return round(numeric_value, 4)


def format_date(
    value: Any,
) -> str:
    """
    Tarihi YYYY-MM-DD biçimine dönüştürür.
    """

    if isinstance(value, pd.Timestamp):
        return value.strftime("%Y-%m-%d")

    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")

    if isinstance(value, date):
        return value.strftime("%Y-%m-%d")

    return str(value)


def prepare_yfinance_columns(
    data: pd.DataFrame,
) -> pd.DataFrame:
    """
    yfinance tarafından döndürülen MultiIndex
    sütun yapısını normal sütunlara dönüştürür.
    """

    result = data.copy()

    if isinstance(
        result.columns,
        pd.MultiIndex,
    ):
        result.columns = (
            result.columns.get_level_values(0)
        )

    return result


def validate_market_data(
    data: pd.DataFrame,
    yahoo_symbol: str,
) -> pd.DataFrame:
    """
    Fiyat verisindeki zorunlu sütunları ve
    kullanılabilir mumları kontrol eder.
    """

    required_columns = {
        "Open",
        "High",
        "Low",
        "Close",
        "Volume",
    }

    missing_columns = required_columns.difference(
        set(data.columns)
    )

    if missing_columns:
        missing_text = ", ".join(
            sorted(missing_columns)
        )

        raise MarketDataError(
            f"Eksik piyasa verisi sütunları: "
            f"{missing_text}"
        )

    cleaned_data = data.dropna(
        subset=[
            "Open",
            "High",
            "Low",
            "Close",
        ]
    ).copy()

    if cleaned_data.empty:
        raise MarketDataError(
            f"{yahoo_symbol} için kullanılabilir "
            "mum verisi bulunamadı."
        )

    return cleaned_data


def create_candles(
    data: pd.DataFrame,
) -> list[dict[str, Any]]:
    """
    DataFrame satırlarını API'de kullanılacak
    mum nesnelerine dönüştürür.
    """

    candles: list[dict[str, Any]] = []

    for index, row in data.iterrows():
        volume = 0

        if (
            "Volume" in data.columns
            and not pd.isna(row["Volume"])
        ):
            volume = int(float(row["Volume"]))

        adjusted_close = row["Close"]

        if "Adj Close" in data.columns:
            adjusted_close = row["Adj Close"]

        candle = {
            "date": format_date(index),
            "open": clean_number(
                row["Open"]
            ),
            "high": clean_number(
                row["High"]
            ),
            "low": clean_number(
                row["Low"]
            ),
            "close": clean_number(
                row["Close"]
            ),
            "adjClose": clean_number(
                adjusted_close
            ),
            "volume": volume,
            "indicators": {
                "rsi14": round_optional(
                    row.get("RSI_14")
                ),
                "sma20": round_optional(
                    row.get("SMA_20")
                ),
                "sma50": round_optional(
                    row.get("SMA_50")
                ),
                "ema12": round_optional(
                    row.get("EMA_12")
                ),
                "ema26": round_optional(
                    row.get("EMA_26")
                ),
            },
        }

        candles.append(candle)

    return candles


def download_stock_history(
    symbol: str,
    period: str = "1y",
    interval: str = "1d",
) -> dict[str, Any]:
    """
    Belirtilen BIST hissesi için OHLCV verilerini
    indirir ve teknik indikatörleri hesaplar.
    """

    yahoo_symbol = normalize_bist_symbol(
        symbol
    )

    try:
        data = yf.download(
            tickers=yahoo_symbol,
            period=period,
            interval=interval,
            auto_adjust=False,
            progress=False,
            threads=False,
        )
    except Exception as error:
        raise MarketDataError(
            f"{yahoo_symbol} verisi indirilirken "
            "hata oluştu."
        ) from error

    if data.empty:
        raise MarketDataError(
            f"{yahoo_symbol} için fiyat "
            "verisi bulunamadı."
        )

    try:
        data = prepare_yfinance_columns(
            data
        )

        data = validate_market_data(
            data=data,
            yahoo_symbol=yahoo_symbol,
        )

        data = add_indicators(data)

        latest_indicators = (
            get_latest_indicators(data)
        )
    except IndicatorError as error:
        raise MarketDataError(
            f"Teknik indikatörler hesaplanamadı: "
            f"{error}"
        ) from error
    except Exception as error:
        raise MarketDataError(
            "Piyasa verisi işlenirken hata oluştu."
        ) from error

    candles = create_candles(data)

    if not candles:
        raise MarketDataError(
            f"{yahoo_symbol} için mum verisi "
            "oluşturulamadı."
        )

    first_candle = candles[0]
    latest_candle = candles[-1]

    first_close = first_candle["close"]
    latest_close = latest_candle["close"]

    price_change = None
    price_change_percent = None

    if (
        first_close is not None
        and latest_close is not None
    ):
        price_change = round(
            latest_close - first_close,
            4,
        )

        if first_close != 0:
            price_change_percent = round(
                (
                    (
                        latest_close
                        - first_close
                    )
                    / first_close
                )
                * 100,
                4,
            )

    normalized_symbol = (
        symbol.strip()
        .upper()
        .replace(".IS", "")
    )

    return {
        "symbol": normalized_symbol,
        "yahooSymbol": yahoo_symbol,
        "period": period,
        "interval": interval,
        "candleCount": len(candles),
        "firstDate": first_candle["date"],
        "lastDate": latest_candle["date"],
        "firstClose": first_close,
        "latestClose": latest_close,
        "priceChange": price_change,
        "priceChangePercent": (
            price_change_percent
        ),
        "latestIndicators": (
            latest_indicators
        ),
        "latestCandle": latest_candle,
        "candles": candles,
    }