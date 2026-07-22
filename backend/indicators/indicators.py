from typing import Any

import pandas as pd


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


def calculate_sma(
    close: pd.Series,
    period: int,
) -> pd.Series:
    """
    Basit hareketli ortalama hesaplar.

    SMA = Son N kapanış fiyatının ortalaması
    """

    if period <= 0:
        raise IndicatorError(
            "SMA periyodu sıfırdan büyük olmalıdır."
        )

    return close.rolling(
        window=period,
        min_periods=period,
    ).mean()


def calculate_ema(
    close: pd.Series,
    period: int,
) -> pd.Series:
    """
    Üssel hareketli ortalama hesaplar.
    Son fiyatlara daha fazla ağırlık verir.
    """

    if period <= 0:
        raise IndicatorError(
            "EMA periyodu sıfırdan büyük olmalıdır."
        )

    return close.ewm(
        span=period,
        adjust=False,
        min_periods=period,
    ).mean()


def calculate_rsi(
    close: pd.Series,
    period: int = 14,
) -> pd.Series:
    """
    Wilder yöntemine yakın biçimde
    Relative Strength Index hesaplar.

    RSI 0 ile 100 arasında değer üretir.
    """

    if period <= 0:
        raise IndicatorError(
            "RSI periyodu sıfırdan büyük olmalıdır."
        )

    price_change = close.diff()

    gains = price_change.clip(lower=0)
    losses = -price_change.clip(upper=0)

    average_gain = gains.ewm(
        alpha=1 / period,
        adjust=False,
        min_periods=period,
    ).mean()

    average_loss = losses.ewm(
        alpha=1 / period,
        adjust=False,
        min_periods=period,
    ).mean()

    relative_strength = (
        average_gain / average_loss
    )

    rsi = 100 - (
        100 / (1 + relative_strength)
    )

    # Fiyat yalnızca yükselmişse RSI 100 olur.
    rsi = rsi.mask(
        (average_loss == 0)
        & (average_gain > 0),
        100,
    )

    # Fiyat hiç değişmemişse nötr değer kullanılır.
    rsi = rsi.mask(
        (average_loss == 0)
        & (average_gain == 0),
        50,
    )

    return rsi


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
    }