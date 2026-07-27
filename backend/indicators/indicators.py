from typing import Any

import pandas as pd

from indicators.bolinger import (
    BollingerResult,
    calculate_bollinger_bands,
)
from indicators.ema import calculate_ema
from indicators.macd import (
    MACDResult,
    calculate_macd,
)
from indicators.rsi import calculate_rsi
from indicators.sma import calculate_sma


class IndicatorError(Exception):
    """Teknik indikatör hesaplama hatası."""


def round_optional(
    value: Any,
    digits: int = 4,
) -> float | None:
    """
    Sayısal değeri JSON ile uyumlu float
    değerine dönüştürür.
    """

    if value is None:
        return None

    try:
        numeric_value = float(value)
    except (TypeError, ValueError):
        return None

    if pd.isna(numeric_value):
        return None

    return round(numeric_value, digits)


def add_indicators(
    data: pd.DataFrame,
) -> pd.DataFrame:
    """
    OHLCV DataFrame'ine temel teknik
    indikatör sütunlarını ekler.
    """

    if "Close" not in data.columns:
        raise IndicatorError(
            "İndikatör hesabı için Close sütunu bulunamadı."
        )

    result = data.copy()

    close = pd.to_numeric(
        result["Close"],
        errors="coerce",
    )

    result["SMA_20"] = calculate_sma(
        close,
        period=20,
    )

    result["SMA_50"] = calculate_sma(
        close,
        period=50,
    )

    result["EMA_12"] = calculate_ema(
        close,
        period=12,
    )

    result["EMA_26"] = calculate_ema(
        close,
        period=26,
    )

    result["RSI_14"] = calculate_rsi(
        close,
        period=14,
    )

    macd_result = calculate_macd(
        close,
        fast_period=12,
        slow_period=26,
        signal_period=9,
    )

    result["MACD"] = macd_result.macd
    result["MACD_SIGNAL"] = macd_result.signal
    result["MACD_HISTOGRAM"] = macd_result.histogram

    bollinger_result = calculate_bollinger_bands(
        close,
        period=20,
        standard_deviation=2.0,
    )

    result["BOLLINGER_UPPER_20"] = bollinger_result.upper
    result["BOLLINGER_MIDDLE_20"] = bollinger_result.middle
    result["BOLLINGER_LOWER_20"] = bollinger_result.lower

    return result


def get_latest_indicators(
    data: pd.DataFrame,
) -> dict[str, float | None]:
    """
    Son mumdaki indikatör değerlerini döndürür.
    """

    if data.empty:
        raise IndicatorError(
            "İndikatör sonucu alınacak veri bulunamadı."
        )

    latest_row = data.iloc[-1]

    return {
        "rsi14": round_optional(
            latest_row.get("RSI_14")
        ),
        "sma20": round_optional(
            latest_row.get("SMA_20")
        ),
        "sma50": round_optional(
            latest_row.get("SMA_50")
        ),
        "ema12": round_optional(
            latest_row.get("EMA_12")
        ),
        "ema26": round_optional(
            latest_row.get("EMA_26")
        ),
        "macd": round_optional(
            latest_row.get("MACD")
        ),
        "macdSignal": round_optional(
            latest_row.get("MACD_SIGNAL")
        ),
        "macdHistogram": round_optional(
            latest_row.get("MACD_HISTOGRAM")
        ),
        "bollingerUpper20": round_optional(
            latest_row.get("BOLLINGER_UPPER_20")
        ),
        "bollingerMiddle20": round_optional(
            latest_row.get("BOLLINGER_MIDDLE_20")
        ),
        "bollingerLower20": round_optional(
            latest_row.get("BOLLINGER_LOWER_20")
        ),
    }


__all__ = [
    "IndicatorError",
    "BollingerResult",
    "MACDResult",
    "round_optional",
    "calculate_sma",
    "calculate_ema",
    "calculate_rsi",
    "calculate_macd",
    "calculate_bollinger_bands",
    "add_indicators",
    "get_latest_indicators",
]