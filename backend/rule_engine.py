import re
import unicodedata
from dataclasses import dataclass

import pandas as pd

from indicators.indicators import (
    calculate_bollinger_bands,
    calculate_ema,
    calculate_macd,
    calculate_rsi,
    calculate_sma,
)
from models import (
    IndicatorMatch,
    IndicatorOperand,
    StrategyCondition,
    StrategyOperand,
    ValueOperand,
)


class RuleEngineError(Exception):
    """Strateji koşulu değerlendirilemediğinde oluşur."""


@dataclass
class OperandEvaluation:
    """
    Karşılaştırmaya hazırlanmış operand bilgisi.
    """

    label: str
    series: pd.Series


@dataclass
class RuleEvaluation:
    """
    Tek bir strateji koşulunun değerlendirme sonucu.
    """

    match: IndicatorMatch
    matched: bool


def normalize_text(value: str) -> str:
    """
    Metni karşılaştırmaya uygun standart biçime dönüştürür.

    Örnekler:
    'RSI (14)' -> 'RSI14'
    'Kapanış Fiyatı' -> 'KAPANISFIYATI'
    'MACD Signal' -> 'MACDSIGNAL'
    'Bollinger Upper' -> 'BOLLINGERUPPER'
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

    normalized = normalized.replace(
        "İ",
        "I",
    )

    return re.sub(
        pattern=r"[^A-Z0-9]",
        repl="",
        string=normalized,
    )


def get_indicator_type(
    indicator_name: str,
) -> str:
    """
    Frontend'den gelen indikatör adını backend'in kullandığı
    standart indikatör türüne dönüştürür.
    """

    normalized = normalize_text(
        indicator_name
    )

    # MACD alt türleri MACD kontrolünden önce yapılmalıdır.
    # Aksi durumda MACD Signal da doğrudan MACD olarak algılanabilir.
    macd_signal_aliases = {
        "MACDSIGNAL",
        "MACDSIGNALLINE",
        "SIGNALLINE",
        "SIGNAL",
    }

    if normalized in macd_signal_aliases:
        return "MACD_SIGNAL"

    macd_histogram_aliases = {
        "MACDHISTOGRAM",
        "MACDHIST",
        "HISTOGRAM",
        "HIST",
    }

    if normalized in macd_histogram_aliases:
        return "MACD_HISTOGRAM"

    macd_aliases = {
        "MACD",
        "MACDLINE",
    }

    if normalized in macd_aliases:
        return "MACD"

    bollinger_upper_aliases = {
        "BOLLINGERUPPER",
        "BOLLINGERUPPERBAND",
        "UPPERBAND",
        "BBUPPER",
        "BBUPPERBAND",
    }

    if normalized in bollinger_upper_aliases:
        return "BOLLINGER_UPPER"

    bollinger_middle_aliases = {
        "BOLLINGERMIDDLE",
        "BOLLINGERMIDDLEBAND",
        "MIDDLEBAND",
        "BBMIDDLE",
        "BBMIDDLEBAND",
        "BOLLINGERSMA",
    }

    if normalized in bollinger_middle_aliases:
        return "BOLLINGER_MIDDLE"

    bollinger_lower_aliases = {
        "BOLLINGERLOWER",
        "BOLLINGERLOWERBAND",
        "LOWERBAND",
        "BBLOWER",
        "BBLOWERBAND",
    }

    if normalized in bollinger_lower_aliases:
        return "BOLLINGER_LOWER"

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
        f"Desteklenmeyen indikatör: {indicator_name}"
    )


def validate_period(
    period: int,
    indicator_name: str,
) -> None:
    """
    Periyot kullanan indikatörlerde periyodun geçerli
    olup olmadığını kontrol eder.
    """

    if period <= 0:
        raise RuleEngineError(
            f"{indicator_name} periyodu sıfırdan "
            f"büyük olmalıdır."
        )


def get_indicator_label(
    operand: IndicatorOperand,
) -> str:
    """
    İndikatör operandı için kullanıcıya gösterilecek
    açıklayıcı etiketi üretir.
    """

    indicator_type = get_indicator_type(
        operand.indicator
    )

    if indicator_type == "CLOSE":
        return "Kapanış fiyatı"

    if indicator_type == "MACD":
        return "MACD (12, 26, 9)"

    if indicator_type == "MACD_SIGNAL":
        return "MACD Signal (12, 26, 9)"

    if indicator_type == "MACD_HISTOGRAM":
        return "MACD Histogram (12, 26, 9)"

    if indicator_type == "BOLLINGER_UPPER":
        return (
            f"Bollinger Upper "
            f"({operand.period}, 2)"
        )

    if indicator_type == "BOLLINGER_MIDDLE":
        return (
            f"Bollinger Middle "
            f"({operand.period})"
        )

    if indicator_type == "BOLLINGER_LOWER":
        return (
            f"Bollinger Lower "
            f"({operand.period}, 2)"
        )

    return (
        f"{indicator_type} "
        f"({operand.period})"
    )


def get_indicator_series(
    close: pd.Series,
    operand: IndicatorOperand,
) -> pd.Series:
    """
    Bir indikatör operandı için pandas serisi oluşturur.

    Desteklenen indikatörler:
    - CLOSE
    - RSI
    - SMA
    - EMA
    - MACD
    - MACD Signal
    - MACD Histogram
    - Bollinger Upper
    - Bollinger Middle
    - Bollinger Lower
    """

    indicator_type = get_indicator_type(
        operand.indicator
    )

    numeric_close = pd.to_numeric(
        close,
        errors="coerce",
    ).astype("float64")

    if indicator_type == "RSI":
        validate_period(
            period=operand.period,
            indicator_name="RSI",
        )

        return calculate_rsi(
            close=numeric_close,
            period=operand.period,
        )

    if indicator_type == "SMA":
        validate_period(
            period=operand.period,
            indicator_name="SMA",
        )

        return calculate_sma(
            close=numeric_close,
            period=operand.period,
        )

    if indicator_type == "EMA":
        validate_period(
            period=operand.period,
            indicator_name="EMA",
        )

        return calculate_ema(
            close=numeric_close,
            period=operand.period,
        )

    if indicator_type == "MACD":
        macd_result = calculate_macd(
            close=numeric_close,
            fast_period=12,
            slow_period=26,
            signal_period=9,
        )

        return macd_result.macd

    if indicator_type == "MACD_SIGNAL":
        macd_result = calculate_macd(
            close=numeric_close,
            fast_period=12,
            slow_period=26,
            signal_period=9,
        )

        return macd_result.signal

    if indicator_type == "MACD_HISTOGRAM":
        macd_result = calculate_macd(
            close=numeric_close,
            fast_period=12,
            slow_period=26,
            signal_period=9,
        )

        return macd_result.histogram

    if indicator_type in {
        "BOLLINGER_UPPER",
        "BOLLINGER_MIDDLE",
        "BOLLINGER_LOWER",
    }:
        validate_period(
            period=operand.period,
            indicator_name="Bollinger",
        )

        bollinger_result = (
            calculate_bollinger_bands(
                close=numeric_close,
                period=operand.period,
                standard_deviation=2.0,
            )
        )

        if indicator_type == "BOLLINGER_UPPER":
            return bollinger_result.upper

        if indicator_type == "BOLLINGER_MIDDLE":
            return bollinger_result.middle

        return bollinger_result.lower

    if indicator_type == "CLOSE":
        return numeric_close.copy()

    raise RuleEngineError(
        f"{operand.indicator} hesaplanamadı."
    )


def get_operand_evaluation(
    close: pd.Series,
    operand: StrategyOperand,
) -> OperandEvaluation:
    """
    Sağ veya sol operandı karşılaştırmaya hazır hâle getirir.

    IndicatorOperand:
        Hesaplanmış indikatör serisi üretir.

    ValueOperand:
        Close serisiyle aynı indekslere sahip sabit bir
        sayısal seri üretir.
    """

    if isinstance(
        operand,
        IndicatorOperand,
    ):
        return OperandEvaluation(
            label=get_indicator_label(
                operand
            ),
            series=get_indicator_series(
                close=close,
                operand=operand,
            ),
        )

    if isinstance(
        operand,
        ValueOperand,
    ):
        constant_series = pd.Series(
            data=float(operand.value),
            index=close.index,
            dtype="float64",
        )

        return OperandEvaluation(
            label=f"{operand.value:g}",
            series=constant_series,
        )

    raise RuleEngineError(
        "Desteklenmeyen operand türü."
    )


def compare_values(
    current_left: float,
    previous_left: float | None,
    current_right: float,
    previous_right: float | None,
    operator: str,
) -> bool:
    """
    Sol ve sağ operand değerlerini verilen operatöre
    göre karşılaştırır.
    """

    if operator == "<":
        return current_left < current_right

    if operator == "<=":
        return current_left <= current_right

    if operator == ">":
        return current_left > current_right

    if operator == ">=":
        return current_left >= current_right

    if operator == "==":
        return abs(
            current_left - current_right
        ) < 0.0001

    if operator == "crossesAbove":
        if (
            previous_left is None
            or previous_right is None
        ):
            return False

        return (
            previous_left <= previous_right
            and current_left > current_right
        )

    if operator == "crossesBelow":
        if (
            previous_left is None
            or previous_right is None
        ):
            return False

        return (
            previous_left >= previous_right
            and current_left < current_right
        )

    raise RuleEngineError(
        f"Desteklenmeyen operatör: {operator}"
    )


def get_operator_text(
    operator: str,
) -> str:
    """
    Operatörün kullanıcıya gösterilecek Türkçe
    karşılığını döndürür.
    """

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


def prepare_comparison_data(
    left_series: pd.Series,
    right_series: pd.Series,
) -> pd.DataFrame:
    """
    Sol ve sağ serileri aynı indeks üzerinde birleştirir.

    Sonsuz ve NaN değerler çıkarılır. Böylece iki operand
    aynı tarih için geçerli veriler üzerinden karşılaştırılır.
    """

    comparison_data = pd.concat(
        [
            left_series.rename("left"),
            right_series.rename("right"),
        ],
        axis=1,
        join="inner",
    )

    comparison_data = comparison_data.replace(
        [
            float("inf"),
            float("-inf"),
        ],
        pd.NA,
    )

    return comparison_data.dropna()


def evaluate_condition(
    close: pd.Series,
    condition: StrategyCondition,
) -> RuleEvaluation:
    """
    Tek bir v2 strateji koşulunu değerlendirir.
    """

    if close.empty:
        raise RuleEngineError(
            "Fiyat verisi boş olduğu için "
            "koşul değerlendirilemedi."
        )

    left_evaluation = get_operand_evaluation(
        close=close,
        operand=condition.left,
    )

    right_evaluation = get_operand_evaluation(
        close=close,
        operand=condition.right,
    )

    comparison_data = prepare_comparison_data(
        left_series=left_evaluation.series,
        right_series=right_evaluation.series,
    )

    if comparison_data.empty:
        raise RuleEngineError(
            f"{left_evaluation.label} ile "
            f"{right_evaluation.label} karşılaştırması için "
            f"yeterli veri bulunamadı."
        )

    current_left = float(
        comparison_data["left"].iloc[-1]
    )

    current_right = float(
        comparison_data["right"].iloc[-1]
    )

    previous_left: float | None = None
    previous_right: float | None = None

    if len(comparison_data) >= 2:
        previous_left = float(
            comparison_data["left"].iloc[-2]
        )

        previous_right = float(
            comparison_data["right"].iloc[-2]
        )

    matched = compare_values(
        current_left=current_left,
        previous_left=previous_left,
        current_right=current_right,
        previous_right=previous_right,
        operator=condition.operator,
    )

    operator_text = get_operator_text(
        condition.operator
    )

    description = (
        f"{left_evaluation.label} değeri "
        f"{current_left:.4f}; "
        f"{right_evaluation.label} değeri "
        f"{current_right:.4f}. "
        f"Koşul: {left_evaluation.label} "
        f"{operator_text} "
        f"{right_evaluation.label}."
    )

    indicator_label = (
        f"{left_evaluation.label} "
        f"{condition.operator} "
        f"{right_evaluation.label}"
    )

    return RuleEvaluation(
        matched=matched,
        match=IndicatorMatch(
            indicator=indicator_label,
            matched=matched,
            currentValue=round(
                current_left,
                4,
            ),
            targetValue=round(
                current_right,
                4,
            ),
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
    Bir hissenin bütün strateji koşullarını değerlendirir.

    Bütün koşullar sağlanırsa overall_match True olur.

    Score:
        Sağlanan koşul sayısının toplam koşul sayısına
        oranının yüzde karşılığıdır.
    """

    if not conditions:
        raise RuleEngineError(
            "Değerlendirilecek strateji koşulu yok."
        )

    evaluations: list[RuleEvaluation] = []

    for condition in conditions:
        evaluation = evaluate_condition(
            close=close,
            condition=condition,
        )

        evaluations.append(
            evaluation
        )

    matched_count = sum(
        1
        for evaluation in evaluations
        if evaluation.matched
    )

    total_count = len(
        evaluations
    )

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