from dataclasses import dataclass

import pandas as pd


@dataclass
class MACDResult:
    macd: pd.Series
    signal: pd.Series
    histogram: pd.Series


def calculate_macd(
    close: pd.Series,
    fast_period: int = 12,
    slow_period: int = 26,
    signal_period: int = 9,
) -> MACDResult:
    if fast_period <= 0:
        raise ValueError(
            "MACD hızlı periyodu sıfırdan büyük olmalıdır."
        )

    if slow_period <= 0:
        raise ValueError(
            "MACD yavaş periyodu sıfırdan büyük olmalıdır."
        )

    if signal_period <= 0:
        raise ValueError(
            "MACD sinyal periyodu sıfırdan büyük olmalıdır."
        )

    if fast_period >= slow_period:
        raise ValueError(
            "MACD hızlı periyodu yavaş periyottan küçük olmalıdır."
        )

    fast_ema = close.ewm(
        span=fast_period,
        adjust=False,
        min_periods=fast_period,
    ).mean()

    slow_ema = close.ewm(
        span=slow_period,
        adjust=False,
        min_periods=slow_period,
    ).mean()

    macd_series = fast_ema - slow_ema

    signal_series = macd_series.ewm(
        span=signal_period,
        adjust=False,
        min_periods=signal_period,
    ).mean()

    histogram_series = (
        macd_series - signal_series
    )

    return MACDResult(
        macd=macd_series,
        signal=signal_series,
        histogram=histogram_series,
    )