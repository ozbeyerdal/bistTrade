import pandas as pd


def calculate_rsi(
    close: pd.Series,
    period: int = 14,
) -> pd.Series:
    if period <= 0:
        raise ValueError(
            "RSI periyodu sıfırdan büyük olmalıdır."
        )

    delta = close.diff()

    gains = delta.clip(lower=0)
    losses = -delta.clip(upper=0)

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
        average_gain
        / average_loss.replace(0, float("nan"))
    )

    rsi = 100 - (
        100
        / (1 + relative_strength)
    )

    return rsi