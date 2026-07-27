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
    indicator: str
    period: int = Field(gt=0)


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
    id: str

    left: IndicatorOperand

    operator: StrategyOperator

    right: StrategyOperand


class ScanRequest(BaseModel):
    userId: str = Field(min_length=1)
    strategyId: str = Field(min_length=1)
    strategyName: str = Field(min_length=1)
    conditions: list[StrategyCondition]


# ==========================================================
# Scan Result
# ==========================================================

class IndicatorMatch(BaseModel):
    indicator: str
    matched: bool

    currentValue: float

    targetValue: float

    description: str


class ScanResult(BaseModel):
    symbol: str

    company: str

    score: int = Field(ge=0, le=100)

    backtestScore: int = Field(ge=0, le=100)

    winRate: float = Field(ge=0, le=100)

    signalCount: int = Field(ge=0)

    risk: Literal[
        "Düşük",
        "Orta",
        "Yüksek",
    ]

    matchedIndicators: list[str]

    indicatorMatches: list[IndicatorMatch]


class ScanResponse(BaseModel):
    strategyId: str

    strategyName: str

    scannedStockCount: int

    matchedStockCount: int

    backtestPeriod: str

    results: list[ScanResult]