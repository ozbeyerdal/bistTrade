from dataclasses import dataclass

import pandas as pd


@dataclass
class BollingerResult:
    upper: pd.Series
    middle: pd.Series
    lower: pd.Series


def calculate_bollinger_bands(
    close: pd.Series,
    period: int = 20,
    standard_deviation: float = 2.0,
) -> BollingerResult:
    if period <= 0:
        raise ValueError(
            "Bollinger periyodu sıfırdan büyük olmalıdır."
        )

    if standard_deviation <= 0:
        raise ValueError(
            "Standart sapma katsayısı sıfırdan büyük olmalıdır."
        )

    middle_band = close.rolling(
        window=period,
        min_periods=period,
    ).mean()

    rolling_standard_deviation = close.rolling(
        window=period,
        min_periods=period,
    ).std(ddof=0)

    upper_band = (
        middle_band
        + standard_deviation
        * rolling_standard_deviation
    )

    lower_band = (
        middle_band
        - standard_deviation
        * rolling_standard_deviation
    )

    return BollingerResult(
        upper=upper_band,
        middle=middle_band,
        lower=lower_band,
    )