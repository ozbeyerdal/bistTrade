import pandas as pd


def calculate_sma(
    close: pd.Series,
    period: int,
) -> pd.Series:
    if period <= 0:
        raise ValueError(
            "SMA periyodu sıfırdan büyük olmalıdır."
        )

    return close.rolling(
        window=period,
        min_periods=period,
    ).mean()