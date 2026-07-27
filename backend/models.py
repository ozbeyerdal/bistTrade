from typing import Literal, Union

from pydantic import BaseModel, Field


StrategyOperator = Literal[
    "<",
    "<=",
    ">",
    ">=",
    "==",
    "crossesAbove",
    "crossesBelow",
]


# ==========================================================
# Operands
# ==========================================================

class IndicatorOperand(BaseModel):
    type: Literal["indicator"]

    indicator: str = Field(
        min_length=1
    )

    period: int = Field(
        gt=0
    )


class ValueOperand(BaseModel):
    type: Literal["value"]

    value: float


StrategyOperand = Union[
    IndicatorOperand,
    ValueOperand,
]


# ==========================================================
# Strategy
# ==========================================================

class StrategyCondition(BaseModel):
    id: str = Field(
        min_length=1
    )

    left: IndicatorOperand

    operator: StrategyOperator

    right: StrategyOperand


class ScanRequest(BaseModel):
    userId: str = Field(
        min_length=1
    )

    strategyId: str = Field(
        min_length=1
    )

    strategyName: str = Field(
        min_length=1
    )

    conditions: list[
        StrategyCondition
    ] = Field(
        min_length=1
    )


# ==========================================================
# Indicator Match
# ==========================================================

class IndicatorMatch(BaseModel):
    indicator: str

    matched: bool

    currentValue: float

    targetValue: float

    description: str


# ==========================================================
# Scan Result
# ==========================================================

class ScanResult(BaseModel):
    symbol: str

    company: str

    score: int = Field(
        ge=0,
        le=100,
    )

    backtestScore: int = Field(
        ge=0,
        le=100,
    )

    winRate: float = Field(
        ge=0,
        le=100,
    )

    signalCount: int = Field(
        ge=0
    )

    risk: Literal[
        "Düşük",
        "Orta",
        "Yüksek",
    ]

    matchedIndicators: list[str]

    indicatorMatches: list[
        IndicatorMatch
    ]


# ==========================================================
# Scan Response
# ==========================================================

class ScanResponse(BaseModel):
    strategyId: str

    strategyName: str

    # Tarama için hazırlanmış toplam hisse sayısı.
    totalStockCount: int = Field(
        ge=0
    )

    # Piyasa verisi başarıyla alınarak
    # strateji değerlendirmesi yapılan hisse sayısı.
    scannedStockCount: int = Field(
        ge=0
    )

    # Veri indirme, indikatör veya backtest hatası
    # nedeniyle taranamayan hisse sayısı.
    failedStockCount: int = Field(
        ge=0
    )

    # Güncel strateji koşullarını tamamen
    # karşılayan hisse sayısı.
    matchedStockCount: int = Field(
        ge=0
    )

    backtestPeriod: str

    results: list[ScanResult]