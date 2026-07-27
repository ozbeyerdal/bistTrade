from dataclasses import dataclass

import pandas as pd

from models import (
    IndicatorOperand,
    StrategyCondition,
    StrategyOperand,
    ValueOperand,
)
from rule_engine import (
    RuleEngineError,
    compare_values,
    get_indicator_series,
    get_indicator_type,
)


class BacktestError(Exception):
    """Backtest işlemi gerçekleştirilemediğinde oluşur."""


@dataclass
class BacktestSignal:
    """
    Backtest sırasında oluşan tek bir sinyalin sonucu.
    """

    signal_index: int
    entry_price: float
    exit_price: float
    price_change_percent: float
    successful: bool


@dataclass
class BacktestResult:
    """
    Backtest işleminin özet sonucu.
    """

    signal_count: int
    successful_signal_count: int
    failed_signal_count: int
    win_rate: float
    backtest_score: int
    forward_days: int
    minimum_return_percent: float
    signals: list[BacktestSignal]


@dataclass
class PreparedCondition:
    """
    Bir strateji koşulunun backtest için hazırlanmış
    sol ve sağ operand serilerini tutar.
    """

    condition: StrategyCondition
    left_series: pd.Series
    right_series: pd.Series


def prepare_close_series(
    close: pd.Series,
) -> pd.Series:
    """
    Kapanış fiyatı serisini backtest için temizler.

    Tarihsel sıralama korunur. Seri indeksleri sıfırlanır.
    """

    if close.empty:
        raise BacktestError(
            "Backtest için kapanış fiyatı bulunamadı."
        )

    prepared_close = pd.to_numeric(
        close,
        errors="coerce",
    ).reset_index(drop=True)

    if prepared_close.dropna().empty:
        raise BacktestError(
            "Backtest için geçerli kapanış fiyatı bulunamadı."
        )

    return prepared_close.astype("float64")


def prepare_operand_series(
    close: pd.Series,
    operand: StrategyOperand,
) -> pd.Series:
    """
    Bir operandın bütün tarihsel değerlerini hesaplar.

    IndicatorOperand:
        Gerçek indikatör serisini döndürür.

    ValueOperand:
        Sabit değerlerden oluşan seri döndürür.
    """

    if isinstance(operand, IndicatorOperand):
        try:
            operand_series = get_indicator_series(
                close=close,
                operand=operand,
            )
        except (
            RuleEngineError,
            ValueError,
        ) as error:
            raise BacktestError(
                str(error)
            ) from error

        prepared_series = pd.to_numeric(
            operand_series,
            errors="coerce",
        ).reset_index(drop=True)

    elif isinstance(operand, ValueOperand):
        prepared_series = pd.Series(
            data=float(operand.value),
            index=range(len(close)),
            dtype="float64",
        )

    else:
        raise BacktestError(
            "Desteklenmeyen strateji operandı."
        )

    if len(prepared_series) != len(close):
        prepared_series = prepared_series.reindex(
            range(len(close))
        )

    return prepared_series.astype("float64")


def prepare_condition(
    close: pd.Series,
    condition: StrategyCondition,
) -> PreparedCondition:
    """
    Bir koşulun sol ve sağ operand serilerini hazırlar.
    """

    left_series = prepare_operand_series(
        close=close,
        operand=condition.left,
    )

    right_series = prepare_operand_series(
        close=close,
        operand=condition.right,
    )

    return PreparedCondition(
        condition=condition,
        left_series=left_series,
        right_series=right_series,
    )


def get_series_value(
    series: pd.Series,
    index: int,
) -> float | None:
    """
    Bir serideki değeri güvenli biçimde float olarak döndürür.

    Geçersiz indeks, NaN veya sonsuz değerde None döner.
    """

    if index < 0 or index >= len(series):
        return None

    raw_value = series.iloc[index]

    if pd.isna(raw_value):
        return None

    value = float(raw_value)

    if not pd.notna(value):
        return None

    if value in {
        float("inf"),
        float("-inf"),
    }:
        return None

    return value


