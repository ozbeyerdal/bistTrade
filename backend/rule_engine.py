import re
import unicodedata
from dataclasses import dataclass

import pandas as pd

from indicators.indicators import (
    calculate_ema,
    calculate_rsi,
    calculate_sma,
)
from models import (
    IndicatorMatch,
    StrategyCondition,
)


class RuleEngineError(Exception):
    """Strateji koşulu değerlendirilemediğinde oluşur."""


@dataclass
class RuleEvaluation:
    match: IndicatorMatch
    matched: bool


def normalize_text(value: str) -> str:
    """
    İndikatör adını karşılaştırmaya uygun hale getirir.

    Örnek:
    'RSI (14)' -> 'RSI14'
    'Kapanış Fiyatı' -> 'KAPANISFIYATI'
    """

    normalized = unicodedata.normalize(
        "NFKD",
        value.strip().upper(),
    )

    normalized = "".join(
        character
        for character in normalized
        if not unicodedata.combining(character)
    )

    normalized = normalized.replace("İ", "I")

    return re.sub(
        pattern=r"[^A-Z0-9]",
        repl="",
        string=normalized,
    )


def get_indicator_type(
    indicator_name: str,
) -> str:
    """
    Frontend'den gelen indikatör adını
    backend tarafından kullanılan tipe dönüştürür.
    """

    normalized = normalize_text(
        indicator_name
    )

    if normalized.startswith("RSI"):
        return "RSI"

    if normalized.startswith("SMA"):
        return "SMA"

    if normalized.startswith("EMA"):
        return "EMA"

    price_aliases = {
        "PRICE",
        "CLOSE",
        "CLOSINGPRICE",
        "FIYAT",
        "KAPANIS",
        "KAPANISFIYATI",
        "SONFIYAT",
    }

    if normalized in price_aliases:
        return "CLOSE"

    raise RuleEngineError(
        f"Desteklenmeyen indikatör: "
        f"{indicator_name}"
    )


def get_indicator_series(
    close: pd.Series,
    condition: StrategyCondition,
) -> pd.Series:
    """
    Strateji koşuluna göre indikatör serisini hesaplar.
    """

    indicator_type = get_indicator_type(
        condition.indicator
    )

    if indicator_type == "RSI":
        return calculate_rsi(
            close=close,
            period=condition.period,
        )

    if indicator_type == "SMA":
        return calculate_sma(
            close=close,
            period=condition.period,
        )

    if indicator_type == "EMA":
        return calculate_ema(
            close=close,
            period=condition.period,
        )

    if indicator_type == "CLOSE":
        return close.copy()

    raise RuleEngineError(
        f"{condition.indicator} hesaplanamadı."
    )


def compare_values(
    current_value: float,
    previous_value: float | None,
    target_value: float,
    operator: str,
) -> bool:
    """
    Mevcut indikatör değerini hedef değerle karşılaştırır.
    """

    if operator == "<":
        return current_value < target_value

    if operator == "<=":
        return current_value <= target_value

    if operator == ">":
        return current_value > target_value

    if operator == ">=":
        return current_value >= target_value

    if operator == "==":
        return abs(
            current_value - target_value
        ) < 0.0001

    if operator == "crossesAbove":
        if previous_value is None:
            return False

        return (
            previous_value <= target_value
            and current_value > target_value
        )

    if operator == "crossesBelow":
        if previous_value is None:
            return False

        return (
            previous_value >= target_value
            and current_value < target_value
        )

    raise RuleEngineError(
        f"Desteklenmeyen operatör: {operator}"
    )


def get_operator_text(
    operator: str,
) -> str:
    operator_names = {
        "<": "küçük",
        "<=": "küçük veya eşit",
        ">": "büyük",
        ">=": "büyük veya eşit",
        "==": "eşit",
        "crossesAbove": "yukarı kesti",
        "crossesBelow": "aşağı kesti",
    }

    return operator_names.get(
        operator,
        operator,
    )


def evaluate_condition(
    close: pd.Series,
    condition: StrategyCondition,
) -> RuleEvaluation:
    """
    Tek bir strateji koşulunu değerlendirir.
    """

    series = get_indicator_series(
        close=close,
        condition=condition,
    )

    valid_series = series.dropna()

    if valid_series.empty:
        raise RuleEngineError(
            f"{condition.indicator} için yeterli "
            f"fiyat verisi bulunamadı. "
            f"Periyot: {condition.period}"
        )

    current_value = float(
        valid_series.iloc[-1]
    )

    previous_value: float | None = None

    if len(valid_series) >= 2:
        previous_value = float(
            valid_series.iloc[-2]
        )

    matched = compare_values(
        current_value=current_value,
        previous_value=previous_value,
        target_value=condition.targetValue,
        operator=condition.operator,
    )

    indicator_label = (
        f"{condition.indicator} "
        f"({condition.period})"
    )

    description = (
        f"{indicator_label} değeri "
        f"{current_value:.2f}; hedef "
        f"{condition.targetValue:.2f}. "
        f"Koşul: "
        f"{get_operator_text(condition.operator)}."
    )

    return RuleEvaluation(
        matched=matched,
        match=IndicatorMatch(
            indicator=indicator_label,
            matched=matched,
            currentValue=round(
                current_value,
                4,
            ),
            targetValue=condition.targetValue,
            description=description,
        ),
    )


def evaluate_strategy(
    close: pd.Series,
    conditions: list[StrategyCondition],
) -> tuple[
    bool,
    int,
    list[str],
    list[IndicatorMatch],
]:
    """
    Bir hissenin tüm strateji koşullarını değerlendirir.

    Tüm koşullar sağlanırsa overall_match True olur.
    """

    if not conditions:
        raise RuleEngineError(
            "Değerlendirilecek strateji koşulu yok."
        )

    evaluations: list[RuleEvaluation] = []

    for condition in conditions:
        evaluations.append(
            evaluate_condition(
                close=close,
                condition=condition,
            )
        )

    matched_count = sum(
        1
        for evaluation in evaluations
        if evaluation.matched
    )

    total_count = len(evaluations)

    score = round(
        matched_count
        / total_count
        * 100
    )

    overall_match = (
        matched_count == total_count
    )

    matched_indicators = [
        evaluation.match.indicator
        for evaluation in evaluations
        if evaluation.matched
    ]

    indicator_matches = [
        evaluation.match
        for evaluation in evaluations
    ]

    return (
        overall_match,
        score,
        matched_indicators,
        indicator_matches,
    )