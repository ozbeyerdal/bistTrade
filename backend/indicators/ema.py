import pandas as pd


def calculate_ema(
    close: pd.Series,
    period: int,
) -> pd.Series:
    if period <= 0:
        raise ValueError(
            "EMA periyodu sıfırdan büyük olmalıdır."
        )

    return close.ewm(
        span=period,
        adjust=False,
        min_periods=period,
    ).mean()