def evaluate_condition_at_index(
    prepared_condition: PreparedCondition,
    index: int,
) -> bool:
    """
    Bir koşulu belirtilen tarihsel indekste değerlendirir.

    Sadece mevcut ve önceki indeks kullanılır.
    Gelecek değerler koşul değerlendirmesine dahil edilmez.
    """

    current_left = get_series_value(
        series=prepared_condition.left_series,
        index=index,
    )

    current_right = get_series_value(
        series=prepared_condition.right_series,
        index=index,
    )

    if (
        current_left is None
        or current_right is None
    ):
        return False

    previous_left: float | None = None
    previous_right: float | None = None

    if index > 0:
        previous_left = get_series_value(
            series=prepared_condition.left_series,
            index=index - 1,
        )

        previous_right = get_series_value(
            series=prepared_condition.right_series,
            index=index - 1,
        )

    try:
        return compare_values(
            current_left=current_left,
            previous_left=previous_left,
            current_right=current_right,
            previous_right=previous_right,
            operator=prepared_condition.condition.operator,
        )
    except RuleEngineError as error:
        raise BacktestError(
            str(error)
        ) from error


def evaluate_strategy_at_index(
    prepared_conditions: list[PreparedCondition],
    index: int,
) -> bool:
    """
    Bütün strateji koşullarını belirtilen tarihsel
    indeks için değerlendirir.

    Tüm koşulların sağlanması gerekir.
    """

    if not prepared_conditions:
        raise BacktestError(
            "Backtest için hazırlanmış strateji koşulu yok."
        )

    for prepared_condition in prepared_conditions:
        condition_matched = evaluate_condition_at_index(
            prepared_condition=prepared_condition,
            index=index,
        )

        if not condition_matched:
            return False

    return True


def get_operand_required_period(
    operand: StrategyOperand,
) -> int:
    """
    Operandın hesaplanabilmesi için gereken yaklaşık
    minimum mum sayısını döndürür.
    """

    if isinstance(operand, ValueOperand):
        return 1

    if not isinstance(operand, IndicatorOperand):
        raise BacktestError(
            "Operand periyodu belirlenemedi."
        )

    try:
        indicator_type = get_indicator_type(
            operand.indicator
        )
    except RuleEngineError as error:
        raise BacktestError(
            str(error)
        ) from error

    if indicator_type == "CLOSE":
        return 1

    if indicator_type in {
        "RSI",
        "SMA",
        "EMA",
        "BOLLINGER_UPPER",
        "BOLLINGER_MIDDLE",
        "BOLLINGER_LOWER",
    }:
        if operand.period <= 0:
            raise BacktestError(
                f"{operand.indicator} periyodu "
                "sıfırdan büyük olmalıdır."
            )

        return operand.period

    if indicator_type == "MACD":
        return 26

    if indicator_type in {
        "MACD_SIGNAL",
        "MACD_HISTOGRAM",
    }:
        return 35

    raise BacktestError(
        f"Desteklenmeyen indikatör: "
        f"{operand.indicator}"
    )


def get_condition_required_period(
    condition: StrategyCondition,
) -> int:
    """
    Koşulun sol ve sağ tarafındaki en yüksek
    veri ihtiyacını döndürür.
    """

    left_period = get_operand_required_period(
        condition.left
    )

    right_period = get_operand_required_period(
        condition.right
    )

    return max(
        left_period,
        right_period,
    )


def calculate_price_change_percent(
    entry_price: float,
    exit_price: float,
) -> float:
    """
    Giriş ve çıkış fiyatları arasındaki yüzde
    değişimi hesaplar.
    """

    if entry_price <= 0:
        raise BacktestError(
            "Backtest giriş fiyatı sıfırdan büyük olmalıdır."
        )

    return (
        (exit_price - entry_price)
        / entry_price
        * 100
    )


def calculate_backtest_score(
    win_rate: float,
    signal_count: int,
) -> int:
    """
    Başarı oranı ve sinyal sayısına göre
    0-100 arasında backtest skoru üretir.

    Az sinyalden kaynaklanan yanıltıcı yüksek başarı
    oranını azaltmak için güven katsayısı uygulanır.
    """

    if signal_count <= 0:
        return 0

    confidence_factor = min(
        signal_count / 20,
        1.0,
    )

    score = win_rate * confidence_factor

    return max(
        0,
        min(
            100,
            round(score),
        ),
    )


def run_backtest(
    close: pd.Series,
    conditions: list[StrategyCondition],
    forward_days: int = 10,
    minimum_return_percent: float = 3.0,
    only_new_signals: bool = True,
) -> BacktestResult:
    """
    Stratejiyi geçmiş kapanış fiyatlarında test eder.

    Varsayılan sistem:

    - Sinyal gününün kapanış fiyatından giriş yapılır.
    - Belirlenen işlem günü sonraki kapanış fiyatına bakılır.
    - Getiri minimum orana ulaşırsa başarılı kabul edilir.
    - Koşullar art arda doğru kalıyorsa yalnızca ilk gün
      yeni sinyal olarak kabul edilir.

    Gelecek veriler yalnızca sinyal sonucunu ölçmek için
    kullanılır. Koşul değerlendirmesinde kullanılmaz.
    """

    if not conditions:
        raise BacktestError(
            "Backtest için strateji koşulu bulunamadı."
        )

    if forward_days <= 0:
        raise BacktestError(
            "İleri bakış süresi sıfırdan büyük olmalıdır."
        )

    if minimum_return_percent < 0:
        raise BacktestError(
            "Minimum getiri oranı negatif olamaz."
        )

    prepared_close = prepare_close_series(
        close
    )

    maximum_required_period = max(
        get_condition_required_period(
            condition
        )
        for condition in conditions
    )

    minimum_required_data = (
        maximum_required_period
        + forward_days
        + 1
    )

    if len(prepared_close) < minimum_required_data:
        raise BacktestError(
            "Backtest için yeterli fiyat verisi yok. "
            f"Gerekli minimum veri: {minimum_required_data}, "
            f"mevcut veri: {len(prepared_close)}."
        )

    prepared_conditions = [
        prepare_condition(
            close=prepared_close,
            condition=condition,
        )
        for condition in conditions
    ]

    signals: list[BacktestSignal] = []

    previous_strategy_matched = False

    last_signal_index = (
        len(prepared_close)
        - forward_days
        - 1
    )

    for index in range(
        1,
        last_signal_index + 1,
    ):
        current_close = get_series_value(
            series=prepared_close,
            index=index,
        )

        future_close = get_series_value(
            series=prepared_close,
            index=index + forward_days,
        )

        if (
            current_close is None
            or future_close is None
        ):
            previous_strategy_matched = False
            continue

        strategy_matched = evaluate_strategy_at_index(
            prepared_conditions=prepared_conditions,
            index=index,
        )

        should_create_signal = strategy_matched

        if only_new_signals:
            should_create_signal = (
                strategy_matched
                and not previous_strategy_matched
            )

        if (
            should_create_signal
            and current_close > 0
            and future_close > 0
        ):
            price_change_percent = (
                calculate_price_change_percent(
                    entry_price=current_close,
                    exit_price=future_close,
                )
            )

            successful = (
                price_change_percent
                >= minimum_return_percent
            )

            signals.append(
                BacktestSignal(
                    signal_index=index,
                    entry_price=round(
                        current_close,
                        4,
                    ),
                    exit_price=round(
                        future_close,
                        4,
                    ),
                    price_change_percent=round(
                        price_change_percent,
                        4,
                    ),
                    successful=successful,
                )
            )

        previous_strategy_matched = strategy_matched

    signal_count = len(
        signals
    )

    successful_signal_count = sum(
        1
        for signal in signals
        if signal.successful
    )

    failed_signal_count = (
        signal_count
        - successful_signal_count
    )

    if signal_count == 0:
        win_rate = 0.0
    else:
        win_rate = (
            successful_signal_count
            / signal_count
            * 100
        )

    win_rate = round(
        win_rate,
        2,
    )

    backtest_score = calculate_backtest_score(
        win_rate=win_rate,
        signal_count=signal_count,
    )

    return BacktestResult(
        signal_count=signal_count,
        successful_signal_count=successful_signal_count,
        failed_signal_count=failed_signal_count,
        win_rate=win_rate,
        backtest_score=backtest_score,
        forward_days=forward_days,
        minimum_return_percent=minimum_return_percent,
        signals=signals,
    )